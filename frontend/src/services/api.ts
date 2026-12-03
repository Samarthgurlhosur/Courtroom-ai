import { 
  CaseScenario, CourtroomSession, SessionStateResponse, VerdictResult, 
  DifficultyLevel, LawyerSide, ObjectionType, CustomCaseInterpretation, 
  CustomEvidenceCreateRequest, EvidenceItem, VerdictReadinessAssessment,
  RealCaseCandidate, RealCaseSearchResponse
} from '../types';
import { getStoredToken } from './nyayaAuth';

const API_BASE = '/api';

export function getAuthHeaders(extraHeaders: HeadersInit = {}): HeadersInit {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    ...(extraHeaders as Record<string, string>),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

// In-memory client caches and in-flight request deduplication stores
let cachedCases: { data: CaseScenario[]; timestamp: number } | null = null;
let inFlightCasesPromise: Promise<CaseScenario[]> | null = null;

let activeSearchAbortController: AbortController | null = null;
const searchCache = new Map<string, { data: RealCaseSearchResponse; timestamp: number }>();
const inFlightSearches = new Map<string, Promise<RealCaseSearchResponse>>();

const interpretCache = new Map<string, { data: CustomCaseInterpretation; timestamp: number }>();
const inFlightInterprets = new Map<string, Promise<CustomCaseInterpretation>>();

export const api = {
  async getCases(bypassCache: boolean = false): Promise<CaseScenario[]> {
    const now = Date.now();
    if (!bypassCache && cachedCases && (now - cachedCases.timestamp < 60000)) {
      return cachedCases.data;
    }
    if (inFlightCasesPromise) {
      return inFlightCasesPromise;
    }

    inFlightCasesPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE}/cases`);
        if (!res.ok) {
          const errorText = await res.text().catch(() => '');
          throw new Error(`Failed to fetch cases (HTTP ${res.status}): ${errorText}`);
        }
        const data = await res.json();
        cachedCases = { data, timestamp: Date.now() };
        return data;
      } catch (e) {
        console.warn('Backend fetch failed, using built-in case bundle', e);
        return FALLBACK_CASES;
      } finally {
        inFlightCasesPromise = null;
      }
    })();

    return inFlightCasesPromise;
  },

  async getCase(id: string): Promise<CaseScenario> {
    try {
      const res = await fetch(`${API_BASE}/cases/${id}`);
      if (!res.ok) {
        const errorText = await res.text().catch(() => '');
        throw new Error(`Failed to fetch case detail (HTTP ${res.status}): ${errorText}`);
      }
      return await res.json();
    } catch (e) {
      const found = FALLBACK_CASES.find(c => c.id === id);
      if (found) return found;
      return FALLBACK_CASES[0];
    }
  },

  async createSession(case_id: string, player_side: LawyerSide, difficulty: DifficultyLevel): Promise<SessionStateResponse> {
    try {
      const res = await fetch(`${API_BASE}/sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ case_id, player_side, difficulty }),
      });
      if (!res.ok) {
        const errorText = await res.text().catch(() => '');
        throw new Error(`Failed to create session (HTTP ${res.status}): ${errorText}`);
      }
      return await res.json();
    } catch (e) {
      console.warn('Backend createSession failed, generating local session', e);
      return generateLocalSession(case_id, player_side, difficulty);
    }
  },

  async submitArgument(
    sessionId: string, 
    text: string, 
    citedExhibitId?: string, 
    turnId?: string,
    isInterruption?: boolean,
    interruptedSpeaker?: string,
    interruptedText?: string,
    intent?: string,
    requestedExhibitId?: string
  ): Promise<SessionStateResponse> {
    try {
      const res = await fetch(`${API_BASE}/sessions/${sessionId}/arguments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          text, 
          cited_exhibit_id: citedExhibitId, 
          turn_id: turnId,
          is_interruption: isInterruption,
          interrupted_speaker: interruptedSpeaker,
          interrupted_text: interruptedText,
          intent,
          requested_exhibit_id: requestedExhibitId
        }),
      });
      if (!res.ok) throw new Error('Failed to submit argument');
      return await res.json();
    } catch (e) {
      console.warn('Backend submitArgument failed, simulating response', e);
      throw e;
    }
  },

  async requestVerdict(sessionId: string): Promise<any> {
    try {
      const res = await fetch(`${API_BASE}/sessions/${sessionId}/verdict/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!res.ok) throw new Error('Failed to request verdict');
      return await res.json();
    } catch (e) {
      console.warn('Backend requestVerdict failed', e);
      throw e;
    }
  },

  async cancelVerdictRequest(sessionId: string): Promise<SessionStateResponse> {
    try {
      const res = await fetch(`${API_BASE}/sessions/${sessionId}/verdict/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!res.ok) throw new Error('Failed to cancel verdict request');
      return await res.json();
    } catch (e) {
      console.warn('Backend cancelVerdictRequest failed', e);
      throw e;
    }
  },

  async submitObjection(sessionId: string, objectionType: ObjectionType, reason?: string): Promise<SessionStateResponse> {
    try {
      const res = await fetch(`${API_BASE}/sessions/${sessionId}/objections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ objection_type: objectionType, reason }),
      });
      if (!res.ok) throw new Error('Failed to submit objection');
      return await res.json();
    } catch (e) {
      console.warn('Backend submitObjection failed', e);
      throw e;
    }
  },

  async presentEvidence(
    sessionId: string, 
    exhibitId: string, 
    explanation: string, 
    turnId?: string
  ): Promise<SessionStateResponse> {
    try {
      const res = await fetch(`${API_BASE}/sessions/${sessionId}/evidence/present`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exhibit_id: exhibitId,
          explanation,
          turn_id: turnId
        }),
      });
      if (!res.ok) {
        const errorText = await res.text().catch(() => '');
        throw new Error(`Failed to present evidence (HTTP ${res.status}): ${errorText}`);
      }
      return await res.json();
    } catch (e) {
      console.warn('Backend presentEvidence failed', e);
      throw e;
    }
  },

  async assessVerdictReadiness(sessionId: string): Promise<VerdictReadinessAssessment> {
    try {
      const res = await fetch(`${API_BASE}/sessions/${sessionId}/verdict/assess`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      if (!res.ok) throw new Error('Failed to assess verdict readiness');
      return await res.json();
    } catch (e) {
      console.warn('Backend assessVerdictReadiness failed', e);
      throw e;
    }
  },

  async confirmVerdict(sessionId: string, verdictRequestId?: string): Promise<VerdictResult> {
    try {
      const res = await fetch(`${API_BASE}/sessions/${sessionId}/verdict/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verdict_request_id: verdictRequestId }),
      });
      if (!res.ok) throw new Error('Failed to confirm verdict');
      return await res.json();
    } catch (e) {
      console.warn('Backend confirmVerdict failed', e);
      throw e;
    }
  },

  async deliverVerdict(sessionId: string): Promise<VerdictResult> {
    try {
      const res = await fetch(`${API_BASE}/sessions/${sessionId}/verdict`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error('Failed to fetch verdict');
      return await res.json();
    } catch (e) {
      console.warn('Backend deliverVerdict failed', e);
      throw e;
    }
  },

  async saveNote(sessionId: string, exhibitId: string, note: string, timestamp?: string) {
    try {
      await fetch(`${API_BASE}/sessions/${sessionId}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ exhibit_id: exhibitId, note, timestamp }),
      });
    } catch (e) {
      console.warn('Could not sync note with backend', e);
    }
  },

  async getAiStatus(): Promise<{ provider: string; is_live: boolean; model: string; display_name: string }> {
    try {
      const res = await fetch(`${API_BASE}/ai/status`);
      if (!res.ok) throw new Error('Failed to fetch AI status');
      return await res.json();
    } catch (e) {
      return {
        provider: 'mock',
        is_live: false,
        model: 'sim-v1',
        display_name: 'NYAYA AI Simulator (Demo Mode)'
      };
    }
  },

  // --- REAL INDIAN PRECEDENT SEARCH & SIMULATION METHODS ---
  cancelActiveSearch() {
    if (activeSearchAbortController) {
      activeSearchAbortController.abort();
      activeSearchAbortController = null;
    }
  },

  async searchRealCases(
    query: string,
    limit: number = 5,
    bypassCache: boolean = false
  ): Promise<RealCaseSearchResponse> {
    const trimmed = query.trim();
    if (!trimmed) {
      return {
        query: '',
        cleaned_query: '',
        domain: 'general',
        category: 'Indian Law',
        location: 'Supreme Court / High Courts of India',
        typos_corrected: {},
        results_count: 0,
        cases: [],
        status: 'empty_query',
        message: 'Please enter a scenario, question, or case citation to search.'
      };
    }

    const cacheKey = `${trimmed.toLowerCase()}__${limit}`;
    const now = Date.now();

    // Check client-side cache (TTL: 5 minutes)
    if (!bypassCache && searchCache.has(cacheKey)) {
      const cached = searchCache.get(cacheKey)!;
      if (now - cached.timestamp < 300000) {
        return cached.data;
      } else {
        searchCache.delete(cacheKey);
      }
    }

    // Check if an identical search request is already currently in flight
    if (inFlightSearches.has(cacheKey)) {
      return inFlightSearches.get(cacheKey)!;
    }

    // Abort any obsolete previous in-flight search
    if (activeSearchAbortController) {
      activeSearchAbortController.abort();
    }
    activeSearchAbortController = new AbortController();
    const currentSignal = activeSearchAbortController.signal;

    const fetchPromise = (async () => {
      let res: Response;
      try {
        // Primary: POST /api/search, with fallback to /api/real-cases/search
        res = await fetch(`${API_BASE}/search`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: trimmed, limit }),
          signal: currentSignal
        });
        if (res.status === 404) {
          res = await fetch(`${API_BASE}/real-cases/search`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query: trimmed, limit }),
            signal: currentSignal
          });
        }
      } catch (networkErr: any) {
        if (networkErr.name === 'AbortError') {
          throw networkErr;
        }
        throw new Error('Connection to Indian legal search backend failed. Please ensure the backend server is running.');
      }

      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: 'Search failed' }));
        throw new Error(err.detail || 'Failed to search authentic legal cases');
      }
      const data: RealCaseSearchResponse = await res.json();
      searchCache.set(cacheKey, { data, timestamp: Date.now() });
      return data;
    })();

    inFlightSearches.set(cacheKey, fetchPromise);
    try {
      return await fetchPromise;
    } finally {
      inFlightSearches.delete(cacheKey);
    }
  },

  async simulateRealCase(
    candidateId: string,
    playerSide: LawyerSide = 'defense',
    difficulty: DifficultyLevel = 'intermediate'
  ): Promise<{ case: CaseScenario; candidate: any }> {
    const res = await fetch(`${API_BASE}/real-cases/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidate_id: candidateId, player_side: playerSide, difficulty })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Simulation failed' }));
      throw new Error(err.detail || 'Failed to simulate real legal case');
    }
    return await res.json();
  },

  async startRealCaseTrial(
    caseId: string,
    playerSide: LawyerSide = 'defense',
    difficulty: DifficultyLevel = 'intermediate'
  ): Promise<any> {
    const res = await fetch(`${API_BASE}/real-cases/start-trial/${caseId}?player_side=${playerSide}&difficulty=${difficulty}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    if (!res.ok) {
      const err = await res.text().catch(() => '');
      throw new Error(`Failed to initialize trial session: ${err}`);
    }
    return await res.json();
  },

  // --- CUSTOM CASE API METHODS ---
  async interpretCustomCase(
    description: string, 
    preferredSide: LawyerSide = 'defense',
    jurisdiction: string = 'Indian Penal Code'
  ): Promise<CustomCaseInterpretation> {
    const key = `${description.trim().toLowerCase()}__${preferredSide}`;
    const now = Date.now();
    if (interpretCache.has(key)) {
      const cached = interpretCache.get(key)!;
      if (now - cached.timestamp < 600000) { // 10 minutes
        return cached.data;
      }
    }

    if (inFlightInterprets.has(key)) {
      return inFlightInterprets.get(key)!;
    }

    const p = (async () => {
      const res = await fetch(`${API_BASE}/custom-cases/interpret`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description, preferred_side: preferredSide, jurisdiction })
      });
      if (!res.ok) {
        const err = await res.text().catch(() => '');
        throw new Error(`Failed to interpret custom case: ${err}`);
      }
      const data: CustomCaseInterpretation = await res.json();
      interpretCache.set(key, { data, timestamp: Date.now() });
      return data;
    })();

    inFlightInterprets.set(key, p);
    try {
      return await p;
    } finally {
      inFlightInterprets.delete(key);
    }
  },

  async generateAllCustomCase(
    description: string,
    preferredSide: LawyerSide = 'defense',
    difficulty: DifficultyLevel = 'intermediate',
    interpretation?: any
  ): Promise<CaseScenario> {
    const res = await fetch(`${API_BASE}/custom-cases/generate-all`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        description, 
        preferred_side: preferredSide, 
        difficulty, 
        interpretation 
      })
    });
    if (!res.ok) {
      const err = await res.text().catch(() => '');
      throw new Error(`Failed to generate case materials: ${err}`);
    }
    return await res.json();
  },

  async getCustomCase(caseId: string): Promise<CaseScenario> {
    const res = await fetch(`${API_BASE}/custom-cases/${caseId}`);
    if (!res.ok) throw new Error(`Custom case not found: ${caseId}`);
    return await res.json();
  },

  async addCustomEvidence(
    caseId: string, 
    evidence: CustomEvidenceCreateRequest
  ): Promise<CaseScenario> {
    const res = await fetch(`${API_BASE}/custom-cases/${caseId}/evidence`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(evidence)
    });
    if (!res.ok) {
      const err = await res.text().catch(() => '');
      throw new Error(`Failed to add custom evidence: ${err}`);
    }
    return await res.json();
  },

  async uploadEvidenceFile(
    caseId: string, 
    file: File
  ): Promise<{ status: string; file_id: string; filename: string; source_url: string; exhibit: EvidenceItem; case: CaseScenario }> {
    const formData = new FormData();
    formData.append('file', file);

    const endpoint = (caseId.startsWith('real_case_') || caseId.startsWith('rag_') || caseId.includes('indian_kanoon') || caseId.includes('rag'))
      ? `${API_BASE}/real-cases/${caseId}/upload`
      : `${API_BASE}/custom-cases/${caseId}/upload`;

    const res = await fetch(endpoint, {
      method: 'POST',
      body: formData
    });
    if (!res.ok) {
      const err = await res.text().catch(() => '');
      throw new Error(`File upload failed: ${err}`);
    }
    return await res.json();
  },

  async updateExhibitStatus(
    caseId: string,
    exhibitId: string,
    status: 'approved' | 'pending' | 'excluded',
    userNotes?: string,
    editedDescription?: string,
    editedTitle?: string
  ): Promise<{ status: string; exhibit: EvidenceItem; case: CaseScenario }> {
    const res = await fetch(`${API_BASE}/custom-cases/${caseId}/evidence/${exhibitId}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        approval_status: status,
        user_notes: userNotes,
        edited_description: editedDescription,
        edited_title: editedTitle
      })
    });
    if (!res.ok) {
      const err = await res.text().catch(() => '');
      throw new Error(`Failed to update exhibit status: ${err}`);
    }
    return await res.json();
  },

  async removeExhibit(
    caseId: string,
    exhibitId: string
  ): Promise<{ status: string; removed_exhibit_id: string; remaining_count: number; case: CaseScenario }> {
    const res = await fetch(`${API_BASE}/custom-cases/${caseId}/evidence/${exhibitId}`, {
      method: 'DELETE'
    });
    if (!res.ok) {
      const err = await res.text().catch(() => '');
      throw new Error(`Failed to remove exhibit: ${err}`);
    }
    return await res.json();
  },

  async getCaseEvidence(caseId: string): Promise<{ case_id: string; title: string; total_count: number; approved_count: number; evidence: EvidenceItem[] }> {
    const res = await fetch(`${API_BASE}/custom-cases/${caseId}/evidence`);
    if (!res.ok) {
      const err = await res.text().catch(() => '');
      throw new Error(`Failed to fetch case evidence: ${err}`);
    }
    return await res.json();
  },

  async regenerateExhibit(
    caseId: string, 
    exhibitId: string, 
    instruction?: string
  ): Promise<CaseScenario> {
    // Try predefined case exhibit regeneration first
    try {
      const res = await fetch(`${API_BASE}/cases/${caseId}/exhibits/${exhibitId}/regenerate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ instruction: instruction || '', sync: true })
      });
      if (res.ok) {
        const data = await res.json();
        return data.case || data;
      }
    } catch (e) {
      console.warn('Predefined regeneration endpoint error, trying custom fallback:', e);
    }

    // Fallback to custom-cases endpoint
    const res = await fetch(`${API_BASE}/custom-cases/${caseId}/regenerate-exhibit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ exhibit_id: exhibitId, instruction })
    });
    if (!res.ok) {
      const err = await res.text().catch(() => '');
      throw new Error(`Failed to regenerate exhibit: ${err}`);
    }
    return await res.json();
  },

  async startPredefinedExhibitRegeneration(
    caseId: string,
    exhibitId: string,
    instruction: string
  ): Promise<{ status: string; generation_id?: string; message?: string }> {
    const res = await fetch(`${API_BASE}/cases/${caseId}/exhibits/${exhibitId}/regenerate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ instruction, sync: false })
    });
    if (!res.ok) {
      const err = await res.text().catch(() => '');
      throw new Error(`Failed to start exhibit regeneration: ${err}`);
    }
    return await res.json();
  },

  async getPredefinedExhibitRegenStatus(
    caseId: string,
    exhibitId: string
  ): Promise<{
    case_id: string;
    exhibit_id: string;
    generation_id?: string;
    stage: string;
    stage_index: number;
    total_stages: number;
    stage_label: string;
    progress_pct: number;
    current_frame: number;
    total_frames: number;
    status: string;
    error?: string;
    video_url?: string;
    poster_url?: string;
  }> {
    const res = await fetch(`${API_BASE}/cases/${caseId}/exhibits/${exhibitId}/regeneration-status`);
    if (!res.ok) {
      const err = await res.text().catch(() => '');
      throw new Error(`Failed to get regeneration status: ${err}`);
    }
    return await res.json();
  },

  async startCustomTrial(
    caseId: string, 
    playerSide: LawyerSide = 'defense', 
    difficulty: DifficultyLevel = 'intermediate'
  ): Promise<SessionStateResponse> {
    const res = await fetch(`${API_BASE}/custom-cases/${caseId}/start-trial?player_side=${playerSide}&difficulty=${difficulty}`, {
      method: 'POST'
    });
    if (!res.ok) {
      const err = await res.text().catch(() => '');
      throw new Error(`Failed to start custom case trial: ${err}`);
    }
    return await res.json();
  },

  // --- ADMIN API METHODS ---
  async getAdminDashboard(): Promise<any> {
    const res = await fetch(`${API_BASE}/admin/dashboard`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    return await res.json();
  },

  async getAdminUsers(params: { search?: string; role?: string; limit?: number; offset?: number } = {}): Promise<any> {
    const q = new URLSearchParams();
    if (params.search) q.set('search', params.search);
    if (params.role) q.set('role', params.role);
    if (params.limit) q.set('limit', String(params.limit));
    if (params.offset) q.set('offset', String(params.offset));
    const res = await fetch(`${API_BASE}/admin/users?${q.toString()}`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    return await res.json();
  },

  async getAdminUser(userId: number): Promise<any> {
    const res = await fetch(`${API_BASE}/admin/users/${userId}`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    return await res.json();
  },

  async updateAdminUserRole(userId: number, role: string): Promise<any> {
    const res = await fetch(`${API_BASE}/admin/users/${userId}/role`, {
      method: 'PATCH',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ role }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    return await res.json();
  },

  async updateAdminUserStatus(userId: number, isActive: boolean): Promise<any> {
    const res = await fetch(`${API_BASE}/admin/users/${userId}/status`, {
      method: 'PATCH',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ is_active: isActive }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    return await res.json();
  },

  async revokeAdminUserSessions(userId: number): Promise<any> {
    const res = await fetch(`${API_BASE}/admin/users/${userId}/revoke-sessions`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    return await res.json();
  },

  async getAdminCases(limit: number = 50, offset: number = 0): Promise<any> {
    const res = await fetch(`${API_BASE}/admin/cases?limit=${limit}&offset=${offset}`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    return await res.json();
  },

  async getAdminTrials(limit: number = 50, offset: number = 0): Promise<any> {
    const res = await fetch(`${API_BASE}/admin/trials?limit=${limit}&offset=${offset}`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    return await res.json();
  },

  async getAdminEvidence(limit: number = 50, offset: number = 0): Promise<any> {
    const res = await fetch(`${API_BASE}/admin/evidence?limit=${limit}&offset=${offset}`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    return await res.json();
  },

  async getAdminVerdicts(limit: number = 50, offset: number = 0): Promise<any> {
    const res = await fetch(`${API_BASE}/admin/verdicts?limit=${limit}&offset=${offset}`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    return await res.json();
  },

  async getAdminXP(limit: number = 50): Promise<any> {
    const res = await fetch(`${API_BASE}/admin/xp?limit=${limit}`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    return await res.json();
  },

  async getAdminDatabases(): Promise<any> {
    const res = await fetch(`${API_BASE}/admin/database/databases`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    return await res.json();
  },

  async getAdminTables(dbKey: string): Promise<any> {
    const res = await fetch(`${API_BASE}/admin/database/tables?database=${encodeURIComponent(dbKey)}`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    return await res.json();
  },

  async getAdminTableData(table: string, dbKey: string, page: number = 1, pageSize: number = 25, search: string = ''): Promise<any> {
    const q = new URLSearchParams({
      database: dbKey,
      page: String(page),
      page_size: String(pageSize),
    });
    if (search) q.set('search', search);
    const res = await fetch(`${API_BASE}/admin/database/tables/${encodeURIComponent(table)}/data?${q.toString()}`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    return await res.json();
  },

  async getAdminSessions(limit: number = 50, offset: number = 0): Promise<any> {
    const res = await fetch(`${API_BASE}/admin/sessions?limit=${limit}&offset=${offset}`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    return await res.json();
  },

  async getAdminAuditLogs(limit: number = 50, offset: number = 0): Promise<any> {
    const res = await fetch(`${API_BASE}/admin/logs?limit=${limit}&offset=${offset}`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    return await res.json();
  },

  async getAdminSystemLogs(lines: number = 100): Promise<any> {
    const res = await fetch(`${API_BASE}/admin/system-logs?lines=${lines}`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    return await res.json();
  },

  async getAdminSettings(): Promise<any> {
    const res = await fetch(`${API_BASE}/admin/settings`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    return await res.json();
  },

  async updateAdminSetting(key: string, value: string): Promise<any> {
    const res = await fetch(`${API_BASE}/admin/settings`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ key, value }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    return await res.json();
  },

  // --- CHARACTER STUDIO API METHODS ---
  async getMyCharacterCustomizations(): Promise<{ player: any; ai: any }> {
    const res = await fetch(`${API_BASE}/characters/me`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    return await res.json();
  },

  async updateCharacterOutfit(
    slot: 'player' | 'ai',
    outfitColor: string,
    outfitName: string,
    hairColor?: string
  ): Promise<any> {
    const res = await fetch(`${API_BASE}/characters/${slot}/outfit`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        outfit_color: outfitColor,
        outfit_name: outfitName,
        hair_color: hairColor,
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Failed to update outfit' }));
      throw new Error(err.detail || 'Failed to update outfit');
    }
    return await res.json();
  },

  async uploadCharacterFace(
    slot: 'player' | 'ai',
    file: File,
    consent: boolean
  ): Promise<any> {
    const form = new FormData();
    form.append('consent', String(consent));
    form.append('file', file);
    const res = await fetch(`${API_BASE}/characters/${slot}/face`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: form,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Face processing failed' }));
      throw new Error(err.detail || 'Failed to process face photograph');
    }
    return await res.json();
  },

  async fetchCharacterTextureBlobUrl(slot: 'player' | 'ai'): Promise<string | null> {
    const res = await fetch(`${API_BASE}/characters/${slot}/texture?t=${Date.now()}`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) return null;
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  async deleteCharacterFace(slot: 'player' | 'ai'): Promise<any> {
    const res = await fetch(`${API_BASE}/characters/${slot}/face`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    return await res.json();
  },

  async resetCharacterCustomization(slot: 'player' | 'ai'): Promise<any> {
    const res = await fetch(`${API_BASE}/characters/${slot}/reset`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    return await res.json();
  }
};

// Fallback cases matching the backend database
export const FALLBACK_CASES: CaseScenario[] = [
  {
    id: "case_trophy",
    case_number: "NEI-2026-0101",
    title: "The Case of the Missing Science Fair Trophy",
    subtitle: "Accusation of trophy theft from Oakridge Middle School science lab",
    summary: "At Oakridge Middle School, the gold Science Fair trophy disappeared from the laboratory display shelf between 3:00 PM and 3:25 PM. Classmate Leo Chen claims he saw Samira Patel hurriedly leaving Lab 3 with a bulky backpack. Samira insists she only went in to fetch her forgotten notebook. Who really moved the trophy?",
    incident_type: "School Property & Fairness Claim",
    weather: "Sunny Afternoon",
    location: "Oakridge Middle School, Science Lab 3",
    plaintiff_name: "Leo Chen",
    plaintiff_role: "Classmate & Accuser",
    plaintiff_claim: "Samira was jealous of our team's win. I saw her rush out of Lab 3 right around 3:18 PM, and two minutes later the trophy was gone.",
    defense_name: "Samira Patel",
    defense_role: "Accused Student",
    defense_claim: "I never touched the trophy! I forgot my blue notebook on Lab Desk 4. When I ran in, the window was wide open, and Mr. Henderson the caretaker was carrying boxes down the hall.",
    legal_principles: [
      "Presumption of Innocence: Someone is not guilty simply because they were near the scene. Proof is required.",
      "Evidence Over Assumptions: Seeing someone near a shelf does not prove they took what was on it.",
      "Checking Alternate Explanations: Before accusing someone, investigate whether anyone else moved the item."
    ],
    evidence: [
      {
        id: "EXHIBIT_A",
        title: "Hallway Camera Clip (3:18 PM)",
        exhibit_label: "Exhibit A — Hallway Video Feed",
        evidence_type: "video",
        description: "School corridor camera showing students leaving after the bell. Samira is seen leaving Lab 3 holding only a blue notebook with both hands.",
        source_url: "/evidence/cctv_rainy_intersection.mp4",
        poster_url: "/evidence/cctv_poster.jpg",
        timestamps: [
          { time_str: "00:02", seconds: 2.0, description: "Samira enters Lab 3 empty-handed." },
          { time_str: "00:06", seconds: 6.0, description: "Samira exits Lab 3 holding only her blue science spiral notebook. No trophy bag.", is_key_moment: true }
        ],
        supports_side: "defense",
        critical_fact: "Samira was holding only a thin notebook when leaving the lab, making it physically impossible for her to conceal a 14-inch metal trophy."
      },
      {
        id: "EXHIBIT_B",
        title: "Signed Statement from Caretaker Mr. Henderson",
        exhibit_label: "Exhibit B — Caretaker's Note",
        evidence_type: "statement",
        description: "Sworn written note from school custodian Mr. Henderson explaining trophy movements.",
        timestamps: [],
        supports_side: "defense",
        critical_fact: "Mr. Henderson confirms: 'I moved the science trophy to Principal Vance's office display case at 3:10 PM for safe keeping before assembly.'"
      },
      {
        id: "EXHIBIT_C",
        title: "Lab Room Log & Window Latch Report",
        exhibit_label: "Exhibit C — Laboratory Inspection Sheet",
        evidence_type: "diagram",
        description: "Classroom layout diagram showing the trophy cabinet was unlocked all morning and the window screen was open.",
        timestamps: [],
        critical_fact: "The cabinet was never locked, and multiple students passed through between 3:00 and 3:20 PM."
      }
    ],
    witnesses: [
      {
        id: "WITNESS_01",
        witness_name: "Mr. Arthur Henderson",
        occupation: "Oakridge School Caretaker",
        testimony: "I personally unlocked the glass cabinet at 3:10 PM with my master key, wrapped the gold trophy in a cloth, and carried it straight to the Principal's office. Neither student had anything to do with it missing.",
        credibility_notes: "Neutral adult school staff member with zero interest in student rivalries.",
        supports_side: "defense"
      },
      {
        id: "WITNESS_02",
        witness_name: "Maya Gomez",
        occupation: "Science Club Member",
        testimony: "I saw Samira looking flustered near the back desks, but she only picked up her blue spiral notebook and immediately walked out toward the bus loop.",
        credibility_notes: "Eyewitness classmate who corroborated Samira's timeline.",
        supports_side: "defense"
      }
    ],
    timeline: [
      { time: "03:00 PM", event: "Final bell rings; students pack up and leave science lab." },
      { time: "03:10 PM", event: "Mr. Henderson safely carries trophy to Principal's office." },
      { time: "03:17 PM", event: "Samira runs back into lab to retrieve forgotten notebook." },
      { time: "03:25 PM", event: "Leo notices empty shelf and immediately accuses Samira." }
    ],
    thumbnail_color: "#f59e0b",
    difficulty_level: "beginner",
    target_age_group: "10+"
  },
  {
    id: "case_bicycle",
    case_number: "NEI-2026-0204",
    title: "The Borrowed Bicycle Dispute",
    subtitle: "Disagreement over scratched paint and bent gear shifters",
    summary: "Aarav loaned his mountain bike to classmate Rohan for the weekend. When returned, the gear shifter was bent and the frame was scratched. Aarav demands Rohan pay for a brand new bike. Rohan says the chain slipped on a pebble path because the gears were already loose, and that Aarav's older brother dropped the bike on Friday before the loan.",
    incident_type: "Neighbor & School Property Fairness Claim",
    weather: "Dry Sunny Weekend",
    location: "Greenwood Community Park & Bike Path",
    plaintiff_name: "Aarav Sharma",
    plaintiff_role: "Bike Owner (Demanding Replacement)",
    plaintiff_claim: "My bike was in mint condition when I handed it over on Friday afternoon. Rohan was reckless and broke the gears, so he should pay for a new bicycle.",
    defense_name: "Rohan Verma",
    defense_role: "Borrowing Friend",
    defense_claim: "I was riding slowly on the paved bike path when the chain popped off. Aarav's older brother Kabir told me he wiped out on the bike Friday morning before school!",
    legal_principles: [
      "Pre-existing Damage Rule: A borrower is only responsible for damage they actually caused, not wear or damage that already existed.",
      "Proportional Fairness: You cannot demand a brand new bicycle for a scratch or a repairable chain issue.",
      "Duty to Disclose: When lending equipment, the owner must disclose known defects like loose gears."
    ],
    evidence: [
      {
        id: "EXHIBIT_A",
        title: "Bicycle Repair Shop Inspection Receipt",
        exhibit_label: "Exhibit A — Mechanic's Inspection Report",
        evidence_type: "statement",
        description: "Worksheet from CycleCity mechanic describing damage origin.",
        timestamps: [],
        supports_side: "defense",
        critical_fact: "Mechanic notes: 'Derailleur gear hanger had deep rust and metal fatigue from an impact several days ago. Gear shifter was not broken by sudden force during weekend ride.'"
      },
      {
        id: "EXHIBIT_B",
        title: "Text Messages Between Rohan and Aarav's Brother Kabir",
        exhibit_label: "Exhibit B — Chat Screenshot",
        evidence_type: "diagram",
        description: "WhatsApp chat from Friday 8:30 AM before bike was handed to Rohan.",
        timestamps: [],
        supports_side: "defense",
        critical_fact: "Kabir wrote: 'Bro Aarav will kill me, I slipped on gravel by the curb this morning and the gear lever got jammed, don't tell him.'"
      },
      {
        id: "EXHIBIT_C",
        title: "Photo of Bike Pedal Scratch",
        exhibit_label: "Exhibit C — Close-up Photo of Left Pedal",
        evidence_type: "diagram",
        description: "High-resolution photo showing minor scratch on plastic pedal body.",
        timestamps: [],
        critical_fact: "Only fresh mark on the bike is a 1-inch superficial scratch on the left rubber pedal, which costs $5 to replace."
      }
    ],
    witnesses: [
      {
        id: "WITNESS_01",
        witness_name: "Kabir Sharma",
        occupation: "Aarav's Older Brother (Age 15)",
        testimony: "I did borrow Aarav's bike Friday morning to get milk and skidded out on wet leaves near the driveway. The chain made a weird grinding sound afterwards.",
        credibility_notes: "Brother of plaintiff whose admission directly refutes plaintiff's claim of mint condition.",
        supports_side: "defense"
      }
    ],
    timeline: [
      { time: "Friday 08:15 AM", event: "Kabir skids bike on gravel and jams gear hanger." },
      { time: "Friday 04:30 PM", event: "Aarav lends bike to Rohan without testing gear shift." },
      { time: "Saturday 02:00 PM", event: "Rohan rides bike; chain slips off gear teeth on park path." },
      { time: "Sunday 06:00 PM", event: "Aarav demands Rohan purchase a brand new $400 bicycle." }
    ],
    thumbnail_color: "#3b82f6",
    difficulty_level: "beginner",
    target_age_group: "10+"
  },
  {
    id: "case_01",
    case_number: "CIV-2026-0814",
    title: "The Rainy Intersection",
    subtitle: "Collision at 4th & Pine during heavy downpour",
    summary: "A two-car collision occurred at the intersection of 4th Avenue and Pine Street during a heavy rainstorm. Plaintiff Maya Lin claims Defendant Carlos Vega disregarded a red signal. Carlos contends the yellow light was clearing and Maya initiated acceleration before her signal turned green.",
    incident_type: "Intersection Right-of-Way Collision",
    weather: "Heavy Rain, Wet Asphalt, Reduced Visibility",
    location: "4th Avenue & Pine Street Intersection",
    plaintiff_name: "Maya Lin",
    plaintiff_role: "Driver of White Sedan (Northbound)",
    plaintiff_claim: "Defendant blew through a solid red light at high speed, striking my vehicle just as I lawfully moved into the intersection.",
    defense_name: "Carlos Vega",
    defense_role: "Driver of Blue SUV (Westbound)",
    defense_claim: "I was already committed to the intersection when the signal turned yellow. Slamming the brakes on slick rain-soaked pavement would have caused a dangerous skid. The Plaintiff surged forward before her light turned green.",
    legal_principles: [
      "Duty of Care: Drivers must operate vehicles with prudent caution suitable to adverse weather conditions.",
      "Yellow Light Rule (Municipal Code § 21453): A driver facing an amber signal may enter only if stopping safely is impossible due to stopping distance.",
      "Green Signal Obligation: A driver with a green light must yield to vehicles already lawfully clearing the intersection."
    ],
    evidence: [
      {
        id: "EXHIBIT_A",
        title: "Intersection Overhead CCTV (Cam #4)",
        exhibit_label: "Exhibit A — Intersection CCTV",
        evidence_type: "video",
        description: "City traffic authority camera capturing the full intersection layout, traffic signals, and vehicle trajectories during the collision.",
        source_url: "/evidence/cctv_rainy_intersection.mp4",
        poster_url: "/evidence/cctv_poster.jpg",
        timestamps: [
          { time_str: "00:02", seconds: 2.0, description: "Westbound light turns Yellow; Carlos's blue SUV is 35 feet from stop line." },
          { time_str: "00:05", seconds: 5.0, description: "Carlos crosses stop line; yellow signal is active for 3.2 seconds.", is_key_moment: true },
          { time_str: "00:06", seconds: 6.0, description: "Signal turns Red for Westbound; Carlos's vehicle is already inside the intersection box." },
          { time_str: "00:06.4", seconds: 6.4, description: "Maya's white sedan enters intersection box before Northbound light turns green.", is_key_moment: true },
          { time_str: "00:07", seconds: 7.0, description: "Northbound signal officially turns Green; Impact occurs in quadrant B.", is_key_moment: true }
        ],
        supports_side: "defense",
        critical_fact: "Carlos crossed the stop bar while the signal was yellow; Maya began accelerating into the intersection 0.6 seconds before her light turned green."
      },
      {
        id: "EXHIBIT_B",
        title: "Plaintiff Maya Lin's Forward Dashcam",
        exhibit_label: "Exhibit B — Dashboard Camera",
        evidence_type: "video",
        description: "High-definition dashcam mounted behind the rearview mirror of Maya Lin's white sedan recording forward road view and telemetry overlay.",
        source_url: "/evidence/dashcam_rainy_intersection.mp4",
        poster_url: "/evidence/dashcam_poster.jpg",
        timestamps: [
          { time_str: "00:01", seconds: 1.0, description: "Wipers operating at high speed; visibility roughly 60 meters." },
          { time_str: "00:04", seconds: 4.0, description: "Telemetry indicates speed rises from 0 mph to 14 mph while signal facing plaintiff remains red." },
          { time_str: "00:06", seconds: 6.0, description: "Traffic light overhead switches to Green just as blue SUV enters camera frame from left.", is_key_moment: true },
          { time_str: "00:07", seconds: 7.0, description: "Audio of horn followed by impact sound.", is_key_moment: true }
        ],
        supports_side: "plaintiff",
        critical_fact: "Maya had a green light at the exact moment of physical contact, but telemetry demonstrates early rolling start."
      },
      {
        id: "EXHIBIT_C",
        title: "Deposition of Witness Leo Brooks",
        exhibit_label: "Exhibit C — Witness Statement",
        evidence_type: "statement",
        description: "Sworn statement from a pedestrian waiting under an awning at the northwest corner of the intersection.",
        timestamps: [],
        critical_fact: "Witness noticed the white sedan start rolling forward while the pedestrian countdown was still at 2 seconds."
      },
      {
        id: "EXHIBIT_D",
        title: "Signal Timing & Wet Braking Friction Telemetry",
        exhibit_label: "Exhibit D — Technical Engineering Report",
        evidence_type: "diagram",
        description: "Municipal Department of Transportation engineering log detailing the 4.0-second yellow cycle and calculated wet asphalt stopping distance for a 4,200 lb SUV.",
        timestamps: [],
        supports_side: "defense",
        critical_fact: "At 30 mph on wet asphalt with 0.4 friction coefficient, safe stopping distance exceeds 88 feet. Carlos had 52 feet when light turned yellow."
      }
    ],
    witnesses: [
      {
        id: "WITNESS_01",
        witness_name: "Leo Brooks",
        occupation: "Pedestrian / Coffee Shop Barista",
        testimony: "I was standing under the bookstore awning waiting for the rain to let up. I distinctly heard the white sedan's engine rev up before the cross traffic had cleared. The blue SUV was moving fast, but it definitely didn't run a long red light.",
        credibility_notes: "Neutral eyewitness with clear, unobstructed view of both traffic lights.",
        supports_side: "defense"
      }
    ],
    timeline: [
      { time: "14:32:00", event: "Heavy rain begins pooling in intersection gutters." },
      { time: "14:34:10", event: "Carlos Vega approaches 4th Avenue at 28 mph." },
      { time: "14:34:12", event: "Westbound signal turns amber. Distance to line: 52 feet." },
      { time: "14:34:15", event: "Maya Lin begins rolling forward while Northbound light is still red." },
      { time: "14:34:16", event: "Carlos's vehicle crosses into intersection." },
      { time: "14:34:17", event: "Northbound signal turns green; vehicles collide." }
    ],
    thumbnail_color: "#3b82f6"
  },
  {
    id: "case_02",
    case_number: "CIV-2026-1192",
    title: "The Highway Collision",
    subtitle: "Sideswipe during merge on Highway 101 Northbound",
    summary: "A side-impact collision between two passenger vehicles attempting lane maneuvers during peak afternoon traffic. Plaintiff Marcus Vance argues Defendant Elena Rostova aggressively invaded his lane. Defendant Rostova asserts Marcus accelerated purposefully to shut the door on her signaled merge.",
    incident_type: "Highway Lane Change / Merge Collision",
    weather: "Clear Skies, Dry Pavement, Late Afternoon Sun",
    location: "Highway 101 Northbound, Milepost 24.3",
    plaintiff_name: "Marcus Vance",
    plaintiff_role: "Driver of Black Electric Commuter Sedan (Lane 2)",
    plaintiff_claim: "I had established right-of-way in Lane 2. The Defendant abruptly veered into my lane without signaling or checking her blind spot, scraping my front quarter panel.",
    defense_name: "Elena Rostova",
    defense_role: "Driver of Silver Hatchback (Lane 3 merging into Lane 2)",
    defense_claim: "My left turn signal was blinking for over 4 full seconds. There was an open gap of 70 feet. The moment I committed to the lane change, Marcus gunned his electric motor to block me out of pure road rage.",
    legal_principles: [
      "Safe Lane Change Rule (Vehicle Code § 22107): No person shall turn a vehicle or move right or left upon a roadway until such movement can be made with reasonable safety.",
      "Prohibition of Aggressive Obstruction: A driver shall not deliberately accelerate or close gaps to prevent a lawfully signaling vehicle from merging.",
      "Right-of-Way in Established Lane: The vehicle occupying an established lane has initial precedence, conditioned on non-negligent speed."
    ],
    evidence: [
      {
        id: "EXHIBIT_A",
        title: "Highway Gantry Surveillance Video (Mile 24.3)",
        exhibit_label: "Exhibit A — Highway Surveillance Footage",
        evidence_type: "video",
        description: "Overhead CalTrans highway monitoring camera showing overhead view of vehicles moving at highway speeds.",
        source_url: "/evidence/highway_gantry_surveillance.mp4",
        poster_url: "/evidence/highway_poster.jpg",
        timestamps: [
          { time_str: "00:03", seconds: 3.0, description: "Elena's silver hatchback activates left turn indicator in Lane 3.", is_key_moment: true },
          { time_str: "00:06", seconds: 6.0, description: "Turn signal blinks 5 times; 65-foot cushion exists ahead of Marcus's black sedan." },
          { time_str: "00:07", seconds: 7.0, description: "Black sedan accelerates from 58 mph to 71 mph closing the gap rapidly.", is_key_moment: true },
          { time_str: "00:09", seconds: 9.0, description: "Side-by-side contact occurs as silver car crosses dotted lane divider.", is_key_moment: true }
        ],
        supports_side: "defense",
        critical_fact: "Surveillance confirms Elena signaled continuously for 4 seconds, and Marcus accelerated by 13 mph to close the merging gap."
      },
      {
        id: "EXHIBIT_B",
        title: "Marcus Vance's Front & Side Dashcam",
        exhibit_label: "Exhibit B — Dashcam Clip",
        evidence_type: "video",
        description: "Dual-channel forward dashcam recording Marcus's perspective and cabin audio.",
        source_url: "/evidence/dashcam_highway.mp4",
        poster_url: "/evidence/dashcam_poster.jpg",
        timestamps: [
          { time_str: "00:02", seconds: 2.0, description: "Highway traffic flowing smoothly at approximately 60 mph." },
          { time_str: "00:06", seconds: 6.0, description: "Silver hatchback begins drifting left across lane boundary." },
          { time_str: "00:08", seconds: 8.0, description: "Audio records Marcus uttering 'Not in front of me' followed by engine whine.", is_key_moment: true }
        ],
        supports_side: "defense",
        critical_fact: "Audio evidence reveals Marcus explicitly intended to prevent Elena's merge by accelerating."
      },
      {
        id: "EXHIBIT_C",
        title: "Highway Slip Lane and Merge Diagram",
        exhibit_label: "Exhibit C — Road Layout Diagram",
        evidence_type: "diagram",
        description: "Technical schematic of Highway 101 Northbound exit 24 corridor displaying lane widths, taper lengths, and speed limits.",
        timestamps: [],
        critical_fact: "Lane 3 was a continuous cruising lane, not an ending lane, meaning Elena was performing a discretionary lane change."
      }
    ],
    witnesses: [
      {
        id: "WITNESS_01",
        witness_name: "David Chen",
        occupation: "Commercial Delivery Driver",
        testimony: "I was right behind them in Lane 2. The silver car had its blinker on for what felt like forever. Suddenly the black EV just shot forward like a rocket. There was zero reason for him to speed up like that.",
        credibility_notes: "Independent driver with rear view perspective and commercial driving credentials.",
        supports_side: "defense"
      }
    ],
    timeline: [
      { time: "16:45:10", event: "Elena activates left turn signal in Lane 3." },
      { time: "16:45:14", event: "Elena begins smooth steering angle change toward Lane 2." },
      { time: "16:45:15", event: "Marcus accelerates aggressively from 58 to 71 mph." },
      { time: "16:45:17", event: "Vehicles sideswipe along rear passenger and front driver panels." }
    ],
    thumbnail_color: "#10b981"
  },
  {
    id: "case_03",
    case_number: "CIV-2026-1405",
    title: "The Parking Lot Incident",
    subtitle: "Reverse stall exit collision in supermarket parking lot",
    summary: "A low-speed collision in a grocery store parking lot between a reversing station wagon and a sedan traveling down the main aisle. Plaintiff Priya Patel argues Defendant Arthur Pendelton backed out without looking. Arthur maintains he was 80% out and stationary when Priya flew around the turn.",
    incident_type: "Parking Lot Right-of-Way Collision",
    weather: "Overcast, Dry, Mid-day",
    location: "GreenGrocer Supermarket Main Aisle 4",
    plaintiff_name: "Priya Patel",
    plaintiff_role: "Driver of Red Compact Sedan (Moving through Main Feeder Aisle)",
    plaintiff_claim: "I was driving down the driving lane with total right-of-way. The Defendant blind-backed out of his parking stall directly into my passenger door.",
    defense_name: "Arthur Pendelton",
    defense_role: "Driver of Gray Station Wagon (Reversing from Stall 42)",
    defense_claim: "I had already eased out almost entirely into the aisle and brought my car to a dead stop because a shopping cart was rolling behind me. The Plaintiff whipped around the corner at more than double the posted 10 mph parking limit and sideswiped my stationary bumper.",
    legal_principles: [
      "Reversing Driver Standard (Rule of Prudent Backing): A driver backing out of an angled or perpendicular stall must yield to all vehicles traveling along the thoroughfare.",
      "Parking Lot Speed & Caution Duty: Drivers inside private commercial parking facilities must travel at safe walking-speeds (under 10 mph).",
      "Last Clear Chance Doctrine: If a vehicle is stationary and visible, a moving driver who could easily avoid it with ordinary vigilance bears liability."
    ],
    evidence: [
      {
        id: "EXHIBIT_A",
        title: "Supermarket Exterior CCTV (Camera 12)",
        exhibit_label: "Exhibit A — Parking Lot CCTV Footage",
        evidence_type: "video",
        description: "Fixed wide-angle camera mounted on supermarket roof awning covering Aisles 3 and 4.",
        source_url: "/evidence/parking_lot_cctv.mp4",
        poster_url: "/evidence/parking_poster.jpg",
        timestamps: [
          { time_str: "00:03", seconds: 3.0, description: "Arthur's gray wagon reverse lights illuminate; vehicle inches back at 2 mph." },
          { time_str: "00:06", seconds: 6.0, description: "Arthur's car is 80% into the aisle and comes to a complete halt.", is_key_moment: true },
          { time_str: "00:07", seconds: 7.0, description: "Loose grocery cart drifts near Arthur's rear quarter." },
          { time_str: "00:08", seconds: 8.0, description: "Priya's red compact sedan turns into aisle at 23 mph (speed limit 10 mph).", is_key_moment: true },
          { time_str: "00:09", seconds: 9.0, description: "Priya glances down at phone screen on dashboard holder; collides with Arthur's stationary bumper.", is_key_moment: true }
        ],
        supports_side: "defense",
        critical_fact: "Arthur's vehicle had been completely stopped for 2.2 seconds before impact; Priya entered aisle at 23 mph while distracted."
      },
      {
        id: "EXHIBIT_B",
        title: "Parked Car Storefront Dashcam",
        exhibit_label: "Exhibit B — Storefront Dashcam Clip",
        evidence_type: "video",
        description: "Recording from a parked Tesla opposite Stall 42 with clear view of driver cabins.",
        source_url: "/evidence/dashcam_parking.mp4",
        poster_url: "/evidence/dashcam_poster.jpg",
        timestamps: [
          { time_str: "00:04", seconds: 4.0, description: "Shows gray wagon stationary across aisle." },
          { time_str: "00:07", seconds: 7.0, description: "Red sedan sweeps into frame without applying brakes until 0.4s before impact.", is_key_moment: true }
        ],
        supports_side: "defense",
        critical_fact: "Confirms Priya did not brake upon turning corner and that gray wagon was not in motion at time of impact."
      },
      {
        id: "EXHIBIT_C",
        title: "Inconsistent Witness Statements",
        exhibit_label: "Exhibit C — Two Inconsistent Witness Accounts",
        evidence_type: "statement",
        description: "Statements gathered on scene from cart attendant Kevin Moss and shopper Brenda Lee.",
        timestamps: [],
        critical_fact: "Shopper Brenda Lee initially claimed wagon backed into sedan, but cart attendant Kevin confirmed wagon was parked waiting for cart."
      }
    ],
    witnesses: [
      {
        id: "WITNESS_01",
        witness_name: "Kevin Moss",
        occupation: "Supermarket Courtesy Clerk / Cart Retrieval",
        testimony: "I lost grip of a metal cart when the wheel jammed. The gentleman in the gray wagon saw it and stopped dead in his tracks to let it roll by. That's when the red car whipped around the corner like it was a racetrack and smacked right into him.",
        credibility_notes: "Eyewitness who caused the stray cart; direct view of the accident.",
        supports_side: "defense"
      }
    ],
    timeline: [
      { time: "11:15:02", event: "Arthur begins creeping in reverse out of Stall 42." },
      { time: "11:15:06", event: "Arthur observes loose cart and comes to complete stop." },
      { time: "11:15:08", event: "Priya enters Aisle 4 at 23 mph around blind corner." },
      { time: "11:15:09", event: "Priya collides with Arthur's stopped wagon bumper." }
    ],
    thumbnail_color: "#f59e0b"
  }
];

function generateLocalSession(case_id: string, player_side: LawyerSide, difficulty: DifficultyLevel): SessionStateResponse {
  const caseObj = FALLBACK_CASES.find(c => c.id === case_id) || FALLBACK_CASES[0];
  const sessionId = "session_local_" + Math.random().toString(36).substring(2, 9);
  
  const intro = {
    id: "entry_init",
    phase: "opening_statements" as any,
    speaker: "judge" as any,
    text: `The Court is now in session for case ${caseObj.case_number}: ${caseObj.title}. Counsel for both parties may deliver their opening statements. Keep your remarks concise and focused on the evidence.`,
    action_type: "argument",
    created_at: new Date().toISOString(),
  };

  const session: CourtroomSession = {
    session_id: sessionId,
    case_id,
    player_side,
    difficulty,
    current_phase: 'opening_statements',
    phase_turn: 1,
    max_turns_per_phase: 2,
    dialogue_history: [intro],
    evidence_notes: {},
    bookmarked_timestamps: [],
    player_points: 0,
    ai_points: 0,
    objections_count: 0,
    objections_sustained: 0,
    is_finished: false,
    created_at: new Date().toISOString(),
  };

  return {
    session,
    valid_actions: ['submit_argument', 'choose_starter'],
    suggested_starters: [
      `Your Honor, the evidence will prove that my client acted reasonably and with utmost prudence under challenging conditions.`,
      `The opposing party's hasty actions, not my client's driving, was the direct proximate cause of this accident.`,
      `When the objective video exhibits are examined, you will find no breach of traffic duty.`
    ],
    current_speaker: 'player',
    phase_progress_pct: 10,
  };
}

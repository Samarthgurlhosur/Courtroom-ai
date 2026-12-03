export type DifficultyLevel = 'beginner' | 'intermediate' | 'expert';
export type LawyerSide = 'plaintiff' | 'defense';
export type EvidenceType = 'video' | 'diagram' | 'statement' | 'timeline' | 'user_image' | 'user_sketch' | 'ai_document';

export type EvidenceStatus = 'unsubmitted' | 'pending' | 'accepted' | 'rejected' | 'clarification_required';

export type TrialPhase = 
  | 'preparation'
  | 'opening_statements' 
  | 'evidence_presentation' 
  | 'evidence_review'
  | 'witness_examination' 
  | 'counterarguments' 
  | 'closing_statements' 
  | 'verdict_ready'
  | 'verdict_pending'
  | 'verdict';

export type ObjectionType = 
  | 'irrelevant' 
  | 'contradicts_evidence' 
  | 'unsupported_claim' 
  | 'leading_question';

export type SpeakerType = 'player' | 'ai_lawyer' | 'judge';

export interface TimestampNote {
  time_str: string;
  seconds: number;
  description: string;
  is_key_moment?: boolean;
}

export interface SceneKeyMoment {
  seconds: number;
  time_str: string;
  event: string;
  is_key_moment?: boolean;
  is_contradiction?: boolean;
}

export interface SceneActor {
  name: string;
  role: string;
  color?: string;
  path?: string;
}

export interface SceneAnimationSpec {
  scene_type: string;
  camera_label: string;
  timestamp_display: string;
  weather_lighting?: string;
  key_moments?: SceneKeyMoment[];
  actors?: SceneActor[];
  disclaimer?: string;
  partial_reconstruction?: boolean;
}

export interface EvidenceItem {
  id: string;
  title: string;
  exhibit_label: string;
  evidence_type: EvidenceType;
  description: string;
  source_url?: string;
  poster_url?: string;
  timestamps: TimestampNote[];
  supports_side?: LawyerSide;
  critical_fact: string;
  category?: string;
  scene_spec?: SceneAnimationSpec;
  metadata?: Record<string, any>;
  provenance?: string;
  reliability_notes?: string;
  questions_for_cross_exam?: string[];
  related_exhibit_ids?: string[];
  case_id?: string;
  creator?: string;
  created_at?: string;
  relevance?: string;
  status?: EvidenceStatus;
  judicial_explanation?: string;
  admission_reason?: string;
  rejection_reason?: string;
  presented_by?: string;
  presentation_purpose?: string;
  approval_status?: 'approved' | 'pending' | 'excluded';
  provenance_type?: 'authentic_court_record' | 'ai_simulated_document' | 'ai_visual_reconstruction' | 'user_uploaded';
  balanced_analysis?: BalancedEvidenceAnalysis;
  document_content?: string;
  visual_asset_data?: Record<string, any>;
  pdf_url?: string;
  media_status?: string;
  generation_metrics?: Record<string, any>;
  prompt_id?: string;
  is_animated?: boolean;
  user_notes?: string;
  version?: number;
  validation_flags?: string[];
}

export interface BalancedEvidenceAnalysis {
  depicts: string;
  related_event: string;
  disputed_issue: string;
  can_establish: string[];
  cannot_establish: string[];
  limitations: string[];
  prosecution_interpretation: string;
  defense_interpretation: string;
}

export interface StoryboardPanel {
  panel_index: number;
  timestamp_offset: string;
  caption: string;
  camera_angle: string;
  visual_description: string;
  focal_action: string;
}

export interface VisualAssetSpec {
  asset_type: string;
  svg_data?: string;
  panels?: StoryboardPanel[];
  aspect_ratio?: string;
  style_theme?: string;
  disclaimer?: string;
}

export interface LegalSourceCitation {
  id: string;
  title: string;
  url: string;
  publisher: string;
  retrieval_timestamp: string;
  snippet: string;
  source_type: string;
  verification_status: string;
  legal_proposition?: string;
}

export interface ResearchDossier {
  status: string; // 'live_gemini_grounded' | 'live_web_retrieved' | 'offline_synthesis'
  is_live: boolean;
  queries_executed: string[];
  sources: LegalSourceCitation[];
  statutes_applicable: string[];
  precedents_referenced: string[];
  evidentiary_standards: string[];
  limitations_and_gaps: string[];
  research_timestamp: string;
  is_rag?: boolean;
  official_judgment_text?: string;
}

export interface CustomCaseInterpretation {
  case_id: string;
  title: string;
  case_number: string;
  case_type: string;
  location: string;
  summary: string;
  prosecution_name: string;
  prosecution_role: string;
  prosecution_claim: string;
  defense_name: string;
  defense_role: string;
  defense_claim: string;
  disputed_facts: string[];
  legal_principles: string[];
  complexity: string;
  suggested_evidence_plan: Array<{
    label: string;
    type: string;
    title: string;
    role: string;
  }>;
  research_dossier?: ResearchDossier;
  fictional_disclaimer: string;
}

export interface CustomEvidenceCreateRequest {
  title: string;
  exhibit_label: string;
  evidence_type: EvidenceType;
  category: string;
  description: string;
  critical_fact: string;
  supports_side?: LawyerSide;
  timestamps?: TimestampNote[];
  source_url?: string;
  poster_url?: string;
  scene_spec?: SceneAnimationSpec;
}

export interface WitnessStatement {
  id: string;
  witness_name: string;
  occupation: string;
  testimony: string;
  credibility_notes: string;
  supports_side?: LawyerSide;
}

export interface TimelineEvent {
  time: string;
  event: string;
  disputed_by?: string;
}

export interface CaseScenario {
  id: string;
  case_number: string;
  title: string;
  subtitle: string;
  summary: string;
  incident_type: string;
  weather: string;
  location: string;
  plaintiff_name: string;
  plaintiff_role: string;
  plaintiff_claim: string;
  defense_name: string;
  defense_role: string;
  defense_claim: string;
  legal_principles: string[];
  evidence: EvidenceItem[];
  witnesses: WitnessStatement[];
  timeline: TimelineEvent[];
  thumbnail_color: string;
  difficulty_level?: DifficultyLevel;
  target_age_group?: string;
  research_dossier?: ResearchDossier;
  is_custom?: boolean;
  case_origin?: 'predefined' | 'rag' | 'custom';
  source_citation?: string;
  source_url?: string;
  court_level?: string;
}

export function getCaseOrigin(caseObj?: CaseScenario | null): 'predefined' | 'rag' | 'custom' {
  if (!caseObj) return 'predefined';
  if (caseObj.case_origin) return caseObj.case_origin;
  if (caseObj.id?.startsWith('sim_') || caseObj.research_dossier?.is_rag) return 'rag';
  if (caseObj.id?.startsWith('custom_case_') || caseObj.is_custom) return 'custom';
  return 'predefined';
}


export interface DialogueEntry {
  id: string;
  phase: TrialPhase;
  speaker: SpeakerType;
  text: string;
  cited_exhibit_id?: string;
  action_type: string;
  created_at: string;
  metadata?: Record<string, any>;
}

export interface VerdictResult {
  winning_side: 'player' | 'ai_lawyer' | 'inconclusive';
  player_score: number;
  ai_score: number;
  ruling_summary: string;
  explanation: string;
  strongest_player_argument: string;
  strongest_ai_argument: string;
  best_evidence_citation: string;
  missed_opportunities: string[];
  improvement_tips: string[];
  xp_earned: number;
  stars: number;
  unlocked_achievements: string[];
  hidden_ground_truth_revealed: string;
  standard_of_proof?: string;
  case_summary?: string;
  adjudicated_issues?: string[];
  evaluated_evidence?: Array<{
    exhibit_id: string;
    label: string;
    admissibility: string;
    judicial_weight: number;
    key_fact: string;
    limitations?: string[];
    provenance?: string;
  }>;
  adversarial_arguments_evaluated?: Array<{
    counsel: string;
    argument: string;
    cited_exhibit?: string;
  }>;
  statutory_principles_applied?: string[];
  final_determination?: string;
  remaining_uncertainties?: string[];
  downloadable_judgment_url?: string;
  xp_breakdown?: Record<string, number>;
}

export interface VerdictReadinessAssessment {
  is_ready: boolean;
  status: string;
  reason: string;
  missing_elements: string[];
  reviewed_evidence_count: number;
  required_evidence_count: number;
  arguments_count: number;
  pending_contradictions: string[];
  suggested_next_steps: string[];
}

export interface RealCaseCandidate {
  id: string;
  case_title: string;
  citation: string;
  court: string;
  judgment_date: string;
  url: string;
  summary: string;
  legal_issues: string[];
  ratio_decidendi: string;
  domain: string;
  verified: boolean;
  publisher: string;
  relevance_score?: number;
  ai_explanation?: string;
  extracted_snippet?: string;
  is_fallback?: boolean;
  retrieval_mode?: string;
}

export interface RealCaseSearchResponse {
  query: string;
  cleaned_query: string;
  domain: string;
  category: string;
  location: string;
  typos_corrected: Record<string, string>;
  results_count: number;
  retrieval_mode?: string;
  cases: RealCaseCandidate[];
  status?: string;
  message?: string;
}

export interface CourtroomSession {
  session_id: string;
  case_id: string;
  player_side: LawyerSide;
  difficulty: DifficultyLevel;
  current_phase: TrialPhase;
  phase_turn: number;
  max_turns_per_phase: number;
  dialogue_history: DialogueEntry[];
  evidence_registry?: Record<string, EvidenceItem>;
  evidence_notes: Record<string, string[]>;
  bookmarked_timestamps: Array<{ exhibit_id: string; timestamp: string; note: string }>;
  player_points: number;
  ai_points: number;
  objections_count: number;
  objections_sustained: number;
  is_finished: boolean;
  verdict?: VerdictResult;
  verdict_readiness?: VerdictReadinessAssessment;
  active_presented_exhibit_id?: string;
  active_presented_by?: string;
  verdict_request_id?: string;
  verdict_request_status?: string;
  created_at: string;
}

export interface SessionStateResponse {
  session: CourtroomSession;
  valid_actions: string[];
  suggested_starters: string[];
  current_speaker: string;
  phase_progress_pct: number;
  presented_exhibit?: EvidenceItem;
  judge_statement?: string;
  verdict_request_id?: string;
}

export interface FaceGeometryParams {
  scale_x: number;
  scale_y: number;
  eye_spacing_ratio: number;
  alignment_angle_deg: number;
  detected_face_box?: number[];
  pipeline?: string;
}

export interface LawyerCustomizationConfig {
  slot: 'player' | 'ai';
  outfit_color: string;
  outfit_name: string;
  hair_color: string;
  has_custom_face: boolean;
  skin_tone: string;
  face_geometry?: FaceGeometryParams | null;
  consent_given?: boolean;
  updated_at?: string;
  /** Client-only object URL fetched via authenticated endpoint */
  texture_blob_url?: string | null;
}

export interface AdvocateOutfitPreset {
  id: string;
  name: string;
  color: string;
  accent: string;
}

export const ADVOCATE_OUTFIT_PRESETS: AdvocateOutfitPreset[] = [
  { id: 'black', name: 'Traditional Black', color: '#15171C', accent: '#262933' },
  { id: 'navy', name: 'Navy Advocate', color: '#172554', accent: '#1E3A8A' },
  { id: 'charcoal', name: 'Charcoal Slate', color: '#333842', accent: '#474E5C' },
  { id: 'brown', name: 'Dark Brown', color: '#3E251A', accent: '#543324' },
  { id: 'burgundy', name: 'Deep Burgundy', color: '#451119', accent: '#611924' },
];

export const DEFAULT_PLAYER_CUSTOMIZATION: LawyerCustomizationConfig = {
  slot: 'player',
  outfit_color: '#15171C',
  outfit_name: 'Traditional Black',
  hair_color: '#2A1810',
  has_custom_face: false,
  skin_tone: '#eac096',
  face_geometry: null,
  consent_given: false,
  texture_blob_url: null,
};

export const DEFAULT_AI_CUSTOMIZATION: LawyerCustomizationConfig = {
  slot: 'ai',
  outfit_color: '#451119',
  outfit_name: 'Deep Burgundy',
  hair_color: '#1A1A1A',
  has_custom_face: false,
  skin_tone: '#eac096',
  face_geometry: null,
  consent_given: false,
  texture_blob_url: null,
};

import { create } from 'zustand';
import { 
  DifficultyLevel, LawyerSide, CaseScenario, 
  CourtroomSession, EvidenceItem, VerdictResult,
  CustomCaseInterpretation, CustomEvidenceCreateRequest,
  VerdictReadinessAssessment, LawyerCustomizationConfig,
  DEFAULT_PLAYER_CUSTOMIZATION, DEFAULT_AI_CUSTOMIZATION
} from '../types';
import { AuthUser } from '../services/nyayaAuth';
import { api, FALLBACK_CASES } from '../services/api';
import { soundEffects } from '../components/audio/SoundEffects';
import { courtroomVoiceOutput } from '../services/voiceOutput';
import { courtroomVoiceInput, VoiceLanguage, CourtroomIntent } from '../services/voiceInput';
import { voiceDiagnostics } from '../services/voiceDiagnostics';

export type ScreenType = 
  | 'welcome' 
  | 'character_studio'
  | 'difficulty' 
  | 'case_select' 
  | 'custom_case_prep'
  | 'evidence_briefing' 
  | 'courtroom' 
  | 'verdict'
  | 'admin';

export type CameraViewMode = 'wide' | 'judge' | 'ai_lawyer' | 'player' | 'evidence';

export type ConversationState = 
  | 'LISTENING_TO_USER' 
  | 'USER_SPEAKING' 
  | 'PROCESSING_ARGUMENT' 
  | 'AI_SPEAKING' 
  | 'AI_INTERRUPTING' 
  | 'JUDGE_SPEAKING' 
  | 'VERDICT_CONFIRMATION_REQUIRED'
  | 'TRIAL_FINALIZATION'
  | 'PAUSED' 
  | 'TRIAL_ENDED';

export interface AIProviderStatus {
  provider: string;
  is_live: boolean;
  model: string;
  display_name: string;
}

interface GameState {
  // Navigation & Settings
  currentScreen: ScreenType;
  authUser: AuthUser | null;
  setAuthUser: (user: AuthUser | null) => void;
  playerCustomization: LawyerCustomizationConfig;
  aiCustomization: LawyerCustomizationConfig;
  loadCharacterCustomizations: () => Promise<void>;
  setCharacterCustomization: (slot: 'player' | 'ai', cfg: LawyerCustomizationConfig) => void;
  resetCharacterCustomizationsLocal: () => void;
  difficulty: DifficultyLevel;
  playerSide: LawyerSide;
  selectedCaseId: string;
  cases: CaseScenario[];
  activeCase: CaseScenario | null;
  
  // Audio, Voice & Accessibility
  isMuted: boolean;
  reducedMotion: boolean;
  voiceLang: VoiceLanguage;
  speechVolume: number;
  isListening: boolean;
  liveTranscript: string;
  voiceError: string | null;
  activeSpokenSubtitle: { speaker: string; text: string } | null;

  // Real-Time Voice Conversation Engine State
  conversationState: ConversationState;
  turnId: number;
  isAutoVoiceActive: boolean;
  interruptionCount: number;
  interruptedContext: { speaker: string; text: string } | null;

  // Voice-Triggered Verdict & Confirmation State
  showVerdictConfirmationModal: boolean;
  verdictRequestId: string | null;

  // Adversarial AI Evidence Presentation
  aiPresentedExhibit: EvidenceItem | null;

  // AI Backend Status
  aiStatus: AIProviderStatus | null;

  // Progression & Locks
  unlockedDifficulties: DifficultyLevel[];
  newlyUnlockedDifficulty: DifficultyLevel | null;

  // Evidence Viewer
  focusedEvidence: EvidenceItem | null;

  // Real Indian Judicial Case Search State
  realCaseQuery: string;
  realCaseResults: any[];
  isSearchingRealCases: boolean;
  realSearchError: string | null;
  selectedRealCandidate: any | null;

  // Custom Case Builder State
  customPrompt: string;
  customInterpretation: CustomCaseInterpretation | null;
  customCase: CaseScenario | null;
  isGeneratingCustomCase: boolean;
  generationStep: string;

  // Session & Trial
  session: CourtroomSession | null;
  validActions: string[];
  suggestedStarters: string[];
  currentSpeaker: 'player' | 'ai_lawyer' | 'judge';
  phaseProgressPct: number;
  isLoading: boolean;
  verdictData: VerdictResult | null;

  // 3D Scene Controls & Triggers
  cameraView: CameraViewMode;
  isGavelStriking: boolean;
  activeSpeakerReaction: 'idle' | 'speaking' | 'objecting' | 'gavel' | 'victory' | 'disappointment';
  cameraFixedMode: boolean;

  // Actions
  setScreen: (screen: ScreenType) => void;
  setDifficulty: (diff: DifficultyLevel) => void;
  clearNewlyUnlocked: () => void;
  unlockDifficulty: (diff: DifficultyLevel) => void;
  setPlayerSide: (side: LawyerSide) => void;
  setSelectedCase: (caseId: string) => void;
  setFocusedEvidence: (item: EvidenceItem | null) => void;
  toggleMute: () => void;
  toggleReducedMotion: () => void;
  toggleFixedCamera: () => void;
  setCameraView: (mode: CameraViewMode) => void;
  setVoiceLang: (lang: VoiceLanguage) => void;
  setSpeechVolume: (vol: number) => void;
  setIsListening: (listening: boolean) => void;
  setLiveTranscript: (text: string) => void;
  setVoiceError: (err: string | null) => void;
  setConversationState: (state: ConversationState) => void;

  // Real-time Voice & Interruption Actions
  startContinuousVoiceSession: () => void;
  stopContinuousVoiceSession: () => void;
  toggleContinuousVoice: () => void;
  handleUserBargeIn: () => void;
  submitSpokenThought: (thoughtText: string, isObjection: boolean, objectionKeyword?: string, intent?: CourtroomIntent) => Promise<void>;

  // Voice Verdict Actions
  handleVoiceVerdictRequest: () => Promise<void>;
  cancelVerdictRequest: () => Promise<void>;
  setShowVerdictConfirmationModal: (show: boolean) => void;
  clearAiPresentedExhibit: () => void;

  // Universal Dynamic Evidence & Verdict Readiness State
  verdictReadiness: VerdictReadinessAssessment | null;
  isAssessingVerdict: boolean;
  isPresentingEvidence: boolean;
  presentEvidence: (exhibitId: string, explanation: string) => Promise<void>;
  submitEvidenceToJudge: (exhibitId: string, explanation?: string) => Promise<void>;
  assessVerdictReadiness: () => Promise<VerdictReadinessAssessment | null>;
  confirmFinalVerdict: () => Promise<void>;
  clearVerdictReadiness: () => void;

  // Speech Actions
  speakCourtroomDialogue: (speaker: 'ai_lawyer' | 'judge', text: string, dialogueId: string) => boolean;
  speakLastAiResponse: () => { speaker: string; text: string; id: string } | null;

  // Trial Progression Actions
  loadCases: () => Promise<void>;
  fetchAiStatus: () => Promise<void>;
  startSession: () => Promise<void>;
  submitArgument: (text: string, citedExhibitId?: string, intentType?: string) => Promise<void>;
  submitObjection: (type: any, reason?: string) => Promise<void>;
  requestVerdict: () => Promise<void>;
  replayLastSpeech: (speaker: 'ai_lawyer' | 'judge') => void;
  stopAllSpeech: () => void;
  saveEvidenceNote: (exhibitId: string, note: string, timestamp?: string) => Promise<void>;
  resetToCaseSelect: () => void;

  // Real Case Search Actions
  searchRealCases: (query: string) => Promise<void>;
  simulateAndEnterRealCase: (candidateId: string) => Promise<void>;

  // Custom Case Actions
  setCustomPrompt: (prompt: string) => void;
  interpretCustomCasePrompt: (prompt: string) => Promise<void>;
  generateAllCustomCase: () => Promise<void>;
  uploadCustomEvidence: (file: File) => Promise<void>;
  addManualEvidence: (evidence: CustomEvidenceCreateRequest) => Promise<void>;
  regenerateCustomExhibit: (exhibitId: string, instruction?: string) => Promise<void>;
  startCustomTrial: () => Promise<void>;
}

const getInitialUnlockedDifficulties = (): DifficultyLevel[] => {
  try {
    const saved = localStorage.getItem('nyaya_unlocked_difficulties');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.warn('Failed reading unlocked difficulties', e);
  }
  return ['beginner'];
};

export const useGameStore = create<GameState>((set, get) => {
  // Sync voice output callback with 3D character states, Conversation Controller, and Voice Input filter
  courtroomVoiceOutput.setSpeakerCallback((speaker, text) => {
    const currentState = get().conversationState;

    // Inform voice input recognizer of active speaker context so acoustic echo can be filtered
    courtroomVoiceInput.setSpeakingContext(speaker, text);

    if (speaker === 'ai_lawyer') {
      set({
        cameraView: 'ai_lawyer',
        currentSpeaker: 'ai_lawyer',
        activeSpeakerReaction: 'speaking',
        activeSpokenSubtitle: { speaker: 'Opposing Counsel', text },
        conversationState: 'AI_SPEAKING'
      });
    } else if (speaker === 'judge') {
      set({
        cameraView: 'judge',
        currentSpeaker: 'judge',
        activeSpeakerReaction: 'idle',
        activeSpokenSubtitle: { speaker: 'The Honorable Judge', text },
        conversationState: 'JUDGE_SPEAKING'
      });
    } else {
      // Speech finished naturally: cleanly return floor to the user
      const nextConvState = (currentState === 'TRIAL_ENDED') 
        ? 'TRIAL_ENDED' 
        : (currentState === 'VERDICT_CONFIRMATION_REQUIRED')
          ? 'VERDICT_CONFIRMATION_REQUIRED'
          : (currentState === 'TRIAL_FINALIZATION')
            ? 'TRIAL_FINALIZATION'
            : 'LISTENING_TO_USER';

      set({
        cameraView: currentState === 'VERDICT_CONFIRMATION_REQUIRED' ? 'judge' : 'wide',
        currentSpeaker: 'player',
        activeSpeakerReaction: 'idle',
        activeSpokenSubtitle: null,
        conversationState: nextConvState
      });
    }
  });

  return {
    currentScreen: 'welcome',
    authUser: null,
    setAuthUser: (user) => set({ authUser: user }),
    playerCustomization: { ...DEFAULT_PLAYER_CUSTOMIZATION },
    aiCustomization: { ...DEFAULT_AI_CUSTOMIZATION },
    setCharacterCustomization: (slot, cfg) => {
      if (slot === 'player') {
        const prevUrl = get().playerCustomization.texture_blob_url;
        if (prevUrl && prevUrl !== cfg.texture_blob_url) {
          try { URL.revokeObjectURL(prevUrl); } catch {}
        }
        set({ playerCustomization: cfg });
      } else {
        const prevUrl = get().aiCustomization.texture_blob_url;
        if (prevUrl && prevUrl !== cfg.texture_blob_url) {
          try { URL.revokeObjectURL(prevUrl); } catch {}
        }
        set({ aiCustomization: cfg });
      }
    },
    resetCharacterCustomizationsLocal: () => {
      const pUrl = get().playerCustomization.texture_blob_url;
      const aUrl = get().aiCustomization.texture_blob_url;
      if (pUrl) try { URL.revokeObjectURL(pUrl); } catch {}
      if (aUrl) try { URL.revokeObjectURL(aUrl); } catch {}
      set({
        playerCustomization: { ...DEFAULT_PLAYER_CUSTOMIZATION },
        aiCustomization: { ...DEFAULT_AI_CUSTOMIZATION },
      });
    },
    loadCharacterCustomizations: async () => {
      try {
        const data = await api.getMyCharacterCustomizations();
        const playerBlob = data.player?.has_custom_face
          ? await api.fetchCharacterTextureBlobUrl('player')
          : null;
        const aiBlob = data.ai?.has_custom_face
          ? await api.fetchCharacterTextureBlobUrl('ai')
          : null;
        get().setCharacterCustomization('player', {
          ...DEFAULT_PLAYER_CUSTOMIZATION,
          ...data.player,
          texture_blob_url: playerBlob,
        });
        get().setCharacterCustomization('ai', {
          ...DEFAULT_AI_CUSTOMIZATION,
          ...data.ai,
          texture_blob_url: aiBlob,
        });
      } catch (err) {
        console.warn('Could not load saved character customizations:', err);
      }
    },
    difficulty: 'beginner',
    playerSide: 'defense',
    selectedCaseId: 'case_trophy',
    cases: FALLBACK_CASES,
    activeCase: FALLBACK_CASES[0],
    
    isMuted: false,
    reducedMotion: false,
    voiceLang: 'en-IN',
    speechVolume: 0.9,
    isListening: false,
    liveTranscript: '',
    voiceError: null,
    activeSpokenSubtitle: null,

    conversationState: 'LISTENING_TO_USER',
    turnId: 0,
    isAutoVoiceActive: true,
    interruptionCount: 0,
    interruptedContext: null,

    showVerdictConfirmationModal: false,
    verdictRequestId: null,
    aiPresentedExhibit: null,

    aiStatus: null,
    unlockedDifficulties: getInitialUnlockedDifficulties(),
    newlyUnlockedDifficulty: null,
    focusedEvidence: null,

    realCaseQuery: '',
    realCaseResults: [],
    isSearchingRealCases: false,
    realSearchError: null,
    selectedRealCandidate: null,

    customPrompt: '',
    customInterpretation: null,
    customCase: null,
    isGeneratingCustomCase: false,
    generationStep: '',

    session: null,
    validActions: ['submit_argument', 'present_evidence', 'give_verdict'],
    suggestedStarters: [],
    currentSpeaker: 'player',
    phaseProgressPct: 0,
    isLoading: false,
    verdictData: null,
    verdictReadiness: null,
    isAssessingVerdict: false,
    isPresentingEvidence: false,

    cameraView: 'wide',
    isGavelStriking: false,
    activeSpeakerReaction: 'idle',
    cameraFixedMode: false,

    setScreen: (screen) => {
      soundEffects.playClick();
      set({ currentScreen: screen });
    },

    setDifficulty: (diff) => {
      if (!get().unlockedDifficulties.includes(diff)) {
        console.warn(`Difficulty ${diff} is locked. Win earlier cases to unlock.`);
        return;
      }
      soundEffects.playClick();
      set({ difficulty: diff });
    },

    clearNewlyUnlocked: () => set({ newlyUnlockedDifficulty: null }),

    unlockDifficulty: (diff) => {
      const current = get().unlockedDifficulties;
      if (!current.includes(diff)) {
        const next = [...current, diff];
        localStorage.setItem('nyaya_unlocked_difficulties', JSON.stringify(next));
        set({ unlockedDifficulties: next, newlyUnlockedDifficulty: diff });
      }
    },

    setPlayerSide: (side) => {
      soundEffects.playClick();
      set({ playerSide: side });
    },

    setSelectedCase: (caseId) => {
      soundEffects.playClick();
      const found = get().cases.find(c => c.id === caseId) || get().cases[0];
      set({ selectedCaseId: caseId, activeCase: found });
    },

    setFocusedEvidence: (item) => {
      soundEffects.playClick();
      set({ focusedEvidence: item });
    },

    setVoiceLang: (lang) => {
      soundEffects.playClick();
      set({ voiceLang: lang });
      courtroomVoiceInput.setLanguage(lang);
    },

    setSpeechVolume: (vol) => {
      courtroomVoiceOutput.setVolume(vol);
      set({ speechVolume: vol });
    },

    setIsListening: (listening) => set({ isListening: listening }),
    setLiveTranscript: (text) => set({ liveTranscript: text }),
    setVoiceError: (err) => set({ voiceError: err }),
    setConversationState: (state) => set({ conversationState: state }),

    toggleMute: () => {
      const nextMuted = !get().isMuted;
      soundEffects.setMuted(nextMuted);
      courtroomVoiceOutput.setMuted(nextMuted);
      set({ isMuted: nextMuted });
    },

    toggleReducedMotion: () => set((state) => ({ reducedMotion: !state.reducedMotion })),
    toggleFixedCamera: () => set((state) => ({ cameraFixedMode: !state.cameraFixedMode })),
    setCameraView: (mode) => set({ cameraView: mode }),

    // Real-Time Interruption & Barge-In Handler
    handleUserBargeIn: () => {
      const interrupted = courtroomVoiceInput.getLastInterruptedContext();
      courtroomVoiceOutput.interrupt();
      courtroomVoiceInput.setSpeakingContext(null, '');
      soundEffects.playObjectionStinger();
      const nextTurn = get().turnId + 1;
      
      set({
        conversationState: 'AI_INTERRUPTING',
        interruptedContext: interrupted,
        turnId: nextTurn,
        cameraView: 'player',
        activeSpeakerReaction: 'speaking',
        interruptionCount: get().interruptionCount + 1,
        activeSpokenSubtitle: null,
      });

      // Quick visual feedback flash before capturing full user argument
      setTimeout(() => {
        if (get().conversationState === 'AI_INTERRUPTING') {
          set({ conversationState: 'USER_SPEAKING' });
        }
      }, 350);
    },

    // Continuous Hands-Free Voice Controller
    startContinuousVoiceSession: () => {
      set({ isAutoVoiceActive: true, voiceError: null });
      courtroomVoiceInput.setLanguage(get().voiceLang);

      courtroomVoiceInput.startListening({
        onListeningStateChange: (listening) => {
          set({ isListening: listening });
        },
        onUserSpeechStarted: () => {
          const state = get().conversationState;
          if (state === 'AI_SPEAKING' || state === 'JUDGE_SPEAKING') {
            // User interrupted the AI or Judge!
            get().handleUserBargeIn();
          } else if (state === 'LISTENING_TO_USER') {
            set({ conversationState: 'USER_SPEAKING', cameraView: 'player' });
          }
        },
        onInterimTranscript: (text) => {
          set({ liveTranscript: text });
          if (get().conversationState === 'LISTENING_TO_USER') {
            set({ conversationState: 'USER_SPEAKING', cameraView: 'player' });
          }
        },
        onThoughtComplete: (thoughtText, isObjection, keyword, intent) => {
          get().submitSpokenThought(thoughtText, isObjection, keyword, intent);
        },
        onError: (err) => {
          set({ voiceError: err });
        }
      });
    },

    stopContinuousVoiceSession: () => {
      set({ isAutoVoiceActive: false });
      courtroomVoiceInput.stopListening();
    },

    toggleContinuousVoice: () => {
      const active = get().isAutoVoiceActive;
      if (active) {
        get().stopContinuousVoiceSession();
        set({ conversationState: 'PAUSED' });
      } else {
        set({ conversationState: 'LISTENING_TO_USER' });
        get().startContinuousVoiceSession();
      }
    },

    // Automatically commits when continuous speech detector senses silence / end of thought
    submitSpokenThought: async (thoughtText: string, isObjection: boolean, objectionKeyword?: string, intent?: CourtroomIntent) => {
      const { session, isLoading, conversationState } = get();
      if (!session || isLoading || conversationState === 'TRIAL_ENDED' || conversationState === 'TRIAL_FINALIZATION') return;

      const effectiveIntent = intent || courtroomVoiceInput.classifyCourtroomIntent(thoughtText, conversationState);

      // 1. In VERDICT_CONFIRMATION_REQUIRED, handle confirm vs cancel
      if (conversationState === 'VERDICT_CONFIRMATION_REQUIRED') {
        const confirmCheck = courtroomVoiceInput.classifyCourtroomIntent(thoughtText, 'VERDICT_CONFIRMATION_REQUIRED');
        if (confirmCheck.type === 'VERDICT_CONFIRM') {
          await get().confirmFinalVerdict();
          return;
        } else if (confirmCheck.type === 'VERDICT_CANCEL') {
          await get().cancelVerdictRequest();
          return;
        }
        return;
      }

      // 2. Verdict Request Detection
      if (effectiveIntent.type === 'VERDICT_REQUEST') {
        await get().handleVoiceVerdictRequest();
        return;
      }

      // 3. Evidence Request Detection (Adversarial evidence presentation)
      if (effectiveIntent.type === 'EVIDENCE_REQUEST') {
        await get().submitArgument(thoughtText, effectiveIntent.exhibitId, 'evidence_request');
        return;
      }

      // 4. Courtroom Objection
      if (effectiveIntent.type === 'COURTROOM_OBJECTION' || isObjection) {
        await get().submitObjection(effectiveIntent.objectionType || 'contradicts_evidence', thoughtText);
        return;
      }

      // 5. General Courtroom Argument
      await get().submitArgument(thoughtText);
    },

    loadCases: async () => {
      try {
        const data = await api.getCases();
        const currentSelectedId = get().selectedCaseId;
        const currentActive = get().activeCase;
        const found = data.find(c => c.id === currentSelectedId) || (
          currentActive && (currentActive.id.startsWith('custom_') || currentActive.id.startsWith('sim_'))
            ? currentActive
            : data[0]
        );
        set({ cases: data, activeCase: found });
      } catch (e) {
        console.warn('Using fallback cases', e);
      }
    },

    fetchAiStatus: async () => {
      try {
        const status = await api.getAiStatus();
        set({ aiStatus: status });
      } catch (e) {
        console.warn('Could not fetch AI status', e);
      }
    },

    startSession: async () => {
      const active = get().activeCase;
      const targetCaseId = active?.id || get().selectedCaseId;
      const playerSide = get().playerSide;
      const difficulty = get().difficulty;

      courtroomVoiceOutput.unlockAudio(); // Unlock browser audio synchronously on user gesture
      courtroomVoiceOutput.resetSpokenDialogueIds(); // Clean slate for new trial session
      set({ isLoading: true });
      try {
        const resp = await api.createSession(targetCaseId, playerSide, difficulty);
        voiceDiagnostics.setTrialId(resp.session.session_id);
        soundEffects.playGavelStrike();
        courtroomVoiceInput.clearBuffer();

        // Sync activeCase and its evidence with the session evidence registry
        let currentCase = active;
        if (!currentCase || currentCase.id !== resp.session.case_id) {
          currentCase = get().cases.find(c => c.id === resp.session.case_id) || null;
        }
        if (resp.session.evidence_registry && Object.keys(resp.session.evidence_registry).length > 0) {
          const regExhibits = Object.values(resp.session.evidence_registry);
          if (currentCase) {
            currentCase = { ...currentCase, evidence: regExhibits };
          }
        }

        set({
          activeCase: currentCase,
          session: resp.session,
          validActions: resp.valid_actions,
          suggestedStarters: resp.suggested_starters,
          currentSpeaker: resp.current_speaker as any,
          phaseProgressPct: resp.phase_progress_pct,
          currentScreen: 'courtroom',
          cameraView: 'judge',
          activeSpeakerReaction: 'idle',
          isLoading: false,
          conversationState: 'JUDGE_SPEAKING'
        });

        // The Judge opens court and speaks introductory statement via single reliable entry point
        const introEntry = resp.session.dialogue_history[0];
        if (introEntry && (introEntry.speaker === 'judge' || introEntry.speaker === 'ai_lawyer')) {
          courtroomVoiceInput.setSpeakingContext(introEntry.speaker, introEntry.text);
          courtroomVoiceOutput.speakCourtroomDialogue(
            introEntry.speaker,
            introEntry.text,
            introEntry.id || 'judge_intro',
            {
              onEnd: () => {
                courtroomVoiceInput.setSpeakingContext(null, '');
                set({ conversationState: 'LISTENING_TO_USER' });
                get().startContinuousVoiceSession();
              }
            }
          );
        } else {
          courtroomVoiceInput.setSpeakingContext(null, '');
          set({ conversationState: 'LISTENING_TO_USER' });
          get().startContinuousVoiceSession();
        }
      } catch (e) {
        console.error('Failed to start session', e);
        courtroomVoiceInput.setSpeakingContext(null, '');
        set({ isLoading: false });
      }
    },

    submitArgument: async (text: string, citedExhibitId?: string, intentType?: string) => {
      const session = get().session;
      if (!session) return;

      const currentTurn = get().turnId;
      const prevHistoryLength = session.dialogue_history.length;
      courtroomVoiceOutput.unlockAudio(); // Unlock audio synchronously
      courtroomVoiceOutput.stop();
      courtroomVoiceInput.clearBuffer();

      const interrupted = get().interruptedContext || courtroomVoiceInput.getLastInterruptedContext();
      const isInterruption = Boolean(interrupted);
      const interruptedSpeaker = interrupted?.speaker;
      const interruptedText = interrupted?.text;

      soundEffects.playClick();
      set({ 
        isLoading: true,
        conversationState: 'PROCESSING_ARGUMENT',
        activeSpeakerReaction: 'speaking', 
        cameraView: 'player', 
        currentSpeaker: 'player',
        liveTranscript: '',
        interruptedContext: null
      });
      courtroomVoiceInput.clearLastInterruptedContext();

      try {
        const resp = await api.submitArgument(
          session.session_id, 
          text, 
          citedExhibitId, 
          `turn_${currentTurn}`,
          isInterruption,
          interruptedSpeaker,
          interruptedText,
          intentType,
          citedExhibitId
        );

        // If turn was interrupted/barged-in while waiting for Gemini, discard stale response
        if (get().turnId !== currentTurn) {
          console.log(`Discarding superseded turn ${currentTurn}, current is ${get().turnId}`);
          return;
        }

        // Handle AI evidence presentation if opposing counsel produced an exhibit
        if (resp.presented_exhibit) {
          const presented = resp.presented_exhibit;
          const currentCase = get().activeCase;
          if (currentCase) {
            const exists = currentCase.evidence.some(e => e.id === presented.id);
            const updatedEvidence = exists
              ? currentCase.evidence.map(e => e.id === presented.id ? { ...e, status: 'accepted' as const, approval_status: 'approved' as const } : e)
              : [...currentCase.evidence, presented];
            set({ 
              activeCase: { ...currentCase, evidence: updatedEvidence },
              aiPresentedExhibit: presented,
              focusedEvidence: presented,
              cameraView: 'evidence'
            });
          }
        }

        // Determine all new AI responses generated during this turn
        const newDialogueEntries = resp.session.dialogue_history.slice(prevHistoryLength);
        const aiEntriesToSpeak = newDialogueEntries.filter(
          d => d.speaker === 'ai_lawyer' || d.speaker === 'judge'
        );

        // Fallback: If slice didn't find entries (e.g. state reset), check recent dialogue
        if (aiEntriesToSpeak.length === 0) {
          const lastAi = resp.session.dialogue_history.slice().reverse().find(
            d => (d.speaker === 'ai_lawyer' || d.speaker === 'judge') && !courtroomVoiceOutput.isDialogueSpoken(d.id)
          );
          if (lastAi) aiEntriesToSpeak.push(lastAi);
        }

        soundEffects.playChime();
        courtroomVoiceInput.clearBuffer();

        set({
          session: resp.session,
          validActions: resp.valid_actions,
          suggestedStarters: resp.suggested_starters,
          phaseProgressPct: resp.phase_progress_pct,
          isLoading: false,
          conversationState: aiEntriesToSpeak[0]?.speaker === 'judge' ? 'JUDGE_SPEAKING' : 'AI_SPEAKING'
        });

        // Queue all new responses in strict chronological order through single reliable entry point
        if (aiEntriesToSpeak.length > 0) {
          // Pre-arm voice input speaking context immediately before dispatching
          courtroomVoiceInput.setSpeakingContext(
            aiEntriesToSpeak[0].speaker as ('ai_lawyer' | 'judge'),
            aiEntriesToSpeak[0].text
          );

          for (let i = 0; i < aiEntriesToSpeak.length; i++) {
            const entry = aiEntriesToSpeak[i];
            courtroomVoiceOutput.speakCourtroomDialogue(
              entry.speaker as ('ai_lawyer' | 'judge'),
              entry.text,
              entry.id
            );
          }
        } else {
          // No AI response: return floor to user immediately
          set({
            conversationState: 'LISTENING_TO_USER',
            cameraView: 'wide',
            activeSpeakerReaction: 'idle'
          });
        }

      } catch (e) {
        console.error('Argument failed', e);
        courtroomVoiceInput.setSpeakingContext(null, '');
        set({ 
          isLoading: false, 
          conversationState: 'LISTENING_TO_USER', 
          cameraView: 'wide', 
          activeSpeakerReaction: 'idle' 
        });
      }
    },
    submitObjection: async (objectionType: any, reason?: string) => {
      const session = get().session;
      if (!session) return;

      courtroomVoiceOutput.unlockAudio(); // Unlock audio synchronously
      courtroomVoiceOutput.stop();
      courtroomVoiceInput.clearBuffer();
      soundEffects.playObjectionStinger();
      set({ 
        isLoading: true, 
        conversationState: 'PROCESSING_ARGUMENT',
        cameraView: 'player', 
        activeSpeakerReaction: 'objecting',
        liveTranscript: ''
      });

      try {
        // Camera cuts to Judge for ruling
        setTimeout(() => {
          soundEffects.playGavelStrike();
          set({ cameraView: 'judge', isGavelStriking: true, activeSpeakerReaction: 'gavel', conversationState: 'JUDGE_SPEAKING' });
        }, 800);

        const resp = await api.submitObjection(session.session_id, objectionType, reason);

        // Find judge ruling
        const judgeRuling = resp.session.dialogue_history
          .slice()
          .reverse()
          .find(d => d.speaker === 'judge');

        courtroomVoiceInput.clearBuffer();

        set({
          session: resp.session,
          validActions: resp.valid_actions,
          suggestedStarters: resp.suggested_starters,
          currentSpeaker: 'judge',
          cameraView: 'judge',
          isGavelStriking: false,
          activeSpeakerReaction: 'idle',
          phaseProgressPct: resp.phase_progress_pct,
          isLoading: false,
          conversationState: 'JUDGE_SPEAKING'
        });

        if (judgeRuling) {
          courtroomVoiceInput.setSpeakingContext('judge', judgeRuling.text);
          courtroomVoiceOutput.speakCourtroomDialogue('judge', judgeRuling.text, judgeRuling.id);
        } else {
          courtroomVoiceInput.setSpeakingContext(null, '');
          set({ conversationState: 'LISTENING_TO_USER' });
        }

      } catch (e) {
        console.error('Objection submission failed', e);
        courtroomVoiceInput.setSpeakingContext(null, '');
        set({ 
          isLoading: false, 
          conversationState: 'LISTENING_TO_USER', 
          cameraView: 'wide', 
          isGavelStriking: false, 
          activeSpeakerReaction: 'idle' 
        });
      }
    },

    presentEvidence: async (exhibitId: string, explanation: string) => {
      const session = get().session;
      if (!session) return;

      const currentTurn = get().turnId;
      const prevHistoryLength = session.dialogue_history.length;
      courtroomVoiceOutput.unlockAudio();
      courtroomVoiceOutput.stop();
      courtroomVoiceInput.clearBuffer();
      soundEffects.playGavelStrike();

      set({
        isLoading: true,
        isPresentingEvidence: true,
        conversationState: 'PROCESSING_ARGUMENT',
        cameraView: 'player',
        currentSpeaker: 'player',
        liveTranscript: ''
      });

      try {
        const resp = await api.presentEvidence(session.session_id, exhibitId, explanation, `turn_${currentTurn}`);

        // Extract newly added dialogue entries
        const newDialogueEntries = resp.session.dialogue_history.slice(prevHistoryLength);
        const aiEntriesToSpeak = newDialogueEntries.filter(
          d => d.speaker === 'ai_lawyer' || d.speaker === 'judge'
        );

        soundEffects.playChime();
        courtroomVoiceInput.clearBuffer();

        // Sync activeCase.evidence with updated session.evidence_registry
        const currentCase = get().activeCase;
        const regDict = resp.session.evidence_registry || {};
        const updatedEvidence = currentCase
          ? currentCase.evidence.map(e => regDict[e.id] || e)
          : Object.values(regDict);

        const focused = get().focusedEvidence;
        const updatedFocused = focused && regDict[focused.id] ? regDict[focused.id] : focused;

        set({
          session: resp.session,
          activeCase: currentCase ? { ...currentCase, evidence: updatedEvidence } : null,
          focusedEvidence: updatedFocused,
          validActions: resp.valid_actions,
          suggestedStarters: resp.suggested_starters,
          phaseProgressPct: resp.phase_progress_pct,
          isLoading: false,
          isPresentingEvidence: false,
          cameraView: 'judge',
          conversationState: aiEntriesToSpeak[0]?.speaker === 'judge' ? 'JUDGE_SPEAKING' : 'AI_SPEAKING'
        });

        // Queue all new responses in strict chronological order through single reliable entry point
        if (aiEntriesToSpeak.length > 0) {
          courtroomVoiceInput.setSpeakingContext(
            aiEntriesToSpeak[0].speaker as ('ai_lawyer' | 'judge'),
            aiEntriesToSpeak[0].text
          );

          for (let i = 0; i < aiEntriesToSpeak.length; i++) {
            const entry = aiEntriesToSpeak[i];
            courtroomVoiceOutput.speakCourtroomDialogue(
              entry.speaker as ('ai_lawyer' | 'judge'),
              entry.text,
              entry.id
            );
          }
        } else {
          set({
            conversationState: 'LISTENING_TO_USER',
            cameraView: 'wide',
            activeSpeakerReaction: 'idle'
          });
        }
      } catch (e) {
        console.error('Present evidence failed', e);
        courtroomVoiceInput.setSpeakingContext(null, '');
        set({
          isLoading: false,
          isPresentingEvidence: false,
          conversationState: 'LISTENING_TO_USER',
          cameraView: 'wide',
          activeSpeakerReaction: 'idle'
        });
      }
    },

    submitEvidenceToJudge: async (exhibitId: string, explanation?: string) => {
      const session = get().session;
      const activeCase = get().activeCase;
      if (!session) return;

      const exhibit = session.evidence_registry?.[exhibitId] || activeCase?.evidence.find(e => e.id === exhibitId);
      if (!exhibit) {
        console.warn(`Exhibit ${exhibitId} not found in session or active case`);
        return;
      }

      const defaultExp = explanation?.trim() || (
        exhibit.critical_fact
          ? `Your Honor, I formally submit ${exhibit.exhibit_label} into the trial record. This evidence proves that ${exhibit.critical_fact.replace(/^this\s+proves\s+that\s+/i, '')}`
          : `Your Honor, I formally submit ${exhibit.exhibit_label} into the trial record as key evidence in support of our case.`
      );

      await get().presentEvidence(exhibitId, defaultExp);
    },

    assessVerdictReadiness: async () => {
      const session = get().session;
      if (!session) return null;

      courtroomVoiceOutput.unlockAudio();
      soundEffects.playClick();
      set({ isAssessingVerdict: true });

      try {
        const assessment = await api.assessVerdictReadiness(session.session_id);
        set({
          verdictReadiness: assessment,
          isAssessingVerdict: false
        });

        if (!assessment.is_ready) {
          // Play Judge guidance statement audibly
          soundEffects.playGavelStrike();
          courtroomVoiceInput.setSpeakingContext('judge', assessment.reason);
          courtroomVoiceOutput.speakCourtroomDialogue(
            'judge',
            assessment.reason,
            `readiness_not_ready_${Date.now()}`
          );
        }

        return assessment;
      } catch (e) {
        console.error('Assess verdict readiness failed', e);
        set({ isAssessingVerdict: false });
        return null;
      }
    },

    handleVoiceVerdictRequest: async () => {
      const session = get().session;
      if (!session) return;

      courtroomVoiceOutput.unlockAudio();
      courtroomVoiceOutput.stop();
      courtroomVoiceInput.clearBuffer();
      soundEffects.playGavelStrike();

      set({
        conversationState: 'VERDICT_CONFIRMATION_REQUIRED',
        showVerdictConfirmationModal: true,
        cameraView: 'judge',
        currentSpeaker: 'judge',
        activeSpeakerReaction: 'gavel'
      });

      try {
        const resp = await api.requestVerdict(session.session_id);
        const requestId = resp.verdict_request_id || `req_${Date.now()}`;
        set({
          verdictRequestId: requestId,
          session: resp.session || get().session
        });

        const judgePrompt = resp.judge_statement || 
          "A request for final verdict has been entered. Counsel, please confirm if you wish to conclude arguments and receive judgment.";

        courtroomVoiceInput.setSpeakingContext('judge', judgePrompt);
        courtroomVoiceOutput.speakCourtroomDialogue('judge', judgePrompt, `verdict_prompt_${requestId}`, {
          onEnd: () => {
            courtroomVoiceInput.setSpeakingContext(null, '');
            if (get().isAutoVoiceActive) {
              get().startContinuousVoiceSession();
            }
          }
        });
      } catch (e) {
        console.error('Request verdict failed', e);
      }
    },

    cancelVerdictRequest: async () => {
      const session = get().session;
      if (!session) return;

      courtroomVoiceOutput.unlockAudio();
      courtroomVoiceOutput.stop();
      courtroomVoiceInput.clearBuffer();
      soundEffects.playClick();

      set({
        showVerdictConfirmationModal: false,
        verdictRequestId: null,
        conversationState: 'JUDGE_SPEAKING',
        cameraView: 'judge'
      });

      try {
        const resp = await api.cancelVerdictRequest(session.session_id);
        const judgeStatement = resp.judge_statement || "Verdict request cancelled. Counsel may continue trial arguments.";
        
        courtroomVoiceInput.setSpeakingContext('judge', judgeStatement);
        courtroomVoiceOutput.speakCourtroomDialogue('judge', judgeStatement, `verdict_cancel_${Date.now()}`, {
          onEnd: () => {
            courtroomVoiceInput.setSpeakingContext(null, '');
            set({
              conversationState: 'LISTENING_TO_USER',
              cameraView: 'wide',
              activeSpeakerReaction: 'idle'
            });
            if (get().isAutoVoiceActive) {
              get().startContinuousVoiceSession();
            }
          }
        });
      } catch (e) {
        console.error('Cancel verdict failed', e);
        set({
          conversationState: 'LISTENING_TO_USER',
          cameraView: 'wide',
          activeSpeakerReaction: 'idle'
        });
      }
    },

    setShowVerdictConfirmationModal: (show: boolean) => set({ showVerdictConfirmationModal: show }),
    clearAiPresentedExhibit: () => set({ aiPresentedExhibit: null }),

    confirmFinalVerdict: async () => {
      const session = get().session;
      if (!session) return;

      const verdictReqId = get().verdictRequestId;
      courtroomVoiceOutput.unlockAudio();
      get().stopContinuousVoiceSession();
      courtroomVoiceOutput.stop();
      soundEffects.playGavelStrike();
      set({
        showVerdictConfirmationModal: false,
        isLoading: true,
        conversationState: 'TRIAL_FINALIZATION',
        cameraView: 'judge',
        isGavelStriking: true,
        activeSpeakerReaction: 'gavel',
        verdictReadiness: null
      });

      try {
        const verdict = await api.confirmVerdict(session.session_id, verdictReqId || undefined);

        setTimeout(() => {
          soundEffects.playGavelStrike();
        }, 800);

        setTimeout(() => {
          let newlyUnlocked: DifficultyLevel | null = null;
          const currentDiff = get().difficulty;
          const unlocked = [...get().unlockedDifficulties];

          if (verdict.winning_side === 'player') {
            soundEffects.playVictory();
            set({ activeSpeakerReaction: 'victory' });

            if (currentDiff === 'beginner' && !unlocked.includes('intermediate')) {
              unlocked.push('intermediate');
              newlyUnlocked = 'intermediate';
            } else if (currentDiff === 'intermediate' && !unlocked.includes('expert')) {
              unlocked.push('expert');
              newlyUnlocked = 'expert';
            }

            if (newlyUnlocked) {
              localStorage.setItem('nyaya_unlocked_difficulties', JSON.stringify(unlocked));
            }
          } else {
            set({ activeSpeakerReaction: 'disappointment' });
          }

          set({
            verdictData: verdict,
            currentScreen: 'verdict',
            isLoading: false,
            isGavelStriking: false,
            conversationState: 'TRIAL_ENDED',
            unlockedDifficulties: unlocked,
            newlyUnlockedDifficulty: newlyUnlocked,
            verdictRequestId: null
          });

          // Judge speaks decree
          const verdictText = `${verdict.ruling_summary}. ${verdict.explanation}`;
          courtroomVoiceInput.setSpeakingContext('judge', verdictText);
          courtroomVoiceOutput.speakCourtroomDialogue('judge', verdictText, `verdict_${session.session_id}`);
        }, 1800);
      } catch (e) {
        console.error('Confirm final verdict failed', e);
        set({ isLoading: false, isGavelStriking: false, conversationState: 'LISTENING_TO_USER' });
      }
    },

    clearVerdictReadiness: () => {
      set({ verdictReadiness: null });
    },

    requestVerdict: async () => {
      await get().handleVoiceVerdictRequest();
    },

    speakCourtroomDialogue: (speaker: 'ai_lawyer' | 'judge', text: string, dialogueId: string) => {
      return courtroomVoiceOutput.speakCourtroomDialogue(speaker, text, dialogueId);
    },

    speakLastAiResponse: () => {
      const history = get().session?.dialogue_history || [];
      const lastAi = history.slice().reverse().find(d => d.speaker === 'ai_lawyer' || d.speaker === 'judge');
      if (lastAi) {
        courtroomVoiceOutput.unlockAudio();
        courtroomVoiceOutput.speakCourtroomDialogue(
          lastAi.speaker as ('ai_lawyer' | 'judge'),
          lastAi.text,
          `manual_test_${Date.now()}_${lastAi.id}`,
          { force: true }
        );
        return {
          speaker: lastAi.speaker === 'judge' ? 'The Honorable Judge' : 'Opposing Counsel',
          text: lastAi.text,
          id: lastAi.id
        };
      }
      return null;
    },

    replayLastSpeech: (speaker) => {
      const history = get().session?.dialogue_history || [];
      const entry = history.slice().reverse().find(d => d.speaker === speaker);
      if (entry) {
        courtroomVoiceOutput.unlockAudio();
        courtroomVoiceOutput.speakCourtroomDialogue(
          speaker,
          entry.text,
          `replay_${Date.now()}_${entry.id}`,
          { force: true }
        );
      }
    },

    stopAllSpeech: () => {
      courtroomVoiceOutput.stop();
      courtroomVoiceInput.setSpeakingContext(null, '');
    },

    saveEvidenceNote: async (exhibitId: string, note: string, timestamp?: string) => {
      const session = get().session;
      if (session) {
        await api.saveNote(session.session_id, exhibitId, note, timestamp);
        const updatedNotes = { ...session.evidence_notes };
        if (!updatedNotes[exhibitId]) updatedNotes[exhibitId] = [];
        updatedNotes[exhibitId].push(note);
        set({ session: { ...session, evidence_notes: updatedNotes } });
      }
    },

    resetToCaseSelect: () => {
      get().stopContinuousVoiceSession();
      courtroomVoiceOutput.stop();
      soundEffects.playClick();
      set({
        currentScreen: 'case_select',
        session: null,
        verdictData: null,
        cameraView: 'wide',
        activeSpeakerReaction: 'idle',
        conversationState: 'LISTENING_TO_USER'
      });
    },

    // --- REAL CASE SEARCH ACTIONS ---
    searchRealCases: async (query: string) => {
      soundEffects.playClick();
      set({ 
        isSearchingRealCases: true, 
        realSearchError: null, 
        realCaseQuery: query 
      });

      try {
        const resp = await api.searchRealCases(query);
        const cases = resp.cases || [];
        set({
          realCaseResults: cases,
          isSearchingRealCases: false,
          realSearchError: (cases.length > 0) ? null : (resp.message || 'No authentic court judgments matching this query were found in Indian judicial repositories.')
        });
        if (cases.length > 0) {
          soundEffects.playChime();
        }
      } catch (err: any) {
        if (err.name === 'AbortError') {
          // Superseded by newer search; avoid updating UI with cancellation error
          return;
        }
        set({
          realCaseResults: [],
          isSearchingRealCases: false,
          realSearchError: err.message || 'Live judicial search error. Please retry.'
        });
      }
    },

    simulateAndEnterRealCase: async (candidateId: string) => {
      soundEffects.playClick();
      set({ isLoading: true });

      try {
        const sim = await api.simulateRealCase(candidateId, get().playerSide, get().difficulty);
        set({
          activeCase: sim.case,
          selectedCaseId: sim.case.id,
          selectedRealCandidate: sim.candidate,
          isLoading: false,
          currentScreen: 'evidence_briefing'
        });
        soundEffects.playChime();
      } catch (err: any) {
        console.error('Failed to simulate real case:', err);
        set({ isLoading: false });
        alert(err.message || 'Failed to simulate real case.');
      }
    },

    // --- CUSTOM CASE ACTIONS ---
    setCustomPrompt: (prompt) => set({ customPrompt: prompt }),

    interpretCustomCasePrompt: async (prompt: string) => {
      if (get().isGeneratingCustomCase) {
        return; // Guard against rapid duplicate clicks
      }
      soundEffects.playClick();
      set({ 
        isGeneratingCustomCase: true, 
        generationStep: 'Conducting live legal research & statutory grounding...',
        customPrompt: prompt 
      });

      try {
        const interpretation = await api.interpretCustomCase(prompt, get().playerSide);
        set({
          customInterpretation: interpretation,
          isGeneratingCustomCase: false,
          currentScreen: 'custom_case_prep'
        });
      } catch (e) {
        console.error('Failed to interpret custom case', e);
        set({ isGeneratingCustomCase: false });
        throw e;
      }
    },

    generateAllCustomCase: async () => {
      if (get().isGeneratingCustomCase) {
        return; // Guard against rapid duplicate clicks
      }
      const { customPrompt, customInterpretation, playerSide, difficulty } = get();
      soundEffects.playClick();
      set({ 
        isGeneratingCustomCase: true, 
        generationStep: 'Generating canonical case file, visual CCTV scenes, and witness depositions...' 
      });

      try {
        const generated = await api.generateAllCustomCase(
          customPrompt || customInterpretation?.summary || 'Fictional legal dispute',
          playerSide,
          difficulty,
          customInterpretation
        );

        set({
          customCase: generated,
          activeCase: generated,
          selectedCaseId: generated.id,
          isGeneratingCustomCase: false
        });
        soundEffects.playChime();
      } catch (e) {
        console.error('Failed to generate full custom case', e);
        set({ isGeneratingCustomCase: false });
      }
    },

    uploadCustomEvidence: async (file: File) => {
      const custom = get().customCase;
      if (!custom) return;

      set({ isGeneratingCustomCase: true, generationStep: `Uploading and analyzing ${file.name}...` });
      try {
        const resp = await api.uploadEvidenceFile(custom.id, file);
        set({
          customCase: resp.case,
          activeCase: resp.case,
          isGeneratingCustomCase: false
        });
        soundEffects.playChime();
      } catch (e) {
        console.error('Failed to upload evidence file', e);
        set({ isGeneratingCustomCase: false });
      }
    },

    addManualEvidence: async (evidenceData: CustomEvidenceCreateRequest) => {
      const custom = get().customCase;
      if (!custom) return;

      set({ isGeneratingCustomCase: true, generationStep: 'Entering exhibit into court record...' });
      try {
        const updated = await api.addCustomEvidence(custom.id, evidenceData);
        set({
          customCase: updated,
          activeCase: updated,
          isGeneratingCustomCase: false
        });
        soundEffects.playChime();
      } catch (e) {
        console.error('Failed to add evidence', e);
        set({ isGeneratingCustomCase: false });
      }
    },

    regenerateCustomExhibit: async (exhibitId: string, instruction?: string) => {
      const custom = get().customCase;
      if (!custom) return;

      set({ isGeneratingCustomCase: true, generationStep: `Regenerating ${exhibitId}...` });
      try {
        const updated = await api.regenerateExhibit(custom.id, exhibitId, instruction);
        set({
          customCase: updated,
          activeCase: updated,
          isGeneratingCustomCase: false
        });
        soundEffects.playChime();
      } catch (e) {
        console.error('Failed to regenerate exhibit', e);
        set({ isGeneratingCustomCase: false });
      }
    },

    startCustomTrial: async () => {
      const active = get().activeCase;
      if (!active) return;

      courtroomVoiceOutput.unlockAudio(); // Unlock audio synchronously
      courtroomVoiceOutput.resetSpokenDialogueIds(); // Clean slate
      soundEffects.playGavelStrike();
      set({ isLoading: true });

      try {
        const resp = await api.startCustomTrial(active.id, get().playerSide, get().difficulty);
        voiceDiagnostics.setTrialId(resp.session.session_id);
        set({
          session: resp.session,
          validActions: resp.valid_actions,
          suggestedStarters: resp.suggested_starters,
          currentSpeaker: resp.current_speaker as any,
          phaseProgressPct: resp.phase_progress_pct,
          currentScreen: 'courtroom',
          cameraView: 'judge',
          activeSpeakerReaction: 'idle',
          isLoading: false,
          conversationState: 'JUDGE_SPEAKING'
        });

        const introEntry = resp.session.dialogue_history[0];
        if (introEntry && (introEntry.speaker === 'judge' || introEntry.speaker === 'ai_lawyer')) {
          courtroomVoiceInput.setSpeakingContext(introEntry.speaker, introEntry.text);
          courtroomVoiceOutput.speakCourtroomDialogue(
            introEntry.speaker,
            introEntry.text,
            introEntry.id || 'judge_intro',
            {
              onEnd: () => {
                courtroomVoiceInput.setSpeakingContext(null, '');
                set({ conversationState: 'LISTENING_TO_USER' });
                get().startContinuousVoiceSession();
              }
            }
          );
        } else {
          courtroomVoiceInput.setSpeakingContext(null, '');
          set({ conversationState: 'LISTENING_TO_USER' });
          get().startContinuousVoiceSession();
        }
      } catch (e) {
        console.error('Failed to launch custom trial', e);
        set({ isLoading: false });
      }
    }
  };
});

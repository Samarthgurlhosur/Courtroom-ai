// Real-Time Continuous Voice Recognition Engine for NYAYA AI Courtroom
// Features: Continuous listening, Voice Activity Detection (VAD), silence segmentation,
// hardware acoustic echo cancellation (AEC), self-echo filtering, and robust barge-in detection.

export type VoiceLanguage = 'en-IN' | 'hi-IN';

export type CourtroomIntentType = 
  | 'VERDICT_CONFIRM'
  | 'VERDICT_CANCEL'
  | 'VERDICT_REQUEST'
  | 'EVIDENCE_REQUEST'
  | 'COURTROOM_OBJECTION'
  | 'GENERAL_ARGUMENT';

export interface CourtroomIntent {
  type: CourtroomIntentType;
  confidence: number;
  rawText: string;
  matchedPattern?: string;
  exhibitId?: string;
  objectionType?: 'irrelevant' | 'contradicts_evidence' | 'unsupported_claim' | 'leading_question';
}

export interface ContinuousVoiceCallbacks {
  onInterimTranscript?: (text: string) => void;
  onFinalTranscript?: (text: string, isObjection: boolean, objectionKeyword?: string, intent?: CourtroomIntent) => void;
  onThoughtComplete?: (text: string, isObjection: boolean, objectionKeyword?: string, intent?: CourtroomIntent) => void;
  onUserSpeechStarted?: () => void;
  onListeningStateChange?: (isListening: boolean) => void;
  onError?: (errorMessage: string) => void;
}

class CourtroomVoiceInputEngine {
  private recognition: any = null;
  private isListening: boolean = false;
  private shouldBeListening: boolean = false;
  private language: VoiceLanguage = 'en-IN';
  private callbacks: ContinuousVoiceCallbacks = {};
  private finalTranscriptBuffer: string = '';
  private currentInterim: string = '';
  private isSupported: boolean = false;

  // Audio Stream for Hardware/DSP Acoustic Echo Cancellation
  private audioStream: MediaStream | null = null;

  // Silence segmentation parameters
  private silenceTimer: any = null;
  private readonly SILENCE_THRESHOLD_MS: number = 1500;
  private isUserSpeaking: boolean = false;

  // Active AI/Judge Playback Context (for Acoustic Echo & Bleed Filtering)
  private activeSpeaker: 'ai_lawyer' | 'judge' | null = null;
  private activeSpeakingText: string = '';
  private speechStartTime: number = 0;
  private lastInterruptedContext: { speaker: string; text: string } | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      const SpeechRecognition = 
        (window as any).SpeechRecognition || 
        (window as any).webkitSpeechRecognition;

      if (SpeechRecognition) {
        this.isSupported = true;
        this.createRecognitionInstance(SpeechRecognition);
      }
    }
  }

  private createRecognitionInstance(SpeechRecognitionClass: any) {
    this.recognition = new SpeechRecognitionClass();
    this.recognition.continuous = true;
    this.recognition.interimResults = true;
    this.recognition.maxAlternatives = 1;
    this.recognition.lang = this.language;

    this.setupHandlers();
  }

  private setupHandlers() {
    if (!this.recognition) return;

    this.recognition.onstart = () => {
      this.isListening = true;
      if (this.callbacks.onListeningStateChange) {
        this.callbacks.onListeningStateChange(true);
      }
    };

    this.recognition.onresult = (event: any) => {
      let interim = '';
      let finalChunk = '';

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalChunk += transcript + ' ';
        } else {
          interim += transcript;
        }
      }

      if (finalChunk) {
        this.finalTranscriptBuffer += finalChunk;
      }
      this.currentInterim = interim;

      const liveText = (this.finalTranscriptBuffer + interim).trim();
      if (!liveText) return;

      // =========================================================================
      // SCENARIO 1: AI OR JUDGE IS CURRENTLY SPEAKING (PLAYBACK ACTIVE)
      // Must differentiate between:
      //  A) Speaker Acoustic Bleed / Echo of the AI's own voice (IGNORE)
      //  B) Ambient room noise / breath / click (IGNORE)
      //  C) Genuine intentional user barge-in (INTERRUPT)
      // =========================================================================
      if (this.activeSpeaker) {
        if (this.isEchoOrNoise(liveText)) {
          // Acoustic echo from speakers or minor ambient noise detected.
          // Discard from buffer so it does not leak into subsequent user turns.
          this.finalTranscriptBuffer = '';
          this.currentInterim = '';
          return;
        }

        // Genuine user barge-in detected!
        if (!this.isUserSpeaking) {
          this.isUserSpeaking = true;
          this.lastInterruptedContext = {
            speaker: this.activeSpeaker,
            text: this.activeSpeakingText
          };
          if (this.callbacks.onUserSpeechStarted) {
            this.callbacks.onUserSpeechStarted();
          }
        }

        if (this.callbacks.onInterimTranscript) {
          this.callbacks.onInterimTranscript(liveText);
        }

        this.resetSilenceTimer(liveText);
        return;
      }

      // =========================================================================
      // SCENARIO 2: NORMAL USER TURN (LISTENING_TO_USER)
      // =========================================================================
      // Require at least two meaningful alphanumeric characters to register speech start
      const hasMeaningfulSpeech = /[a-zA-Z0-9\u0900-\u097F]{2,}/.test(liveText);

      if (hasMeaningfulSpeech && !this.isUserSpeaking) {
        this.isUserSpeaking = true;
        if (this.callbacks.onUserSpeechStarted) {
          this.callbacks.onUserSpeechStarted();
        }
      }

      if (this.callbacks.onInterimTranscript) {
        this.callbacks.onInterimTranscript(liveText);
      }

      this.resetSilenceTimer(liveText);
    };

    this.recognition.onerror = (event: any) => {
      // Ignore common benign abort errors when restarting or switching
      if (event.error === 'aborted' || event.error === 'no-speech') {
        return;
      }

      console.warn('Speech recognition event error:', event.error);
      let userFriendlyMsg = 'Speech recognition error.';

      if (event.error === 'not-allowed') {
        userFriendlyMsg = 'Microphone permission denied. Please allow microphone access.';
        this.shouldBeListening = false;
      } else if (event.error === 'network') {
        userFriendlyMsg = 'Network error during voice transcription.';
      }

      if (this.callbacks.onError) {
        this.callbacks.onError(userFriendlyMsg);
      }
      this.isListening = false;
      if (this.callbacks.onListeningStateChange) {
        this.callbacks.onListeningStateChange(false);
      }
    };

    this.recognition.onend = () => {
      this.isListening = false;
      if (this.callbacks.onListeningStateChange) {
        this.callbacks.onListeningStateChange(false);
      }

      // Auto-restart if we are in continuous listening mode
      if (this.shouldBeListening) {
        setTimeout(() => {
          if (this.shouldBeListening) {
            this.restartSafe();
          }
        }, 150);
      }
    };
  }

  /**
   * Evaluates whether recognized text during AI playback is speaker acoustic echo
   * or negligible ambient background noise.
   */
  public isEchoOrNoise(recognizedText: string): boolean {
    if (!this.activeSpeaker || !this.activeSpeakingText) {
      return false;
    }

    const cleanInput = recognizedText.toLowerCase().replace(/[^\w\s\u0900-\u097F]/g, '').trim();
    if (!cleanInput) return true;

    // 1. Explicit objection or interruption keywords ALWAYS bypass echo and grace periods immediately!
    const { isObjection } = this.detectSpokenObjection(cleanInput);
    if (isObjection) {
      return false;
    }

    // 2. Initial grace period for non-objection speech: protect first 600ms of AI speech onset
    // to absorb initial speaker impulse and room reverberation
    if (Date.now() - this.speechStartTime < 600) {
      return true;
    }

    const words = cleanInput.split(/\s+/).filter(Boolean);

    // 3. Filter short ambient noise (e.g. under 3 words AND under 10 chars, like 'uh', 'a', click, breath)
    if (words.length < 3 && cleanInput.length < 10) {
      return true;
    }

    // 4. Acoustic Self-Echo Word Overlap Check:
    // Compare recognized words against the active speech text currently being synthesized.
    const cleanAiSpeech = this.activeSpeakingText.toLowerCase().replace(/[^\w\s\u0900-\u097F]/g, '');
    const aiWords = new Set(cleanAiSpeech.split(/\s+/).filter(w => w.length > 2));

    if (aiWords.size === 0) return false;

    let matchedWords = 0;
    let substantiveWords = 0;

    for (const word of words) {
      if (word.length > 2) {
        substantiveWords++;
        if (aiWords.has(word)) {
          matchedWords++;
        }
      }
    }

    // If more than 35% of the substantive recognized words match the AI's current sentence,
    // it is speaker bleed / acoustic echo from the computer speakers.
    const overlapRatio = substantiveWords > 0 ? (matchedWords / substantiveWords) : 0;
    if (overlapRatio >= 0.35) {
      return true;
    }

    return false;
  }

  /**
   * Sets the active text-to-speech context so the recognizer can filter out
   * speaker bleed while the AI or Judge is speaking.
   */
  public setSpeakingContext(speaker: 'ai_lawyer' | 'judge' | null, text: string) {
    this.activeSpeaker = speaker;
    this.activeSpeakingText = text ? text.toLowerCase().trim() : '';
    this.speechStartTime = speaker ? Date.now() : 0;

    // Clear any residual input buffers on speech phase transitions
    this.finalTranscriptBuffer = '';
    this.currentInterim = '';
    this.isUserSpeaking = false;

    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
  }

  public getSpeakingContext(): { speaker: 'ai_lawyer' | 'judge' | null; text: string } {
    return {
      speaker: this.activeSpeaker,
      text: this.activeSpeakingText
    };
  }

  private resetSilenceTimer(currentLiveText: string) {
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }

    if (!currentLiveText) return;

    // Detect if user has paused long enough to commit the thought automatically
    this.silenceTimer = setTimeout(() => {
      this.commitCompletedThought();
    }, this.SILENCE_THRESHOLD_MS);
  }

  private commitCompletedThought() {
    // Never commit thoughts while AI or Judge is speaking
    if (this.activeSpeaker) {
      this.clearBuffer();
      return;
    }

    const fullText = (this.finalTranscriptBuffer + this.currentInterim).trim();
    this.finalTranscriptBuffer = '';
    this.currentInterim = '';
    this.isUserSpeaking = false;

    // Substantive speech threshold: at least 2 words, >= 8 characters, or short affirmative/negative commands
    const words = fullText.split(/\s+/).filter(Boolean);
    const cleanLower = fullText.toLowerCase().trim();
    const isShortCommand = ["yes", "no", "cancel", "proceed", "haan", "nahi", "ruko"].includes(cleanLower);

    if (words.length >= 2 || fullText.length >= 8 || isShortCommand) {
      const intent = this.classifyCourtroomIntent(fullText);
      const isObjection = intent.type === 'COURTROOM_OBJECTION';
      const keyword = intent.matchedPattern;

      if (this.callbacks.onThoughtComplete) {
        this.callbacks.onThoughtComplete(fullText, isObjection, keyword, intent);
      }
      if (this.callbacks.onFinalTranscript) {
        this.callbacks.onFinalTranscript(fullText, isObjection, keyword, intent);
      }
    }
  }

  public getLastInterruptedContext(): { speaker: string; text: string } | null {
    return this.lastInterruptedContext;
  }

  public clearLastInterruptedContext() {
    this.lastInterruptedContext = null;
  }

  /**
   * Courtroom Intent Recognition Layer (Phase 4 & 5)
   * Accurately categorizes voice commands across evidence, objections, and final verdict requests.
   * Does NOT misinterpret single ambiguous words (e.g. casual mentions of 'judge' or 'verdict').
   */
  public classifyCourtroomIntent(text: string, currentSessionState?: string): CourtroomIntent {
    const clean = text.toLowerCase().replace(/[^\w\s\u0900-\u097F]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!clean) {
      return { type: 'GENERAL_ARGUMENT', confidence: 0, rawText: text };
    }

    // 1. VERDICT CONFIRMATION / CANCELLATION (ONLY active when in VERDICT_CONFIRMATION_REQUIRED)
    if (currentSessionState === 'VERDICT_CONFIRMATION_REQUIRED') {
      const confirmPatterns = [
        'yes deliver the verdict',
        'yes deliver your judgment',
        'confirm final verdict',
        'confirm verdict',
        'deliver the verdict',
        'deliver verdict',
        'pronounce the verdict',
        'pronounce verdict',
        'give your decision',
        'yes give the decision',
        'proceed with verdict',
        'yes proceed',
        'yes please',
        'yes',
        'confirm',
        'proceed',
        'haan verdict do',
        'faisla sunao',
        'haan manzoor hai'
      ];
      for (const pattern of confirmPatterns) {
        const regex = new RegExp(`(^|\\b)${pattern}(\\b|$)`, 'i');
        if (regex.test(clean)) {
          return { type: 'VERDICT_CONFIRM', confidence: 0.95, rawText: text, matchedPattern: pattern };
        }
      }

      const cancelPatterns = [
        'continue the trial',
        'continue trial',
        'cancel the verdict request',
        'cancel verdict',
        'do not deliver verdict',
        'not yet',
        'wait continue',
        'no',
        'cancel',
        'nahi',
        'trial jari rakho',
        'cancel karo',
        'ruko'
      ];
      for (const pattern of cancelPatterns) {
        const regex = new RegExp(`(^|\\b)${pattern}(\\b|$)`, 'i');
        if (regex.test(clean)) {
          return { type: 'VERDICT_CANCEL', confidence: 0.95, rawText: text, matchedPattern: pattern };
        }
      }
    }

    // 2. VERDICT REQUEST COMMANDS (Active during regular trial)
    // Guard against ambiguous sentences that merely mention 'judge' or 'verdict' casually
    const isDescriptiveVerdictMention = 
      /the judge will (see|know|agree|find|decide)/i.test(clean) ||
      /a (guilty|fair|just|harsh) verdict/i.test(clean) ||
      /verdict would be/i.test(clean) ||
      /waiting for the verdict/i.test(clean);

    if (!isDescriptiveVerdictMention) {
      const verdictRequestPatterns = [
        'i request a final verdict',
        'request a final verdict',
        'request final verdict',
        'deliver your judgment',
        'deliver the verdict',
        'deliver verdict',
        'both sides have finished judge',
        'both sides have finished',
        'both sides have completed',
        'judge give your decision',
        'judge deliver your decision',
        'i want the court to pronounce its verdict',
        'pronounce the verdict',
        'pronounce judgment',
        'we rest our case your honor',
        'we rest our case',
        'i have completed my arguments',
        'i have completed my argument',
        'request ruling',
        'time for verdict',
        'render the verdict',
        'faisla sunao',
        'faisla dijiye',
        'apna nirnay dijiye',
        'verdict do'
      ];

      for (const pattern of verdictRequestPatterns) {
        const regex = new RegExp(`(^|\\b)${pattern}(\\b|$)`, 'i');
        if (regex.test(clean)) {
          return { type: 'VERDICT_REQUEST', confidence: 0.92, rawText: text, matchedPattern: pattern };
        }
      }
    }

    // 3. EVIDENCE COMMANDS (Requesting opposing evidence or specific exhibit)
    const evidencePatterns = [
      'show me your evidence',
      'show your evidence',
      'present your evidence',
      'present your strongest evidence',
      'show me the evidence',
      'show the strongest evidence',
      'what proves your allegation',
      'what proves your claim',
      'show the witness statement',
      'show me the document',
      'i want to examine that document',
      'where is your proof',
      'produce your evidence',
      'saboot dikhao',
      'praman dikhaiye'
    ];

    for (const pattern of evidencePatterns) {
      const regex = new RegExp(`(^|\\b)${pattern}(\\b|$)`, 'i');
      if (regex.test(clean)) {
        let exhibitId: string | undefined;
        const exMatch = clean.match(/exhibit\s+([a-g])/i);
        if (exMatch) {
          exhibitId = `EXHIBIT_${exMatch[1].toUpperCase()}`;
        }
        return { type: 'EVIDENCE_REQUEST', confidence: 0.9, rawText: text, matchedPattern: pattern, exhibitId };
      }
    }

    // Direct exhibit inspection command: "present exhibit a", "show exhibit b"
    const directExhibitMatch = clean.match(/(?:show|present|examine|display)\s+exhibit\s+([a-g])/i);
    if (directExhibitMatch) {
      return {
        type: 'EVIDENCE_REQUEST',
        confidence: 0.88,
        rawText: text,
        matchedPattern: directExhibitMatch[0],
        exhibitId: `EXHIBIT_${directExhibitMatch[1].toUpperCase()}`
      };
    }

    // 4. COURTROOM OBJECTIONS
    const objectionRes = this.detectSpokenObjection(clean);
    if (objectionRes.isObjection) {
      let objectionType: 'irrelevant' | 'contradicts_evidence' | 'unsupported_claim' | 'leading_question' = 'contradicts_evidence';
      if (clean.includes('irrelevant') || clean.includes('relevance')) objectionType = 'irrelevant';
      else if (clean.includes('hearsay') || clean.includes('unsupported') || clean.includes('speculat')) objectionType = 'unsupported_claim';
      else if (clean.includes('leading')) objectionType = 'leading_question';
      else if (clean.includes('contradict') || clean.includes('dispute')) objectionType = 'contradicts_evidence';

      return {
        type: 'COURTROOM_OBJECTION',
        confidence: 0.88,
        rawText: text,
        matchedPattern: objectionRes.keyword,
        objectionType
      };
    }

    return { type: 'GENERAL_ARGUMENT', confidence: 0.5, rawText: text };
  }

  private restartSafe() {
    if (!this.recognition || !this.shouldBeListening) return;
    try {
      this.recognition.start();
    } catch (e) {
      // If already started or browser state busy, ignore
    }
  }

  /**
   * Initializes a persistent audio stream with hardware/DSP acoustic echo cancellation,
   * noise suppression, and automatic gain control where supported by the browser.
   */
  private async initHardwareAcousticCancellation() {
    if (typeof navigator !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      if (this.audioStream) return;
      try {
        this.audioStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          }
        });
      } catch (err) {
        // Fall back gracefully if permission isn't granted yet or mediaDevices fails
        console.warn('Hardware acoustic echo cancellation initialization fallback:', err);
      }
    }
  }

  private releaseHardwareAudioStream() {
    if (this.audioStream) {
      try {
        this.audioStream.getTracks().forEach(track => track.stop());
      } catch (e) {}
      this.audioStream = null;
    }
  }

  public setLanguage(lang: VoiceLanguage) {
    this.language = lang;
    if (this.recognition) {
      this.recognition.lang = lang;
      if (this.isListening) {
        this.recognition.abort();
        setTimeout(() => this.restartSafe(), 100);
      }
    }
  }

  public getLanguage(): VoiceLanguage {
    return this.language;
  }

  public checkSupport(): boolean {
    return this.isSupported;
  }

  public isMicActive(): boolean {
    return this.isListening;
  }

  public async startListening(callbacks: ContinuousVoiceCallbacks) {
    this.callbacks = callbacks;
    this.shouldBeListening = true;

    // Activate hardware acoustic echo cancellation stream in background without blocking
    void this.initHardwareAcousticCancellation();

    if (!this.isSupported || !this.recognition) {
      if (callbacks.onError) {
        callbacks.onError('Your browser does not support Web Speech Recognition. Please use Chrome, Safari, or Edge.');
      }
      return;
    }

    // Guard: If already running, do not re-invoke start() which throws InvalidStateError
    if (this.isListening) {
      return;
    }

    this.finalTranscriptBuffer = '';
    this.currentInterim = '';
    this.isUserSpeaking = false;
    this.recognition.lang = this.language;

    try {
      this.recognition.start();
    } catch (e: any) {
      if (e.name === 'InvalidStateError') {
        // Already active
        this.isListening = true;
        return;
      }
      try {
        this.recognition.abort();
        setTimeout(() => this.restartSafe(), 200);
      } catch (err) {
        if (callbacks.onError) callbacks.onError('Unable to activate microphone.');
      }
    }
  }

  public stopListening() {
    this.shouldBeListening = false;
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    if (this.recognition && this.isListening) {
      try {
        this.recognition.stop();
      } catch (e) {
        console.warn('Error stopping recognition:', e);
      }
    }
    this.isListening = false;
    this.releaseHardwareAudioStream();
  }

  public abort() {
    this.shouldBeListening = false;
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    if (this.recognition) {
      try {
        this.recognition.abort();
      } catch (e) {}
    }
    this.isListening = false;
    this.finalTranscriptBuffer = '';
    this.currentInterim = '';
    this.isUserSpeaking = false;
    this.releaseHardwareAudioStream();
    if (this.callbacks.onListeningStateChange) {
      this.callbacks.onListeningStateChange(false);
    }
  }

  public clearBuffer() {
    this.finalTranscriptBuffer = '';
    this.currentInterim = '';
    this.isUserSpeaking = false;
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
  }

  // Detect spoken objections and conversational barge-in phrases in English, Hindi, or Hinglish
  public detectSpokenObjection(text: string): { isObjection: boolean; keyword?: string } {
    const lower = text.toLowerCase().trim();
    const objectionPatterns = [
      'objection your honor',
      'objection milord',
      'objection irrelevant',
      'objection contradicts',
      'objection hearsay',
      'wait a minute',
      'ek second',
      'ek minute',
      'i object',
      'objection',
      'aapatti',
      'आपत्ति',
      'excuse me',
      'hold on',
      'ruko',
      'suno',
      'stop',
      'wait'
    ];

    for (const pattern of objectionPatterns) {
      // Check prefix or standalone phrase
      const regex = new RegExp(`(^|\\b)${pattern}(\\b|$)`, 'i');
      if (regex.test(lower)) {
        return { isObjection: true, keyword: pattern };
      }
    }
    return { isObjection: false };
  }
}

export const courtroomVoiceInput = new CourtroomVoiceInputEngine();

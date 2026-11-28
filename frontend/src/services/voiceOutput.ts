// AI and Judicial Voice Output Controller for NYAYA AI
// Coordinates resilient, human-like text-to-speech with bilingual English & Hindi support,
// sentence chunking for natural speech cadence, and 3D character animation synchronization.

import { voiceDiagnostics } from './voiceDiagnostics.ts';

export interface SpeechQueueItem {
  id: string;
  speaker: 'ai_lawyer' | 'judge';
  text: string;
  lang?: 'en' | 'hi';
  onStart?: () => void;
  onEnd?: () => void;
}

interface UtteranceSubChunk {
  text: string;
  isFirst: boolean;
  isLast: boolean;
  item: SpeechQueueItem;
  chunkId: string;
}

class CourtroomVoiceOutputEngine {
  private synth: SpeechSynthesis | null = null;
  private queue: SpeechQueueItem[] = [];
  private subQueue: UtteranceSubChunk[] = [];
  private isSpeaking: boolean = false;
  private volume: number = 1.0;
  private isMuted: boolean = false;
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private currentSpeakingText: string = '';
  private currentSpeaker: 'ai_lawyer' | 'judge' | null = null;
  private availableVoices: SpeechSynthesisVoice[] = [];
  private onActiveSpeakerChange?: (speaker: 'ai_lawyer' | 'judge' | null, text: string) => void;
  private onInterruptedCallback?: () => void;
  private resumeInterval: any = null;
  private watchdogTimer: any = null;
  private chunkTimeoutTimer: any = null;
  private activeUtterances: Set<SpeechSynthesisUtterance> = new Set();
  private voicesLoaded: boolean = false;
  private currentSessionEpoch: number = 0;
  private activeChunkId: string | null = null;
  private spokenDialogueIds: Set<string> = new Set();

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.synth = window.speechSynthesis;
      // Retain activeUtterances on window to strictly avoid V8 garbage collection
      (window as any).__nyayaVoiceUtterances = this.activeUtterances;

      this.loadVoices();
      if (this.synth.onvoiceschanged !== undefined) {
        this.synth.onvoiceschanged = () => {
          this.loadVoices();
        };
      }
    } else {
      console.warn('[NYAYA VoiceOutput] SpeechSynthesis not supported in this environment.');
    }
  }

  private loadVoices() {
    if (!this.synth) return;
    try {
      const voices = this.synth.getVoices();
      if (voices && voices.length > 0) {
        this.availableVoices = voices;
        this.voicesLoaded = true;
      }
    } catch (e) {
      console.warn('[NYAYA VoiceOutput] Error loading voices:', e);
    }
  }

  /**
   * Primes and unlocks the browser speech synthesis audio context.
   * Call on user gesture (e.g. Enter Courtroom, Submit Argument, starter click)
   * to guarantee persistent autoplay permission in modern Chrome and Safari.
   * Note: NEVER speak an empty utterance ('') as that triggers Chromium's queue deadlock bug!
   */
  public unlockAudio() {
    if (!this.synth) return;
    try {
      if (this.synth.paused) {
        this.synth.resume();
      }
      console.log('[NYAYA TRIAL VOICE] Audio context primed and resumed on user gesture.');
    } catch (e) {
      console.warn('[NYAYA TRIAL VOICE] Unlock audio failed:', e);
    }
  }

  public resetSpokenDialogueIds() {
    this.spokenDialogueIds.clear();
    console.log('[NYAYA TRIAL VOICE] Cleared spoken dialogue tracking set.');
  }

  public isDialogueSpoken(dialogueId: string): boolean {
    return this.spokenDialogueIds.has(dialogueId);
  }

  /**
   * STEP 2: Single Reliable Speaking Entry Point
   * speakCourtroomDialogue(speaker, text, dialogueId, options?)
   * 
   * Accepts actual displayed AI dialogue.
   * Validates text is not empty.
   * Prevents duplicate playback using dialogueId.
   * Adds the response to the voice queue.
   * Starts playback.
   * Tracks playback completion and errors.
   * Preserves correct speaker ordering.
   */
  public speakCourtroomDialogue(
    speaker: 'ai_lawyer' | 'judge',
    text: string,
    dialogueId: string,
    options?: { force?: boolean; onStart?: () => void; onEnd?: () => void }
  ): boolean {
    const cleanText = (text || '').trim();
    if (!cleanText) {
      console.warn(`[NYAYA TRIAL VOICE] speakCourtroomDialogue skipped: text is empty for id "${dialogueId}"`);
      if (options?.onEnd) options.onEnd();
      return false;
    }

    const resolvedId = dialogueId || `auto_diag_${Date.now()}`;

    // Deduplication check: prevent duplicate speech playback
    if (!options?.force && this.spokenDialogueIds.has(resolvedId)) {
      console.log(`[NYAYA TRIAL VOICE] Deduplication: dialogueId "${resolvedId}" already enqueued/spoken. Skipping duplicate.`);
      return false;
    }

    this.spokenDialogueIds.add(resolvedId);

    console.log(`[NYAYA TRIAL VOICE] speakCourtroomDialogue enqueuing utterance:`, {
      speaker,
      dialogueId: resolvedId,
      textLength: cleanText.length,
      sample: cleanText.slice(0, 70) + (cleanText.length > 70 ? '...' : ''),
      isMuted: this.isMuted,
      synthAvailable: !!this.synth,
      synthSpeaking: this.synth ? this.synth.speaking : false,
      synthPaused: this.synth ? this.synth.paused : false,
      isSpeakingFlag: this.isSpeaking,
      queueLen: this.queue.length
    });

    this.speak({
      id: resolvedId,
      speaker,
      text: cleanText,
      onStart: options?.onStart,
      onEnd: options?.onEnd
    });

    return true;
  }

  public setSpeakerCallback(callback: (speaker: 'ai_lawyer' | 'judge' | null, text: string) => void) {
    this.onActiveSpeakerChange = callback;
  }

  public setOnInterrupted(callback: () => void) {
    this.onInterruptedCallback = callback;
  }

  public getCurrentSpeaker(): 'ai_lawyer' | 'judge' | null {
    return this.currentSpeaker;
  }

  public getCurrentSpeakingText(): string {
    return this.currentSpeakingText;
  }

  public setVolume(val: number) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.currentUtterance) {
      this.currentUtterance.volume = this.isMuted ? 0 : this.volume;
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (muted && this.synth) {
      this.stop();
    }
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public isBusy(): boolean {
    return this.isSpeaking || this.currentSpeaker !== null || this.queue.length > 0 || this.subQueue.length > 0;
  }

  private pickVoice(speaker: 'ai_lawyer' | 'judge', text: string): SpeechSynthesisVoice | null {
    if (this.availableVoices.length === 0) {
      this.loadVoices();
    }

    if (this.availableVoices.length === 0) {
      return null;
    }

    // Detect Hindi Devanagari script
    const isHindi = /[\u0900-\u097F]/.test(text);

    if (isHindi) {
      const hindiVoice = this.availableVoices.find(v => 
        v.lang.toLowerCase().includes('hi') || v.name.toLowerCase().includes('hindi')
      );
      if (hindiVoice) return hindiVoice;
    }

    // Voice personality selection:
    // Prefer locally available synthesis voices to prevent network voice latency or download errors
    const localVoices = this.availableVoices.filter(v => v.localService !== false);
    const candidateVoices = localVoices.length > 0 ? localVoices : this.availableVoices;

    const inVoices = candidateVoices.filter(v => v.lang.toLowerCase() === 'en-in' || v.name.toLowerCase().includes('india'));
    const gbVoices = candidateVoices.filter(v => v.lang.toLowerCase().startsWith('en-gb') || v.name.toLowerCase().includes('united kingdom'));
    const usVoices = candidateVoices.filter(v => v.lang.toLowerCase().startsWith('en-us') || v.lang.toLowerCase().startsWith('en'));

    if (speaker === 'judge') {
      return (
        gbVoices.find(v => !v.name.toLowerCase().includes('compact')) ||
        gbVoices[0] ||
        inVoices[0] ||
        usVoices[0] ||
        candidateVoices[0] ||
        null
      );
    } else {
      return (
        inVoices.find(v => !v.name.toLowerCase().includes('compact')) ||
        inVoices[0] ||
        usVoices.find(v => !v.name.toLowerCase().includes('compact')) ||
        usVoices[0] ||
        gbVoices[0] ||
        candidateVoices[0] ||
        null
      );
    }
  }

  /**
   * Splits long speech text into natural conversational sentence chunks.
   * This accomplishes two critical goals:
   * 1. Produces natural human pauses between thoughts.
   * 2. Completely bypasses the Chromium 15-second speech cutoff bug.
   */
  private splitIntoConversationalSentences(text: string): string[] {
    const trimmed = text.trim();
    if (!trimmed) return [];

    // Split on sentence boundaries (., !, ?) while preserving quotes and abbreviations
    const rawChunks = trimmed.match(/[^.!?]+[.!?]+(\s+|$)|[^.!?]+$/g);
    if (!rawChunks || rawChunks.length === 0) {
      return [trimmed];
    }

    const result: string[] = [];
    let currentClause = '';

    for (const chunk of rawChunks) {
      const cleanChunk = chunk.trim();
      if (!cleanChunk) continue;

      // If very short phrase (e.g., "Mr. Sharma." or "No!"), combine with next for fluid delivery
      if (cleanChunk.length < 15 && currentClause.length > 0) {
        currentClause += ' ' + cleanChunk;
      } else if (currentClause.length > 0) {
        result.push(currentClause);
        currentClause = cleanChunk;
      } else {
        currentClause = cleanChunk;
      }
    }

    if (currentClause.trim()) {
      result.push(currentClause.trim());
    }

    return result.length > 0 ? result : [trimmed];
  }

  public speak(item: SpeechQueueItem) {
    if (!item.text || !item.text.trim()) {
      console.warn(`[NYAYA TRIAL VOICE] Skipping empty utterance text for id "${item.id}"`);
      if (item.onEnd) item.onEnd();
      return;
    }

    // Diagnostics: record invocation
    voiceDiagnostics.recordVoiceInvoked(item.id, true);

    // If muted or speechSynthesis is unsupported, fall back gracefully with timer
    if (this.isMuted || !this.synth) {
      console.warn(`[NYAYA TRIAL VOICE] Audio playback skipped (isMuted=${this.isMuted}, synthAvailable=${!!this.synth}). Simulating speech delay.`);
      if (item.onStart) item.onStart();
      if (this.onActiveSpeakerChange) {
        this.onActiveSpeakerChange(item.speaker, item.text);
      }
      const readDuration = Math.max(1200, Math.min(6000, item.text.length * 55));
      setTimeout(() => {
        if (this.onActiveSpeakerChange) {
          this.onActiveSpeakerChange(null, '');
        }
        voiceDiagnostics.recordUtteranceCompleted(item.id);
        if (item.onEnd) item.onEnd();
      }, readDuration);
      return;
    }

    // If synth is stuck speaking from previous aborted session, cancel it if our internal state was idle
    if (!this.isSpeaking && this.synth && this.synth.speaking && this.queue.length === 0 && this.subQueue.length === 0) {
      console.log('[NYAYA TRIAL VOICE] Resetting stuck background synth state before queuing new utterance');
      try {
        this.synth.cancel();
        this.synth.resume();
      } catch (e) {}
    }

    // Wake up any paused Chromium audio subsystem immediately
    try {
      if (this.synth.paused) {
        this.synth.resume();
      }
    } catch (e) {}

    console.log(`[NYAYA TRIAL VOICE] Queued item "${item.id}" (${item.speaker}), current queue length: ${this.queue.length + 1}, isSpeaking: ${this.isSpeaking}`);
    this.queue.push(item);
    if (!this.isSpeaking) {
      this.processNextQueueItem();
    }
  }

  private startResumeInterval() {
    this.stopResumeInterval();
    // Chromium watchdog: keep speech pipeline unpaused
    this.resumeInterval = setInterval(() => {
      if (this.synth && this.synth.speaking) {
        try {
          this.synth.resume();
        } catch (e) {}
      }
    }, 2000);
  }

  private stopResumeInterval() {
    if (this.resumeInterval) {
      clearInterval(this.resumeInterval);
      this.resumeInterval = null;
    }
  }

  private startWatchdog() {
    this.stopWatchdog();
    // Watchdog to auto-recover if browser silently drops utterance without firing onend
    this.watchdogTimer = setTimeout(() => {
      if (this.isSpeaking && this.synth && !this.synth.speaking && this.subQueue.length === 0 && this.queue.length === 0) {
        console.warn('[NYAYA TRIAL VOICE] Watchdog detected stuck state. Auto-recovering.');
        this.cleanupAfterSpeech();
      }
    }, 10000);
  }

  private stopWatchdog() {
    if (this.watchdogTimer) {
      clearTimeout(this.watchdogTimer);
      this.watchdogTimer = null;
    }
  }

  private stopChunkTimeout() {
    if (this.chunkTimeoutTimer) {
      clearTimeout(this.chunkTimeoutTimer);
      this.chunkTimeoutTimer = null;
    }
  }

  private processNextQueueItem() {
    if (this.queue.length === 0 && this.subQueue.length === 0) {
      this.cleanupAfterSpeech();
      return;
    }

    if (this.subQueue.length === 0 && this.queue.length > 0) {
      const nextItem = this.queue.shift()!;
      const sentences = this.splitIntoConversationalSentences(nextItem.text);
      const epoch = ++this.currentSessionEpoch;

      console.log(`[NYAYA TRIAL VOICE] Processing item "${nextItem.id}" (${nextItem.speaker}), split into ${sentences.length} sentence chunks.`);

      this.subQueue = sentences.map((sentence, idx) => ({
        text: sentence,
        isFirst: idx === 0,
        isLast: idx === sentences.length - 1,
        item: nextItem,
        chunkId: `${nextItem.id}_c${idx}_e${epoch}`
      }));
    }

    this.processNextSubChunk();
  }

  private processNextSubChunk(retryWithoutVoice: boolean = false) {
    if (this.subQueue.length === 0) {
      this.processNextQueueItem();
      return;
    }

    this.stopChunkTimeout();
    this.isSpeaking = true;
    const chunk = this.subQueue.shift()!;
    const { text, isFirst, isLast, item, chunkId } = chunk;
    this.activeChunkId = chunkId;
    const thisEpoch = this.currentSessionEpoch;

    const voice = retryWithoutVoice ? null : this.pickVoice(item.speaker, text);
    const utterance = new SpeechSynthesisUtterance(text);

    // Retain reference in Set to prevent V8 garbage collection mid-sentence
    this.activeUtterances.add(utterance);
    this.currentUtterance = utterance;

    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      const isHindi = /[\u0900-\u097F]/.test(text);
      utterance.lang = isHindi ? 'hi-IN' : (typeof navigator !== 'undefined' ? navigator.language : 'en-US');
    }

    utterance.volume = this.isMuted ? 0 : this.volume;
    utterance.rate = item.speaker === 'judge' ? 0.98 : 1.02;
    utterance.pitch = 1.0;

    // Chunk watchdog: if browser fails to trigger onend/onerror, auto-advance
    const maxChunkDurationMs = Math.max(4500, text.length * 130);
    this.chunkTimeoutTimer = setTimeout(() => {
      if (this.activeChunkId === chunkId && this.currentSessionEpoch === thisEpoch) {
        console.warn(`[NYAYA TRIAL VOICE] Utterance chunk "${chunkId}" timed out after ${maxChunkDurationMs}ms. Auto-advancing.`);
        this.activeUtterances.delete(utterance);
        if (this.currentUtterance === utterance) {
          this.currentUtterance = null;
        }
        if (isLast) {
          voiceDiagnostics.recordUtteranceCompleted(item.id);
          if (item.onEnd) item.onEnd();
        }
        if (this.subQueue.length > 0) {
          this.processNextSubChunk();
        } else if (this.queue.length > 0) {
          this.processNextQueueItem();
        } else {
          this.cleanupAfterSpeech();
        }
      }
    }, maxChunkDurationMs);

    utterance.onstart = () => {
      // Discard stale callbacks from prior epochs
      if (this.currentSessionEpoch !== thisEpoch) return;

      console.log(`[NYAYA TRIAL VOICE] Utterance onstart: "${chunkId}" (${item.speaker})`);
      this.currentSpeaker = item.speaker;
      this.currentSpeakingText = item.text;
      this.startResumeInterval();
      this.startWatchdog();

      voiceDiagnostics.recordUtteranceStarted(item.id, text);

      if (isFirst) {
        if (this.onActiveSpeakerChange) {
          this.onActiveSpeakerChange(item.speaker, item.text);
        }
        if (item.onStart) item.onStart();
      }
    };

    utterance.onend = () => {
      this.stopChunkTimeout();
      this.activeUtterances.delete(utterance);
      if (this.currentUtterance === utterance) {
        this.currentUtterance = null;
      }

      // Discard stale callbacks from prior epochs
      if (this.currentSessionEpoch !== thisEpoch) return;

      console.log(`[NYAYA TRIAL VOICE] Utterance onend: "${chunkId}" (${item.speaker}) [isLast=${isLast}]`);

      if (isLast) {
        voiceDiagnostics.recordUtteranceCompleted(item.id);
        if (item.onEnd) item.onEnd();
      }

      if (this.subQueue.length > 0) {
        // Natural human breath pause between sentences (120ms - 200ms)
        setTimeout(() => {
          if (this.currentSessionEpoch === thisEpoch) {
            this.processNextSubChunk();
          }
        }, 160);
      } else if (this.queue.length > 0) {
        // Consecutive speaker transition pause (280ms)
        this.currentSpeaker = this.queue[0].speaker;
        this.currentSpeakingText = this.queue[0].text;
        setTimeout(() => {
          if (this.currentSessionEpoch === thisEpoch) {
            this.processNextQueueItem();
          }
        }, 280);
      } else {
        this.cleanupAfterSpeech();
      }
    };

    utterance.onerror = (e) => {
      this.stopChunkTimeout();
      this.activeUtterances.delete(utterance);
      if (this.currentUtterance === utterance) {
        this.currentUtterance = null;
      }

      // If this error is from a cancelled/superseded epoch, ignore it
      if (this.currentSessionEpoch !== thisEpoch) {
        return;
      }

      // If error is voice-unavailable or synthesis-failed and we used a custom voice, retry chunk once with default voice
      if ((e.error === 'voice-unavailable' || e.error === 'synthesis-failed' || e.error === 'synthesis-unavailable') && voice !== null && !retryWithoutVoice) {
        console.warn(`[NYAYA TRIAL VOICE] Selected voice failed (${e.error}). Retrying chunk with browser default voice.`);
        this.subQueue.unshift(chunk);
        this.processNextSubChunk(true);
        return;
      }

      // Ignore benign abort errors caused by deliberate barge-in / stop()
      if (e.error !== 'interrupted' && e.error !== 'canceled') {
        voiceDiagnostics.recordPlaybackError(e.error || 'unknown_error', item.id);
        console.warn('[NYAYA TRIAL VOICE] SpeechSynthesis error:', e.error || e);
      }

      if (isLast && item.onEnd) {
        item.onEnd();
      }

      if (this.subQueue.length > 0) {
        this.processNextSubChunk();
      } else if (this.queue.length > 0) {
        this.processNextQueueItem();
      } else {
        this.cleanupAfterSpeech();
      }
    };

    // Ensure audio subsystem is active before dispatching speech
    try {
      if (this.synth) {
        if (this.synth.paused) {
          this.synth.resume();
        }
        console.log(`[NYAYA TRIAL VOICE] Dispatching synth.speak for chunk: "${chunkId}", voice: ${voice?.name || 'default'}`);
        this.synth.speak(utterance);
      }
    } catch (err: any) {
      this.stopChunkTimeout();
      voiceDiagnostics.recordPlaybackError(err?.message || 'synth_speak_failed', item.id);
      console.warn('[NYAYA TRIAL VOICE] Error calling synth.speak:', err);
      // Run onEnd so state machine does not hang
      if (isLast && item.onEnd) item.onEnd();
      this.cleanupAfterSpeech();
    }
  }

  private cleanupAfterSpeech() {
    console.log('[NYAYA TRIAL VOICE] Speech playback cycle finished. Resetting idle state.');
    this.isSpeaking = false;
    this.currentUtterance = null;
    this.currentSpeaker = null;
    this.currentSpeakingText = '';
    this.subQueue = [];
    this.activeChunkId = null;
    this.activeUtterances.clear();
    this.stopResumeInterval();
    this.stopWatchdog();
    this.stopChunkTimeout();

    if (this.onActiveSpeakerChange) {
      this.onActiveSpeakerChange(null, '');
    }
  }

  /**
   * Completely clears playback queue and stops active speech.
   */
  public stop() {
    this.currentSessionEpoch++; // Invalidate any in-flight utterance callbacks
    this.queue = [];
    this.subQueue = [];
    this.currentSpeaker = null;
    this.currentSpeakingText = '';
    this.isSpeaking = false;
    this.currentUtterance = null;
    this.activeChunkId = null;
    this.activeUtterances.clear();
    this.stopResumeInterval();
    this.stopWatchdog();
    this.stopChunkTimeout();

    if (this.synth) {
      try {
        this.synth.cancel();
        // Immediately resume to leave synth in a healthy unpaused state for next utterance
        this.synth.resume();
      } catch (e) {
        console.warn('[NYAYA TRIAL VOICE] Error cancelling speech synthesis:', e);
      }
    }

    if (this.onActiveSpeakerChange) {
      this.onActiveSpeakerChange(null, '');
    }
  }

  /**
   * Immediately stops active AI / Judge speech when user barges in or interrupts.
   * Clears pending queue and triggers onInterrupted callback.
   */
  public interrupt(): boolean {
    const wasSpeaking = this.isBusy();
    voiceDiagnostics.recordCancellation('user_barge_in', this.activeChunkId || undefined);
    this.stop();
    if (wasSpeaking && this.onInterruptedCallback) {
      this.onInterruptedCallback();
    }
    return wasSpeaking;
  }

  public replay(speaker: 'ai_lawyer' | 'judge', text: string) {
    this.stop();
    this.speak({
      id: `replay_${Date.now()}`,
      speaker,
      text
    });
  }
}

export const courtroomVoiceOutput = new CourtroomVoiceOutputEngine();

/**
 * Global functional shortcut for STEP 2:
 * speakCourtroomDialogue(speaker, text, dialogueId, options?)
 */
export function speakCourtroomDialogue(
  speaker: 'ai_lawyer' | 'judge',
  text: string,
  dialogueId: string,
  options?: { force?: boolean; onStart?: () => void; onEnd?: () => void }
): boolean {
  return courtroomVoiceOutput.speakCourtroomDialogue(speaker, text, dialogueId, options);
}

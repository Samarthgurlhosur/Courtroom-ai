// Dedicated Trial Voice Diagnostic Tracker for NYAYA AI Courtroom
// Tracks and logs every stage of the courtroom speech pipeline:
// Backend response -> Queue -> Utterance Start -> Utterance End -> Interruption/Error

export interface TrialVoiceDiagnosticEntry {
  id: string;
  timestamp: string;
  trialId: string;
  speaker: 'JUDGE' | 'OPPOSING_LAWYER' | 'UNKNOWN';
  textLength: number;
  textSnippet: string;
  voiceInvoked: 'YES' | 'NO';
  queueStatus: 'SUCCESS' | 'FAILURE' | 'SKIPPED';
  utteranceStarted: 'YES' | 'NO';
  utteranceCompleted: 'YES' | 'NO';
  cancellationReason?: string;
  playbackError?: string;
}

class CourtroomVoiceDiagnosticsEngine {
  private logHistory: TrialVoiceDiagnosticEntry[] = [];
  private activeTrialId: string = 'trial_default';

  constructor() {
    if (typeof window !== 'undefined') {
      (window as any).__nyayaVoiceDiagnostics = this;
    }
  }

  public setTrialId(trialId: string) {
    this.activeTrialId = trialId;
  }

  public getTrialId(): string {
    return this.activeTrialId;
  }

  public recordResponseReceived(
    speaker: 'JUDGE' | 'OPPOSING_LAWYER',
    text: string,
    speechId: string
  ): TrialVoiceDiagnosticEntry {
    const entry: TrialVoiceDiagnosticEntry = {
      id: speechId,
      timestamp: new Date().toISOString(),
      trialId: this.activeTrialId,
      speaker,
      textLength: text.length,
      textSnippet: text.length > 60 ? `${text.slice(0, 57)}...` : text,
      voiceInvoked: 'NO',
      queueStatus: 'SKIPPED',
      utteranceStarted: 'NO',
      utteranceCompleted: 'NO'
    };

    this.logHistory.push(entry);

    console.log(
      `%c[NYAYA TRIAL VOICE]%c Response Received | Speaker: ${speaker} | Length: ${text.length} | Trial: ${this.activeTrialId}`,
      'background: #1e1b4b; color: #fbbf24; font-weight: bold; padding: 2px 6px; border-radius: 4px;',
      'color: #93c5fd;',
      `"${entry.textSnippet}"`
    );

    return entry;
  }

  public recordVoiceInvoked(speechId: string, queueSuccess: boolean) {
    const entry = this.logHistory.find(e => e.id === speechId);
    if (entry) {
      entry.voiceInvoked = 'YES';
      entry.queueStatus = queueSuccess ? 'SUCCESS' : 'FAILURE';
    }

    console.log(
      `%c[NYAYA TRIAL VOICE]%c Invoked Speak | ID: ${speechId} | Queue: ${queueSuccess ? 'SUCCESS' : 'FAILURE'}`,
      'background: #064e3b; color: #34d399; font-weight: bold; padding: 2px 6px; border-radius: 4px;',
      'color: #a7f3d0;'
    );
  }

  public recordUtteranceStarted(speechId: string, chunkSnippet: string) {
    const entry = this.logHistory.find(e => e.id === speechId);
    if (entry) {
      entry.utteranceStarted = 'YES';
    }

    console.log(
      `%c[NYAYA TRIAL VOICE]%c Utterance Started: YES | ID: ${speechId} | Audio actively playing`,
      'background: #1e3a8a; color: #60a5fa; font-weight: bold; padding: 2px 6px; border-radius: 4px;',
      'color: #bfdbfe;',
      `"${chunkSnippet}"`
    );
  }

  public recordUtteranceCompleted(speechId: string) {
    const entry = this.logHistory.find(e => e.id === speechId);
    if (entry) {
      entry.utteranceCompleted = 'YES';
    }

    console.log(
      `%c[NYAYA TRIAL VOICE]%c Utterance Completed: YES | ID: ${speechId}`,
      'background: #064e3b; color: #4ade80; font-weight: bold; padding: 2px 6px; border-radius: 4px;',
      'color: #bbf7d0;'
    );
  }

  public recordCancellation(reason: string, activeSpeechId?: string) {
    if (activeSpeechId) {
      const entry = this.logHistory.find(e => e.id === activeSpeechId);
      if (entry) {
        entry.cancellationReason = reason;
      }
    }

    console.warn(
      `%c[NYAYA TRIAL VOICE]%c Cancelled / Interrupted | Reason: ${reason} | Active ID: ${activeSpeechId || 'none'}`,
      'background: #7f1d1d; color: #f87171; font-weight: bold; padding: 2px 6px; border-radius: 4px;',
      'color: #fca5a5;'
    );
  }

  public recordPlaybackError(error: string, activeSpeechId?: string) {
    if (activeSpeechId) {
      const entry = this.logHistory.find(e => e.id === activeSpeechId);
      if (entry) {
        entry.playbackError = error;
      }
    }

    console.error(
      `%c[NYAYA TRIAL VOICE]%c Playback Error | Error: ${error} | Active ID: ${activeSpeechId || 'none'}`,
      'background: #7f1d1d; color: #ef4444; font-weight: bold; padding: 2px 6px; border-radius: 4px;',
      'color: #fca5a5;'
    );
  }

  public getHistory(): TrialVoiceDiagnosticEntry[] {
    return [...this.logHistory];
  }

  public getLastEntry(): TrialVoiceDiagnosticEntry | undefined {
    return this.logHistory[this.logHistory.length - 1];
  }
}

export const voiceDiagnostics = new CourtroomVoiceDiagnosticsEngine();

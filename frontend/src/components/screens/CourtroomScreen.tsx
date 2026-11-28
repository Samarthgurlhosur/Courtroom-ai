import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Mic, MicOff, AlertTriangle, Video, 
  Sparkles, ChevronUp, ChevronDown, 
  Gavel, Volume2, RotateCcw, Edit3, Keyboard, Zap, Play, Send,
  CheckCircle2, XCircle, ShieldCheck, ShieldAlert, X, AlertCircle,
  Layers, Eye, FileText, Folder, RefreshCw
} from 'lucide-react';
import { useGameStore, ConversationState } from '../../store/useGameStore';
import { CourtroomScene } from '../3d/CourtroomScene';
import { EvidencePlayerModal } from '../evidence/EvidencePlayerModal';
import { ObjectionType, getCaseOrigin } from '../../types';
import { soundEffects } from '../audio/SoundEffects';
import { VoiceLanguage } from '../../services/voiceInput';
import { courtroomVoiceOutput } from '../../services/voiceOutput';

export const CourtroomScreen: React.FC = () => {
  const {
    session,
    activeCase,
    difficulty,
    suggestedStarters,
    phaseProgressPct,
    isLoading,
    submitArgument,
    submitObjection,
    requestVerdict,
    focusedEvidence,
    setFocusedEvidence,
    voiceLang,
    setVoiceLang,
    isListening,
    liveTranscript,
    setLiveTranscript,
    voiceError,
    activeSpokenSubtitle,
    aiStatus,
    fetchAiStatus,
    replayLastSpeech,
    stopAllSpeech,
    speakLastAiResponse,
    conversationState,
    isAutoVoiceActive,
    toggleContinuousVoice,
    handleUserBargeIn,
    startContinuousVoiceSession,
    stopContinuousVoiceSession,
    assessVerdictReadiness,
    confirmFinalVerdict,
    clearVerdictReadiness,
    verdictReadiness,
    isAssessingVerdict,
    showVerdictConfirmationModal,
    verdictRequestId,
    handleVoiceVerdictRequest,
    cancelVerdictRequest,
    aiPresentedExhibit,
    clearAiPresentedExhibit,
    submitEvidenceToJudge,
    isPresentingEvidence,
  } = useGameStore();

  const [selectedExhibitId, setSelectedExhibitId] = useState<string>('');
  const [showObjectionMenu, setShowObjectionMenu] = useState(false);
  const [showTranscriptLog, setShowTranscriptLog] = useState(true);
  const [showManualTextInput, setShowManualTextInput] = useState(false);
  const [manualText, setManualText] = useState('');
  const [isEditingTranscript, setIsEditingTranscript] = useState(false);
  const [editableTranscript, setEditableTranscript] = useState('');
  const [voiceTestStatus, setVoiceTestStatus] = useState<string | null>(null);
  const [showEvidenceDrawer, setShowEvidenceDrawer] = useState(false);
  const [submissionSuccessToast, setSubmissionSuccessToast] = useState<{ label: string; text: string } | null>(null);

  // All approved exhibits belonging to this active case/session
  const courtExhibits = React.useMemo(() => {
    if (session?.evidence_registry && Object.keys(session.evidence_registry).length > 0) {
      return Object.values(session.evidence_registry).filter(
        e => (e.approval_status || 'approved') !== 'excluded'
      );
    }
    return (activeCase?.evidence || []).filter(
      e => (e.approval_status || 'approved') !== 'excluded'
    );
  }, [session?.evidence_registry, activeCase?.evidence]);

  const admittedCount = courtExhibits.filter(e => e.status === 'accepted').length;
  const totalEvidence = courtExhibits.length;

  const transcriptEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchAiStatus();
    // Ensure continuous voice listening is initialized
    if (!isListening && conversationState !== 'JUDGE_SPEAKING' && conversationState !== 'TRIAL_ENDED') {
      startContinuousVoiceSession();
    }

    return () => {
      // Clean up microphone session on unmount without interrupting queued speech
      stopContinuousVoiceSession();
    };
  }, []);

  // Auto-scroll transcript feed
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [session?.dialogue_history]);

  // Spacebar shortcut to interrupt AI / Judge speech
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if user is typing in an input element
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return;

      if (e.code === 'Space') {
        if (conversationState === 'AI_SPEAKING' || conversationState === 'JUDGE_SPEAKING') {
          e.preventDefault();
          handleUserBargeIn();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [conversationState, handleUserBargeIn]);

  if (!session || !activeCase) return null;

  const handleSendManualArgument = async () => {
    if (!manualText.trim() || isLoading) return;
    courtroomVoiceOutput.unlockAudio();
    const textToSend = manualText.trim();
    const exhibitToSend = selectedExhibitId || undefined;
    setManualText('');
    setSelectedExhibitId('');
    await submitArgument(textToSend, exhibitToSend);
  };

  const handleSelectStarter = (starter: string) => {
    courtroomVoiceOutput.unlockAudio();
    soundEffects.playClick();
    setLiveTranscript(starter);
    setEditableTranscript(starter);
    setIsEditingTranscript(true);
  };

  const handleCommitEditedTranscript = async () => {
    if (!editableTranscript.trim() || isLoading) return;
    courtroomVoiceOutput.unlockAudio();
    const text = editableTranscript.trim();
    setIsEditingTranscript(false);
    setLiveTranscript('');
    await submitArgument(text, selectedExhibitId || undefined);
  };

  const handleRaiseObjection = async (type: ObjectionType, reason?: string) => {
    courtroomVoiceOutput.unlockAudio();
    setShowObjectionMenu(false);
    setLiveTranscript('');
    await submitObjection(type, reason);
  };

  const handleLanguageChange = (lang: VoiceLanguage) => {
    soundEffects.playClick();
    setVoiceLang(lang);
  };

  const isVerdictReady = session.current_phase === 'closing_statements' || session.current_phase === 'verdict';
  const isAIBusySpeaking = conversationState === 'AI_SPEAKING';
  const isJudgeBusySpeaking = conversationState === 'JUDGE_SPEAKING';

  return (
    <div className="relative w-full h-screen overflow-hidden flex flex-col bg-court-bg select-none">
      {/* 1. TOP OVERLAY HEADER */}
      <div className="absolute top-16 inset-x-0 z-20 px-4 md:px-8 py-2 pointer-events-none">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          {/* Phase Badge & Progress */}
          <div className="pointer-events-auto bg-black/80 backdrop-blur-md border border-white/10 px-4 py-2 rounded-2xl flex items-center space-x-3 shadow-lg">
            <div className="w-2.5 h-2.5 rounded-full bg-court-gold animate-pulse" />
            <div>
              <span className="text-[10px] uppercase tracking-wider text-court-gold font-bold block">
                {session.current_phase.replace('_', ' ').toUpperCase()}
              </span>
              <span className="text-xs text-court-cream font-medium">
                Turn {session.phase_turn} of {session.max_turns_per_phase}
              </span>
            </div>
            {/* Progress Bar */}
            <div className="w-20 sm:w-28 h-1.5 bg-white/15 rounded-full overflow-hidden ml-2">
              <div 
                className="h-full bg-gradient-to-r from-court-gold to-amber-500 transition-all duration-500" 
                style={{ width: `${phaseProgressPct}%` }}
              />
            </div>
          </div>

          {/* AI Status Badge, Language Switcher & Controls */}
          <div className="pointer-events-auto flex items-center space-x-2">
            {/* Gemini Live Provider Status Pill */}
            <div 
              className={`hidden sm:flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold backdrop-blur-md ${
                aiStatus?.is_live
                  ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300'
                  : 'bg-amber-950/70 border-amber-500/40 text-court-gold'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${aiStatus?.is_live ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
              <span>{aiStatus?.display_name || 'Gemini 2.5 Real-Time Engine'}</span>
            </div>

            {/* Language Selector: English (IN) vs Hindi */}
            <div className="flex items-center bg-black/70 backdrop-blur-md rounded-xl p-1 border border-white/10 text-xs">
              <button
                onClick={() => handleLanguageChange('en-IN')}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                  voiceLang === 'en-IN' ? 'bg-court-gold text-black shadow' : 'text-white/60 hover:text-white'
                }`}
                title="Indian English / Hinglish"
              >
                EN
              </button>
              <button
                onClick={() => handleLanguageChange('hi-IN')}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                  voiceLang === 'hi-IN' ? 'bg-court-gold text-black shadow' : 'text-white/60 hover:text-white'
                }`}
                title="हिन्दी (Hindi)"
              >
                हिन्दी
              </button>
            </div>

            {/* Universal Evidence Desk Button with Admitted Count */}
            <button
              onClick={() => {
                soundEffects.playClick();
                setShowEvidenceDrawer(!showEvidenceDrawer);
              }}
              className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-black/70 hover:bg-black/90 border border-white/15 hover:border-court-gold text-xs font-semibold text-court-cream transition-all shadow-lg active:scale-95"
              title="Open Evidence Bench & Exhibits"
            >
              <Layers size={14} className="text-court-gold" />
              <span>Evidence ({admittedCount}/{totalEvidence})</span>
            </button>

            {/* STEP 4: Developer-Only Voice Output Verification Button */}
            <button
              onClick={() => {
                soundEffects.playClick();
                courtroomVoiceOutput.unlockAudio();
                const res = speakLastAiResponse();
                if (res) {
                  setVoiceTestStatus(`[VOICE TEST] Speaking ${res.speaker}: "${res.text.slice(0, 40)}..."`);
                  setTimeout(() => setVoiceTestStatus(null), 4500);
                } else {
                  setVoiceTestStatus('[VOICE TEST] No AI response found in dialogue history.');
                  setTimeout(() => setVoiceTestStatus(null), 3500);
                }
              }}
              className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-purple-900/80 hover:bg-purple-800 border border-purple-400/50 hover:border-purple-300 text-xs font-bold text-purple-200 transition-all shadow-lg active:scale-95 cursor-pointer"
              title="Test browser speech playback using actual last displayed Judge or Lawyer dialogue"
            >
              <Volume2 size={14} className="text-purple-300 animate-pulse" />
              <span className="font-mono tracking-tight">SPEAK LAST AI RESPONSE</span>
            </button>

            {/* UNIVERSAL PERSISTENT GIVE VERDICT BUTTON */}
            <button
              onClick={async () => {
                soundEffects.playGavel();
                await assessVerdictReadiness();
              }}
              disabled={isLoading || isAssessingVerdict}
              className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-700 hover:from-amber-400 hover:to-amber-600 text-black font-extrabold text-xs tracking-wider shadow-lg shadow-amber-900/40 transition-all border border-amber-300/40 active:scale-95"
              title="Request Judicial Assessment & Final Verdict for this case"
            >
              <Gavel size={15} className="text-black" />
              <span>{isAssessingVerdict ? 'ASSESSING...' : 'GIVE VERDICT'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Developer Voice Test Notification Banner */}
      <AnimatePresence>
        {voiceTestStatus && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute top-28 inset-x-0 z-30 flex justify-center pointer-events-none px-4"
          >
            <div className="bg-purple-950/95 border border-purple-400 text-purple-200 px-4 py-2 rounded-xl text-xs font-mono shadow-2xl flex items-center space-x-2">
              <Volume2 size={16} className="text-purple-300 animate-pulse" />
              <span>{voiceTestStatus}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Barge-In / Interruption Banner */}
      <AnimatePresence>
        {conversationState === 'AI_INTERRUPTING' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="absolute top-24 inset-x-0 z-30 flex justify-center pointer-events-none px-4"
          >
            <div className="bg-red-600/90 text-white px-5 py-2.5 rounded-full font-bold text-xs flex items-center space-x-2 shadow-2xl backdrop-blur-md border border-white/30 animate-pulse">
              <Zap size={16} className="text-yellow-300 animate-spin" />
              <span>Interruption Registered — Floor ceded to counsel</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* AI Adversarial Evidence Presentation Banner */}
      <AnimatePresence>
        {aiPresentedExhibit && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute top-28 left-4 md:left-8 z-30 max-w-sm sm:max-w-md pointer-events-auto"
          >
            <div className="bg-amber-950/90 backdrop-blur-md border border-amber-400/60 rounded-2xl p-4 shadow-2xl space-y-2 text-court-cream">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-court-gold flex items-center space-x-1.5">
                  <ShieldAlert size={16} className="text-amber-400" />
                  <span>Evidence Introduced: {aiPresentedExhibit.exhibit_label || aiPresentedExhibit.id}</span>
                </span>
                <button
                  onClick={clearAiPresentedExhibit}
                  className="p-1 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 hover:text-white"
                >
                  <X size={14} />
                </button>
              </div>
              <p className="text-xs font-semibold text-white/90">
                {aiPresentedExhibit.title}
              </p>
              <p className="text-[11px] text-white/70 italic line-clamp-2">
                {aiPresentedExhibit.description}
              </p>
              <div className="flex items-center justify-between pt-1">
                <button
                  onClick={() => {
                    setFocusedEvidence(aiPresentedExhibit);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-court-gold hover:bg-court-gold-light text-black font-extrabold text-[11px] flex items-center space-x-1 shadow transition-all"
                >
                  <Video size={12} />
                  <span>Inspect Exhibit</span>
                </button>
                <span className="text-[10px] text-court-gold/80 italic">Floor is open to challenge reliability</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. MAIN 3D COURTROOM SCENE */}
      <div className="relative flex-1 w-full h-full">
        <CourtroomScene />
      </div>

      {/* 3. ACTIVE SPEECH SUBTITLE OVERLAY (When AI Lawyer or Judge is speaking) */}
      <AnimatePresence>
        {activeSpokenSubtitle && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="absolute top-28 right-4 md:right-8 z-20 max-w-sm sm:max-w-md pointer-events-auto"
          >
            <div className="bg-black/90 backdrop-blur-md border border-court-gold/50 rounded-2xl p-4 shadow-2xl space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-court-gold flex items-center space-x-1.5">
                  <Volume2 size={15} className="animate-pulse text-court-gold" />
                  <span>{activeSpokenSubtitle.speaker}</span>
                </span>
                <button
                  onClick={handleUserBargeIn}
                  className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-[11px] font-extrabold text-white flex items-center space-x-1 shadow-md transition-all animate-pulse"
                  title="Interrupt opposing counsel immediately (or speak aloud into mic)"
                >
                  <Zap size={12} />
                  <span>Interrupt</span>
                </button>
              </div>

              <p className="text-xs sm:text-sm text-court-cream/95 font-serif italic leading-relaxed">
                "{activeSpokenSubtitle.text}"
              </p>

              {/* Speech Soundwave Indicator */}
              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center space-x-1">
                  {[...Array(12)].map((_, i) => (
                    <span
                      key={i}
                      className="w-1 bg-red-400 rounded-full animate-bounce"
                      style={{
                        height: `${(i % 4 + 2) * 4}px`,
                        animationDelay: `${i * 0.08}s`
                      }}
                    />
                  ))}
                </div>
                <span className="text-[10px] text-white/50 italic">Speak aloud or press Space to interrupt</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 4. TRANSCRIPT DIALOGUE OVERLAY (Collapsible) */}
      <div className="absolute top-28 left-4 md:left-8 z-20 max-w-sm sm:max-w-md pointer-events-auto">
        <div className="bg-black/80 backdrop-blur-md border border-white/10 rounded-2xl overflow-hidden shadow-2xl transition-all">
          <div 
            onClick={() => setShowTranscriptLog(!showTranscriptLog)}
            className="flex items-center justify-between px-3.5 py-2 bg-court-walnut/80 border-b border-white/5 cursor-pointer text-xs font-bold text-court-gold"
          >
            <div className="flex items-center space-x-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Court Record & Testimony</span>
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  replayLastSpeech('ai_lawyer');
                }}
                className="p-1 hover:text-white text-court-gold/80"
                title="Replay Opposing Counsel's Last Argument"
              >
                <RotateCcw size={13} />
              </button>
              {showTranscriptLog ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </div>
          </div>

          {showTranscriptLog && (
            <div className="p-3 max-h-48 overflow-y-auto space-y-2 text-xs">
              {session.dialogue_history.map((entry) => {
                const isPlayer = entry.speaker === 'player';
                const isJudge = entry.speaker === 'judge';

                return (
                  <div
                    key={entry.id}
                    className={`p-2.5 rounded-xl border text-xs leading-relaxed ${
                      isPlayer
                        ? 'bg-blue-950/40 border-blue-500/30 text-blue-100 ml-4'
                        : isJudge
                        ? 'bg-court-walnut/70 border-court-gold/40 text-court-gold font-serif'
                        : 'bg-red-950/40 border-red-500/30 text-red-100 mr-4'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold mb-1 text-[10px] uppercase tracking-wider">
                      <span className={isPlayer ? 'text-blue-300' : isJudge ? 'text-court-gold' : 'text-red-300'}>
                        {isPlayer ? 'Your Argument' : isJudge ? 'The Honorable Judge' : 'Opposing Counsel (Gemini)'}
                      </span>
                      {entry.cited_exhibit_id && (
                        <span className="px-1.5 py-0.2 rounded bg-black/40 text-court-gold font-mono">
                          {entry.cited_exhibit_id}
                        </span>
                      )}
                    </div>
                    <p>{entry.text}</p>
                  </div>
                );
              })}
              <div ref={transcriptEndRef} />
            </div>
          )}
        </div>
      </div>

      {/* 5. BOTTOM REAL-TIME CONVERSATIONAL VOICE HUD */}
      <div className="relative z-30 bg-court-bg/95 backdrop-blur-md border-t border-white/10 p-3 md:p-4 max-w-6xl mx-auto w-full">
        {/* Suggested Starters Carousel / Chips */}
        {suggestedStarters.length > 0 && (
          <div className="flex items-center space-x-2 overflow-x-auto pb-2 mb-2">
            <span className="text-[10px] uppercase font-bold text-court-gold flex items-center space-x-1 flex-shrink-0">
              <Sparkles size={12} />
              <span>Quick Starters:</span>
            </span>
            {suggestedStarters.map((starter, idx) => (
              <button
                key={idx}
                onClick={() => handleSelectStarter(starter)}
                className="px-3 py-1.5 rounded-lg bg-court-walnut/60 hover:bg-court-gold hover:text-black border border-white/10 text-[11px] text-court-cream/80 whitespace-nowrap transition-all flex-shrink-0"
              >
                {starter.length > 60 ? `${starter.substring(0, 60)}...` : starter}
              </button>
            ))}
          </div>
        )}

        {/* Live Spoken Argument Transcript Bubble */}
        {(liveTranscript || isEditingTranscript || voiceError) && (
          <div className="mb-2.5 p-3 rounded-2xl bg-black/80 border border-court-gold/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-lg">
            <div className="flex-1">
              <div className="flex items-center space-x-2 mb-1">
                <span className={`w-2.5 h-2.5 rounded-full ${conversationState === 'USER_SPEAKING' ? 'bg-emerald-400 animate-ping' : 'bg-court-gold'}`} />
                <span className="text-[10px] uppercase tracking-wider text-court-gold font-bold">
                  {conversationState === 'USER_SPEAKING' 
                    ? 'Capturing Your Live Speech (Pausing commits automatically)...' 
                    : 'Transcribed Thought'}
                </span>
                {voiceLang === 'hi-IN' && (
                  <span className="text-[9px] bg-court-gold/20 text-court-gold px-1.5 py-0.5 rounded font-bold">हिन्दी / Hinglish</span>
                )}
              </div>

              {isEditingTranscript ? (
                <div className="flex items-center space-x-2">
                  <input
                    type="text"
                    value={editableTranscript}
                    onChange={(e) => setEditableTranscript(e.target.value)}
                    className="flex-1 bg-black/60 border border-court-gold/50 rounded-lg px-2.5 py-1 text-xs text-court-cream focus:outline-none"
                    autoFocus
                  />
                  <button
                    onClick={handleCommitEditedTranscript}
                    className="px-3 py-1 bg-court-gold text-black rounded-lg text-xs font-bold hover:brightness-110"
                  >
                    Submit
                  </button>
                </div>
              ) : (
                <p className="text-xs sm:text-sm text-court-cream/95 font-medium italic">
                  {liveTranscript ? `"${liveTranscript}"` : 'Listening for your spoken voice...'}
                </p>
              )}

              {voiceError && (
                <p className="text-[11px] text-red-400 mt-1 font-medium">{voiceError}</p>
              )}
            </div>

            {liveTranscript && !isEditingTranscript && (
              <div className="flex items-center space-x-2 flex-shrink-0">
                <button
                  onClick={() => {
                    setEditableTranscript(liveTranscript);
                    setIsEditingTranscript(true);
                  }}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/70 text-xs flex items-center space-x-1"
                  title="Correct / Edit transcription text"
                >
                  <Edit3 size={13} />
                  <span>Edit</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* PRIMARY REAL-TIME VOICE DOCK */}
        <div className="flex items-center space-x-3">
          {/* OBJECTION Trigger Button */}
          <div className="relative">
            <button
              onClick={() => { soundEffects.playClick(); setShowObjectionMenu(!showObjectionMenu); }}
              className="px-3.5 py-3 rounded-2xl bg-red-900/60 hover:bg-red-800 border border-red-500/40 text-red-200 font-extrabold text-xs flex items-center space-x-1.5 transition-all shadow-court-burgundy"
            >
              <AlertTriangle size={16} />
              <span className="hidden sm:inline">OBJECTION!</span>
            </button>

            {/* Objection Types Menu */}
            {showObjectionMenu && (
              <div className="absolute bottom-14 left-0 w-64 bg-court-bg border border-red-500/50 rounded-2xl p-2 shadow-2xl z-50 space-y-1">
                <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-red-400 font-bold">
                  {difficulty === 'beginner' ? 'Point Out an Unfair Argument' : 'Select Legal Ground'}
                </div>
                {[
                  { id: 'contradicts_evidence', label: difficulty === 'beginner' ? "❌ Doesn't Match the Clues" : 'Contradicts the Evidence' },
                  { id: 'unsupported_claim', label: difficulty === 'beginner' ? "❓ Just a Guess Without Proof" : 'Unsupported Claim' },
                  { id: 'irrelevant', label: difficulty === 'beginner' ? "🚫 Doesn't Matter for This Case" : 'Irrelevant' },
                  { id: 'leading_question', label: difficulty === 'beginner' ? "🗣️ Putting Words in Their Mouth" : 'Leading Question' },
                ].map((obj) => (
                  <button
                    key={obj.id}
                    onClick={() => handleRaiseObjection(obj.id as any)}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs text-white/90 hover:bg-red-950/80 hover:text-white border border-transparent hover:border-red-500/30 transition-all font-medium"
                  >
                    {obj.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Exhibit Citation Selector Dropdown (Approved Exhibits Only) */}
          <div className="flex items-center space-x-1.5">
            <select
              value={selectedExhibitId}
              onChange={(e) => setSelectedExhibitId(e.target.value)}
              className="bg-black/50 border border-white/15 rounded-2xl px-3 py-3 text-xs text-court-gold font-semibold focus:outline-none focus:border-court-gold max-w-[130px] sm:max-w-[170px] truncate"
            >
              <option value="">Cite Exhibit...</option>
              {courtExhibits.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.id}: {ev.title.substring(0, 18)}... {ev.status === 'accepted' ? '(Admitted)' : ''}
                </option>
              ))}
            </select>

            {/* Direct "Submit Evidence to Judge" Action Button */}
            <button
              onClick={async () => {
                soundEffects.playClick();
                if (selectedExhibitId) {
                  const ex = courtExhibits.find(e => e.id === selectedExhibitId);
                  await submitEvidenceToJudge(selectedExhibitId);
                  setSubmissionSuccessToast({
                    label: ex?.exhibit_label || selectedExhibitId,
                    text: 'Formally submitted to Judge for evaluation and record entry'
                  });
                  setTimeout(() => setSubmissionSuccessToast(null), 4000);
                } else {
                  // If no exhibit is chosen in dropdown, open evidence bench
                  setShowEvidenceDrawer(true);
                }
              }}
              disabled={isLoading || isPresentingEvidence}
              className="flex items-center space-x-1.5 px-3.5 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-700 hover:from-amber-400 hover:to-amber-600 text-black font-extrabold text-xs shadow-lg transition-all active:scale-95 border border-amber-300/40"
              title="Submit chosen exhibit to the Judge for admission into trial record"
            >
              <Gavel size={15} />
              <span className="hidden sm:inline">Submit Evidence to Judge</span>
              <span className="sm:hidden">Submit</span>
            </button>

            {/* Evidence Bench Drawer Toggle */}
            <button
              onClick={() => {
                soundEffects.playClick();
                setShowEvidenceDrawer(!showEvidenceDrawer);
              }}
              className={`flex items-center space-x-1.5 px-3 py-3 rounded-2xl border transition-all text-xs font-bold shadow-lg ${
                showEvidenceDrawer
                  ? 'bg-court-gold text-black border-court-gold'
                  : 'bg-black/50 hover:bg-black/70 text-court-cream border-white/15 hover:border-court-gold'
              }`}
              title="Open Case Evidence Bench & Exhibits"
            >
              <Layers size={15} className={showEvidenceDrawer ? 'text-black' : 'text-court-gold'} />
              <span className="hidden md:inline">Bench ({admittedCount}/{totalEvidence})</span>
            </button>
          </div>

          {/* CENTRAL HANDS-FREE VOICE CONVERSATION STATUS DOCK */}
          <div className="flex-1 flex items-center justify-center">
            {isAIBusySpeaking ? (
              // AI is speaking -> Show Barge-In Button + Waveform
              <button
                onClick={handleUserBargeIn}
                className="w-full max-w-md py-3 px-4 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 text-white font-extrabold text-xs sm:text-sm tracking-wide flex items-center justify-center space-x-3 shadow-2xl hover:brightness-110 active:scale-95 transition-all ring-2 ring-red-400/50"
              >
                <Zap size={18} className="animate-bounce text-amber-300" />
                <span>OPPONENT SPEAKING — TAP OR SPEAK TO INTERRUPT</span>
                {/* Small wave */}
                <div className="flex items-center space-x-1 ml-2">
                  <span className="w-1 h-3 bg-white rounded-full animate-ping" />
                  <span className="w-1 h-4 bg-white rounded-full animate-bounce" />
                </div>
              </button>
            ) : conversationState === 'AI_INTERRUPTING' ? (
              // Barge-in in progress
              <div className="w-full max-w-md py-3 px-4 rounded-2xl bg-amber-500 text-black font-extrabold text-xs sm:text-sm tracking-wider flex items-center justify-center space-x-2 animate-pulse shadow-lg">
                <Zap size={18} />
                <span>INTERRUPTION REGISTERED! FLOOR IS YOURS...</span>
              </div>
            ) : conversationState === 'PROCESSING_ARGUMENT' || isLoading ? (
              // Gemini Processing Counter-Argument
              <div className="w-full max-w-md py-3 px-4 rounded-2xl bg-court-walnut/90 border border-court-gold/40 text-court-gold font-bold text-xs sm:text-sm tracking-wide flex items-center justify-center space-x-3 shadow-lg">
                <div className="w-4 h-4 border-2 border-court-gold border-t-transparent rounded-full animate-spin" />
                <span>GEMINI 2.5 ANALYZING & FORMULATING COUNTER...</span>
              </div>
            ) : isJudgeBusySpeaking ? (
              // Judge presiding
              <div className="w-full max-w-md py-3 px-4 rounded-2xl bg-court-walnut/80 border border-white/10 text-court-cream font-medium text-xs sm:text-sm flex items-center justify-center space-x-2">
                <Gavel size={16} className="text-court-gold" />
                <span>THE HONORABLE JUDGE IS PRESIDING...</span>
              </div>
            ) : (
              // Active Continuous Listening Mode (Hands-Free Speech)
              <div className={`w-full max-w-md py-3 px-5 rounded-2xl border transition-all flex items-center justify-between shadow-xl ${
                conversationState === 'USER_SPEAKING'
                  ? 'bg-emerald-950/80 border-emerald-500/60 ring-2 ring-emerald-500/30'
                  : isAutoVoiceActive
                  ? 'bg-black/70 border-court-gold/40'
                  : 'bg-black/50 border-white/10'
              }`}>
                <div className="flex items-center space-x-3">
                  <div className={`p-2 rounded-xl ${
                    conversationState === 'USER_SPEAKING' 
                      ? 'bg-emerald-500 text-black animate-pulse' 
                      : isAutoVoiceActive
                      ? 'bg-court-gold text-black'
                      : 'bg-white/10 text-white/50'
                  }`}>
                    <Mic size={16} />
                  </div>
                  <div>
                    <span className="text-xs font-extrabold text-court-cream block leading-tight">
                      {conversationState === 'USER_SPEAKING'
                        ? 'Listening to your argument...'
                        : isAutoVoiceActive
                        ? 'Mic Active (Continuous Live Court)'
                        : 'Voice Input Paused'}
                    </span>
                    <span className="text-[10px] text-court-cream/60">
                      {conversationState === 'USER_SPEAKING'
                        ? 'Pause when finished — auto-responds'
                        : isAutoVoiceActive
                        ? `Speak freely in ${voiceLang === 'hi-IN' ? 'Hindi / Hinglish' : 'English'}`
                        : 'Tap mic button to resume'}
                    </span>
                  </div>
                </div>

                {/* Animated Soundwave Visualizer */}
                <div className="flex items-center space-x-1 px-2">
                  {[...Array(6)].map((_, i) => (
                    <span
                      key={i}
                      className={`w-1 rounded-full transition-all ${
                        conversationState === 'USER_SPEAKING'
                          ? 'bg-emerald-400 animate-pulse'
                          : isAutoVoiceActive
                          ? 'bg-court-gold/60'
                          : 'bg-white/20'
                      }`}
                      style={{
                        height: conversationState === 'USER_SPEAKING' ? `${(i % 3 + 2) * 6}px` : '6px',
                        animationDelay: `${i * 0.1}s`
                      }}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Toggle Continuous Mic On/Off */}
          <button
            onClick={toggleContinuousVoice}
            className={`p-3 rounded-2xl border transition-all ${
              isAutoVoiceActive 
                ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300 hover:bg-emerald-900/80' 
                : 'bg-red-950/70 border-red-500/40 text-red-300 hover:bg-red-900/80'
            }`}
            title={isAutoVoiceActive ? "Pause hands-free microphone" : "Resume hands-free microphone"}
          >
            {isAutoVoiceActive ? <Mic size={18} /> : <MicOff size={18} />}
          </button>

          {/* Toggle Keyboard Input Drawer Fallback */}
          <button
            onClick={() => setShowManualTextInput(!showManualTextInput)}
            className={`p-3 rounded-2xl border transition-all ${
              showManualTextInput 
                ? 'bg-court-gold text-black border-court-gold' 
                : 'bg-white/5 hover:bg-white/10 border-white/10 text-white/70'
            }`}
            title="Toggle Keyboard Text Input Fallback (Accessibility)"
          >
            <Keyboard size={18} />
          </button>
        </div>

        {/* Expandable Manual Text Input Fallback */}
        {showManualTextInput && (
          <div className="mt-3 pt-3 border-t border-white/10 flex items-center space-x-2">
            <input
              type="text"
              placeholder={isLoading ? "Awaiting opponent..." : "Type legal argument manually if microphone is unavailable..."}
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendManualArgument()}
              disabled={isLoading}
              className="flex-1 bg-black/60 border border-white/15 rounded-xl px-4 py-2 text-xs text-court-cream focus:outline-none focus:border-court-gold"
            />
            <button
              onClick={handleSendManualArgument}
              disabled={isLoading || !manualText.trim()}
              className="px-4 py-2 rounded-xl bg-court-gold text-black font-bold text-xs hover:bg-court-gold-light transition-all flex items-center space-x-1"
            >
              <span>Argue</span>
              <Send size={13} />
            </button>
          </div>
        )}
      </div>

      {/* Focused Evidence Video Modal */}
      {focusedEvidence && (
        <EvidencePlayerModal
          evidence={focusedEvidence}
          onClose={() => setFocusedEvidence(null)}
        />
      )}

      {/* Universal Verdict Readiness Assessment Modal */}
      <AnimatePresence>
        {verdictReadiness && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-lg bg-court-bg border border-court-gold/40 rounded-2xl shadow-2xl p-6 text-court-cream space-y-5"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center space-x-2.5">
                  <div className={`p-2 rounded-xl ${verdictReadiness.is_ready ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-court-gold'}`}>
                    <Gavel size={22} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold font-court-title text-court-gold">
                      {verdictReadiness.is_ready ? 'Court Ready for Verdict' : 'Trial In Progress — Not Ready'}
                    </h3>
                    <p className="text-xs text-white/60">
                      Judicial Readiness Evaluation
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => clearVerdictReadiness()}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Judicial Feedback Box */}
              <div className={`p-4 rounded-xl border text-xs leading-relaxed space-y-2 ${
                verdictReadiness.is_ready 
                  ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200' 
                  : 'bg-amber-950/40 border-court-gold/40 text-amber-200'
              }`}>
                <div className="font-bold flex items-center space-x-1.5 text-court-gold">
                  <span>Judge's Assessment:</span>
                </div>
                <p className="italic">"{verdictReadiness.reason}"</p>
                {verdictReadiness.suggested_next_steps && verdictReadiness.suggested_next_steps.length > 0 && (
                  <div className="text-white/80 pt-1 border-t border-white/10 space-y-1">
                    <span className="font-semibold text-court-gold">Court Recommendations: </span>
                    <ul className="list-disc list-inside space-y-0.5 text-court-cream/80">
                      {verdictReadiness.suggested_next_steps.map((step, idx) => (
                        <li key={idx}>{step}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Requirement Checklist */}
              <div className="space-y-2 text-xs">
                <h4 className="font-bold text-white/80 uppercase tracking-wider text-[11px]">
                  Judicial Requirements Checklist
                </h4>
                <div className="space-y-2">
                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-black/40 border border-white/10">
                    <div className="flex items-center space-x-2">
                      {verdictReadiness.reviewed_evidence_count >= verdictReadiness.required_evidence_count ? (
                        <CheckCircle2 size={16} className="text-emerald-400" />
                      ) : (
                        <AlertTriangle size={16} className="text-amber-400" />
                      )}
                      <span>Admitted Evidence Exhibits</span>
                    </div>
                    <span className="font-mono font-bold text-court-gold">
                      {verdictReadiness.reviewed_evidence_count} / {verdictReadiness.required_evidence_count} admitted
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-black/40 border border-white/10">
                    <div className="flex items-center space-x-2">
                      {verdictReadiness.arguments_count >= 1 ? (
                        <CheckCircle2 size={16} className="text-emerald-400" />
                      ) : (
                        <AlertTriangle size={16} className="text-amber-400" />
                      )}
                      <span>Substantive Trial Arguments</span>
                    </div>
                    <span className="font-mono font-bold text-court-gold">
                      {verdictReadiness.arguments_count} presented
                    </span>
                  </div>
                </div>

                {/* Missing Elements (if any) */}
                {verdictReadiness.missing_elements && verdictReadiness.missing_elements.length > 0 && (
                  <div className="p-3 rounded-lg bg-black/30 border border-white/10 space-y-1.5 mt-2">
                    <span className="text-[11px] font-bold text-rose-300">Action items before ruling:</span>
                    <ul className="list-disc list-inside space-y-1 text-[11px] text-white/70">
                      {verdictReadiness.missing_elements.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end space-x-3 pt-2">
                <button
                  onClick={() => clearVerdictReadiness()}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white/80 font-bold text-xs transition-colors"
                >
                  Continue Trial
                </button>

                {verdictReadiness.is_ready ? (
                  <button
                    onClick={async () => {
                      clearVerdictReadiness();
                      await confirmFinalVerdict();
                    }}
                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 text-white font-extrabold text-xs shadow-lg shadow-emerald-900/30 transition-all flex items-center space-x-1.5"
                  >
                    <Gavel size={15} />
                    <span>DELIVER FINAL VERDICT</span>
                  </button>
                ) : (
                  <button
                    onClick={async () => {
                      clearVerdictReadiness();
                      await confirmFinalVerdict();
                    }}
                    className="px-4 py-2 rounded-xl bg-amber-600/80 hover:bg-amber-600 text-black font-extrabold text-xs transition-all flex items-center space-x-1.5"
                    title="Render verdict prematurely with penalty for incomplete evidence"
                  >
                    <AlertTriangle size={14} />
                    <span>Request Ruling Anyway</span>
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dedicated Voice-Triggered Verdict Confirmation Modal */}
      <AnimatePresence>
        {(showVerdictConfirmationModal || conversationState === 'VERDICT_CONFIRMATION_REQUIRED') && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-lg bg-court-bg border-2 border-court-gold/60 rounded-2xl shadow-2xl p-6 text-court-cream space-y-5"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center space-x-3">
                  <div className="p-2.5 rounded-xl bg-amber-500/20 text-court-gold border border-amber-500/30">
                    <Gavel size={24} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold font-court-title text-court-gold">
                      Confirm Final Verdict Request
                    </h3>
                    <p className="text-xs text-white/60">
                      Judicial Ruling & Trial Conclusion
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => cancelVerdictRequest()}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Judicial Confirmation Prompt Box */}
              <div className="p-4 rounded-xl border border-court-gold/40 bg-amber-950/40 text-amber-100 text-xs leading-relaxed space-y-2">
                <div className="font-bold flex items-center space-x-1.5 text-court-gold">
                  <AlertCircle size={15} />
                  <span>Judge's Requirement:</span>
                </div>
                <p className="italic text-sm">
                  "A request for final verdict has been entered. Counsel, please confirm if you wish to conclude all arguments and receive the court's decree."
                </p>
                <p className="text-[11px] text-white/70 pt-1 border-t border-white/10">
                  Confirming submits the full case record, all admitted evidence exhibits, and dialogue history for judicial evaluation under applicable statutory provisions.
                </p>
              </div>

              {/* Voice Listening Pill */}
              <div className="p-3 rounded-xl bg-black/50 border border-white/10 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white/80 flex items-center space-x-1.5">
                    <Mic size={14} className="text-court-gold animate-pulse" />
                    <span>Listening for Voice Command:</span>
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-court-gold/20 text-court-gold font-mono">
                    Hands-Free Active
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2 rounded-lg bg-emerald-950/40 border border-emerald-500/30 text-emerald-300">
                    <span className="font-bold block text-emerald-400">To Confirm:</span>
                    Say: "Yes, deliver the verdict" or "Confirm"
                  </div>
                  <div className="p-2 rounded-lg bg-rose-950/40 border border-rose-500/30 text-rose-300">
                    <span className="font-bold block text-rose-400">To Cancel:</span>
                    Say: "Continue the trial" or "Cancel"
                  </div>
                </div>
                {liveTranscript && (
                  <div className="text-[11px] text-court-gold italic pt-1 truncate">
                    Heard: "{liveTranscript}"
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end space-x-3 pt-2">
                <button
                  onClick={() => cancelVerdictRequest()}
                  className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white/80 font-bold text-xs transition-colors flex items-center space-x-1.5"
                >
                  <XCircle size={15} />
                  <span>Continue Trial</span>
                </button>

                <button
                  onClick={async () => {
                    await confirmFinalVerdict();
                  }}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-700 hover:from-amber-400 hover:to-amber-600 text-black font-extrabold text-xs shadow-lg shadow-amber-900/40 transition-all flex items-center space-x-1.5 active:scale-95"
                >
                  <CheckCircle2 size={16} />
                  <span>CONFIRM FINAL VERDICT</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 6. SUBMISSION SUCCESS TOAST NOTIFICATION */}
      <AnimatePresence>
        {submissionSuccessToast && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="fixed top-20 right-6 z-50 max-w-md bg-emerald-950/95 border-2 border-emerald-400 rounded-2xl shadow-2xl p-4 text-emerald-100 flex items-start space-x-3 backdrop-blur-md"
          >
            <div className="p-2 bg-emerald-500 text-black rounded-xl font-bold flex-shrink-0">
              <Gavel size={20} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center space-x-2">
                <span className="text-xs uppercase font-extrabold tracking-wider text-emerald-300">
                  Evidence Admitted to Trial Record
                </span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-800 text-emerald-100 text-[10px] font-mono font-bold">
                  {submissionSuccessToast.label}
                </span>
              </div>
              <p className="text-xs text-emerald-200/90 mt-1 leading-snug">
                {submissionSuccessToast.text}
              </p>
              <p className="text-[10px] text-emerald-300/70 mt-1 italic">
                The Judge has received the exhibit and recorded judicial remarks.
              </p>
            </div>
            <button
              onClick={() => setSubmissionSuccessToast(null)}
              className="text-emerald-400 hover:text-white transition-colors"
            >
              <X size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 7. CASE EVIDENCE BENCH DRAWER / MODAL */}
      <AnimatePresence>
        {showEvidenceDrawer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-end bg-black/75 backdrop-blur-sm"
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="w-full max-w-2xl h-full bg-court-bg border-l border-court-gold/30 shadow-2xl flex flex-col text-court-cream"
            >
              {/* Drawer Header */}
              <div className="p-5 border-b border-white/10 flex items-center justify-between bg-court-walnut/70">
                <div className="flex items-center space-x-3">
                  <div className="p-2.5 rounded-xl bg-court-gold/20 text-court-gold border border-court-gold/30">
                    <Layers size={22} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold font-court-title text-court-gold">
                      Case Evidence Bench & Exhibits
                    </h2>
                    <p className="text-xs text-court-cream/70">
                      Browse exhibits, inspect media provenance, and submit to the Judge
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-black/40 border border-court-gold/30 text-court-gold">
                    {admittedCount} / {totalEvidence} Admitted
                  </span>
                  <button
                    onClick={() => setShowEvidenceDrawer(false)}
                    className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition-colors"
                  >
                    <X size={20} />
                  </button>
                </div>
              </div>

              {/* Drawer Content */}
              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {courtExhibits.length === 0 ? (
                  <div className="text-center py-16 text-court-cream/60">
                    <Layers size={40} className="mx-auto mb-3 opacity-30" />
                    <p className="font-semibold text-sm">No evidence exhibits registered for this case.</p>
                    <p className="text-xs mt-1 text-court-cream/40">Exhibits will populate once generated or loaded by the court registry.</p>
                  </div>
                ) : (
                  courtExhibits.map((exhibit) => {
                    const anyEx = exhibit as any;
                    const isAdmitted = exhibit.status === 'accepted' || !!anyEx.accepted;
                    const mediaUrl = anyEx.file_url || exhibit.source_url || anyEx.visual_asset_data?.video_url || anyEx.visual_asset_data?.image_url;
                    const isVideo = exhibit.evidence_type === 'video' || exhibit.is_animated || !!(mediaUrl && (mediaUrl.endsWith('.mp4') || mediaUrl.endsWith('.webm')));
                    const isImage = !isVideo && !!(mediaUrl && (mediaUrl.endsWith('.png') || mediaUrl.endsWith('.jpg') || mediaUrl.endsWith('.jpeg') || exhibit.poster_url));
                    const displayMediaUrl = mediaUrl || exhibit.poster_url;
                    const relevanceText = exhibit.relevance || anyEx.what_it_proves || exhibit.critical_fact || exhibit.balanced_analysis?.can_establish?.join('; ');
                    const limitationsText = anyEx.what_it_cannot_prove || anyEx.limitations?.join('; ') || exhibit.balanced_analysis?.limitations?.join('; ');

                    return (
                      <div
                        key={exhibit.id}
                        className={`p-4 rounded-2xl border transition-all ${
                          isAdmitted
                            ? 'bg-emerald-950/20 border-emerald-500/40 shadow-emerald-950/30'
                            : 'bg-black/40 border-white/10 hover:border-court-gold/40'
                        }`}
                      >
                        {/* Exhibit Header */}
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center space-x-2 flex-wrap gap-y-1 mb-1">
                              <span className="px-2 py-0.5 rounded bg-court-gold/20 text-court-gold font-mono font-bold text-xs uppercase">
                                {exhibit.exhibit_label || exhibit.id}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-white/10 text-court-cream/80 text-[11px] uppercase tracking-wider font-semibold">
                                {(exhibit.evidence_type || anyEx.type || 'document').replace(/_/g, ' ')}
                              </span>
                              {isAdmitted ? (
                                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[11px] font-bold border border-emerald-500/30">
                                  <CheckCircle2 size={12} />
                                  <span>Admitted to Record</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 text-[11px] font-medium border border-amber-500/20">
                                  <AlertTriangle size={12} />
                                  <span>Pending Submission</span>
                                </span>
                              )}
                            </div>
                            <h3 className="font-bold text-court-cream text-sm">
                              {exhibit.title}
                            </h3>
                          </div>
                        </div>

                        {/* Media or Document Preview Box */}
                        {exhibit.document_content ? (
                          <div 
                            onClick={() => setFocusedEvidence(exhibit)}
                            className="relative mb-3 rounded-xl overflow-hidden bg-[#070d18] border border-white/10 group cursor-pointer p-4 hover:border-court-gold/40 transition-colors"
                          >
                            <div className="flex items-center justify-between text-[11px] font-mono text-court-gold mb-1.5">
                              <div className="flex items-center space-x-1.5">
                                <FileText size={14} />
                                <span className="font-bold">CERTIFIED LEGAL DOCUMENT</span>
                              </div>
                              {exhibit.pdf_url && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-court-gold text-[10px] font-bold">
                                  PDF
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-court-cream/80 font-mono line-clamp-3 bg-black/40 p-2.5 rounded-lg border border-white/5 leading-relaxed italic">
                              "{exhibit.document_content.slice(0, 180)}..."
                            </p>
                            <div className="mt-2 flex items-center justify-between text-[10px] text-white/50">
                              <span>Click to open full document & submit</span>
                              <span className="text-court-gold font-bold flex items-center space-x-1 group-hover:translate-x-0.5 transition-transform">
                                <Eye size={12} />
                                <span>Inspect Document</span>
                              </span>
                            </div>
                          </div>
                        ) : displayMediaUrl ? (
                          <div 
                            onClick={() => setFocusedEvidence(exhibit)}
                            className="relative mb-3 rounded-xl overflow-hidden bg-black/60 border border-white/10 group cursor-pointer aspect-video max-h-48 flex items-center justify-center"
                          >
                            {isVideo ? (
                              <div className="relative w-full h-full flex items-center justify-center bg-zinc-900">
                                <video
                                  src={displayMediaUrl.startsWith('http') ? displayMediaUrl : `http://localhost:8000${displayMediaUrl}`}
                                  className="w-full h-full object-cover opacity-75 group-hover:opacity-90 transition-opacity"
                                  muted
                                  playsInline
                                />
                                <div className="absolute inset-0 flex items-center justify-center bg-black/30 group-hover:bg-black/10 transition-colors">
                                  <div className="p-3 rounded-full bg-court-gold/90 text-black shadow-lg transform group-hover:scale-110 transition-transform">
                                    <Play size={20} className="fill-black" />
                                  </div>
                                </div>
                                <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/80 text-[10px] text-white/80 font-mono">
                                  Playable AI Video
                                </span>
                              </div>
                            ) : isImage ? (
                              <div className="relative w-full h-full flex items-center justify-center bg-zinc-900">
                                <img
                                  src={displayMediaUrl.startsWith('http') ? displayMediaUrl : `http://localhost:8000${displayMediaUrl}`}
                                  alt={exhibit.title}
                                  className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                                />
                                <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/80 text-[10px] text-white/80 font-mono">
                                  AI Visual Evidence
                                </span>
                              </div>
                            ) : (
                              <div className="flex flex-col items-center justify-center p-6 text-court-cream/70">
                                <FileText size={32} className="text-court-gold mb-2" />
                                <span className="text-xs font-semibold">{exhibit.title}</span>
                                <span className="text-[10px] text-court-cream/50 mt-1">Official Forensic Document / Registry Record</span>
                              </div>
                            )}

                            <div className="absolute top-2 right-2 px-2 py-1 rounded bg-black/70 text-[10px] text-court-gold font-bold flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <Eye size={12} />
                              <span>Click to Inspect</span>
                            </div>
                          </div>
                        ) : null}

                        {/* Description */}
                        <p className="text-xs text-court-cream/80 mb-3 leading-relaxed">
                          {exhibit.description}
                        </p>

                        {/* Evidence Intelligence Metadata: Provenance, Relevance & Limitations */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] mb-3 p-2.5 rounded-xl bg-black/40 border border-white/5">
                          {exhibit.provenance && (
                            <div>
                              <span className="font-bold text-blue-400 block mb-0.5">Source & Provenance:</span>
                              <span className="text-court-cream/70">{exhibit.provenance}</span>
                            </div>
                          )}
                          {relevanceText && (
                            <div>
                              <span className="font-bold text-emerald-400 block mb-0.5">Legal Relevance:</span>
                              <span className="text-court-cream/70">{relevanceText}</span>
                            </div>
                          )}
                          {limitationsText && (
                            <div className="md:col-span-2 pt-1 border-t border-white/5">
                              <span className="font-bold text-amber-400 block mb-0.5">Evidentiary Limitations:</span>
                              <span className="text-court-cream/70">{limitationsText}</span>
                            </div>
                          )}
                        </div>

                        {/* Action Buttons */}
                        <div className="flex items-center justify-end space-x-2 pt-2 border-t border-white/10">
                          {getCaseOrigin(activeCase) === 'predefined' && isVideo && !isAdmitted && (
                            <button
                              onClick={() => setFocusedEvidence(exhibit)}
                              className="px-2.5 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-court-gold border border-amber-500/30 text-xs font-medium flex items-center space-x-1 transition-colors"
                              title="Refine AI Video Reconstruction"
                            >
                              <RefreshCw size={12} />
                              <span>Refine</span>
                            </button>
                          )}

                          <button
                            onClick={() => setFocusedEvidence(exhibit)}
                            className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-court-cream text-xs font-medium flex items-center space-x-1 transition-colors"
                          >
                            <Eye size={13} />
                            <span>Inspect</span>
                          </button>

                          <button
                            onClick={async () => {
                              await submitEvidenceToJudge(exhibit.id);
                              setSubmissionSuccessToast({
                                label: exhibit.exhibit_label || exhibit.id,
                                text: `Formally submitted "${exhibit.title}" to the Judge. Admitted into trial record.`
                              });
                              setTimeout(() => setSubmissionSuccessToast(null), 5000);
                            }}
                            disabled={isAdmitted || isLoading || isPresentingEvidence}
                            className={`px-4 py-1.5 rounded-xl text-xs font-extrabold flex items-center space-x-1.5 transition-all shadow-md ${
                              isAdmitted
                                ? 'bg-emerald-900/40 text-emerald-300 border border-emerald-500/40 cursor-default'
                                : 'bg-gradient-to-r from-amber-500 to-amber-700 hover:from-amber-400 hover:to-amber-600 text-black active:scale-95 shadow-amber-900/30'
                            }`}
                          >
                            <Gavel size={14} />
                            <span>{isAdmitted ? '✓ Admitted into Record' : 'Submit Evidence to Judge'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Drawer Footer */}
              <div className="p-4 border-t border-white/10 bg-court-walnut/60 flex items-center justify-between text-xs">
                <span className="text-court-cream/60">
                  Admitted evidence is weighed by the court in the final judgment decree.
                </span>
                <button
                  onClick={() => setShowEvidenceDrawer(false)}
                  className="px-4 py-2 rounded-xl bg-court-gold text-black font-bold hover:brightness-110 transition-all"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

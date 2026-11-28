import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Wand2, Upload, Plus, FileText, Video, Eye, 
  RotateCcw, ArrowRight, Shield, Scale, AlertTriangle, 
  CheckCircle2, Clock, MapPin, Sparkles, FolderArchive, 
  Layers, UserCheck, Play, ArrowLeft, RefreshCw,
  Globe, ExternalLink, BookOpen, Search, Cpu, Check, ChevronDown, ChevronUp, PenTool
} from 'lucide-react';
import { useGameStore } from '../../store/useGameStore';
import { 
  EvidenceItem, LawyerSide, DifficultyLevel, 
  EvidenceType, CustomEvidenceCreateRequest 
} from '../../types';
import { soundEffects } from '../audio/SoundEffects';
import { EvidencePlayerModal } from '../evidence/EvidencePlayerModal';
import { EvidenceSketchCanvas } from '../evidence/EvidenceSketchCanvas';

export const CustomCasePrepScreen: React.FC = () => {
  const {
    customInterpretation,
    customCase,
    isGeneratingCustomCase,
    generationStep,
    generateAllCustomCase,
    uploadCustomEvidence,
    addManualEvidence,
    regenerateCustomExhibit,
    startCustomTrial,
    playerSide,
    setPlayerSide,
    difficulty,
    setDifficulty,
    setScreen,
    focusedEvidence,
    setFocusedEvidence
  } = useGameStore();

  const [activeCategoryTab, setActiveCategoryTab] = useState<string>('all');
  const [showUploadModal, setShowUploadModal] = useState<boolean>(false);
  const [showManualCreateModal, setShowManualCreateModal] = useState<boolean>(false);
  const [showSketchModal, setShowSketchModal] = useState<boolean>(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Manual evidence form state
  const [manualTitle, setManualTitle] = useState('');
  const [manualCategory, setManualCategory] = useState('cctv_video');
  const [manualType, setManualType] = useState<EvidenceType>('video');
  const [manualDesc, setManualDesc] = useState('');
  const [manualCriticalFact, setManualCriticalFact] = useState('');
  const [manualSupportsSide, setManualSupportsSide] = useState<LawyerSide>('defense');
  const [manualTimecode, setManualTimecode] = useState('00:03');
  const [manualTimeDesc, setManualTimeDesc] = useState('Key occurrence observed');

  // Individual exhibit regeneration state
  const [regeneratingExhibitId, setRegeneratingExhibitId] = useState<string | null>(null);
  const [regenInstruction, setRegenInstruction] = useState('');
  const [showRegenModal, setShowRegenModal] = useState(false);
  const [isResearchExpanded, setIsResearchExpanded] = useState(true);

  const activeCaseData = customCase || null;
  const isCriminal = customInterpretation?.case_type?.toLowerCase().includes('crim') || 
                     customInterpretation?.title?.toLowerCase().includes('state') || 
                     false;

  // Option A: Handle File Upload
  const handleFileUpload = async () => {
    if (!selectedFile) {
      setUploadError('Please select a file to upload.');
      return;
    }
    // Size check (25MB)
    if (selectedFile.size > 25 * 1024 * 1024) {
      setUploadError('File exceeds 25MB limit.');
      return;
    }

    setUploadError(null);
    soundEffects.playClick();
    await uploadCustomEvidence(selectedFile);
    setSelectedFile(null);
    setShowUploadModal(false);
  };

  // Option B: Handle Manual Evidence Submission
  const handleManualCreate = async () => {
    if (!manualTitle.trim() || !manualDesc.trim() || !manualCriticalFact.trim()) {
      alert('Please fill out all required fields.');
      return;
    }

    const payload: CustomEvidenceCreateRequest = {
      title: manualTitle.trim(),
      exhibit_label: `Exhibit — ${manualTitle.trim()}`,
      evidence_type: manualType,
      category: manualCategory,
      description: manualDesc.trim(),
      critical_fact: manualCriticalFact.trim(),
      supports_side: manualSupportsSide,
      timestamps: [
        {
          time_str: manualTimecode.trim(),
          seconds: 3.0,
          description: manualTimeDesc.trim(),
          is_key_moment: true
        }
      ]
    };

    soundEffects.playClick();
    await addManualEvidence(payload);
    setShowManualCreateModal(false);
    // Reset fields
    setManualTitle('');
    setManualDesc('');
    setManualCriticalFact('');
  };

  // Handle Single Exhibit Regeneration
  const handleConfirmRegenerate = async () => {
    if (!regeneratingExhibitId) return;
    soundEffects.playClick();
    await regenerateCustomExhibit(regeneratingExhibitId, regenInstruction.trim() || undefined);
    setShowRegenModal(false);
    setRegeneratingExhibitId(null);
    setRegenInstruction('');
  };

  const handleLaunchTrial = async () => {
    if (!activeCaseData || activeCaseData.evidence.length === 0) {
      alert('Please prepare or generate case evidence before launching the trial.');
      return;
    }
    await startCustomTrial();
  };

  // Filter evidence by category
  const filteredEvidence = (activeCaseData?.evidence || []).filter((e) => {
    if (activeCategoryTab === 'all') return true;
    if (activeCategoryTab === 'video') return e.evidence_type === 'video' || e.category === 'cctv_video';
    if (activeCategoryTab === 'documents') return e.category === 'documents' || e.evidence_type === 'diagram';
    if (activeCategoryTab === 'statements') return e.evidence_type === 'statement' || e.category === 'witness_testimony';
    if (activeCategoryTab === 'forensic') return e.category === 'forensic_reports';
    return true;
  });

  return (
    <div className="relative min-h-screen pt-20 pb-20 px-4 md:px-8 max-w-6xl mx-auto select-none">
      {/* Top Header & Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <button
            onClick={() => { soundEffects.playClick(); setScreen('case_select'); }}
            className="flex items-center space-x-1.5 text-xs text-court-gold/80 hover:text-court-gold font-bold mb-2 transition-all"
          >
            <ArrowLeft size={14} />
            <span>Back to Case Selection</span>
          </button>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-court-title text-court-cream">
            {customInterpretation?.title || 'Custom Case Preparation'}
          </h1>
          <p className="text-xs text-court-cream/60 mt-1 flex items-center space-x-2">
            <span className="flex items-center space-x-1">
              <MapPin size={12} className="text-court-gold" />
              <span>{customInterpretation?.location || 'Simulated Jurisdiction'}</span>
            </span>
            <span>•</span>
            <span className="font-mono text-court-gold">{customInterpretation?.case_number}</span>
          </p>
        </div>

        {/* Start Trial Header Action */}
        {activeCaseData && activeCaseData.evidence.length > 0 && (
          <button
            onClick={handleLaunchTrial}
            disabled={isGeneratingCustomCase}
            className="px-6 py-3 rounded-xl bg-gradient-to-r from-court-gold to-amber-600 text-black font-extrabold text-xs sm:text-sm tracking-wider hover:brightness-110 active:scale-95 transition-all shadow-court-gold flex items-center space-x-2"
          >
            <span>ENTER COURTROOM TRIAL</span>
            <ArrowRight size={16} />
          </button>
        )}
      </div>

      {/* Case Overview & Role Selector Card */}
      <div className="bg-[#150f0b] border border-court-gold/30 rounded-2xl p-5 mb-8 shadow-xl">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Summary */}
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center space-x-2">
              <span className="px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider bg-court-gold/20 text-court-gold">
                {customInterpretation?.case_type || 'Case File'}
              </span>
              <span className="text-[10px] text-court-cream/50 italic">
                Complexity: {customInterpretation?.complexity || 'Intermediate'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-court-cream/90 leading-relaxed font-serif">
              "{customInterpretation?.summary}"
            </p>

            {/* Claims Matrix */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div className="p-3 rounded-xl bg-black/40 border border-amber-500/20 text-xs">
                <span className="font-bold text-amber-400 block mb-1">
                  {isCriminal ? 'State Prosecution:' : 'Plaintiff Allegation:'}
                </span>
                <p className="text-court-cream/80 text-[11px] leading-snug">
                  {customInterpretation?.prosecution_claim}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-black/40 border border-blue-500/20 text-xs">
                <span className="font-bold text-blue-400 block mb-1">
                  Defense Position:
                </span>
                <p className="text-court-cream/80 text-[11px] leading-snug">
                  {customInterpretation?.defense_claim}
                </p>
              </div>
            </div>
          </div>

          {/* Role & Difficulty Controls */}
          <div className="space-y-4 border-t md:border-t-0 md:border-l border-white/10 pt-4 md:pt-0 md:pl-6 flex flex-col justify-between">
            <div>
              <span className="text-[10px] uppercase font-bold tracking-widest text-court-gold block mb-2">
                Your Assigned Role
              </span>
              <div className="space-y-2">
                <button
                  onClick={() => setPlayerSide('defense')}
                  className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-between border transition-all ${
                    playerSide === 'defense'
                      ? 'bg-blue-900/60 border-blue-400 text-white shadow'
                      : 'bg-black/30 border-white/10 text-white/60 hover:text-white'
                  }`}
                >
                  <span className="flex items-center space-x-2">
                    <Shield size={14} className="text-blue-400" />
                    <span>Lead Defense Counsel</span>
                  </span>
                  {playerSide === 'defense' && <CheckCircle2 size={14} className="text-blue-400" />}
                </button>

                <button
                  onClick={() => setPlayerSide('plaintiff')}
                  className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-between border transition-all ${
                    playerSide === 'plaintiff'
                      ? 'bg-amber-900/60 border-court-gold text-court-gold shadow'
                      : 'bg-black/30 border-white/10 text-white/60 hover:text-white'
                  }`}
                >
                  <span className="flex items-center space-x-2">
                    <Scale size={14} className="text-court-gold" />
                    <span>{isCriminal ? 'Special Public Prosecutor' : 'Plaintiff Advocate'}</span>
                  </span>
                  {playerSide === 'plaintiff' && <CheckCircle2 size={14} className="text-court-gold" />}
                </button>
              </div>
            </div>

            <div>
              <span className="text-[10px] uppercase font-bold tracking-widest text-court-gold block mb-1">
                AI Difficulty
              </span>
              <div className="grid grid-cols-3 gap-1 bg-black/40 p-1 rounded-xl border border-white/10 text-xs">
                {(['beginner', 'intermediate', 'expert'] as DifficultyLevel[]).map((d) => (
                  <button
                    key={d}
                    onClick={() => setDifficulty(d)}
                    className={`py-1 rounded-lg font-bold capitalize transition-all ${
                      difficulty === d ? 'bg-court-gold text-black shadow' : 'text-white/60 hover:text-white'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* RAG-POWERED LEGAL RESEARCH & GROUNDING DOSSIER */}
      {(() => {
        const dossier = activeCaseData?.research_dossier || customInterpretation?.research_dossier;
        if (!dossier) return null;

        const isLive = dossier.is_live;
        const statusLabel = dossier.status === 'live_gemini_grounded'
          ? 'Live Gemini Grounded (Google Search)'
          : dossier.status === 'live_web_retrieved'
          ? 'Live Web Search (Indian Kanoon & India Code)'
          : 'Verified Primary Statutory Repository (Offline Mode)';

        return (
          <div className="bg-[#140e09] border border-court-gold/40 rounded-2xl p-5 mb-8 shadow-2xl relative overflow-hidden">
            {/* Ambient subtle glow */}
            <div className="absolute top-0 right-0 w-72 h-72 bg-court-gold/5 rounded-full blur-3xl pointer-events-none" />

            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4 mb-4">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 rounded-xl bg-court-gold/15 border border-court-gold/30 text-court-gold">
                  <Globe size={18} />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <h2 className="text-base sm:text-lg font-bold font-court-title text-court-cream">
                      Legal Research & Grounding Dossier
                    </h2>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-extrabold uppercase tracking-wide flex items-center space-x-1.5 ${
                      isLive 
                        ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-500/40' 
                        : 'bg-amber-950/80 text-amber-400 border border-amber-500/40'
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${isLive ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'}`} />
                      <span>{statusLabel}</span>
                    </span>
                  </div>
                  <p className="text-[11px] text-court-cream/60 mt-0.5 flex items-center space-x-2">
                    <span>Targeted retrieval across authoritative legal databases & statutes</span>
                    {dossier.research_timestamp && (
                      <>
                        <span>•</span>
                        <span className="font-mono text-court-gold">{dossier.research_timestamp}</span>
                      </>
                    )}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsResearchExpanded(!isResearchExpanded)}
                className="self-start sm:self-auto px-3 py-1.5 rounded-xl bg-black/40 hover:bg-black/60 border border-white/10 text-court-cream/80 hover:text-white text-xs font-bold flex items-center space-x-1.5 transition-all"
              >
                <span>{isResearchExpanded ? 'Collapse Research' : 'View Citations & Sources'}</span>
                {isResearchExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
            </div>

            {isResearchExpanded && (
              <div className="space-y-4">
                {/* Search Queries Executed */}
                {dossier.queries_executed && dossier.queries_executed.length > 0 && (
                  <div>
                    <span className="text-[10px] uppercase font-bold tracking-widest text-court-gold block mb-1.5 flex items-center space-x-1.5">
                      <Search size={12} />
                      <span>Targeted Retrieval Queries Executed</span>
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {dossier.queries_executed.map((q, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 rounded-lg bg-black/50 border border-white/10 text-[11px] font-mono text-court-cream/80"
                        >
                          {q}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Authoritative Sources Consulted */}
                {dossier.sources && dossier.sources.length > 0 && (
                  <div>
                    <span className="text-[10px] uppercase font-bold tracking-widest text-court-gold block mb-2 flex items-center space-x-1.5">
                      <BookOpen size={12} />
                      <span>Authoritative Sources Consulted ({dossier.sources.length} Documents)</span>
                    </span>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {dossier.sources.map((src) => (
                        <div
                          key={src.id}
                          className="p-3 rounded-xl bg-black/40 border border-white/10 hover:border-court-gold/30 transition-all flex flex-col justify-between space-y-2"
                        >
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-[10px] font-bold text-court-gold uppercase tracking-wider font-mono">
                                {src.id} • {src.publisher}
                              </span>
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-court-cream/60">
                                {src.source_type === 'primary_statute' ? 'Primary Statute' : 'Judicial Precedent'}
                              </span>
                            </div>
                            <h4 className="text-xs font-bold text-court-cream leading-snug">
                              {src.title}
                            </h4>
                            <p className="text-[11px] text-court-cream/70 mt-1 line-clamp-2 leading-relaxed">
                              {src.snippet}
                            </p>
                          </div>

                          <div className="pt-2 border-t border-white/5 flex items-center justify-between">
                            <span className="text-[10px] text-court-cream/50 italic">
                              {src.legal_proposition ? `Principle: ${src.legal_proposition.slice(0, 50)}...` : 'Verified Source'}
                            </span>
                            <a
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] text-court-gold hover:text-court-gold-light font-bold flex items-center space-x-1 underline decoration-court-gold/40 hover:decoration-court-gold"
                            >
                              <span>View Source</span>
                              <ExternalLink size={11} />
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Applicable Statutory Sections & Precedents */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {dossier.statutes_applicable && dossier.statutes_applicable.length > 0 && (
                    <div className="p-3 rounded-xl bg-black/30 border border-white/5 text-xs">
                      <span className="font-bold text-court-gold block mb-1 text-[11px]">
                        Applicable Statutory Sections:
                      </span>
                      <ul className="space-y-1 text-[11px] text-court-cream/80 list-disc list-inside">
                        {dossier.statutes_applicable.map((st, i) => (
                          <li key={i}>{st}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {dossier.precedents_referenced && dossier.precedents_referenced.length > 0 && (
                    <div className="p-3 rounded-xl bg-black/30 border border-white/5 text-xs">
                      <span className="font-bold text-court-gold block mb-1 text-[11px]">
                        Judicial Precedents & Standards:
                      </span>
                      <ul className="space-y-1 text-[11px] text-court-cream/80 list-disc list-inside">
                        {dossier.precedents_referenced.map((pr, i) => (
                          <li key={i}>{pr}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Limitations & Legal Disclaimer Disclosure */}
                <div className="p-2.5 rounded-xl bg-amber-950/20 border border-amber-500/20 text-[10px] text-court-cream/60 flex items-start space-x-2">
                  <AlertTriangle size={13} className="text-amber-400 shrink-0 mt-0.5" />
                  <p>
                    <strong className="text-amber-400">Research & Simulation Notice:</strong> This research was conducted across accessible public legal repositories for educational simulation purposes. It does not constitute formal legal counsel. All factual character names and private entities remain completely fictional.
                  </p>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* 4 PREPARATION OPTIONS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
        {/* OPTION C: GENERATE EVERYTHING WITH AI (Primary Recommendation) */}
        <div className="relative rounded-2xl border-2 border-court-gold/60 bg-gradient-to-b from-[#22180f] to-[#140e09] p-5 flex flex-col justify-between shadow-xl">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase bg-court-gold text-black">
                RECOMMENDED
              </span>
              <Sparkles size={16} className="text-court-gold animate-pulse" />
            </div>
            <h3 className="text-base font-bold font-court-title text-court-cream mb-1">
              Generate All with AI
            </h3>
            <p className="text-xs text-court-cream/70 leading-relaxed mb-4">
              Synthesizes complete canonical exhibits, playable CCTV video scene specs, witness profiles, and timeline events.
            </p>
          </div>

          <button
            onClick={generateAllCustomCase}
            disabled={isGeneratingCustomCase}
            className="w-full py-3 rounded-xl bg-court-gold hover:bg-court-gold-light text-black font-extrabold text-xs tracking-wider transition-all flex items-center justify-center space-x-2 shadow-court-gold"
          >
            {isGeneratingCustomCase ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                <span>{generationStep || 'GENERATING CASE FILE...'}</span>
              </>
            ) : (
              <>
                <Wand2 size={15} />
                <span>{activeCaseData ? 'RE-GENERATE CASE' : 'GENERATE CASE MATERIALS'}</span>
              </>
            )}
          </button>
        </div>

        {/* OPTION D: DRAW & SKETCH A CLUE (Beginner Friendly) */}
        <div className="rounded-2xl border border-emerald-500/30 bg-[#0e1713] p-5 flex flex-col justify-between hover:border-emerald-500/60 transition-all">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-950/60 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <PenTool size={16} />
              </div>
              <span className="px-2 py-0.5 rounded text-[9px] font-extrabold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                AGES 10+
              </span>
            </div>
            <h3 className="text-base font-bold font-court-title text-court-cream mb-1">
              Draw / Sketch a Clue
            </h3>
            <p className="text-xs text-court-cream/70 leading-relaxed mb-4">
              Draw or sketch physical clues (candy wrapper, footprint, note) to prove what really happened at the scene!
            </p>
          </div>

          <button
            onClick={() => { soundEffects.playClick(); setShowSketchModal(true); }}
            disabled={isGeneratingCustomCase || !activeCaseData}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-black font-extrabold text-xs transition-all flex items-center justify-center space-x-2 disabled:opacity-40 shadow-lg"
          >
            <PenTool size={14} />
            <span>DRAW A CLUE CANVAS</span>
          </button>
        </div>

        {/* OPTION A: UPLOAD MY OWN EVIDENCE */}
        <div className="rounded-2xl border border-white/10 bg-[#16100c] p-5 flex flex-col justify-between hover:border-white/20 transition-all">
          <div>
            <div className="w-8 h-8 rounded-lg bg-black/40 border border-white/10 flex items-center justify-center text-court-gold mb-3">
              <Upload size={16} />
            </div>
            <h3 className="text-base font-bold font-court-title text-court-cream mb-1">
              Upload Files
            </h3>
            <p className="text-xs text-court-cream/70 leading-relaxed mb-4">
              Upload PDF documents, witness TXT files, crime scene photos, or MP4 video clips into the case record.
            </p>
          </div>

          <button
            onClick={() => setShowUploadModal(true)}
            disabled={isGeneratingCustomCase || !activeCaseData}
            className="w-full py-3 rounded-xl bg-court-walnut hover:bg-court-walnut/90 border border-white/15 text-court-cream font-bold text-xs transition-all flex items-center justify-center space-x-2 disabled:opacity-40"
          >
            <Upload size={14} className="text-court-gold" />
            <span>UPLOAD FILES</span>
          </button>
        </div>

        {/* OPTION B: CREATE MY OWN EVIDENCE MANUALLY */}
        <div className="rounded-2xl border border-white/10 bg-[#16100c] p-5 flex flex-col justify-between hover:border-white/20 transition-all">
          <div>
            <div className="w-8 h-8 rounded-lg bg-black/40 border border-white/10 flex items-center justify-center text-court-gold mb-3">
              <Plus size={16} />
            </div>
            <h3 className="text-base font-bold font-court-title text-court-cream mb-1">
              Create Manually
            </h3>
            <p className="text-xs text-court-cream/70 leading-relaxed mb-4">
              Draft specific exhibits manually: witness testimony, forensic reports, timeline events, or custom surveillance notes.
            </p>
          </div>

          <button
            onClick={() => setShowManualCreateModal(true)}
            disabled={isGeneratingCustomCase || !activeCaseData}
            className="w-full py-3 rounded-xl bg-court-walnut hover:bg-court-walnut/90 border border-white/15 text-court-cream font-bold text-xs transition-all flex items-center justify-center space-x-2 disabled:opacity-40"
          >
            <Plus size={14} className="text-court-gold" />
            <span>CREATE EXHIBIT</span>
          </button>
        </div>
      </div>

      {/* EVIDENCE LIBRARY & INSPECTION INTERFACE */}
      {activeCaseData && (
        <div className="space-y-4 mb-12">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="flex items-center space-x-2">
              <Layers size={18} className="text-court-gold" />
              <h2 className="text-lg font-bold font-court-title text-court-cream">
                Evidence Library ({activeCaseData.evidence.length} Admitted Exhibits)
              </h2>
            </div>

            {/* Category Filter Tabs */}
            <div className="flex items-center space-x-1 overflow-x-auto text-xs bg-black/40 p-1 rounded-xl border border-white/10">
              {[
                { id: 'all', label: 'All Exhibits' },
                { id: 'video', label: 'CCTV & Video' },
                { id: 'documents', label: 'Documents' },
                { id: 'statements', label: 'Witnesses' },
                { id: 'forensic', label: 'Forensic Reports' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveCategoryTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
                    activeCategoryTab === tab.id
                      ? 'bg-court-gold text-black font-bold shadow'
                      : 'text-white/60 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Exhibits Card Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredEvidence.map((exhibit) => {
              const isVideo = exhibit.evidence_type === 'video' || exhibit.category === 'cctv_video';

              return (
                <div
                  key={exhibit.id}
                  className="rounded-2xl border border-white/10 bg-court-walnut/40 p-5 flex flex-col justify-between hover:border-court-gold/40 transition-all space-y-4"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-mono text-[11px] font-bold text-court-gold bg-black/50 px-2 py-0.5 rounded border border-court-gold/30">
                        {exhibit.id}
                      </span>
                      <span className={`text-[10px] px-2 py-0.5 rounded font-semibold ${
                        exhibit.supports_side === 'defense'
                          ? 'bg-blue-950/70 text-blue-300 border border-blue-500/30'
                          : 'bg-amber-950/70 text-amber-300 border border-amber-500/30'
                      }`}>
                        Supports {exhibit.supports_side === 'defense' ? 'Defense' : 'Prosecution'}
                      </span>
                    </div>

                    <h4 className="text-sm font-bold text-court-cream mb-1 flex items-center space-x-1.5">
                      {isVideo ? <Video size={14} className="text-court-gold" /> : <FileText size={14} className="text-court-gold" />}
                      <span>{exhibit.title}</span>
                    </h4>

                    <p className="text-xs text-court-cream/70 leading-relaxed mb-3 line-clamp-2">
                      {exhibit.description}
                    </p>

                    <div className="p-2.5 rounded-xl bg-black/50 border border-white/5 text-[11px] text-court-cream/90">
                      <span className="text-court-gold font-bold block mb-0.5">Critical Finding:</span>
                      <span>{exhibit.critical_fact}</span>
                    </div>
                  </div>

                  {/* Exhibit Actions */}
                  <div className="flex items-center justify-between pt-2 border-t border-white/5">
                    <button
                      onClick={() => setFocusedEvidence(exhibit)}
                      className="px-3.5 py-1.5 rounded-xl bg-court-gold/15 hover:bg-court-gold text-court-gold hover:text-black font-bold text-xs flex items-center space-x-1.5 transition-all"
                    >
                      <Play size={13} />
                      <span>{isVideo ? 'Inspect Playable Scene' : 'Review Exhibit'}</span>
                    </button>

                    <button
                      onClick={() => {
                        setRegeneratingExhibitId(exhibit.id);
                        setShowRegenModal(true);
                      }}
                      className="text-[11px] text-court-cream/50 hover:text-court-gold flex items-center space-x-1"
                      title="Regenerate this individual exhibit"
                    >
                      <RotateCcw size={12} />
                      <span>Regenerate</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Canonical Incident Timeline & Witness Depositions Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8">
            {/* Timeline */}
            <div className="bg-black/40 border border-white/10 rounded-2xl p-5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-court-gold mb-3 flex items-center space-x-1.5">
                <Clock size={14} />
                <span>Verified Incident Timeline</span>
              </h3>
              <div className="space-y-3">
                {activeCaseData.timeline.map((item, idx) => (
                  <div key={idx} className="flex items-start space-x-3 text-xs">
                    <span className="font-mono text-court-gold bg-white/5 px-2 py-0.5 rounded text-[10px] flex-shrink-0">
                      {item.time}
                    </span>
                    <div>
                      <p className="text-court-cream/90">{item.event}</p>
                      {item.disputed_by && (
                        <p className="text-[10px] text-red-400/90 italic mt-0.5">
                          Disputed: {item.disputed_by}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Witness Profiles */}
            <div className="bg-black/40 border border-white/10 rounded-2xl p-5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-court-gold mb-3 flex items-center space-x-1.5">
                <UserCheck size={14} />
                <span>Witness Profiles & Depositions</span>
              </h3>
              <div className="space-y-3">
                {activeCaseData.witnesses.map((w) => (
                  <div key={w.id} className="p-3 rounded-xl bg-white/5 border border-white/5 text-xs">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-court-cream">{w.witness_name}</span>
                      <span className="text-[10px] text-court-cream/50">{w.occupation}</span>
                    </div>
                    <p className="text-court-cream/80 italic text-[11px] mb-2 leading-relaxed">
                      "{w.testimony}"
                    </p>
                    <p className="text-[10px] text-amber-400/80">
                      Credibility Notes: {w.credibility_notes}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: OPTION A FILE UPLOAD */}
      <AnimatePresence>
        {showUploadModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-court-walnut border border-court-gold/40 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h3 className="text-base font-bold font-court-title text-court-cream flex items-center space-x-2">
                  <Upload size={18} className="text-court-gold" />
                  <span>Upload Evidence File</span>
                </h3>
                <button
                  onClick={() => setShowUploadModal(false)}
                  className="text-white/60 hover:text-white"
                >
                  ✕
                </button>
              </div>

              <p className="text-xs text-court-cream/70">
                Supported formats: PDF, TXT, PNG, JPG, MP4, WebM (Max size 25MB). Uploaded exhibits will be reviewed and entered into the judicial record.
              </p>

              <div className="border-2 border-dashed border-court-gold/40 rounded-2xl p-6 text-center cursor-pointer hover:bg-white/5 transition-all">
                <input
                  type="file"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setSelectedFile(e.target.files[0]);
                      setUploadError(null);
                    }
                  }}
                  className="hidden"
                  id="file-upload"
                  accept=".pdf,.txt,.png,.jpg,.jpeg,.mp4,.webm"
                />
                <label htmlFor="file-upload" className="cursor-pointer">
                  <Upload size={32} className="mx-auto text-court-gold/70 mb-2" />
                  <span className="text-xs font-bold text-court-cream block">
                    {selectedFile ? selectedFile.name : 'Click or drag file to upload'}
                  </span>
                  <span className="text-[10px] text-court-cream/50 mt-1 block">
                    {selectedFile ? `${(selectedFile.size / 1024).toFixed(1)} KB` : 'PDF, TXT, Images, Videos'}
                  </span>
                </label>
              </div>

              {uploadError && (
                <p className="text-xs text-red-400 font-medium">{uploadError}</p>
              )}

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  onClick={() => setShowUploadModal(false)}
                  className="px-4 py-2 rounded-xl text-xs text-white/70 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  onClick={handleFileUpload}
                  disabled={!selectedFile || isGeneratingCustomCase}
                  className="px-6 py-2 rounded-xl bg-court-gold text-black font-bold text-xs hover:bg-court-gold-light disabled:opacity-50"
                >
                  Confirm Upload
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: OPTION B MANUAL EVIDENCE CREATION */}
      <AnimatePresence>
        {showManualCreateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-court-walnut border border-court-gold/40 rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-4 my-8"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h3 className="text-base font-bold font-court-title text-court-cream flex items-center space-x-2">
                  <Plus size={18} className="text-court-gold" />
                  <span>Create Manual Evidence Exhibit</span>
                </h3>
                <button onClick={() => setShowManualCreateModal(false)} className="text-white/60 hover:text-white">✕</button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="text-[11px] font-bold text-court-gold block mb-1">Exhibit Title</label>
                  <input
                    type="text"
                    value={manualTitle}
                    onChange={(e) => setManualTitle(e.target.value)}
                    placeholder="e.g., Forensic Footprint Cast from Alleyway"
                    className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-court-cream focus:outline-none focus:border-court-gold"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-court-gold block mb-1">Category</label>
                    <select
                      value={manualCategory}
                      onChange={(e) => setManualCategory(e.target.value)}
                      className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-court-cream focus:outline-none"
                    >
                      <option value="cctv_video">CCTV & Video</option>
                      <option value="documents">Official Document</option>
                      <option value="witness_testimony">Witness Testimony</option>
                      <option value="forensic_reports">Forensic Report</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-court-gold block mb-1">Supports Side</label>
                    <select
                      value={manualSupportsSide}
                      onChange={(e) => setManualSupportsSide(e.target.value as LawyerSide)}
                      className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-court-cream focus:outline-none"
                    >
                      <option value="defense">Defense</option>
                      <option value="plaintiff">Prosecution / Plaintiff</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-court-gold block mb-1">Exhibit Description</label>
                  <textarea
                    rows={2}
                    value={manualDesc}
                    onChange={(e) => setManualDesc(e.target.value)}
                    placeholder="Detailed explanation of the exhibit context and chain of custody..."
                    className="w-full bg-black/50 border border-white/15 rounded-xl p-3 text-court-cream focus:outline-none focus:border-court-gold"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-court-gold block mb-1">Critical Finding / Key Fact</label>
                  <input
                    type="text"
                    value={manualCriticalFact}
                    onChange={(e) => setManualCriticalFact(e.target.value)}
                    placeholder="The core fact this exhibit proves or disproves in court..."
                    className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-court-cream focus:outline-none focus:border-court-gold"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] text-white/60 block mb-0.5">Timestamp</label>
                    <input
                      type="text"
                      value={manualTimecode}
                      onChange={(e) => setManualTimecode(e.target.value)}
                      placeholder="00:03"
                      className="w-full bg-black/50 border border-white/15 rounded-xl px-2 py-1.5 text-court-cream text-xs"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="text-[10px] text-white/60 block mb-0.5">Timestamp Event</label>
                    <input
                      type="text"
                      value={manualTimeDesc}
                      onChange={(e) => setManualTimeDesc(e.target.value)}
                      placeholder="Suspect footwear impression photographed"
                      className="w-full bg-black/50 border border-white/15 rounded-xl px-2 py-1.5 text-court-cream text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-white/10">
                <button onClick={() => setShowManualCreateModal(false)} className="px-4 py-2 rounded-xl text-xs text-white/70">Cancel</button>
                <button onClick={handleManualCreate} className="px-6 py-2 rounded-xl bg-court-gold text-black font-bold text-xs hover:bg-court-gold-light">
                  Add to Case File
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: REGENERATE SINGLE EXHIBIT */}
      <AnimatePresence>
        {showRegenModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-court-walnut border border-court-gold/40 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h3 className="text-base font-bold font-court-title text-court-cream flex items-center space-x-2">
                  <RefreshCw size={18} className="text-court-gold" />
                  <span>Regenerate Exhibit {regeneratingExhibitId}</span>
                </h3>
                <button onClick={() => setShowRegenModal(false)} className="text-white/60 hover:text-white">✕</button>
              </div>

              <p className="text-xs text-court-cream/70">
                Optionally specify adjustments or enhancements for this exhibit without regenerating other case materials.
              </p>

              <textarea
                rows={3}
                value={regenInstruction}
                onChange={(e) => setRegenInstruction(e.target.value)}
                placeholder="e.g., Focus on camera blindspots, change suspect running path, or add a conflicting witness note..."
                className="w-full bg-black/50 border border-white/15 rounded-xl p-3 text-xs text-court-cream focus:outline-none focus:border-court-gold"
              />

              <div className="flex justify-end space-x-2 pt-2">
                <button onClick={() => setShowRegenModal(false)} className="px-4 py-2 rounded-xl text-xs text-white/70">Cancel</button>
                <button onClick={handleConfirmRegenerate} className="px-6 py-2 rounded-xl bg-court-gold text-black font-bold text-xs hover:bg-court-gold-light">
                  Regenerate Exhibit
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: DRAW & SKETCH A CLUE */}
      <AnimatePresence>
        {showSketchModal && (
          <EvidenceSketchCanvas
            onSave={async (item) => {
              await addManualEvidence(item);
              setShowSketchModal(false);
            }}
            onClose={() => setShowSketchModal(false)}
          />
        )}
      </AnimatePresence>

      {/* Focused Evidence Player / Reconstruction Inspector */}
      {focusedEvidence && (
        <EvidencePlayerModal
          evidence={focusedEvidence}
          onClose={() => setFocusedEvidence(null)}
        />
      )}
    </div>
  );
};

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Video, FileText, Clock, Users, BookOpen, 
  ArrowRight, Play, CheckCircle, ShieldAlert, Sparkles,
  Check, X, RefreshCw, Trash2, Edit3, Plus, Eye,
  ShieldCheck, AlertTriangle, FileCode, Layers, Scale,
  ChevronRight, MessageSquare, Info, AlertCircle
} from 'lucide-react';
import { useGameStore } from '../../store/useGameStore';
import { EvidenceItem, getCaseOrigin } from '../../types';
import { EvidencePlayerModal } from '../evidence/EvidencePlayerModal';
import { soundEffects } from '../audio/SoundEffects';
import { api } from '../../services/api';

export const EvidenceBriefingScreen: React.FC = () => {
  const { 
    activeCase, 
    playerSide, 
    startSession, 
    startCustomTrial,
    isLoading,
    customCase
  } = useGameStore();

  const [activeTab, setActiveTab] = useState<'all' | 'visuals' | 'documents' | 'approved'>('all');
  const [focusedEvidence, setFocusedEvidence] = useState<EvidenceItem | null>(null);
  const [showJudgmentModal, setShowJudgmentModal] = useState(false);
  
  // Local state for interactive editing & regenerating
  const [editingExhibitId, setEditingExhibitId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const [regeneratingExhibitId, setRegeneratingExhibitId] = useState<string | null>(null);
  const [regenInstruction, setRegenInstruction] = useState('');
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [regenStage, setRegenStage] = useState<string>('');
  const [regenStageIndex, setRegenStageIndex] = useState<number>(0);
  const [regenProgressPct, setRegenProgressPct] = useState<number>(0);
  const [regenError, setRegenError] = useState<string | null>(null);
  const [regenCompletedGenId, setRegenCompletedGenId] = useState<string | null>(null);

  // Upload modal state
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCategory, setUploadCategory] = useState('documents');
  const [uploadFact, setUploadFact] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  // Perspective view toggles for each exhibit (prosecution vs defense)
  const [perspectiveMap, setPerspectiveMap] = useState<Record<string, 'prosecution' | 'defense'>>({});
  const [mediaStatus, setMediaStatus] = useState<any>(null);

  // Poll for background AI media generation ONLY for predefined cases
  React.useEffect(() => {
    if (!activeCase?.id) return;
    if (getCaseOrigin(activeCase) !== 'predefined') return;
    let isMounted = true;

    // Trigger media generation if not already completed
    const initGen = async () => {
      try {
        const statusRes = await fetch(`/api/cases/${activeCase.id}/media-status`);
        if (statusRes.ok) {
          const sData = await statusRes.json();
          if (sData.status !== 'completed' && sData.status !== 'generating') {
            await fetch(`/api/cases/${activeCase.id}/generate-media`, { method: 'POST' });
          }
        }
      } catch (err) {
        // quiet error
      }
    };
    initGen();

    const pollStatus = async () => {
      try {
        const res = await fetch(`/api/cases/${activeCase.id}/media-status`);
        if (res.ok) {
          const data = await res.json();
          if (isMounted) {
            setMediaStatus(data);
            if (data.status === 'completed') {
              const caseRes = await fetch(`/api/cases/${activeCase.id}`);
              if (caseRes.ok) {
                const updatedCase = await caseRes.json();
                useGameStore.setState({ activeCase: updatedCase });
              }
            }
          }
        }
      } catch (e) {
        // quiet error
      }
    };

    pollStatus();
    const interval = setInterval(pollStatus, 4000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [activeCase?.id]);

  if (!activeCase) return null;

  const exhibits = activeCase.evidence || [];
  const approvedExhibits = exhibits.filter(e => (e.approval_status || 'approved') === 'approved');
  const approvedCount = approvedExhibits.length;
  const totalCount = exhibits.length;

  const togglePerspective = (id: string) => {
    soundEffects.playClick();
    setPerspectiveMap(prev => ({
      ...prev,
      [id]: prev[id] === 'prosecution' ? 'defense' : 'prosecution'
    }));
  };

  const handleToggleApproval = async (exhibit: EvidenceItem) => {
    soundEffects.playClick();
    const current = exhibit.approval_status || 'approved';
    const nextStatus = current === 'approved' ? 'excluded' : 'approved';
    
    // Update locally in activeCase
    exhibit.approval_status = nextStatus;
    useGameStore.setState({ activeCase: { ...activeCase, evidence: [...exhibits] } });

    // Persist to backend if custom case
    try {
      if (activeCase.id.startsWith('custom_case_') || activeCase.id.startsWith('sim_')) {
        await api.updateExhibitStatus(activeCase.id, exhibit.id, nextStatus);
      }
    } catch (e) {
      console.warn('Backend approval sync notice', e);
    }
  };

  const handleStartEdit = (exhibit: EvidenceItem) => {
    soundEffects.playClick();
    setEditingExhibitId(exhibit.id);
    setEditTitle(exhibit.title);
    setEditDesc(exhibit.description);
    setEditNotes(exhibit.user_notes || '');
  };

  const handleSaveEdit = async () => {
    if (!editingExhibitId) return;
    soundEffects.playChime();
    
    const target = exhibits.find(e => e.id === editingExhibitId);
    if (target) {
      target.title = editTitle;
      target.description = editDesc;
      target.user_notes = editNotes;
      target.version = (target.version || 1) + 1;
      useGameStore.setState({ activeCase: { ...activeCase, evidence: [...exhibits] } });

      try {
        if (activeCase.id.startsWith('custom_case_') || activeCase.id.startsWith('sim_')) {
          await api.updateExhibitStatus(
            activeCase.id, 
            target.id, 
            target.approval_status || 'approved', 
            editNotes, 
            editDesc, 
            editTitle
          );
        }
      } catch (e) {
        console.warn('Backend edit sync notice', e);
      }
    }
    setEditingExhibitId(null);
  };

  const handleRemoveExhibit = async (exhibitId: string) => {
    soundEffects.playClick();
    if (!confirm('Are you sure you want to remove this exhibit from the trial collection?')) return;

    const remaining = exhibits.filter(e => e.id !== exhibitId);
    useGameStore.setState({ activeCase: { ...activeCase, evidence: remaining } });

    try {
      if (activeCase.id.startsWith('custom_case_') || activeCase.id.startsWith('sim_')) {
        await api.removeExhibit(activeCase.id, exhibitId);
      }
    } catch (e) {
      console.warn('Backend remove sync notice', e);
    }
  };

  const handleRegenerate = async () => {
    if (!regeneratingExhibitId || !activeCase) return;
    setIsRegenerating(true);
    setRegenError(null);
    setRegenStage('Analyzing refinement instructions');
    setRegenStageIndex(1);
    setRegenProgressPct(15);
    soundEffects.playClick();

    try {
      if (activeCase.id.startsWith('custom_case_')) {
        const updatedCase = await api.regenerateExhibit(activeCase.id, regeneratingExhibitId, regenInstruction);
        useGameStore.setState({ activeCase: updatedCase });
        soundEffects.playChime();
        setIsRegenerating(false);
        setRegeneratingExhibitId(null);
        setRegenInstruction('');
      } else {
        // Predefined Case AI Re-generation
        const targetExhibitId = regeneratingExhibitId;
        const startRes = await api.startPredefinedExhibitRegeneration(
          activeCase.id,
          targetExhibitId,
          regenInstruction.trim() || 'Standard judicial forensic refinement with enhanced visual clarity.'
        );

        // Poll live 6-stage regeneration status
        const pollInterval = setInterval(async () => {
          try {
            const status = await api.getPredefinedExhibitRegenStatus(activeCase.id, targetExhibitId);
            if (status) {
              setRegenStage(status.stage_label || 'Generating AI frames');
              setRegenStageIndex(status.stage_index || 4);
              setRegenProgressPct(status.progress_pct || 50);

              if (status.status === 'completed') {
                clearInterval(pollInterval);
                setRegenProgressPct(100);
                setRegenStage('Exhibit successfully regenerated!');
                setRegenCompletedGenId(status.generation_id || null);
                soundEffects.playChime();

                // Fetch updated case
                const refreshedCase = await api.getCase(activeCase.id);
                if (refreshedCase) {
                  useGameStore.setState({ activeCase: refreshedCase });
                }

                setTimeout(() => {
                  setIsRegenerating(false);
                  setRegeneratingExhibitId(null);
                  setRegenInstruction('');
                  setRegenStage('');
                  setRegenStageIndex(0);
                  setRegenProgressPct(0);
                }, 1600);
              } else if (status.status === 'failed') {
                clearInterval(pollInterval);
                setIsRegenerating(false);
                setRegenError(status.error || 'AI generation failed. Please try again.');
              }
            }
          } catch (pollErr) {
            console.error('Polling error', pollErr);
          }
        }, 1200);
      }
    } catch (e: any) {
      console.error('Failed to regenerate exhibit', e);
      setIsRegenerating(false);
      setRegenError(e.message || 'Failed to trigger regeneration.');
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) return;
    setIsUploading(true);
    soundEffects.playClick();

    try {
      const orig = getCaseOrigin(activeCase);
      if (orig !== 'predefined' || activeCase.id.startsWith('custom_case_') || activeCase.id.startsWith('real_case_') || activeCase.id.startsWith('sim_')) {
        const resp = await api.uploadEvidenceFile(activeCase.id, uploadFile);
        useGameStore.setState({ activeCase: resp.case });
      } else {
        // Fallback local exhibit addition
        const newEx: EvidenceItem = {
          id: `EXHIBIT_${String.fromCharCode(65 + exhibits.length)}`,
          title: uploadTitle || uploadFile.name,
          exhibit_label: `Exhibit ${String.fromCharCode(65 + exhibits.length)} — Uploaded File`,
          evidence_type: uploadFile.name.endsWith('.mp4') ? 'video' as any : 'statement' as any,
          category: uploadCategory,
          description: `User-uploaded documentary artifact: ${uploadFile.name}`,
          critical_fact: uploadFact || 'User-provided corroborating material.',
          approval_status: 'approved',
          provenance_type: 'user_uploaded',
          timestamps: []
        };
        useGameStore.setState({ activeCase: { ...activeCase, evidence: [...exhibits, newEx] } });
      }
      soundEffects.playChime();
      setIsUploadOpen(false);
      setUploadFile(null);
      setUploadTitle('');
      setUploadFact('');
    } catch (err) {
      console.error('Failed to upload evidence', err);
      alert('Failed to upload evidence file.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleLaunchTrial = async () => {
    if (approvedCount === 0) {
      alert('Please approve at least one exhibit before entering the courtroom.');
      return;
    }
    soundEffects.playGavelStrike();
    if (activeCase.id.startsWith('custom_case_')) {
      await startCustomTrial();
    } else {
      await startSession();
    }
  };

  const origin = getCaseOrigin(activeCase);
  const isPredefined = origin === 'predefined';
  const isRag = origin === 'rag';
  const isCustom = origin === 'custom';

  // Filter exhibits: Predefined cases filter animated exhibits, RAG & Custom cases display all paper exhibits
  const displayExhibits = isPredefined
    ? exhibits.filter(ex => {
        return ex.is_animated ||
               (ex.source_url && ex.source_url.endsWith('.mp4')) ||
               !!ex.visual_asset_data?.video_url ||
               ex.evidence_type === 'video' ||
               ex.category?.includes('storyboard') ||
               ex.category?.includes('scene') ||
               ex.category?.includes('boundary') ||
               ex.category?.includes('network') ||
               ex.category?.includes('drone') ||
               ex.category?.includes('audit');
      })
    : exhibits;

  const filteredExhibits = displayExhibits.filter(ex => {
    if (activeTab === 'approved') return (ex.approval_status || 'approved') === 'approved';
    return true;
  });

  return (
    <div className="relative min-h-screen pt-24 pb-20 px-4 md:px-8 max-w-7xl mx-auto flex flex-col justify-between select-none">
      <div>
        {/* SECTION 1 — CASE OVERVIEW */}
        <div className="bg-[#0f172a]/90 border border-amber-500/20 shadow-2xl rounded-2xl p-6 mb-8 backdrop-blur-md">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div>
              <div className="flex items-center space-x-3 text-xs font-mono text-amber-400 mb-2 flex-wrap gap-y-1">
                <span className="px-2.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 font-bold">
                  {activeCase.case_number}
                </span>
                <span>•</span>
                <span className="capitalize">{activeCase.location}</span>
                <span>•</span>
                {isRag ? (
                  <span className="px-2 py-0.5 rounded bg-emerald-950/70 border border-emerald-500/30 text-emerald-300 font-bold">
                    AUTHENTIC INDIAN JUDICIAL PRECEDENT (RAG)
                  </span>
                ) : isCustom ? (
                  <span className="px-2 py-0.5 rounded bg-amber-950/70 border border-amber-500/30 text-amber-300 font-bold">
                    AI-GENERATED FICTIONAL MOCK TRIAL
                  </span>
                ) : (
                  <span className="capitalize text-slate-400">{activeCase.weather}</span>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-100 tracking-tight">
                {activeCase.title}
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 italic mt-1 max-w-3xl">
                {activeCase.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="px-4 py-2 rounded-xl bg-slate-900/80 border border-slate-800 text-xs">
                <span className="text-slate-500 block text-[10px] uppercase font-bold tracking-wider">Assigned Role</span>
                <span className={`font-bold capitalize text-sm ${playerSide === 'defense' ? 'text-blue-400' : 'text-amber-400'}`}>
                  {playerSide} Counsel
                </span>
              </div>

              {isRag && (
                <button
                  onClick={() => setShowJudgmentModal(true)}
                  className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-xs font-semibold text-amber-300 transition-all shadow-md"
                >
                  <BookOpen size={15} />
                  <span>View Official Judgment Record</span>
                </button>
              )}

              <button
                onClick={() => setIsUploadOpen(true)}
                className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition-all shadow-md"
              >
                <Plus size={15} className="text-amber-400" />
                <span>Upload Evidence</span>
              </button>
            </div>
          </div>

          {/* Adversarial Claims Summary */}
          {(activeCase.plaintiff_claim || activeCase.defense_claim) && (
            <div className="mt-5 pt-4 border-t border-slate-800/80 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {activeCase.plaintiff_claim && (
                <div className="p-3 rounded-xl bg-amber-950/20 border border-amber-500/20">
                  <span className="font-bold text-amber-400 block mb-1">
                    {activeCase.plaintiff_name || 'Prosecution / Plaintiff'} ({activeCase.plaintiff_role || 'Claimant'}):
                  </span>
                  <p className="text-slate-300 leading-relaxed italic">"{activeCase.plaintiff_claim}"</p>
                </div>
              )}
              {activeCase.defense_claim && (
                <div className="p-3 rounded-xl bg-blue-950/20 border border-blue-500/20">
                  <span className="font-bold text-blue-400 block mb-1">
                    {activeCase.defense_name || 'Defense'} ({activeCase.defense_role || 'Respondent'}):
                  </span>
                  <p className="text-slate-300 leading-relaxed italic">"{activeCase.defense_claim}"</p>
                </div>
              )}
            </div>
          )}

          {/* APPROVAL STATUS & PROCEED ACTION BAR */}
          <div className="mt-6 pt-5 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center space-x-4 w-full sm:w-auto">
              <div className="flex-1 sm:w-48 bg-slate-900 rounded-full h-2.5 overflow-hidden border border-slate-800">
                <div 
                  className="bg-amber-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${totalCount > 0 ? (approvedCount / totalCount) * 100 : 0}%` }}
                />
              </div>
              <span className="text-xs font-mono font-bold text-amber-400 whitespace-nowrap">
                {approvedCount} of {totalCount} Exhibits Approved
              </span>
            </div>

            <button
              onClick={handleLaunchTrial}
              disabled={approvedCount === 0 || isLoading}
              className={`w-full sm:w-auto flex items-center justify-center space-x-3 px-8 py-3 rounded-xl font-bold text-sm tracking-wide transition-all shadow-xl ${
                approvedCount > 0 && !isLoading
                  ? 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 shadow-amber-500/20 scale-100 hover:scale-[1.02]'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
              }`}
            >
              <Scale size={18} />
              <span>Enter Courtroom with Approved Exhibits ({approvedCount})</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </div>

        {/* SECTION 2 — CASE FACTS & CANONICAL TIMELINE (For RAG and Custom cases) */}
        {!isPredefined && ((activeCase.timeline && activeCase.timeline.length > 0) || (activeCase.legal_principles && activeCase.legal_principles.length > 0)) && (
          <div className="bg-[#0f172a]/70 border border-slate-800 rounded-2xl p-5 mb-8">
            <h3 className="text-xs uppercase font-extrabold tracking-wider text-court-gold mb-3 flex items-center space-x-1.5">
              <Clock size={14} />
              <span>Section 2: Case Facts & Canonical Chronology</span>
            </h3>

            {activeCase.timeline && activeCase.timeline.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 mb-4">
                {activeCase.timeline.map((event, idx) => (
                  <div key={idx} className="p-2.5 rounded-xl bg-black/40 border border-white/5 text-xs">
                    <span className="font-mono text-court-gold font-bold block mb-0.5">{event.time}</span>
                    <span className="text-slate-300 leading-snug">{event.event}</span>
                  </div>
                ))}
              </div>
            )}

            {activeCase.legal_principles && activeCase.legal_principles.length > 0 && (
              <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-slate-500 font-bold uppercase tracking-wider">Applicable Legal Provisions:</span>
                {activeCase.legal_principles.map((principle, idx) => (
                  <span key={idx} className="px-2 py-0.5 rounded-md bg-slate-800/80 border border-slate-700 text-slate-300 font-mono">
                    {principle}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* MEDIA GENERATION PROGRESS BANNER (Predefined Cases Only) */}
        {isPredefined && mediaStatus && mediaStatus.status === 'generating' && (
          <div className="mb-6 p-4 rounded-xl bg-amber-500/10 border border-amber-500/40 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-lg">
            <div className="flex items-center space-x-3">
              <RefreshCw size={18} className="text-amber-400 animate-spin flex-shrink-0" />
              <div>
                <p className="text-xs font-bold text-amber-300">
                  Synthesizing Neural Animation Frames Locally (ComfyUI / Apple Silicon MPS)...
                </p>
                <p className="text-[11px] text-slate-400">
                  {mediaStatus.current_item ? `Generating Exhibit ${mediaStatus.current_item} (${mediaStatus.completed_items || 0}/${mediaStatus.total_items || 0} completed)...` : 'Initializing generation pipeline...'}
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-3 w-full sm:w-auto">
              <div className="flex-1 sm:w-32 bg-slate-900 rounded-full h-2 overflow-hidden border border-slate-700">
                <div className="bg-amber-400 h-full rounded-full transition-all duration-300" style={{ width: `${mediaStatus.progress || 0}%` }} />
              </div>
              <span className="text-xs font-mono font-bold text-amber-400">{mediaStatus.progress || 0}%</span>
            </div>
          </div>
        )}

        {/* SECTION 3 — EVIDENCE INVENTORY TABS */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-6 overflow-x-auto">
          <div className="flex items-center space-x-2">
            {[
              { id: 'all', label: isPredefined ? 'All Animated Evidence' : 'All Case Exhibits', count: displayExhibits.length },
              { id: 'approved', label: 'Approved Only', count: displayExhibits.filter(e => (e.approval_status || 'approved') === 'approved').length },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => { soundEffects.playClick(); setActiveTab(tab.id as any); }}
                className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <span>{tab.label}</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                  activeTab === tab.id ? 'bg-amber-500/30 text-amber-300' : 'bg-slate-800 text-slate-500'
                }`}>
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          <span className="text-[11px] text-slate-500 hidden sm:inline-block font-mono">
            ⚖ Both prosecution & defense share identical approved exhibits
          </span>
        </div>

        {/* EXHIBIT CARDS GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-12">
          {filteredExhibits.map(item => {
            const isApproved = (item.approval_status || 'approved') === 'approved';
            const perspective = perspectiveMap[item.id] || (playerSide === 'defense' ? 'defense' : 'prosecution');
            const analysis = item.balanced_analysis;
            const isMp4 = (item.source_url && item.source_url.endsWith('.mp4')) || !!item.visual_asset_data?.video_url;
            const hasVideoFile = isMp4 && (item.source_url || item.visual_asset_data?.video_url);
            const isFailed = item.media_status === 'failed';
            const isGenerating = item.media_status === 'generating' || (mediaStatus && mediaStatus.status === 'generating' && !isMp4);
            const promptId = item.prompt_id || item.visual_asset_data?.sequence_id || `SEQ_${item.id}`;

            return (
              <div
                key={item.id}
                className={`bg-[#0d1424] border rounded-2xl p-5 flex flex-col justify-between transition-all duration-200 shadow-lg ${
                  isApproved 
                    ? 'border-slate-800 hover:border-amber-500/40' 
                    : 'border-red-900/40 opacity-70 bg-slate-950/60'
                }`}
              >
                <div>
                  {/* Top Bar: Label, Provenance Badge & Approval Toggle */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center space-x-2">
                      <span className="text-xs font-mono font-bold text-amber-400 px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/30">
                        {item.id}
                      </span>
                      {isPredefined ? (
                        <span className="flex items-center space-x-1 text-[10px] uppercase font-bold text-amber-400 bg-amber-950/50 border border-amber-500/30 px-2 py-0.5 rounded">
                          <Video size={11} />
                          <span>AI-GENERATED VISUAL RECONSTRUCTION — NOT ORIGINAL FOOTAGE</span>
                        </span>
                      ) : item.provenance_type === 'user_uploaded' ? (
                        <span className="flex items-center space-x-1 text-[10px] uppercase font-bold text-cyan-400 bg-cyan-950/50 border border-cyan-500/30 px-2 py-0.5 rounded">
                          <FileText size={11} />
                          <span>User-Uploaded Exhibit</span>
                        </span>
                      ) : isRag ? (
                        <span className="flex items-center space-x-1 text-[10px] uppercase font-bold text-emerald-400 bg-emerald-950/50 border border-emerald-500/30 px-2 py-0.5 rounded">
                          <Scale size={11} />
                          <span>Certified Judicial Precedent Record</span>
                        </span>
                      ) : (
                        <span className="flex items-center space-x-1 text-[10px] uppercase font-bold text-amber-400 bg-amber-950/50 border border-amber-500/30 px-2 py-0.5 rounded">
                          <FileCode size={11} />
                          <span>AI Fictional Paper Evidence</span>
                        </span>
                      )}
                    </div>

                    {/* Approve / Exclude Button */}
                    <button
                      onClick={() => handleToggleApproval(item)}
                      className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                        isApproved
                          ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/30'
                          : 'bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/30'
                      }`}
                      title={isApproved ? "Approved for Courtroom" : "Excluded from Courtroom"}
                    >
                      {isApproved ? <Check size={13} /> : <X size={13} />}
                      <span>{isApproved ? 'Approved' : 'Excluded'}</span>
                    </button>
                  </div>

                  {/* Title & Description */}
                  <h3 className="text-base sm:text-lg font-bold text-slate-100 mb-1">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-400 mb-4 line-clamp-2">
                    {item.description}
                  </p>

                  {/* Exhibit Document / Video Preview Area */}
                  {!isPredefined ? (
                    <div 
                      className="mb-4 rounded-xl overflow-hidden border border-slate-800 bg-[#070d18] p-4 cursor-pointer hover:border-amber-500/40 transition-all group relative shadow-inner"
                      onClick={() => setFocusedEvidence(item)}
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono text-amber-400 mb-2">
                        <div className="flex items-center space-x-1.5">
                          <FileText size={14} className="text-amber-400" />
                          <span className="font-bold">LEGAL PAPER EXHIBIT RECORD</span>
                        </div>
                        {item.pdf_url && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold border border-amber-500/30">
                            PDF Available
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-300 font-sans line-clamp-3 bg-black/40 p-3 rounded-lg border border-white/5 leading-relaxed italic">
                        {item.document_content ? `"${item.document_content.slice(0, 220)}..."` : item.description}
                      </div>
                      <div className="mt-3 flex items-center justify-between text-[11px]">
                        <span className="text-slate-400 font-mono truncate max-w-[200px]">
                          {item.provenance || (isRag ? 'Official Court Record' : 'Investigative Case Memo')}
                        </span>
                        <span className="text-amber-400 font-bold flex items-center space-x-1 group-hover:translate-x-0.5 transition-transform">
                          <Eye size={12} />
                          <span>Inspect Full Document</span>
                        </span>
                      </div>
                    </div>
                  ) : (
                    /* Playable MP4 Video Preview Area for Predefined Cases */
                    <div 
                      className="mb-4 rounded-xl overflow-hidden border border-slate-800 bg-[#070b14] relative group cursor-pointer"
                      onClick={() => { if (hasVideoFile) setFocusedEvidence(item); }}
                    >
                      {hasVideoFile ? (
                        <div className="w-full h-44 relative bg-black flex items-center justify-center overflow-hidden">
                          <video
                            src={item.source_url || item.visual_asset_data?.video_url}
                            poster={item.poster_url || item.visual_asset_data?.image_url}
                            className="w-full h-full object-cover opacity-85 group-hover:opacity-100 transition-opacity"
                            muted
                            loop
                            playsInline
                            onMouseEnter={(e) => (e.target as HTMLVideoElement).play().catch(() => {})}
                            onMouseLeave={(e) => (e.target as HTMLVideoElement).pause()}
                          />
                          <div className="absolute inset-0 bg-black/30 group-hover:bg-black/10 transition-colors flex items-center justify-center pointer-events-none">
                            <div className="p-3 rounded-full bg-amber-500/90 text-black shadow-xl group-hover:scale-110 transition-transform">
                              <Play size={18} className="fill-black ml-0.5" />
                            </div>
                          </div>
                          <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/80 backdrop-blur border border-amber-500/30 text-[10px] font-mono text-amber-300">
                            ▶ AI Visual Reconstruction • Playable MP4
                          </div>
                          <div className="absolute top-2 right-2 px-2 py-0.5 rounded bg-black/80 backdrop-blur border border-slate-700 text-[9px] font-mono text-slate-300">
                            {promptId}
                          </div>
                        </div>
                      ) : isFailed ? (
                        <div className="w-full h-44 relative bg-rose-950/20 border border-rose-800/40 rounded-xl flex flex-col items-center justify-center p-4 text-center">
                          <AlertTriangle size={24} className="text-rose-400 mb-2" />
                          <span className="text-xs font-bold text-rose-300">Evidence generation failed</span>
                          <button
                            onClick={(e) => { e.stopPropagation(); setRegeneratingExhibitId(item.id); handleRegenerate(); }}
                            className="mt-3 px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow transition-all flex items-center space-x-1.5"
                          >
                            <RefreshCw size={12} />
                            <span>Retry Generation</span>
                          </button>
                        </div>
                      ) : (
                        <div className="w-full h-44 relative bg-slate-900 border border-slate-800 rounded-xl flex flex-col items-center justify-center p-4 text-center">
                          <RefreshCw size={24} className="text-amber-400 animate-spin mb-2" />
                          <span className="text-xs font-bold text-amber-300">Synthesizing neural animation frames...</span>
                          <span className="text-[10px] text-slate-400 mt-1">ComfyUI DreamShaper8 LCM on Apple Silicon MPS</span>
                        </div>
                      )}
                      {hasVideoFile && (
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity pointer-events-none">
                          <span className="px-3 py-1.5 rounded-lg bg-amber-500 text-black text-xs font-bold flex items-center space-x-1.5 shadow-lg">
                            <Eye size={13} />
                            <span>Inspect Full Video & Telemetry</span>
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Generation Status & Prompt ID Bar (Predefined cases only) */}
                  {isPredefined && (
                    <div className="flex items-center justify-between text-[11px] font-mono mb-3 px-2 py-1.5 rounded-lg bg-slate-950/70 border border-slate-800/80">
                      <span className="text-slate-400 flex items-center space-x-1.5">
                        <span className={`w-2 h-2 rounded-full ${hasVideoFile ? 'bg-emerald-400 animate-pulse' : isFailed ? 'bg-rose-500' : 'bg-amber-400 animate-spin'}`} />
                        <span>{hasVideoFile ? 'Completed • Playable H.264' : isFailed ? 'Generation Failed' : 'Synthesizing...'}</span>
                      </span>
                      <span className="text-amber-400/90 font-semibold" title="Registered in prompt.md">
                        {promptId}
                      </span>
                    </div>
                  )}

                  {/* Critical Fact Badge */}
                  <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3 mb-3">
                    <span className="text-[10px] uppercase font-bold text-amber-400 block mb-0.5 tracking-wider">
                      Critical Factual Point
                    </span>
                    <p className="text-xs text-slate-200 font-medium">
                      {item.critical_fact}
                    </p>
                  </div>

                  {/* Balanced Analysis & Lawyer Perspectives Toggle */}
                  {analysis && (
                    <div className="bg-slate-900/50 border border-slate-800/80 rounded-xl p-3 mb-3">
                      <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-2">
                        <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                          Dual Adversarial Analysis
                        </span>
                        <button
                          onClick={() => togglePerspective(item.id)}
                          className="flex items-center space-x-1.5 px-2 py-0.5 rounded text-[11px] font-bold text-amber-400 hover:bg-amber-500/10 transition-colors"
                        >
                          <span>View as:</span>
                          <span className="underline uppercase tracking-wide">{perspective}</span>
                        </button>
                      </div>

                      <div className="text-xs">
                        {perspective === 'prosecution' ? (
                          <div className="text-amber-300/90">
                            <span className="font-bold text-amber-400">Prosecution / Accuser View: </span>
                            {analysis.prosecution_interpretation}
                          </div>
                        ) : (
                          <div className="text-blue-300/90">
                            <span className="font-bold text-blue-400">Defense View: </span>
                            {analysis.defense_interpretation}
                          </div>
                        )}

                        {analysis.limitations && analysis.limitations.length > 0 && (
                          <div className="mt-2 text-[11px] text-slate-400 flex items-start space-x-1">
                            <AlertTriangle size={12} className="text-amber-500 shrink-0 mt-0.5" />
                            <span><strong className="text-slate-300">Evidentiary Limit:</strong> {analysis.limitations[0]}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* User Personal Trial Notes */}
                  {item.user_notes && (
                    <div className="bg-amber-950/20 border border-amber-500/20 rounded-xl p-2.5 mb-3 text-xs text-amber-200">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block mb-0.5">
                        Your Strategy Note:
                      </span>
                      {item.user_notes}
                    </div>
                  )}

                  {/* Validation Flags if any */}
                  {item.validation_flags && item.validation_flags.length > 0 && (
                    <div className="mb-2 text-[11px] text-amber-400/90 flex items-center space-x-1">
                      <Info size={12} className="shrink-0" />
                      <span>{item.validation_flags[0]}</span>
                    </div>
                  )}
                </div>

                {/* Exhibit Actions Toolbar */}
                <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handleStartEdit(item)}
                      className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors"
                      title="Edit Description & Notes"
                    >
                      <Edit3 size={15} />
                    </button>
                    <button
                      onClick={() => {
                        setRegeneratingExhibitId(item.id);
                        setRegenInstruction('');
                      }}
                      className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-amber-400 transition-colors"
                      title="Regenerate Exhibit"
                    >
                      <RefreshCw size={15} />
                    </button>
                    <button
                      onClick={() => handleRemoveExhibit(item.id)}
                      className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-red-400 transition-colors"
                      title="Remove Exhibit"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>

                  <button
                    onClick={() => setFocusedEvidence(item)}
                    className="flex items-center space-x-1 text-amber-400 hover:text-amber-300 font-bold"
                  >
                    <span>Detailed Preview</span>
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* SECTION 5 — FINAL JUDGMENT & ADJUDICATION PROTOCOL */}
        <div className="bg-[#0f172a]/60 border border-slate-800 rounded-2xl p-6 mb-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2 text-court-gold font-bold text-xs uppercase tracking-wider">
              <Scale size={16} />
              <span>Section 5: Final Judgment & Judicial Adjudication</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed max-w-3xl">
              Upon entering the courtroom, counsel will present approved exhibits and examine testimonies under trial procedure. The presiding Judge evaluates admitted evidence and legal ratio to deliver a final binding decree.
            </p>
          </div>
          <button
            onClick={handleLaunchTrial}
            disabled={approvedCount === 0 || isLoading}
            className={`px-6 py-2.5 rounded-xl font-bold text-xs flex items-center space-x-2 whitespace-nowrap transition-all shadow-lg ${
              approvedCount > 0 && !isLoading
                ? 'bg-court-gold text-black hover:bg-court-gold-light'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
            }`}
          >
            <span>Proceed to Trial ({approvedCount} Exhibits)</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </div>

      {/* OFFICIAL JUDGMENT MODAL (RAG CASES) */}
      <AnimatePresence>
        {showJudgmentModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-4xl bg-[#090d16] border border-amber-500/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="px-6 py-4 border-b border-white/10 bg-court-walnut/80 flex items-center justify-between">
                <div className="flex items-center space-x-2.5 text-court-gold font-bold">
                  <BookOpen size={20} />
                  <h3 className="text-base sm:text-lg font-court-title">Official Indian Court Judgment Record</h3>
                </div>
                <button
                  onClick={() => setShowJudgmentModal(false)}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition-colors"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="p-6 overflow-y-auto space-y-4 text-xs font-sans leading-relaxed text-slate-200">
                <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-xl space-y-1.5">
                  <p className="font-bold text-amber-300 text-sm">{activeCase.title}</p>
                  <p className="text-slate-400 font-mono text-[11px]">
                    Citation: {activeCase.case_number} • Jurisdiction: {activeCase.location}
                  </p>
                  {activeCase.research_dossier?.sources?.[0]?.url && (
                    <a
                      href={activeCase.research_dossier.sources[0].url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-cyan-400 hover:underline flex items-center space-x-1 text-[11px] pt-1"
                    >
                      <span>View Source on Indian Kanoon</span>
                      <ArrowRight size={12} />
                    </a>
                  )}
                </div>
                <div className="bg-black/60 p-4 rounded-xl border border-white/10 font-mono text-xs whitespace-pre-wrap select-text leading-relaxed max-h-[55vh] overflow-y-auto">
                  {(activeCase.research_dossier as any)?.official_judgment_text || activeCase.research_dossier?.sources?.[0]?.snippet || activeCase.summary}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DETAILED EVIDENCE MODAL */}
      {focusedEvidence && (
        <EvidencePlayerModal
          evidence={focusedEvidence}
          onClose={() => setFocusedEvidence(null)}
        />
      )}

      {/* EDIT MODAL */}
      <AnimatePresence>
        {editingExhibitId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-[#0f172a] border border-amber-500/30 rounded-2xl p-6 max-w-lg w-full shadow-2xl"
            >
              <h3 className="text-lg font-bold text-slate-100 mb-4 flex items-center space-x-2">
                <Edit3 size={18} className="text-amber-400" />
                <span>Edit Exhibit Information</span>
              </h3>

              <div className="space-y-4 text-xs">
                <div>
                  <label className="block text-slate-400 font-bold mb-1">Exhibit Title</label>
                  <input
                    type="text"
                    value={editTitle}
                    onChange={e => setEditTitle(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-slate-100 focus:border-amber-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 font-bold mb-1">Description</label>
                  <textarea
                    rows={3}
                    value={editDesc}
                    onChange={e => setEditDesc(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-slate-100 focus:border-amber-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 font-bold mb-1">Personal Trial Strategy Notes</label>
                  <textarea
                    rows={2}
                    value={editNotes}
                    onChange={e => setEditNotes(e.target.value)}
                    placeholder="e.g. Focus cross-examination on timestamp gap at 23:14..."
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-slate-100 focus:border-amber-500 outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-3 mt-6">
                <button
                  onClick={() => setEditingExhibitId(null)}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveEdit}
                  className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                >
                  Save Changes
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* REGENERATE MODAL */}
      <AnimatePresence>
        {regeneratingExhibitId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-[#0f172a] border border-amber-500/30 rounded-2xl p-6 max-w-lg w-full shadow-2xl text-slate-100"
            >
              <h3 className="text-lg font-bold text-slate-100 mb-2 flex items-center space-x-2">
                <RefreshCw size={18} className={`text-amber-400 ${isRegenerating ? 'animate-spin' : ''}`} />
                <span>Regenerate / Refine Exhibit {regeneratingExhibitId}</span>
              </h3>

              {!isRegenerating && !regenError && (
                <>
                  <p className="text-xs text-slate-400 mb-4">
                    Provide custom instructions to refine the visual reconstruction or documentary analysis. The AI visual engine will synthesize a new prompt plan, re-evaluate stock scene references, force new ComfyUI frames, and compile a brand new MP4.
                  </p>

                  <div className="space-y-4 text-xs">
                    <div>
                      <label className="block text-slate-400 font-bold mb-1">Refinement Guidance</label>
                      <textarea
                        rows={3}
                        value={regenInstruction}
                        onChange={e => setRegenInstruction(e.target.value)}
                        placeholder="e.g. Make the corridor darker, show the CCTV camera more clearly and increase the distance between the subjects..."
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-slate-100 focus:border-amber-500 outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end space-x-3 mt-6">
                    <button
                      onClick={() => { setRegeneratingExhibitId(null); setRegenInstruction(''); }}
                      className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleRegenerate}
                      className="flex items-center space-x-2 px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                    >
                      <RefreshCw size={14} />
                      <span>Regenerate Exhibit</span>
                    </button>
                  </div>
                </>
              )}

              {/* LIVE 6-STAGE PROGRESS UI */}
              {isRegenerating && (
                <div className="py-4 space-y-4">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-amber-400 font-bold">{regenStage || 'Processing...'}</span>
                    <span className="text-slate-400">{regenProgressPct}%</span>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden border border-white/5">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 via-amber-400 to-emerald-400 transition-all duration-300 rounded-full"
                      style={{ width: `${Math.min(Math.max(regenProgressPct, 8), 100)}%` }}
                    />
                  </div>

                  {/* 6 Stage Checklist */}
                  <div className="grid grid-cols-1 gap-2 pt-2 text-[11px]">
                    {[
                      'Analyzing refinement instructions',
                      'Preparing new visual prompt',
                      'Selecting stock-image references',
                      'Generating AI frames (ComfyUI MPS)',
                      'Creating animated video (FFmpeg H.264)',
                      'Verifying and updating exhibit'
                    ].map((stepName, sIdx) => {
                      const stepNum = sIdx + 1;
                      const isDone = regenStageIndex > stepNum || regenProgressPct === 100;
                      const isCurrent = regenStageIndex === stepNum && regenProgressPct < 100;
                      return (
                        <div
                          key={stepName}
                          className={`flex items-center space-x-2.5 p-2 rounded-lg border transition-colors ${
                            isDone
                              ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-300'
                              : isCurrent
                              ? 'bg-amber-950/40 border-amber-500/50 text-amber-300 animate-pulse'
                              : 'bg-slate-900/40 border-white/5 text-slate-500'
                          }`}
                        >
                          <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                            isDone ? 'bg-emerald-500 text-black' : isCurrent ? 'bg-amber-500 text-black' : 'bg-slate-800 text-slate-400'
                          }`}>
                            {isDone ? '✓' : stepNum}
                          </div>
                          <span className="font-medium">{stepName}</span>
                        </div>
                      );
                    })}
                  </div>

                  {regenCompletedGenId && (
                    <div className="p-3 rounded-lg bg-emerald-900/40 border border-emerald-500/40 text-emerald-300 text-xs flex items-center space-x-2">
                      <CheckCircle size={16} />
                      <span>New AI Reconstruction Ready! (Generation: {regenCompletedGenId})</span>
                    </div>
                  )}
                </div>
              )}

              {/* ERROR STATE */}
              {regenError && (
                <div className="py-4 space-y-4">
                  <div className="p-3.5 rounded-xl bg-red-950/40 border border-red-500/40 text-red-300 text-xs space-y-1">
                    <div className="font-bold flex items-center space-x-1.5">
                      <AlertCircle size={15} />
                      <span>Re-generation Notice</span>
                    </div>
                    <p className="text-red-200/80">{regenError}</p>
                    <p className="text-[10px] text-white/50 pt-1">Previous exhibit video remains completely intact.</p>
                  </div>
                  <div className="flex justify-end space-x-3">
                    <button
                      onClick={() => { setRegenError(null); setRegeneratingExhibitId(null); }}
                      className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 text-xs font-semibold"
                    >
                      Close
                    </button>
                    <button
                      onClick={() => { setRegenError(null); handleRegenerate(); }}
                      className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                    >
                      Retry Generation
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* UPLOAD EVIDENCE MODAL */}
      <AnimatePresence>
        {isUploadOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-[#0f172a] border border-amber-500/30 rounded-2xl p-6 max-w-lg w-full shadow-2xl"
            >
              <h3 className="text-lg font-bold text-slate-100 mb-2 flex items-center space-x-2">
                <Plus size={18} className="text-amber-400" />
                <span>Upload Additional Evidence</span>
              </h3>
              <p className="text-xs text-slate-400 mb-4">
                Attach original documents, photos, or diagrams into the shared courtroom evidence collection.
              </p>

              <form onSubmit={handleUploadSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="block text-slate-400 font-bold mb-1">Select File (.pdf, .txt, .png, .jpg, .mp4)</label>
                  <input
                    type="file"
                    required
                    onChange={e => setUploadFile(e.target.files?.[0] || null)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-slate-300 file:mr-4 file:py-1 file:px-3 file:rounded-md file:border-0 file:text-xs file:bg-amber-500 file:text-slate-950 file:font-bold"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 font-bold mb-1">Exhibit Title</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Bank Statement Extract / Intersection Photo"
                    value={uploadTitle}
                    onChange={e => setUploadTitle(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-slate-100 focus:border-amber-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 font-bold mb-1">Category</label>
                  <select
                    value={uploadCategory}
                    onChange={e => setUploadCategory(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-slate-100 focus:border-amber-500 outline-none"
                  >
                    <option value="documents">Documentary Record</option>
                    <option value="forensic_reports">Forensic / Medical Report</option>
                    <option value="photographic_record">Photograph / Image</option>
                    <option value="cctv_video">Video / CCTV Recording</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-400 font-bold mb-1">Critical Factual Point Established</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Shows payment confirmation timestamped 14:02 IST"
                    value={uploadFact}
                    onChange={e => setUploadFact(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-slate-100 focus:border-amber-500 outline-none"
                  />
                </div>

                <div className="flex justify-end space-x-3 mt-6 pt-3 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsUploadOpen(false)}
                    disabled={isUploading}
                    className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isUploading}
                    className="flex items-center space-x-2 px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                  >
                    {isUploading && <RefreshCw size={14} className="animate-spin" />}
                    <span>{isUploading ? 'Uploading...' : 'Add to Evidence Collection'}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

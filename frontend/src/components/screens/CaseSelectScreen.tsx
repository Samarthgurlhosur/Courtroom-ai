import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Shield, Scale, CloudRain, Car, Navigation, 
  ArrowRight, CheckCircle2, Video, FileText, Sparkles, 
  PlusCircle, Wand2, Compass, Search, Globe, ExternalLink,
  BookOpen, AlertCircle, RefreshCw, Landmark, Lock, Trophy, Bike, RotateCcw
} from 'lucide-react';
import { useGameStore } from '../../store/useGameStore';
import { soundEffects } from '../audio/SoundEffects';

export const CaseSelectScreen: React.FC = () => {
  const { 
    cases, 
    selectedCaseId, 
    setSelectedCase, 
    playerSide, 
    setPlayerSide, 
    setScreen,
    interpretCustomCasePrompt,
    isGeneratingCustomCase,
    generationStep,
    searchRealCases,
    isSearchingRealCases,
    realCaseResults,
    realSearchError,
    simulateAndEnterRealCase,
    isLoading
  } = useGameStore();

  const [activeBuilderTab, setActiveBuilderTab] = useState<'real_search' | 'custom_create'>('real_search');
  const [caseFilter, setCaseFilter] = useState<'all' | 'beginner' | 'advanced'>('all');
  const { unlockedDifficulties } = useGameStore();

  const filteredCases = cases.filter(c => {
    const diff = c.difficulty_level || (c.id.includes('trophy') || c.id.includes('bicycle') ? 'beginner' : 'intermediate');
    if (caseFilter === 'beginner') return diff === 'beginner';
    if (caseFilter === 'advanced') return diff !== 'beginner';
    return true;
  });
  const [searchInput, setSearchInput] = useState('');
  const [customInput, setCustomInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleContinue = () => {
    soundEffects.playClick();
    setScreen('evidence_briefing');
  };

  const handleSearchReal = async (queryText?: string) => {
    if (isSearchingRealCases) return;
    const q = (queryText || searchInput).trim();
    if (!q) {
      setErrorMsg('Please enter a scenario or precedent search query.');
      return;
    }
    setErrorMsg(null);
    await searchRealCases(q);
  };

  const handleCreateCustom = async () => {
    if (isGeneratingCustomCase) return;
    if (!customInput.trim()) {
      setErrorMsg('Please describe your legal case scenario before proceeding.');
      return;
    }
    if (customInput.trim().length < 12) {
      setErrorMsg('Please provide a slightly more detailed description.');
      return;
    }
    setErrorMsg(null);
    try {
      await interpretCustomCasePrompt(customInput.trim());
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to interpret custom case. Please check your backend connection.');
    }
  };

  const realPrecedentPills = [
    {
      label: "Divorce & Child Custody",
      query: "I want to fight a divorce case involving child custody in India."
    },
    {
      label: "Supreme Court Custody Precedents",
      query: "Find a real Supreme Court judgment about divorce and child custody."
    },
    {
      label: "Karnataka HC Gift Deed Dispute",
      query: "Find an actual Karnataka High Court property dispute involving a disputed gift deed."
    },
    {
      label: "Cybercrime Unauthorized Access",
      query: "Find a recent Indian cybercrime judgment involving unauthorized access."
    }
  ];

  const presetExamples = [
    {
      title: "Davangere Murder Mystery",
      prompt: "I want to fight a murder case in Davangere, Karnataka, involving two suspects, CCTV footage from an alleyway, and a witness whose statement changes under interrogation."
    },
    {
      title: "Bengaluru Tech IP Theft",
      prompt: "A high-stakes corporate trade secret and code theft dispute involving a former lead robotics engineer accused of copying autonomous driving neural weights before joining a rival firm."
    },
    {
      title: "Mumbai Port Shipping Fraud",
      prompt: "A commercial maritime dispute over an expensive consignment of pharmaceutical chemicals in Mumbai dockyards with an allegedly forged electronic bill of lading."
    },
    {
      title: "Mysore Heritage Estate Dispute",
      prompt: "A contested will and estate partition lawsuit in Mysore featuring allegations of undue influence, contested handwriting analysis, and conflicting family member depositions."
    }
  ];

  return (
    <div className="relative min-h-screen pt-24 pb-16 px-4 md:px-8 max-w-6xl mx-auto flex flex-col justify-between select-none">
      <div>
        {/* Header */}
        <div className="text-center mb-8">
          <p className="text-xs uppercase tracking-widest text-court-gold font-bold mb-2">
            Step 2 of 3 • Role & Case Selection
          </p>
          <h2 className="text-3xl sm:text-4xl font-extrabold font-court-title text-court-cream">
            Select Your Role & Case
          </h2>
          <p className="text-xs sm:text-sm text-court-cream/60 mt-1 max-w-lg mx-auto">
            Search live Indian judicial precedents, choose an adversarial side, or build an educational simulation.
          </p>
        </div>

        {/* 1. ROLE SELECTION TOGGLE */}
        <div className="max-w-xl mx-auto mb-10 bg-court-walnut/60 p-1.5 rounded-2xl border border-white/10 flex items-center justify-between">
          <button
            onClick={() => setPlayerSide('defense')}
            className={`flex-1 py-3 px-4 rounded-xl flex items-center justify-center space-x-2.5 transition-all text-xs sm:text-sm font-bold ${
              playerSide === 'defense'
                ? 'bg-gradient-to-r from-blue-700 to-indigo-800 text-white shadow-court-navy ring-1 ring-blue-400'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <Shield size={16} />
            <span>DEFENSE COUNSEL</span>
            {playerSide === 'defense' && <span className="text-[10px] ml-1 bg-white/20 px-1.5 py-0.5 rounded">Active</span>}
          </button>

          <button
            onClick={() => setPlayerSide('plaintiff')}
            className={`flex-1 py-3 px-4 rounded-xl flex items-center justify-center space-x-2.5 transition-all text-xs sm:text-sm font-bold ${
              playerSide === 'plaintiff'
                ? 'bg-gradient-to-r from-amber-600 to-amber-700 text-black shadow-court-gold ring-1 ring-amber-300'
                : 'text-white/60 hover:text-white'
            }`}
          >
            <Scale size={16} />
            <span>PROSECUTION / PLAINTIFF</span>
            {playerSide === 'plaintiff' && <span className="text-[10px] ml-1 bg-black/20 px-1.5 py-0.5 rounded">Active</span>}
          </button>
        </div>

        {/* 2. LIVE JUDICIAL SEARCH & TRIAL BUILDER SECTION */}
        <div className="relative rounded-3xl border border-court-gold/40 bg-gradient-to-b from-[#18110b] via-[#120d09] to-[#0a0705] p-6 sm:p-10 shadow-2xl overflow-hidden mb-12">
          <div className="absolute top-0 right-0 w-80 h-80 bg-court-gold/5 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 max-w-4xl mx-auto">
            {/* Mode Selector Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b border-white/10">
              <div className="flex items-center space-x-2 bg-black/50 p-1.5 rounded-xl border border-white/10">
                <button
                  onClick={() => {
                    soundEffects.playClick();
                    setActiveBuilderTab('real_search');
                    setErrorMsg(null);
                  }}
                  className={`px-4 py-2 rounded-lg text-xs font-extrabold flex items-center space-x-2 transition-all ${
                    activeBuilderTab === 'real_search'
                      ? 'bg-court-gold text-black shadow-court-gold'
                      : 'text-white/60 hover:text-white'
                  }`}
                >
                  <Globe size={14} />
                  <span>FLOW A: SEARCH REAL JUDGMENTS</span>
                </button>
                <button
                  onClick={() => {
                    soundEffects.playClick();
                    setActiveBuilderTab('custom_create');
                    setErrorMsg(null);
                  }}
                  className={`px-4 py-2 rounded-lg text-xs font-extrabold flex items-center space-x-2 transition-all ${
                    activeBuilderTab === 'custom_create'
                      ? 'bg-court-gold text-black shadow-court-gold'
                      : 'text-white/60 hover:text-white'
                  }`}
                >
                  <Wand2 size={14} />
                  <span>FLOW B: CUSTOM / FICTIONAL TRIAL</span>
                </button>
              </div>

              <div className="flex items-center space-x-2 text-[11px] text-court-gold/80 font-mono">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                <span>Live Indian Kanoon & Judicial Portal Connected</span>
              </div>
            </div>

            {/* TAB CONTENT: REAL CASE SEARCH */}
            {activeBuilderTab === 'real_search' && (
              <div>
                <div className="flex items-center space-x-2 text-xs uppercase font-extrabold tracking-widest text-court-gold mb-2">
                  <Landmark size={16} className="text-court-gold" />
                  <span>AUTHENTIC INDIAN PRECEDENT RETRIEVAL</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold font-court-title text-court-cream mb-2">
                  Search Real Indian Court Judgments
                </h2>
                <p className="text-xs sm:text-sm text-court-cream/70 mb-5">
                  Enter any legal query, citation, or dispute scenario. Nyaya AI searches live judicial records across the Supreme Court of India and High Courts.
                </p>

                {/* Quick Precedent Search Pills */}
                <div className="mb-4">
                  <span className="text-[11px] uppercase font-bold text-court-gold/80 block mb-2 flex items-center space-x-1">
                    <Compass size={13} />
                    <span>Popular Precedent Searches (Click to execute):</span>
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {realPrecedentPills.map((pill, i) => (
                      <button
                        key={i}
                        disabled={isSearchingRealCases}
                        onClick={() => {
                          setSearchInput(pill.query);
                          handleSearchReal(pill.query);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-court-walnut/60 hover:bg-court-gold hover:text-black border border-white/10 text-xs text-court-cream/90 transition-all font-medium text-left disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {pill.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Search Input Box */}
                <div className="relative mb-4">
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearchReal()}
                    placeholder="e.g. I want to fight a divorce case involving child custody in India"
                    className="w-full bg-black/60 border border-court-gold/40 focus:border-court-gold rounded-2xl py-3.5 pl-4 pr-32 text-xs sm:text-sm text-court-cream focus:outline-none focus:ring-2 focus:ring-court-gold/30 transition-all placeholder:text-white/30"
                  />
                  <button
                    onClick={() => handleSearchReal()}
                    disabled={isSearchingRealCases}
                    className="absolute right-2 top-2 bottom-2 px-5 rounded-xl bg-court-gold hover:brightness-110 active:scale-95 text-black font-extrabold text-xs flex items-center space-x-1.5 transition-all disabled:opacity-50"
                  >
                    {isSearchingRealCases ? (
                      <RefreshCw size={14} className="animate-spin" />
                    ) : (
                      <Search size={14} />
                    )}
                    <span>SEARCH</span>
                  </button>
                </div>

                {/* Active Searching Status Banner */}
                {isSearchingRealCases && (
                  <div className="p-4 rounded-2xl bg-black/60 border border-court-gold/40 flex items-center space-x-3 mb-4 text-xs text-court-cream animate-pulse">
                    <RefreshCw size={18} className="animate-spin text-court-gold flex-shrink-0" />
                    <div>
                      <p className="font-bold text-court-gold">Searching Indian Judicial Repositories...</p>
                      <p className="text-[11px] text-white/60">
                        Querying Supreme Court of India & High Courts via Indian Kanoon • Extracting verified citations & ratios
                      </p>
                    </div>
                  </div>
                )}

                {/* Error or No-Results State with Retry */}
                {realSearchError && !isSearchingRealCases && (
                  <div className="p-4 rounded-2xl bg-amber-950/40 border border-amber-500/40 mb-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center space-x-2 text-xs text-amber-300 font-semibold">
                        <AlertCircle size={16} className="text-amber-400 flex-shrink-0" />
                        <span>{realSearchError}</span>
                      </div>
                      <button
                        onClick={() => handleSearchReal()}
                        className="px-3 py-1 rounded-lg bg-court-gold/20 hover:bg-court-gold/30 text-court-gold border border-court-gold/40 text-xs font-bold flex items-center space-x-1 transition-all flex-shrink-0"
                      >
                        <RotateCcw size={12} />
                        <span>Retry</span>
                      </button>
                    </div>
                    <p className="text-[11px] text-white/50 pl-6">
                      Tip: You can search by legal topic (e.g. "child custody paramountcy"), statute section (e.g. "Section 66 IT Act"), or landmark party name (e.g. "Shayara Bano").
                    </p>
                  </div>
                )}

                {/* Live Real Case Candidates Cards */}
                {realCaseResults && realCaseResults.length > 0 && !isSearchingRealCases && (
                  <div className="mt-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-court-gold flex items-center space-x-1.5">
                        <CheckCircle2 size={14} className="text-emerald-400" />
                        <span>Retrieved Authentic Judgments ({realCaseResults.length} Found)</span>
                      </span>
                      <span className="text-[11px] text-white/50 font-mono">Source: Indian Kanoon & Official Judicial Repositories</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {realCaseResults.map((candidate) => (
                        <div
                          key={candidate.id}
                          className="p-5 rounded-2xl bg-black/60 border border-court-gold/30 hover:border-court-gold flex flex-col justify-between transition-all shadow-xl group"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <div className="flex items-center space-x-1.5 flex-wrap gap-1">
                                <span className="px-2 py-0.5 rounded bg-court-gold/20 text-court-gold text-[10px] font-mono font-bold uppercase">
                                  {candidate.court}
                                </span>
                                {candidate.is_fallback ? (
                                  <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[9px] font-mono font-bold uppercase">
                                    Verified Landmark Precedent
                                  </span>
                                ) : (
                                  <span className="px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 text-[9px] font-mono font-bold uppercase">
                                    Live Kanoon Precedent
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center space-x-2">
                                {candidate.relevance_tier ? (
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                                    candidate.relevance_tier === 'High'
                                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                      : candidate.relevance_tier === 'Medium'
                                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                                      : 'bg-zinc-500/20 text-zinc-300 border-zinc-500/30'
                                  }`}>
                                    {candidate.relevance_tier} Relevance ({candidate.relevance_score?.toFixed(2)})
                                  </span>
                                ) : candidate.relevance_score ? (
                                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-mono font-bold">
                                    Score: {candidate.relevance_score.toFixed(2)}
                                  </span>
                                ) : null}
                                <span className="text-[10px] text-white/50 font-mono">
                                  {candidate.judgment_date}
                                </span>
                              </div>
                            </div>

                            <h4 className="text-base font-bold text-white font-court-title mb-1 group-hover:text-court-gold transition-colors">
                              {candidate.case_title}
                            </h4>
                            <p className="text-[11px] font-mono text-court-gold/90 mb-3">
                              {candidate.citation}
                            </p>

                            {/* Authentic Extract / Summary */}
                            <div className="mb-3">
                              <span className="text-[10px] uppercase font-bold text-white/40 tracking-wider block mb-1">
                                Authentic Judgment Extract
                              </span>
                              <p className="text-xs text-white/75 line-clamp-3 leading-relaxed font-sans bg-black/40 p-2.5 rounded-xl border border-white/5 italic">
                                "{candidate.summary}"
                              </p>
                            </div>

                            {/* AI Precedent Relevance Explanation */}
                            {candidate.ai_explanation && (
                              <div className="p-3 rounded-xl bg-court-gold/10 border border-court-gold/25 mb-3 text-xs text-court-cream/90">
                                <div className="flex items-center space-x-1.5 font-bold text-court-gold text-[11px] mb-1">
                                  <Sparkles size={12} className="text-court-gold animate-pulse" />
                                  <span>AI Precedent Relevance</span>
                                </div>
                                <p className="text-[11px] text-white/80 leading-relaxed font-sans">
                                  {candidate.ai_explanation}
                                </p>
                              </div>
                            )}

                            {candidate.legal_issues && candidate.legal_issues.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 mb-4">
                                {candidate.legal_issues.map((issue: string, idx: number) => (
                                  <span key={idx} className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] text-white/70">
                                    {issue}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                            <div className="flex items-center space-x-2">
                              <a
                                href={candidate.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[11px] text-court-gold/80 hover:text-court-gold flex items-center space-x-1 underline underline-offset-2"
                                title="Open original judgment record in Indian Kanoon"
                              >
                                <span>Original Judgment</span>
                                <ExternalLink size={12} />
                              </a>
                              {candidate.source_origin && (
                                <span className="text-[9px] text-white/40 font-mono hidden sm:inline">
                                  • {candidate.source_origin}
                                </span>
                              )}
                            </div>

                            <button
                              onClick={() => simulateAndEnterRealCase(candidate.id)}
                              disabled={isLoading}
                              className="px-4 py-2 rounded-xl bg-gradient-to-r from-court-gold to-amber-500 hover:from-court-gold-light hover:to-amber-400 text-black font-bold text-xs hover:brightness-110 active:scale-95 transition-all flex items-center space-x-1.5 shadow-md"
                            >
                              <span>Simulate in 3D Court</span>
                              <ArrowRight size={13} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB CONTENT: CUSTOM FICTIONAL TRIAL GENERATOR */}
            {activeBuilderTab === 'custom_create' && (
              <div>
                <div className="flex items-center space-x-2 text-xs uppercase font-extrabold tracking-widest text-court-gold mb-2">
                  <Sparkles size={16} className="text-court-gold animate-pulse" />
                  <span>CUSTOM FICTIONAL TRIAL BUILDER</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold font-court-title text-court-cream mb-2">
                  Create Your Own Fictional Case
                </h2>
                <p className="text-xs sm:text-sm text-court-cream/70 mb-5">
                  Describe any legal dispute. Nyaya AI will research relevant statutes and generate concise exhibits, depositions, and courtroom scene specs.
                </p>

                {/* Quick Inspiration Pills */}
                <div className="mb-4">
                  <span className="text-[11px] uppercase font-bold text-court-gold/80 block mb-2 flex items-center space-x-1">
                    <Compass size={13} />
                    <span>Example Ideas (Click to populate):</span>
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {presetExamples.map((ex, i) => (
                      <button
                        key={i}
                        onClick={() => {
                          soundEffects.playClick();
                          setCustomInput(ex.prompt);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-court-walnut/60 hover:bg-court-gold hover:text-black border border-white/10 text-xs text-court-cream/80 transition-all font-medium text-left"
                      >
                        {ex.title}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mb-4">
                  <textarea
                    value={customInput}
                    onChange={(e) => {
                      setCustomInput(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    rows={4}
                    placeholder="Describe your case scenario (e.g. divorce with custody dispute, cyber intrusion, property gift deed revocation)..."
                    className="w-full bg-black/60 border border-court-gold/40 focus:border-court-gold rounded-2xl p-4 text-xs sm:text-sm text-court-cream focus:outline-none focus:ring-2 focus:ring-court-gold/30 transition-all placeholder:text-white/30 leading-relaxed font-sans"
                  />
                  <div className="flex items-center justify-between text-[11px] text-court-cream/50 mt-1.5 px-1">
                    <span>Supports divorce & child custody, cybercrime, property disputes, and corporate fraud.</span>
                    <span>{customInput.length} characters</span>
                  </div>
                </div>

                {errorMsg && (
                  <p className="text-xs text-red-400 font-semibold mb-4 bg-red-950/40 p-2.5 rounded-xl border border-red-500/30">
                    {errorMsg}
                  </p>
                )}

                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
                  <div className="flex items-center space-x-2 text-xs text-court-cream/60">
                    <PlusCircle size={15} className="text-court-gold" />
                    <span>Generates statutory grounding and admitted exhibits</span>
                  </div>

                  <button
                    onClick={handleCreateCustom}
                    disabled={isGeneratingCustomCase}
                    className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-gradient-to-r from-court-gold via-amber-500 to-amber-600 text-black font-extrabold text-xs sm:text-sm tracking-wider hover:brightness-110 active:scale-95 transition-all shadow-court-gold flex items-center justify-center space-x-2.5 disabled:opacity-50"
                  >
                    {isGeneratingCustomCase ? (
                      <>
                        <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                        <span>{generationStep || 'ANALYZING SCENARIO...'}</span>
                      </>
                    ) : (
                      <>
                        <Wand2 size={16} />
                        <span>PREPARE CUSTOM TRIAL</span>
                        <ArrowRight size={16} />
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 3. CASE SCENARIOS & DIFFICULTY FILTER */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div className="flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-court-gold" />
            <h3 className="text-sm uppercase font-bold tracking-wider text-court-gold">
              Choose A Courtroom Scenario
            </h3>
          </div>

          <div className="flex items-center space-x-2 bg-black/40 p-1 rounded-xl border border-white/10 text-xs">
            <button
              onClick={() => { soundEffects.playClick(); setCaseFilter('all'); }}
              className={`px-3 py-1.5 rounded-lg transition-all ${caseFilter === 'all' ? 'bg-court-gold text-black font-bold' : 'text-white/60 hover:text-white'}`}
            >
              All Cases
            </button>
            <button
              onClick={() => { soundEffects.playClick(); setCaseFilter('beginner'); }}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center space-x-1 ${caseFilter === 'beginner' ? 'bg-emerald-500 text-black font-bold' : 'text-emerald-400 hover:text-emerald-300'}`}
            >
              <span>⭐ Beginner (10+)</span>
            </button>
            <button
              onClick={() => { soundEffects.playClick(); setCaseFilter('advanced'); }}
              className={`px-3 py-1.5 rounded-lg transition-all ${caseFilter === 'advanced' ? 'bg-amber-600 text-black font-bold' : 'text-white/60 hover:text-white'}`}
            >
              Intermediate & Expert
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          {filteredCases.map((c) => {
            const isSelected = selectedCaseId === c.id;
            const diff = c.difficulty_level || (c.id.includes('trophy') || c.id.includes('bicycle') ? 'beginner' : 'intermediate');
            const isUnlocked = unlockedDifficulties.includes(diff as any);
            const isBeginner = diff === 'beginner';

            return (
              <motion.div
                key={c.id}
                whileHover={isUnlocked ? { y: -4 } : {}}
                onClick={() => {
                  if (isUnlocked) {
                    setSelectedCase(c.id);
                  }
                }}
                className={`relative rounded-2xl p-6 flex flex-col justify-between transition-all border ${
                  !isUnlocked
                    ? 'border-white/5 bg-black/45 opacity-60 cursor-not-allowed'
                    : isSelected
                    ? 'border-court-gold bg-court-walnut/90 shadow-court-gold ring-2 ring-court-gold/50 cursor-pointer'
                    : 'border-white/10 bg-court-walnut/30 hover:border-white/20 cursor-pointer'
                }`}
              >
                {isSelected ? (
                  <div className="absolute top-4 right-4 text-court-gold">
                    <CheckCircle2 size={24} className="fill-court-gold text-black" />
                  </div>
                ) : !isUnlocked ? (
                  <div className="absolute top-4 right-4 px-2 py-0.5 rounded bg-amber-950/80 border border-amber-500/40 text-court-gold text-[10px] font-bold flex items-center space-x-1">
                    <Lock size={12} />
                    <span>TIER LOCKED</span>
                  </div>
                ) : null}

                <div>
                  <div className="flex items-center space-x-3 mb-3">
                    <div className={`w-10 h-10 rounded-xl bg-black/50 border ${isBeginner ? 'border-emerald-500/40 text-emerald-400' : 'border-white/15 text-court-gold'} flex items-center justify-center`}>
                      {c.id.includes('trophy') ? <Trophy size={20} /> : c.id.includes('bicycle') ? <Bike size={20} /> : <Scale size={20} />}
                    </div>
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="text-[10px] font-mono text-court-gold/90 uppercase tracking-widest">
                          {c.case_number}
                        </span>
                        <span className={`text-[9px] uppercase px-1.5 py-0.5 rounded font-bold ${
                          isBeginner ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-300'
                        }`}>
                          {isBeginner ? 'Beginner (10+)' : diff.toUpperCase()}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold font-court-title text-court-cream mt-0.5">
                        {c.title}
                      </h3>
                    </div>
                  </div>

                  <p className="text-xs text-court-gold/80 italic font-serif mb-3">
                    {c.subtitle}
                  </p>

                  <p className="text-xs text-court-cream/70 mb-4 line-clamp-3 leading-relaxed">
                    {c.summary}
                  </p>

                  <div className="space-y-1.5 mb-4 p-3 rounded-xl bg-black/40 border border-white/5 text-[11px]">
                    <div>
                      <span className="text-amber-400 font-semibold">{isBeginner ? 'Accuser: ' : 'Claimant: '}</span>
                      <span className="text-white/80">{c.plaintiff_name}</span>
                    </div>
                    <div>
                      <span className="text-blue-400 font-semibold">{isBeginner ? 'Defending: ' : 'Defense: '}</span>
                      <span className="text-white/80">{c.defense_name}</span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 text-[10px] text-court-cream/60">
                    <span className="flex items-center space-x-1 px-2 py-0.5 rounded bg-white/5">
                      <FileText size={11} />
                      <span>{c.evidence.length} Clues / Exhibits</span>
                    </span>
                    {isBeginner && (
                      <span className="px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/20 text-emerald-300 text-[10px]">
                        Clue vs Claim Practice
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-white/5 flex items-center justify-between text-xs">
                  <span className="text-white/40">Scenario:</span>
                  <span className="text-white/80 font-medium truncate max-w-[170px]">
                    {c.incident_type}
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Selected Predefined Case Continue Button */}
        <div className="flex justify-center mb-14">
          <button
            onClick={handleContinue}
            className="w-full sm:w-auto px-8 py-3 rounded-xl bg-court-walnut hover:bg-court-walnut/90 border border-court-gold/40 text-court-gold font-bold text-xs sm:text-sm tracking-wider hover:brightness-110 active:scale-95 transition-all flex items-center justify-center space-x-2 shadow-lg"
          >
            <span>PROCEED WITH SELECTED PREDEFINED CASE</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};

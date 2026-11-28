import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { 
  Trophy, Star, Award, RotateCcw, ArrowRight, 
  CheckCircle, Lightbulb, AlertCircle, Sparkles, Scale, FileDown 
} from 'lucide-react';
import { useGameStore } from '../../store/useGameStore';
import { soundEffects } from '../audio/SoundEffects';

export const VerdictScorecardScreen: React.FC = () => {
  const { 
    verdictData, 
    activeCase, 
    playerSide, 
    difficulty, 
    newlyUnlockedDifficulty,
    resetToCaseSelect,
    startSession 
  } = useGameStore();

  useEffect(() => {
    if (verdictData?.winning_side === 'player') {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 }
      });
    }
  }, [verdictData]);

  if (!verdictData || !activeCase) return null;

  const isPlayerWinner = verdictData.winning_side === 'player';
  const isInconclusive = verdictData.winning_side === 'inconclusive';

  return (
    <div className="relative min-h-screen pt-20 pb-16 px-4 md:px-8 max-w-4xl mx-auto flex flex-col justify-between select-none">
      <div className="space-y-6">
        {/* Verdict Banner Header */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6 }}
          className={`text-center p-8 rounded-3xl border shadow-2xl relative overflow-hidden ${
            isPlayerWinner
              ? 'bg-gradient-to-b from-amber-950/60 to-court-walnut border-court-gold shadow-court-gold'
              : isInconclusive
              ? 'bg-gradient-to-b from-slate-900/80 to-court-walnut border-slate-500'
              : 'bg-gradient-to-b from-red-950/60 to-court-walnut border-red-500/50'
          }`}
        >
          <div className="w-16 h-16 rounded-2xl bg-black/60 mx-auto flex items-center justify-center text-court-gold mb-3 border border-court-gold/30">
            {isPlayerWinner ? <Trophy size={32} /> : <Scale size={32} />}
          </div>

          <span className="text-xs uppercase tracking-widest text-court-gold font-bold">
            JUDICIAL DECREE • {activeCase.case_number}
          </span>
          {verdictData.standard_of_proof && (
            <div className="mt-1">
              <span className="inline-block text-[10px] uppercase font-bold tracking-wider px-3 py-0.5 rounded-full bg-black/50 border border-court-gold/30 text-court-gold">
                {verdictData.standard_of_proof === 'beyond_reasonable_doubt' 
                  ? '⚖️ Standard: Beyond Reasonable Doubt (Criminal)' 
                  : '⚖️ Standard: Preponderance of Probabilities (Civil)'}
              </span>
            </div>
          )}

          <h2 className="text-3xl sm:text-4xl font-extrabold font-court-title text-court-cream mt-1 mb-2">
            {verdictData.ruling_summary}
          </h2>

          {/* 3-Star Rating */}
          <div className="flex items-center justify-center space-x-2 my-4">
            {[1, 2, 3].map((starIdx) => (
              <Star
                key={starIdx}
                size={26}
                className={
                  starIdx <= verdictData.stars
                    ? 'fill-court-gold text-court-gold drop-shadow-md'
                    : 'text-white/20'
                }
              />
            ))}
          </div>

          {/* Score & XP Earned */}
          <div className="flex items-center justify-center space-x-6 text-sm">
            <div className="bg-black/40 px-4 py-2 rounded-xl border border-white/10">
              <span className="text-white/40 block text-[10px] uppercase">Final Score</span>
              <span className="text-2xl font-extrabold text-court-gold">
                {verdictData.player_score}
                <span className="text-xs text-white/50">/100</span>
              </span>
            </div>

            <div className="bg-black/40 px-4 py-2 rounded-xl border border-white/10">
              <span className="text-white/40 block text-[10px] uppercase">XP Earned</span>
              <span className="text-2xl font-extrabold text-emerald-400">
                +{verdictData.xp_earned} XP
              </span>
            </div>
          </div>
        </motion.div>

        {/* Level Progression & Unlock Celebration Banner */}
        {newlyUnlockedDifficulty && (
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="p-5 rounded-3xl bg-gradient-to-r from-amber-500/20 via-yellow-500/30 to-amber-500/20 border-2 border-court-gold text-center space-y-2 shadow-2xl shadow-court-gold"
          >
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-court-gold text-black text-xs font-black uppercase tracking-wider">
              <Trophy size={14} />
              <span>NEW SKILL TIER UNLOCKED!</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black font-court-title text-court-gold">
              {newlyUnlockedDifficulty === 'intermediate' ? 'Advocate Tier Unlocked!' : 'Master Litigator Tier Unlocked!'}
            </h3>
            <p className="text-xs sm:text-sm text-court-cream/90 max-w-lg mx-auto leading-relaxed">
              {newlyUnlockedDifficulty === 'intermediate'
                ? 'Outstanding work! By winning this case, you proved your grasp of clues, logic, and fairness. You have earned your promotion to Intermediate Advocate!'
                : 'Spectacular achievement! You have mastered trial argumentation and unlocked the Expert Master Litigator tier!'}
            </p>
          </motion.div>
        )}

        {/* Judicial Reasoning & Ground Truth Reveal */}
        <div className="bg-court-walnut/40 border border-white/10 rounded-2xl p-6 space-y-4">
          <h3 className="text-sm font-bold text-court-gold uppercase tracking-wider flex items-center space-x-2">
            <Scale size={16} />
            <span>The Court's Objective Legal Evaluation</span>
          </h3>

          <p className="text-xs sm:text-sm text-court-cream/90 leading-relaxed font-serif italic border-l-2 border-court-gold/50 pl-3">
            "{verdictData.explanation}"
          </p>

          <div className="p-3.5 rounded-xl bg-black/50 border border-amber-500/20 text-xs text-amber-200">
            <span className="font-bold text-court-gold block mb-1">
              Hidden Ground Truth Revealed:
            </span>
            <span>{verdictData.hidden_ground_truth_revealed}</span>
          </div>
        </div>

        {/* Arguments & Evidence Highlights Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Best Evidence Citation */}
          <div className="bg-court-walnut/30 border border-white/10 rounded-2xl p-5">
            <span className="text-[10px] uppercase font-bold text-emerald-400 block mb-1">
              Best Evidence Citation
            </span>
            <p className="text-xs text-court-cream/80 font-medium">
              {verdictData.best_evidence_citation}
            </p>
          </div>

          {/* Strongest Arguments */}
          <div className="bg-court-walnut/30 border border-white/10 rounded-2xl p-5">
            <span className="text-[10px] uppercase font-bold text-court-gold block mb-1">
              Strongest Argument Submitted
            </span>
            <p className="text-xs text-court-cream/80 font-medium line-clamp-3">
              "{verdictData.strongest_player_argument}"
            </p>
          </div>
        </div>

        {/* Unlocked Achievements */}
        {verdictData.unlocked_achievements.length > 0 && (
          <div className="bg-court-walnut/30 border border-white/10 rounded-2xl p-6">
            <h4 className="text-xs uppercase font-bold text-court-gold tracking-wider mb-3 flex items-center space-x-1.5">
              <Award size={15} />
              <span>Trial Achievements Unlocked</span>
            </h4>
            <div className="flex flex-wrap gap-2">
              {verdictData.unlocked_achievements.map((ach, idx) => (
                <div
                  key={idx}
                  className="flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-court-gold/15 border border-court-gold/40 text-court-gold text-xs font-bold"
                >
                  <Sparkles size={13} />
                  <span>{ach}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Transparent XP Scoring Breakdown */}
        {verdictData.xp_breakdown && (
          <div className="bg-court-walnut/30 border border-white/10 rounded-2xl p-6">
            <h4 className="text-xs uppercase font-bold text-emerald-400 tracking-wider mb-3 flex items-center space-x-1.5">
              <Sparkles size={15} />
              <span>Transparent XP Scoring Breakdown</span>
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="p-3 bg-black/40 rounded-xl border border-white/5">
                <span className="text-[10px] text-white/50 block">Objections</span>
                <span className="text-sm font-bold text-court-cream">+{verdictData.xp_breakdown.objection_accuracy || 0} XP</span>
              </div>
              <div className="p-3 bg-black/40 rounded-xl border border-white/5">
                <span className="text-[10px] text-white/50 block">Evidence Proffer</span>
                <span className="text-sm font-bold text-court-cream">+{verdictData.xp_breakdown.evidence_presentation || 0} XP</span>
              </div>
              <div className="p-3 bg-black/40 rounded-xl border border-white/5">
                <span className="text-[10px] text-white/50 block">Legal Coherence</span>
                <span className="text-sm font-bold text-court-cream">+{verdictData.xp_breakdown.argument_coherence || 0} XP</span>
              </div>
              <div className="p-3 bg-black/40 rounded-xl border border-white/5">
                <span className="text-[10px] text-white/50 block">Verdict Outcome</span>
                <span className="text-sm font-bold text-emerald-400">+{verdictData.xp_breakdown.verdict_outcome || 0} XP</span>
              </div>
            </div>
          </div>
        )}

        {/* Personalized Improvement Tips */}
        <div className="bg-court-walnut/30 border border-white/10 rounded-2xl p-6">
          <h4 className="text-xs uppercase font-bold text-court-gold tracking-wider mb-3 flex items-center space-x-1.5">
            <Lightbulb size={15} />
            <span>3 Strategic Improvement Tips</span>
          </h4>
          <div className="space-y-2.5">
            {verdictData.improvement_tips.map((tip, idx) => (
              <div key={idx} className="flex items-start space-x-2.5 text-xs text-court-cream/80">
                <span className="w-5 h-5 rounded-full bg-white/10 text-white/70 flex items-center justify-center font-bold flex-shrink-0 text-[10px]">
                  {idx + 1}
                </span>
                <span>{tip}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-8">
        {verdictData.downloadable_judgment_url && (
          <a
            href={verdictData.downloadable_judgment_url.startsWith('http') ? verdictData.downloadable_judgment_url : `http://127.0.0.1:8000${verdictData.downloadable_judgment_url}`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-blue-600/30 hover:bg-blue-600/40 border border-blue-500/50 text-blue-300 font-bold text-xs sm:text-sm transition-all flex items-center justify-center space-x-2"
          >
            <FileDown size={16} />
            <span>DOWNLOAD JUDGMENT (PDF)</span>
          </a>
        )}

        <button
          onClick={startSession}
          className="w-full sm:w-auto px-6 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-court-cream font-bold text-xs sm:text-sm transition-all flex items-center justify-center space-x-2"
        >
          <RotateCcw size={16} />
          <span>REPLAY THIS CASE</span>
        </button>

        <button
          onClick={resetToCaseSelect}
          className="w-full sm:w-auto px-8 py-3 rounded-xl bg-gradient-to-r from-court-gold to-amber-600 text-black font-extrabold text-xs sm:text-sm tracking-wider hover:brightness-110 active:scale-95 transition-all shadow-court-gold flex items-center justify-center space-x-2"
        >
          <span>SELECT ANOTHER CASE</span>
          <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
};

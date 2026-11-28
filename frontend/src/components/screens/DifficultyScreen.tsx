import React from 'react';
import { motion } from 'framer-motion';
import { Shield, Award, Zap, CheckCircle2, ArrowRight, Lock } from 'lucide-react';
import { useGameStore } from '../../store/useGameStore';
import { DifficultyLevel } from '../../types';
import { soundEffects } from '../audio/SoundEffects';

export const DifficultyScreen: React.FC = () => {
  const { difficulty, setDifficulty, setScreen, unlockedDifficulties } = useGameStore();

  const difficultyCards: Array<{
    id: DifficultyLevel;
    title: string;
    subtitle: string;
    description: string;
    badge: string;
    icon: any;
    color: string;
    avatarBorder: string;
    features: string[];
    unlockHint?: string;
  }> = [
    {
      id: 'beginner',
      title: 'Beginner',
      subtitle: 'Junior Advocate (Ages 10+)',
      description: 'Ideal for younger learners and beginners. Focuses on clues vs claims, clear reasoning, and fairness.',
      badge: 'Friendly Opponent',
      icon: Shield,
      color: 'from-blue-600/30 to-blue-900/10',
      avatarBorder: 'border-blue-400',
      features: [
        'Everyday words & clear guidance',
        'Visible hints on every turn',
        'Focus on clues vs guesses',
        '3-Pillar learning scorecard'
      ]
    },
    {
      id: 'intermediate',
      title: 'Intermediate',
      subtitle: 'Skilled Advocate',
      description: 'A balanced adversary who builds disciplined arguments and challenges unsupported assumptions.',
      badge: 'Unlocked via Winning',
      icon: Award,
      color: 'from-amber-600/30 to-amber-900/10',
      avatarBorder: 'border-amber-400',
      unlockHint: 'Complete & win any Beginner case to unlock',
      features: [
        'Well-reasoned counterarguments',
        'Detects timeline gaps & errors',
        'Strategic evidence citations',
        'Requires clear reasoning'
      ]
    },
    {
      id: 'expert',
      title: 'Expert',
      subtitle: 'Master Litigator',
      description: 'A rigorous adversarial opponent utilizing statutory rules, technical telemetry, and sharp cross-examination.',
      badge: 'Advanced Masters',
      icon: Zap,
      color: 'from-red-600/30 to-red-900/10',
      avatarBorder: 'border-red-500',
      unlockHint: 'Complete & win an Intermediate case to unlock',
      features: [
        'Strict statutory legal logic',
        'Rapid objection challenges',
        'Deep cross-examination depth',
        'Minimal hints & high standards'
      ]
    }
  ];

  const handleContinue = () => {
    soundEffects.playClick();
    setScreen('case_select');
  };

  return (
    <div className="relative min-h-screen pt-24 pb-16 px-4 md:px-8 max-w-6xl mx-auto flex flex-col justify-between select-none">
      <div>
        {/* Header */}
        <div className="text-center mb-10">
          <motion.p
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-xs uppercase tracking-widest text-court-gold font-bold mb-2"
          >
            Step 1 of 3 • Skill Tier & Opponent
          </motion.p>
          <motion.h2
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-3xl sm:text-4xl font-extrabold font-court-title text-court-cream"
          >
            Choose Your AI Opponent
          </motion.h2>
          <p className="text-xs sm:text-sm text-court-cream/60 mt-2 max-w-lg mx-auto">
            All players begin at Beginner to master clues, reasoning, and courtroom fairness. Earn wins to unlock higher advocate ranks!
          </p>
        </div>

        {/* Difficulty Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          {difficultyCards.map((card) => {
            const isUnlocked = unlockedDifficulties.includes(card.id);
            const isSelected = difficulty === card.id;

            return (
              <motion.div
                key={card.id}
                whileHover={isUnlocked ? { y: -4 } : {}}
                onClick={() => {
                  if (isUnlocked) {
                    setDifficulty(card.id);
                  }
                }}
                className={`relative rounded-2xl p-6 flex flex-col justify-between transition-all border ${
                  !isUnlocked
                    ? 'border-white/5 bg-black/40 opacity-70 cursor-not-allowed'
                    : isSelected
                    ? `border-court-gold bg-gradient-to-b ${card.color} shadow-court-gold ring-2 ring-court-gold/50 cursor-pointer`
                    : 'border-white/10 bg-court-walnut/30 hover:border-white/20 cursor-pointer'
                }`}
              >
                {/* Selection Checkmark or Lock Badge */}
                {isSelected ? (
                  <div className="absolute top-4 right-4 text-court-gold">
                    <CheckCircle2 size={24} className="fill-court-gold text-black" />
                  </div>
                ) : !isUnlocked ? (
                  <div className="absolute top-4 right-4 px-2 py-1 rounded-md bg-amber-950/80 border border-amber-500/40 text-court-gold text-[10px] font-bold flex items-center space-x-1">
                    <Lock size={12} />
                    <span>LOCKED</span>
                  </div>
                ) : null}

                <div>
                  {/* Opponent 3D Stylized Avatar Portrait */}
                  <div className="flex items-center space-x-4 mb-4">
                    <div className={`w-14 h-14 rounded-2xl bg-black/60 border-2 ${isUnlocked ? card.avatarBorder : 'border-white/10'} flex items-center justify-center relative overflow-hidden shadow-lg`}>
                      <div className="text-2xl">
                        {!isUnlocked ? '🔒' : card.id === 'beginner' ? '🧑‍💼' : card.id === 'intermediate' ? '👨‍⚖️' : '🦅'}
                      </div>
                      <span className="absolute bottom-0 inset-x-0 bg-black/80 text-[9px] text-center text-white/70 py-0.5">
                        {isUnlocked ? 'AI BOT' : 'LOCKED'}
                      </span>
                    </div>

                    <div>
                      <span className={`text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded ${isUnlocked ? 'bg-white/10 text-court-cream/80' : 'bg-amber-900/30 text-court-gold/70'}`}>
                        {card.badge}
                      </span>
                      <h3 className="text-xl font-bold font-court-title text-court-cream mt-1">
                        {card.title}
                      </h3>
                      <p className="text-xs font-serif italic text-court-gold">{card.subtitle}</p>
                    </div>
                  </div>

                  <p className="text-xs text-court-cream/70 mb-5 leading-relaxed">
                    {card.description}
                  </p>

                  {!isUnlocked && card.unlockHint && (
                    <div className="mb-4 p-2.5 rounded-xl bg-amber-950/40 border border-amber-500/30 flex items-center space-x-2 text-[11px] text-amber-300">
                      <Lock size={14} className="flex-shrink-0 text-court-gold" />
                      <span>{card.unlockHint}</span>
                    </div>
                  )}

                  {/* Bullet features */}
                  <div className="space-y-2 border-t border-white/10 pt-4">
                    {card.features.map((feat, idx) => (
                      <div key={idx} className="flex items-center space-x-2 text-[11px] text-court-cream/80">
                        <span className={`w-1.5 h-1.5 rounded-full ${isUnlocked ? 'bg-court-gold' : 'bg-white/20'}`} />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-white/5 flex items-center justify-between text-xs">
                  <span className="text-white/40">Status:</span>
                  <span className={`font-semibold ${isSelected ? 'text-court-gold' : isUnlocked ? 'text-white/60' : 'text-amber-400/60'}`}>
                    {isSelected ? 'SELECTED' : isUnlocked ? 'UNLOCKED' : 'LOCKED'}
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Bottom Sticky Action Bar */}
      <div className="flex justify-center pt-4">
        <button
          onClick={handleContinue}
          className="w-full sm:w-auto px-10 py-3.5 rounded-xl bg-gradient-to-r from-court-gold to-amber-600 text-black font-extrabold text-sm sm:text-base tracking-wider hover:brightness-110 active:scale-95 transition-all shadow-court-gold flex items-center justify-center space-x-3"
        >
          <span>CONTINUE TO CASE SELECTION</span>
          <ArrowRight size={18} />
        </button>
      </div>
    </div>
  );
};

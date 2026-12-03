import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, HelpCircle, Shield, Award, Sparkles } from 'lucide-react';
import { useGameStore } from '../../store/useGameStore';
import { soundEffects } from '../audio/SoundEffects';
import { CourtroomScene } from '../3d/CourtroomScene';

export const WelcomeScreen: React.FC<{ onOpenHowToPlay: () => void }> = ({ onOpenHowToPlay }) => {
  const { setScreen, setCameraView } = useGameStore();

  const handleEnterCourtroom = () => {
    soundEffects.playGavelStrike();
    setCameraView('judge');
    setTimeout(() => {
      setScreen('character_studio');
    }, 600);
  };

  return (
    <div className="relative w-full h-screen overflow-hidden flex flex-col justify-between">
      {/* 3D Courtroom Living Background */}
      <div className="absolute inset-0 z-0">
        <CourtroomScene />
        {/* Subtle cinematic gradient vignette - lightened for maximum 3D visibility */}
        <div className="absolute inset-0 bg-gradient-to-t from-court-bg/80 via-transparent to-court-bg/25 pointer-events-none" />
      </div>

      {/* Top spacer */}
      <div className="pt-20"></div>

      {/* Central Hero Content */}
      <div className="relative z-10 max-w-3xl mx-auto px-6 text-center select-none">
        <motion.div
          initial={{ opacity: 0, y: 25 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-court-gold/15 border border-court-gold/30 text-court-gold text-xs font-semibold mb-6 tracking-wider uppercase"
        >
          <Sparkles size={13} />
          <span>Interactive Courtroom Learning & Debate</span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.9, delay: 0.1 }}
          className="text-4xl sm:text-6xl md:text-7xl font-extrabold font-court-title text-court-cream tracking-wider drop-shadow-2xl mb-3"
        >
          NYAYA AI
        </motion.h1>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="text-lg sm:text-2xl font-serif italic text-court-gold mb-3"
        >
          Learn Fairness, Clues & Courtroom Reasoning
        </motion.p>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.3 }}
          className="text-xs sm:text-sm md:text-base text-court-cream/80 max-w-xl mx-auto leading-relaxed mb-8"
        >
          Step into a 3D courtroom designed for curious minds aged 10+ and aspiring advocates. Spot clues, distinguish proof from assumptions, and argue your case before an AI judge!
        </motion.p>

        {/* Action Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.4 }}
          className="flex flex-col sm:flex-row items-center justify-center gap-4"
        >
          <button
            onClick={handleEnterCourtroom}
            className="w-full sm:w-auto px-8 py-4 rounded-xl bg-gradient-to-r from-court-gold via-amber-500 to-amber-600 text-black font-extrabold text-sm sm:text-base tracking-wider hover:brightness-110 active:scale-95 transition-all shadow-court-gold flex items-center justify-center space-x-3 group"
          >
            <span>ENTER THE COURTROOM</span>
            <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
          </button>

          <button
            onClick={() => { soundEffects.playClick(); onOpenHowToPlay(); }}
            className="w-full sm:w-auto px-6 py-4 rounded-xl bg-black/60 backdrop-blur-md border border-white/20 text-court-cream/90 hover:text-white hover:border-court-gold/60 font-semibold text-sm sm:text-base transition-all flex items-center justify-center space-x-2"
          >
            <HelpCircle size={18} />
            <span>HOW TO PLAY</span>
          </button>
        </motion.div>
      </div>

      {/* Bottom Legal Simulation Disclaimer */}
      <div className="relative z-10 pb-6 text-center px-4">
        <p className="text-[11px] text-white/40 max-w-md mx-auto">
          ⚖️ Educational simulation featuring fictional scenarios. Not a source of real legal advice.
        </p>
      </div>
    </div>
  );
};

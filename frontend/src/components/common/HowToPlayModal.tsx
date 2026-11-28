import React from 'react';
import { X, Scale, Video, MessageSquare, Award, AlertTriangle, ShieldCheck } from 'lucide-react';
import { soundEffects } from '../audio/SoundEffects';

export const HowToPlayModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
      <div className="relative w-full max-w-2xl bg-court-bg border border-court-gold/50 rounded-2xl p-6 sm:p-8 shadow-2xl overflow-y-auto max-h-[90vh]">
        <button
          onClick={() => { soundEffects.playClick(); onClose(); }}
          className="absolute top-4 right-4 p-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white"
        >
          <X size={20} />
        </button>

        <div className="flex items-center space-x-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-court-gold/20 flex items-center justify-center text-court-gold">
            <Scale size={24} />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold font-court-title text-court-cream">
              How to Play NYAYA AI
            </h2>
            <p className="text-xs sm:text-sm text-court-gold">Master the 3D Virtual Courtroom</p>
          </div>
        </div>

        <div className="space-y-5 text-xs sm:text-sm text-court-cream/80">
          <div className="flex items-start space-x-3 p-3 rounded-xl bg-court-walnut/40 border border-white/5">
            <span className="p-2 rounded-lg bg-blue-500/20 text-blue-400 mt-0.5">
              <Video size={16} />
            </span>
            <div>
              <h4 className="font-semibold text-white mb-0.5">1. Investigate the Evidence</h4>
              <p>Watch the interactive surveillance videos and dashcam recordings. Use the slow-motion control and click verified timecodes to identify exact vehicle speeds and signal colors.</p>
            </div>
          </div>

          <div className="flex items-start space-x-3 p-3 rounded-xl bg-court-walnut/40 border border-white/5">
            <span className="p-2 rounded-lg bg-amber-500/20 text-amber-400 mt-0.5">
              <MessageSquare size={16} />
            </span>
            <div>
              <h4 className="font-semibold text-white mb-0.5">2. Present Claims & Cite Exhibits</h4>
              <p>Type your argument or choose one of the strategic starters. Always select an exhibit to back up your statement. Concrete evidence earns extra judicial credibility points!</p>
            </div>
          </div>

          <div className="flex items-start space-x-3 p-3 rounded-xl bg-court-walnut/40 border border-white/5">
            <span className="p-2 rounded-lg bg-red-500/20 text-red-400 mt-0.5">
              <AlertTriangle size={16} />
            </span>
            <div>
              <h4 className="font-semibold text-white mb-0.5">3. Shout "OBJECTION!" Strategically</h4>
              <p>When the AI Lawyer makes assumptions or contradicts the video telemetry, hit the objection menu. Sustained objections score +15 points; frivolous ones lose points.</p>
            </div>
          </div>

          <div className="flex items-start space-x-3 p-3 rounded-xl bg-court-walnut/40 border border-white/5">
            <span className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400 mt-0.5">
              <Award size={16} />
            </span>
            <div>
              <h4 className="font-semibold text-white mb-0.5">4. Deliver Your Closing & Earn Badges</h4>
              <p>Summarize your findings in Phase 5. The AI Judge evaluates both sides using an objective legal rubric to deliver a justified verdict, XP, star ratings, and badges.</p>
            </div>
          </div>
        </div>

        <div className="mt-8 flex justify-end">
          <button
            onClick={() => { soundEffects.playClick(); onClose(); }}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-court-gold to-amber-600 text-black font-bold text-sm hover:brightness-110 transition-all shadow-court-gold"
          >
            I Understand — Proceed
          </button>
        </div>
      </div>
    </div>
  );
};

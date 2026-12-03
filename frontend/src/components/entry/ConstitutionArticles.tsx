import React, { useEffect, useState } from 'react';
import { BookOpen, Sparkles } from 'lucide-react';
import { CONSTITUTION_ARTICLES, CONSTITUTION_PREAMBLE } from './constitutionData';

interface ConstitutionArticlesProps {
  reducedMotion: boolean;
  isHighlighted?: boolean;
}

export const ConstitutionArticles: React.FC<ConstitutionArticlesProps> = ({
  reducedMotion,
  isHighlighted = false,
}) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  // Cycle smoothly through authentic Constitutional Articles
  useEffect(() => {
    if (reducedMotion || isPaused) return;
    const interval = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % CONSTITUTION_ARTICLES.length);
    }, 5200);
    return () => clearInterval(interval);
  }, [reducedMotion, isPaused]);

  const activeArticle = CONSTITUTION_ARTICLES[activeIdx];

  return (
    <div
      className={`relative h-full flex flex-col justify-between p-5 sm:p-7 select-none overflow-hidden transition-all duration-500 ${
        isHighlighted ? 'ring-2 ring-amber-400/70 bg-amber-100/20' : ''
      }`}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Subtle Paper-Light Sheen Effect */}
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          background:
            'radial-gradient(circle at 25% 20%, rgba(255, 250, 235, 0.75) 0%, rgba(235, 220, 185, 0.15) 55%, rgba(180, 150, 100, 0.18) 100%)',
        }}
      />

      {/* Right-Edge Spine Gutter Shadow */}
      <div
        className="pointer-events-none absolute inset-y-0 right-0 w-10"
        style={{
          background: 'linear-gradient(to left, rgba(45, 30, 15, 0.22), transparent)',
        }}
      />

      {/* Decorative Double Page Border */}
      <div className="pointer-events-none absolute inset-3 border border-amber-800/20 rounded-sm" />

      {/* Header */}
      <div className="relative z-10 border-b border-amber-900/20 pb-3">
        <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-amber-900/70 font-semibold">
          <span className="flex items-center space-x-1.5">
            <BookOpen size={12} className="text-amber-800" />
            <span>The Constitution of India</span>
          </span>
          <span className="text-amber-800/80 font-mono">DIGITAL EDITION</span>
        </div>

        <h2 className="mt-1.5 font-court-title text-lg sm:text-xl font-bold text-[#142038] tracking-wide">
          {CONSTITUTION_PREAMBLE.heading}
        </h2>
        <p className="mt-1 text-[11px] leading-relaxed text-[#2A3244]/85 font-serif italic line-clamp-3">
          “{CONSTITUTION_PREAMBLE.text}”
        </p>
      </div>

      {/* Animated Articles Section */}
      <div className="relative z-10 flex-1 flex flex-col justify-center py-3 overflow-hidden">
        <div
          key={activeArticle.id}
          className={`rounded-xl p-4 border transition-all duration-700 ${
            reducedMotion ? '' : 'animate-in fade-in slide-in-from-bottom-2'
          } bg-gradient-to-br from-amber-50/90 via-[#FAF3E0]/95 to-amber-100/60 border-amber-700/25 shadow-sm`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold tracking-widest uppercase text-amber-800 bg-amber-500/15 px-2 py-0.5 rounded border border-amber-700/20">
              {activeArticle.part}
            </span>
            <Sparkles size={13} className="text-amber-700/70" />
          </div>

          <div className="flex items-baseline space-x-2 mt-2">
            <span className="font-court-title text-base sm:text-lg font-extrabold text-[#8B5E12]">
              {activeArticle.articleNumber}
            </span>
            <span className="text-xs sm:text-sm font-bold text-[#142038]">
              — {activeArticle.title}
            </span>
          </div>

          <p className="mt-2 text-xs sm:text-[13px] leading-relaxed text-[#1E293B] font-serif">
            {activeArticle.text}
          </p>

          {activeArticle.clauses && (
            <ul className="mt-1.5 space-y-0.5 text-[11px] sm:text-xs text-[#263248] font-serif pl-2 border-l-2 border-amber-700/30">
              {activeArticle.clauses.map((c, idx) => (
                <li key={idx}>{c}</li>
              ))}
            </ul>
          )}

          <div className="mt-3 pt-2 border-t border-amber-900/15 flex items-center justify-between text-[10px] text-amber-900/75 font-medium">
            <span>{activeArticle.significance}</span>
            <span className="font-mono">
              {activeIdx + 1} / {CONSTITUTION_ARTICLES.length}
            </span>
          </div>
        </div>
      </div>

      {/* Interactive Section Indicators */}
      <div className="relative z-10 pt-2 border-t border-amber-900/15 flex items-center justify-between">
        <div className="flex items-center space-x-1.5">
          {CONSTITUTION_ARTICLES.map((art, idx) => {
            const isActive = idx === activeIdx;
            return (
              <button
                key={art.id}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={`px-2 py-1 rounded text-[10px] font-semibold transition-all ${
                  isActive
                    ? 'bg-[#142038] text-amber-300 shadow-sm'
                    : 'bg-amber-900/10 text-[#142038]/70 hover:bg-amber-900/20'
                }`}
              >
                {art.articleNumber}
              </button>
            );
          })}
        </div>
        <span className="text-[10px] text-[#142038]/55 italic font-serif hidden sm:inline">
          {isPaused ? 'Paused' : 'Living Text'}
        </span>
      </div>
    </div>
  );
};

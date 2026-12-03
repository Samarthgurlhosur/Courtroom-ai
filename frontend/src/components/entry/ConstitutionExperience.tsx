import React, { useState, useEffect, useCallback } from 'react';
import { Sparkles, Eye } from 'lucide-react';
import { AuthUser } from '../../services/nyayaAuth';
import { ConstitutionBookScene, BookAnimationPhase } from './ConstitutionBookScene';
import { ConstitutionArticles } from './ConstitutionArticles';
import { LoginFormIntegration } from './LoginFormIntegration';
import { RegisterFormIntegration } from './RegisterFormIntegration';
import { FallingConstitutionWords } from './FallingConstitutionWords';
import { CourtBuildingScene } from './CourtBuildingScene';
import { CourtroomRevealTransition } from './CourtroomRevealTransition';

export type ExperienceStage =
  | 'book_closed'
  | 'book_opening'
  | 'book_open'
  | 'book_transition'
  | 'courthouse'
  | 'page_flip_reveal';

interface ConstitutionExperienceProps {
  onExperienceComplete: (user: AuthUser) => void;
}

function detectWebGLSupport(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

export const ConstitutionExperience: React.FC<ConstitutionExperienceProps> = ({
  onExperienceComplete,
}) => {
  const [stage, setStage] = useState<ExperienceStage>('book_closed');
  const [pendingUser, setPendingUser] = useState<AuthUser | null>(null);
  const [webGLAvailable] = useState<boolean>(() => detectWebGLSupport());
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  });
  const [mobilePage, setMobilePage] = useState<'login' | 'articles'>('login');
  const [rightPageMode, setRightPageMode] = useState<'login' | 'register'>('login');
  const [isTurningPage, setIsTurningPage] = useState(false);
  const [turnTrigger, setTurnTrigger] = useState<{ mode: 'login' | 'register'; nonce: number }>({
    mode: 'login',
    nonce: 0,
  });

  const handleBookClick = useCallback(() => {
    setStage((prev) => (prev === 'book_closed' ? 'book_opening' : prev));
  }, []);

  const switchRightPage = useCallback(
    (nextMode: 'login' | 'register') => {
      if (nextMode === rightPageMode || isTurningPage) return;
      if (reducedMotion || !webGLAvailable) {
        setRightPageMode(nextMode);
        return;
      }
      setIsTurningPage(true);
      setTurnTrigger((prev) => ({ mode: nextMode, nonce: prev.nonce + 1 }));
      setTimeout(() => {
        setRightPageMode(nextMode);
      }, 360);
      setTimeout(() => {
        setIsTurningPage(false);
      }, 780);
    },
    [rightPageMode, isTurningPage, reducedMotion, webGLAvailable]
  );

  // If WebGL is unavailable, jump straight to open book 2D layout after click or load
  useEffect(() => {
    if (!webGLAvailable && stage === 'book_opening') {
      setStage('book_open');
    }
  }, [webGLAvailable, stage]);

  const handleBookOpened = useCallback(() => {
    setStage((prev) => (prev === 'book_opening' ? 'book_open' : prev));
  }, []);

  const handleLoginSuccess = useCallback(
    (user: AuthUser) => {
      setPendingUser(user);
      if (!webGLAvailable || reducedMotion) {
        setStage('courthouse');
      } else {
        setStage('book_transition');
      }
    },
    [webGLAvailable, reducedMotion]
  );

  const handleBookTransitionComplete = useCallback(() => {
    setStage('courthouse');
  }, []);

  const handleEnteredInterior = useCallback(() => {
    setStage('page_flip_reveal');
  }, []);

  const handleRevealComplete = useCallback(() => {
    if (pendingUser) {
      onExperienceComplete(pendingUser);
    }
  }, [pendingUser, onExperienceComplete]);

  const bookPhase: BookAnimationPhase =
    stage === 'book_closed'
      ? 'closed'
      : stage === 'book_opening'
      ? 'opening'
      : stage === 'book_open'
      ? 'open'
      : stage === 'book_transition'
      ? 'transitioning'
      : 'done';

  const isBookStage =
    stage === 'book_closed' ||
    stage === 'book_opening' ||
    stage === 'book_open' ||
    stage === 'book_transition';

  return (
    <div className="relative min-h-screen w-full max-w-[100vw] bg-[#090C14] text-court-cream overflow-x-hidden flex flex-col">
      {/* Top Floating Brand & Reduced-Motion Control */}
      <header className="fixed top-0 inset-x-0 z-40 px-4 sm:px-8 py-3 flex items-center justify-between pointer-events-none">
        <div className="pointer-events-auto flex items-center space-x-2.5 px-3 py-1.5 rounded-xl bg-[#0B101D]/75 backdrop-blur-md border border-court-gold/25">
          <span className="font-court-title text-sm sm:text-base font-bold tracking-wider text-court-gold">
            NYAYA AI
          </span>
          <span className="hidden sm:inline text-[10px] uppercase tracking-widest text-court-cream/65">
            Open the Constitution • Enter the Courtroom
          </span>
        </div>

        <button
          type="button"
          onClick={() => setReducedMotion((prev) => !prev)}
          className="pointer-events-auto flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#0B101D]/75 hover:bg-[#131C31] backdrop-blur-md border border-white/15 text-[11px] font-medium text-court-cream/80 transition-colors"
          title="Toggle Reduced Motion Mode"
        >
          <Eye size={13} className="text-court-gold" />
          <span>{reducedMotion ? 'Motion: Reduced' : 'Motion: Cinematic'}</span>
        </button>
      </header>

      {/* STAGE 1 & 2: CONSTITUTION BOOK */}
      {isBookStage && (
        <div className="relative flex-1 w-full min-h-screen flex items-center justify-center">
          {/* 3D Book Canvas — Forms & Articles live directly on the physical 3D book pages */}
          {webGLAvailable ? (
            <ConstitutionBookScene
              phase={bookPhase}
              rightPageMode={rightPageMode}
              turnTrigger={turnTrigger}
              isTurningAuthPage={isTurningPage}
              mobilePage={mobilePage}
              reducedMotion={reducedMotion}
              onBookClick={handleBookClick}
              onBookOpened={handleBookOpened}
              onBookTransitionComplete={handleBookTransitionComplete}
              leftPageContent={
                <ConstitutionArticles
                  reducedMotion={reducedMotion}
                  isHighlighted={false}
                />
              }
              rightPageContent={
                rightPageMode === 'login' ? (
                  <LoginFormIntegration
                    onLoginSuccess={handleLoginSuccess}
                    onSwitchToRegister={() => switchRightPage('register')}
                  />
                ) : (
                  <RegisterFormIntegration
                    onRegisterSuccess={handleLoginSuccess}
                    onSwitchToLogin={() => switchRightPage('login')}
                  />
                )
              }
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#080C17] via-[#10182C] to-[#0A0806]" />
          )}

          {/* Falling Constitutional Words Rain Effect (pointer-events-none) */}
          <FallingConstitutionWords
            reducedMotion={reducedMotion}
            isBookOpen={stage === 'book_open'}
          />

          {/* Closed Book Prompt (Click book or button to open) */}
          {stage === 'book_closed' && (
            <div className="relative z-20 pointer-events-none flex flex-col items-center justify-end h-full pb-10">
              <button
                type="button"
                onClick={handleBookClick}
                className="pointer-events-auto px-6 py-2.5 rounded-full bg-[#180A0F]/80 hover:bg-[#2A1018]/90 backdrop-blur-md border border-court-gold/45 text-xs tracking-[0.22em] uppercase text-court-gold font-semibold shadow-lg transition-all hover:scale-105"
              >
                Click the Constitution to Open
              </button>
            </div>
          )}

          {/* Opening Prompt Caption */}
          {stage === 'book_opening' && (
            <div className="relative z-20 pointer-events-none flex flex-col items-center justify-end h-full pb-12">
              <div className="px-5 py-2 rounded-full bg-black/55 backdrop-blur-md border border-court-gold/30 text-xs tracking-[0.22em] uppercase text-court-gold font-semibold animate-pulse">
                Opening the Constitution of India...
              </div>
            </div>
          )}

          {/* Mobile Page-Focus Camera Switcher (no floating card — pans the 3D book camera) */}
          {webGLAvailable && stage === 'book_open' && (
            <div className="fixed bottom-4 inset-x-0 z-30 flex md:hidden justify-center pointer-events-none">
              <div className="pointer-events-auto flex items-center space-x-1.5 bg-[#0B101D]/85 backdrop-blur-md p-1 rounded-full border border-court-gold/35 shadow-xl">
                <button
                  type="button"
                  onClick={() => setMobilePage('login')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                    mobilePage === 'login'
                      ? 'bg-court-gold text-black'
                      : 'text-court-cream/80'
                  }`}
                >
                  {rightPageMode === 'login' ? 'Advocate Sign In' : 'Advocate Register'}
                </button>
                <button
                  type="button"
                  onClick={() => setMobilePage('articles')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                    mobilePage === 'articles'
                      ? 'bg-court-gold text-black'
                      : 'text-court-cream/80'
                  }`}
                >
                  Constitution Articles
                </button>
              </div>
            </div>
          )}

          {/* Non-WebGL Fallback Only (never rendered when 3D book is active) */}
          {!webGLAvailable && stage === 'book_open' && (
            <div className="relative z-20 w-full min-w-0 max-w-5xl mx-auto px-3 sm:px-6 pt-16 pb-6 flex flex-col items-center justify-center">
              <div className="w-full grid grid-cols-1 md:grid-cols-2 rounded-2xl overflow-hidden shadow-[0_25px_70px_rgba(0,0,0,0.85)] border-4 border-[#1B2338] ring-1 ring-court-gold/40 bg-[#F4EAD2]">
                <div className="min-h-[430px] sm:min-h-[500px] bg-gradient-to-br from-[#F7EEDB] via-[#F2E4C8] to-[#E6D3AE] border-b md:border-b-0 md:border-r border-amber-900/25">
                  <ConstitutionArticles
                    reducedMotion={reducedMotion}
                    isHighlighted={false}
                  />
                </div>
                <div className="min-h-[430px] sm:min-h-[520px] bg-gradient-to-bl from-[#F8F0DF] via-[#F3E6CC] to-[#E8D6B3]">
                  {rightPageMode === 'login' ? (
                    <LoginFormIntegration
                      onLoginSuccess={handleLoginSuccess}
                      onSwitchToRegister={() => switchRightPage('register')}
                    />
                  ) : (
                    <RegisterFormIntegration
                      onRegisterSuccess={handleLoginSuccess}
                      onSwitchToLogin={() => switchRightPage('login')}
                    />
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Stage 2 caption while book flips & closes */}
          {stage === 'book_transition' && (
            <div className="relative z-20 pointer-events-none flex flex-col items-center justify-end h-full pb-12">
              <div className="px-5 py-2 rounded-full bg-black/65 backdrop-blur-md border border-court-gold/40 text-xs tracking-[0.2em] uppercase text-court-gold font-semibold flex items-center space-x-2">
                <Sparkles size={13} />
                <span>Proceeding to the Courthouse...</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* STAGE 3, 4 & 5: 3D INDIAN COURT BUILDING & INTERIOR ENTRY */}
      {stage === 'courthouse' && (
        webGLAvailable ? (
          <CourtBuildingScene
            reducedMotion={reducedMotion}
            onEnteredInterior={handleEnteredInterior}
          />
        ) : (
          /* WebGL-Free Courthouse Fallback */
          <div className="flex-1 flex flex-col items-center justify-center px-6 text-center bg-gradient-to-b from-[#070B16] to-[#131C31]">
            <div className="max-w-lg p-8 rounded-2xl bg-stone-900/80 border border-court-gold/35 shadow-2xl space-y-4">
              <div className="text-xs uppercase tracking-[0.3em] text-court-gold font-bold">
                THE COURTROOM
              </div>
              <h2 className="font-court-title text-2xl sm:text-3xl font-bold text-white">
                Welcome, {pendingUser?.full_name || 'Counsel'}
              </h2>
              <p className="text-sm text-court-cream/75">
                Your credentials are verified. Enter the virtual courtroom chamber to begin your trial session.
              </p>
              <button
                type="button"
                onClick={handleEnteredInterior}
                className="px-6 py-3 rounded-xl bg-court-gold hover:brightness-110 text-black font-court-title font-bold text-sm tracking-wider"
              >
                ENTER COURTROOM
              </button>
            </div>
          </div>
        )
      )}

      {/* STAGE 6: CINEMATIC PAGE-FLIP REVEAL INTO EXISTING COURTROOM AI */}
      {stage === 'page_flip_reveal' && (
        <CourtroomRevealTransition
          reducedMotion={reducedMotion}
          onComplete={handleRevealComplete}
        />
      )}
    </div>
  );
};

import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';

interface CourtroomRevealTransitionProps {
  reducedMotion: boolean;
  onComplete: () => void;
}

export const CourtroomRevealTransition: React.FC<CourtroomRevealTransitionProps> = ({
  reducedMotion,
  onComplete,
}) => {
  const overlayRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reducedMotion) {
      const timer = setTimeout(onComplete, 250);
      return () => clearTimeout(timer);
    }

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete,
      });

      // Cinematic Page-Flip Sweep bridging courtroom interior -> existing COURTROOM AI UI
      tl.fromTo(
        pageRef.current,
        { rotateY: 0, opacity: 0.96, scaleX: 1 },
        {
          rotateY: -105,
          opacity: 0,
          duration: 0.85,
          ease: 'power3.inOut',
        }
      ).to(
        overlayRef.current,
        {
          opacity: 0,
          duration: 0.35,
          ease: 'power2.out',
        },
        '-=0.25'
      );
    });

    return () => ctx.revert();
  }, [reducedMotion, onComplete]);

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center bg-[#090C14]/85"
      style={{ perspective: '1600px' }}
    >
      <div
        ref={pageRef}
        className="w-full h-full origin-left bg-gradient-to-r from-[#E8D8B9] via-[#F4E9D2] to-[#D4B886] shadow-2xl border-r-4 border-amber-600/40 flex items-center justify-center"
        style={{ transformStyle: 'preserve-3d' }}
      >
        <div className="text-center px-6">
          <div className="text-xs uppercase tracking-[0.35em] text-amber-900/70 font-bold mb-2">
            NYAYA AI
          </div>
          <div className="font-court-title text-2xl sm:text-4xl font-extrabold text-[#142038]">
            Court Is Now In Session
          </div>
        </div>
      </div>
    </div>
  );
};

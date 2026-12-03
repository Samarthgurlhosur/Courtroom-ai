import React, { useEffect, useRef } from 'react';
import { FALLING_CONSTITUTION_PHRASES } from './constitutionData';

interface FallingConstitutionWordsProps {
  reducedMotion: boolean;
  /** Keep words softer/clearer over the right-page form when book is open */
  isBookOpen: boolean;
}

interface WordParticle {
  text: string;
  xNorm: number;
  y: number;
  depth: number; // 0.35 (far) .. 1.0 (near)
  speed: number;
  driftPhase: number;
  driftAmp: number;
  rotation: number;
  rotSpeed: number;
  color: string;
}

const PALETTE = [
  '245, 208, 118', // Warm gold
  '244, 234, 210', // Warm ivory
  '216, 205, 184', // Muted parchment white
  '229, 169, 60',  // Deep judicial gold
];

export const FallingConstitutionWords: React.FC<FallingConstitutionWordsProps> = ({
  reducedMotion,
  isBookOpen,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isBookOpenRef = useRef(isBookOpen);

  useEffect(() => {
    isBookOpenRef.current = isBookOpen;
  }, [isBookOpen]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const particleCount = width < 768 ? 26 : 44;
    const particles: WordParticle[] = Array.from({ length: particleCount }, (_, i) => {
      const depth = 0.35 + Math.random() * 0.65;
      return {
        text: FALLING_CONSTITUTION_PHRASES[i % FALLING_CONSTITUTION_PHRASES.length],
        xNorm: 0.04 + Math.random() * 0.92,
        y: Math.random() * height,
        depth,
        speed: 18 + depth * 28,
        driftPhase: Math.random() * Math.PI * 2,
        driftAmp: 6 + depth * 12,
        rotation: (Math.random() - 0.5) * 0.1,
        rotSpeed: (Math.random() - 0.5) * 0.015,
        color: PALETTE[i % PALETTE.length],
      };
    });

    let rafId = 0;
    let lastTime = performance.now();

    const renderFrame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        if (!reducedMotion) {
          p.y += p.speed * dt;
          p.driftPhase += dt * 0.7;
          p.rotation += p.rotSpeed * dt;
          if (p.y > height + 40) {
            p.y = -30 - Math.random() * 40;
            p.xNorm = 0.04 + Math.random() * 0.92;
            p.text =
              FALLING_CONSTITUTION_PHRASES[
                Math.floor(Math.random() * FALLING_CONSTITUTION_PHRASES.length)
              ];
          }
        }

        const x = p.xNorm * width + Math.sin(p.driftPhase) * p.driftAmp;
        const y = p.y;

        // Vertical fade-in at top and fade-out at bottom
        let verticalFade = 1;
        if (y < 90) verticalFade = Math.max(0, y / 90);
        else if (y > height - 110) verticalFade = Math.max(0, (height - y) / 110);

        // Keep right-page form area clean & legible when book is open
        let formClearFade = 1;
        if (isBookOpenRef.current && width >= 768) {
          const inSpreadY = y > height * 0.18 && y < height * 0.86;
          if (inSpreadY && x > width * 0.48 && x < width * 0.88) {
            formClearFade = 0.08;
          } else if (inSpreadY && x > width * 0.14 && x <= width * 0.48) {
            // Left page receives soft flowing constitutional words
            formClearFade = 0.45;
          }
        } else if (isBookOpenRef.current && width < 768) {
          if (y > height * 0.22 && y < height * 0.85) {
            formClearFade = 0.12;
          }
        }

        const baseAlpha = (0.18 + p.depth * 0.42) * verticalFade * formClearFade;
        if (baseAlpha <= 0.01) continue;

        const fontSize = Math.round(10 + p.depth * 8.5);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.rotation);
        ctx.font = `${p.depth > 0.75 ? '600' : '500'} ${fontSize}px Cinzel, Georgia, serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = `rgba(${p.color}, ${baseAlpha.toFixed(3)})`;
        ctx.fillText(p.text, 0, 0);
        ctx.restore();
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10"
    />
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import gsap from 'gsap';
import { ConstitutionBookModel } from './ConstitutionBookModel';

export type BookAnimationPhase = 'closed' | 'opening' | 'open' | 'transitioning' | 'done';

interface ConstitutionBookSceneProps {
  phase: BookAnimationPhase;
  /** Incrementing trigger or mode for Login <-> Register in-book page turn */
  rightPageMode: 'login' | 'register';
  turnTrigger?: { mode: 'login' | 'register'; nonce: number };
  isTurningAuthPage?: boolean;
  mobilePage?: 'login' | 'articles';
  reducedMotion: boolean;
  onBookClick?: () => void;
  onBookOpened: () => void;
  onBookTransitionComplete: () => void;
  leftPageContent?: React.ReactNode;
  rightPageContent?: React.ReactNode;
}

const CameraRig: React.FC<{
  phase: BookAnimationPhase;
  reducedMotion: boolean;
  animState: React.MutableRefObject<{
    openProgress: number;
    flipProgress: number;
    highlightIntensity: number;
    sweepProgress: number;
    camX: number;
    camZ: number;
    camY: number;
  }>;
}> = ({ animState }) => {
  const { camera } = useThree();
  useEffect(() => {
    let rafId = 0;
    const update = () => {
      camera.position.set(animState.current.camX, animState.current.camY, animState.current.camZ);
      camera.lookAt(animState.current.camX, 0, 0);
      rafId = requestAnimationFrame(update);
    };
    rafId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(rafId);
  }, [camera, animState]);

  return null;
};

export const ConstitutionBookScene: React.FC<ConstitutionBookSceneProps> = ({
  phase,
  rightPageMode,
  turnTrigger,
  isTurningAuthPage = false,
  mobilePage = 'login',
  reducedMotion,
  onBookClick,
  onBookOpened,
  onBookTransitionComplete,
  leftPageContent,
  rightPageContent,
}) => {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const prevTurnNonceRef = useRef(turnTrigger?.nonce ?? 0);
  const activeAuthTweenRef = useRef<gsap.core.Tween | null>(null);
  const mobileStateRef = useRef({ isMobile, mobilePage, reducedMotion });
  mobileStateRef.current = { isMobile, mobilePage, reducedMotion };

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const animRef = useRef({
    openProgress: 0,
    flipProgress: 0,
    authFlipProgress: 0,
    highlightIntensity: 0,
    sweepProgress: 0,
    camX: 0,
    camZ: 5.55,
    camY: 0.22,
  });

  // Closed-state subtle cover light sweep (does NOT open book)
  useEffect(() => {
    if (phase !== 'closed') return;
    animRef.current.openProgress = 0;
    animRef.current.camX = 0;
    animRef.current.camZ = isMobile ? 6.35 : 5.55;
    animRef.current.camY = 0.2;

    if (mobileStateRef.current.reducedMotion) return;
    const tween = gsap.fromTo(
      animRef.current,
      { sweepProgress: 0 },
      {
        sweepProgress: 1,
        duration: 1.6,
        ease: 'power2.inOut',
      }
    );
    return () => {
      tween.kill();
    };
  }, [phase, isMobile]);

  // Mobile page-focus camera pan (keeps the 3D book as the sole interface on narrow screens)
  useEffect(() => {
    if (phase !== 'open') return;
    const targetX = isMobile ? (mobilePage === 'login' ? 1.25 : -1.25) : 0;
    const targetZ = isMobile ? 6.25 : 5.05;
    if (reducedMotion) {
      animRef.current.camX = targetX;
      animRef.current.camZ = targetZ;
      return;
    }
    const tween = gsap.to(animRef.current, {
      camX: targetX,
      camZ: targetZ,
      duration: 0.55,
      ease: 'power2.inOut',
    });
    return () => {
      tween.kill();
    };
  }, [phase, isMobile, mobilePage, reducedMotion]);

  // In-book page turn animation when switching Login <-> Register
  // IMPORTANT: Depends ONLY on turnTrigger so mid-turn rightPageMode swap NEVER kills this tween!
  useEffect(() => {
    const nonce = turnTrigger?.nonce ?? 0;
    if (nonce === prevTurnNonceRef.current) return;
    prevTurnNonceRef.current = nonce;
    const toRegister = (turnTrigger?.mode ?? 'register') === 'register';

    if (mobileStateRef.current.reducedMotion) return;
    if (activeAuthTweenRef.current) {
      activeAuthTweenRef.current.kill();
    }
    activeAuthTweenRef.current = gsap.fromTo(
      animRef.current,
      { authFlipProgress: toRegister ? 0.01 : 0.99 },
      {
        authFlipProgress: toRegister ? 1.0 : 0.0,
        duration: 0.76,
        ease: 'power2.inOut',
        onComplete: () => {
          animRef.current.authFlipProgress = 0;
          activeAuthTweenRef.current = null;
        },
      }
    );
  }, [turnTrigger]);

  // Clean up any active page-turn tween only on unmount
  useEffect(() => {
    return () => {
      if (activeAuthTweenRef.current) {
        activeAuthTweenRef.current.kill();
      }
    };
  }, []);

  // Subtle mouse parallax while reading/signing in
  useEffect(() => {
    if (reducedMotion) return;
    const handleMove = (e: MouseEvent) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      setTilt({ x: nx, y: ny });
    };
    window.addEventListener('mousemove', handleMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMove);
  }, [reducedMotion]);

  // Opening Sequence GSAP Timeline (runs ONLY when user clicks the closed book)
  useEffect(() => {
    if (phase !== 'opening') return;
    const { isMobile: mob, mobilePage: mPage, reducedMotion: rm } = mobileStateRef.current;

    if (rm) {
      animRef.current.openProgress = 1;
      animRef.current.camX = mob ? (mPage === 'login' ? 1.25 : -1.25) : 0;
      animRef.current.camZ = mob ? 6.25 : 5.05;
      animRef.current.camY = 0.04;
      onBookOpened();
      return;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        onBookOpened();
      },
    });

    tl.to(animRef.current, {
      openProgress: 1,
      camX: mob ? (mPage === 'login' ? 1.25 : -1.25) : 0,
      camZ: mob ? 6.25 : 5.05,
      camY: 0.04,
      duration: 1.35,
      ease: 'power3.inOut',
    });

    return () => {
      tl.kill();
    };
  }, [phase, onBookOpened]);

  // Stage 2: Post-Auth Book Closing & Page Flip Transition
  useEffect(() => {
    if (phase !== 'transitioning') return;

    if (reducedMotion) {
      onBookTransitionComplete();
      return;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        onBookTransitionComplete();
      },
    });

    // 1. Highlight constitutional pages
    tl.to(animRef.current, {
      highlightIntensity: 1,
      duration: 0.35,
      ease: 'power2.out',
    })
      // 2. Right page flips naturally, left page follows
      .to(animRef.current, {
        flipProgress: 1.85,
        duration: 0.9,
        ease: 'power2.inOut',
      })
      // 3. Book closes & camera pulls away
      .to(
        animRef.current,
        {
          openProgress: 0,
          highlightIntensity: 0,
          camX: 0,
          camZ: 7.4,
          camY: 0.6,
          duration: 0.85,
          ease: 'power3.inOut',
        },
        '-=0.35'
      );

    return () => {
      tl.kill();
    };
  }, [phase, reducedMotion, onBookTransitionComplete]);

  return (
    <div className="absolute inset-0 w-full h-full">
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: [0, 0.45, 6.4], fov: 42, near: 0.1, far: 50 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#090C14']} />
        <fog attach="fog" args={['#090C14', 8, 22]} />

        <ambientLight intensity={0.6} color="#E6D8C0" />
        <hemisphereLight args={['#8FA8D6', '#1F1610', 0.55]} />
        <directionalLight
          position={[3.5, 5.5, 6]}
          intensity={1.75}
          color="#FFF2D6"
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        <spotLight
          position={[-4, 4, 5]}
          angle={0.5}
          penumbra={0.8}
          intensity={1.3}
          color="#5C85C6"
        />

        <CameraRig phase={phase} reducedMotion={reducedMotion} animState={animRef} />

        <ConstitutionBookModel
          animValuesRef={animRef}
          reducedMotion={reducedMotion}
          tilt={tilt}
          isClosed={phase === 'closed'}
          onBookClick={onBookClick}
          showPageContent={phase === 'open'}
          leftPageContent={leftPageContent}
          rightPageContent={rightPageContent}
          isTurningAuthPage={isTurningAuthPage}
        />

        <ContactShadows
          position={[0, -2.0, 0]}
          frames={1}
          opacity={0.55}
          scale={12}
          blur={2.4}
          far={4}
          color="#000000"
        />
      </Canvas>
    </div>
  );
};

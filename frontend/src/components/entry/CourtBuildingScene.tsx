import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { MeshReflectorMaterial } from '@react-three/drei';
import gsap from 'gsap';
import { ArrowRight, Sparkles } from 'lucide-react';
import { CourtBuildingModel } from './CourtBuildingModel';
import { CourtInteriorScene } from './CourtInteriorScene';

interface CourtBuildingSceneProps {
  reducedMotion: boolean;
  onEnteredInterior: () => void;
}

const CourthouseCameraRig: React.FC<{
  camState: React.MutableRefObject<{
    px: number;
    py: number;
    pz: number;
    lx: number;
    ly: number;
    lz: number;
  }>;
}> = ({ camState }) => {
  const { camera } = useThree();
  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      camera.position.set(camState.current.px, camState.current.py, camState.current.pz);
      camera.lookAt(camState.current.lx, camState.current.ly, camState.current.lz);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [camera, camState]);

  return null;
};

export const CourtBuildingScene: React.FC<CourtBuildingSceneProps> = ({
  reducedMotion,
  onEnteredInterior,
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isEntering, setIsEntering] = useState(false);
  const [doorOpenProgress, setDoorOpenProgress] = useState(0);
  const [subStage, setSubStage] = useState<'exterior' | 'approaching' | 'interior'>('exterior');

  const camRef = useRef({
    px: 0,
    py: 7.4,
    pz: 25.0,
    lx: 0,
    ly: 3.6,
    lz: 0,
  });

  const doorObjRef = useRef({ progress: 0 });

  const handleEnterCourtroom = useCallback(() => {
    if (isEntering) return;
    setIsEntering(true);
    setSubStage('approaching');

    if (reducedMotion) {
      setDoorOpenProgress(1);
      setSubStage('interior');
      setTimeout(() => {
        onEnteredInterior();
      }, 650);
      return;
    }

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: () => {
          onEnteredInterior();
        },
      });

      // 1. Camera smoothly approaches the grand entrance stairs
      tl.to(camRef.current, {
        px: 0,
        py: 3.3,
        pz: 9.8,
        lx: 0,
        ly: 2.75,
        lz: 3.5,
        duration: 1.55,
        ease: 'power2.inOut',
      })
        // 2. Doors swing open realistically
        .to(
          doorObjRef.current,
          {
            progress: 1,
            duration: 1.0,
            ease: 'power2.out',
            onUpdate: () => {
              setDoorOpenProgress(doorObjRef.current.progress);
            },
          },
          '-=0.45'
        )
        // 3. Camera enters through the doorway into the courtroom interior
        .to(
          camRef.current,
          {
            px: 0,
            py: 2.75,
            pz: 1.4,
            lx: 0,
            ly: 2.2,
            lz: -7.5,
            duration: 1.45,
            ease: 'power2.inOut',
            onStart: () => setSubStage('interior'),
          },
          '-=0.2'
        )
        // 4. Brief cinematic glide inside the courtroom interior
        .to(camRef.current, {
          px: 0,
          py: 2.55,
          pz: -1.4,
          lx: 0,
          ly: 2.1,
          lz: -8.2,
          duration: 1.35,
          ease: 'power1.out',
        });
    });

    return () => ctx.revert();
  }, [isEntering, reducedMotion, onEnteredInterior]);

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#070B16]">
      <Canvas
        shadows
        dpr={[1, 1.65]}
        camera={{ position: [0, 7.4, 25.0], fov: 44, near: 0.1, far: 120 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#070B16']} />
        <fog attach="fog" args={['#070B16', 18, 62]} />

        {/* Architectural & Atmospheric Lighting */}
        <ambientLight intensity={0.55} color="#C4D4EE" />
        <hemisphereLight args={['#6B8AC4', '#161210', 0.45]} />
        <directionalLight
          position={[14, 22, 18]}
          intensity={1.5}
          color="#FFE8C2"
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-camera-far={60}
          shadow-camera-left={-18}
          shadow-camera-right={18}
          shadow-camera-top={18}
          shadow-camera-bottom={-10}
        />
        {/* Warm Architectural Uplights on Columns */}
        <spotLight position={[-6, 1.2, 9.5]} angle={0.65} penumbra={0.8} intensity={3.2} color="#FFBE6B" />
        <spotLight position={[6, 1.2, 9.5]} angle={0.65} penumbra={0.8} intensity={3.2} color="#FFBE6B" />

        <CourthouseCameraRig camState={camRef} />

        {/* Exterior Courthouse Building */}
        <CourtBuildingModel
          doorOpenProgress={doorOpenProgress}
          isHovered={isHovered}
          isInteractive={!isEntering}
          onHoverChange={setIsHovered}
          onEnterClick={handleEnterCourtroom}
        />

        {/* Interior Courtroom Scene (positioned right behind entrance doors) */}
        <CourtInteriorScene />

        {/* Ground Courtyard with Subtle Architectural Reflections */}
        <mesh position={[0, -0.02, 4]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[90, 90]} />
          <MeshReflectorMaterial
            blur={[260, 80]}
            resolution={512}
            mixBlur={0.9}
            mixStrength={22}
            roughness={0.72}
            depthScale={1.0}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.4}
            color="#0D1322"
            metalness={0.35}
            mirror={0.35}
          />
        </mesh>
      </Canvas>

      {/* Subtle Label & Accessible Entry Control (Stage 3 & 4) */}
      {subStage === 'exterior' && (
        <div className="pointer-events-none fixed inset-x-0 bottom-8 sm:bottom-12 z-20 flex flex-col items-center justify-center px-4 text-center">
          <div className="pointer-events-auto bg-[#090F1E]/80 backdrop-blur-md border border-court-gold/35 rounded-2xl px-6 py-4 shadow-2xl flex flex-col items-center space-y-2.5 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="flex items-center space-x-2 text-[11px] uppercase tracking-[0.28em] text-court-gold font-bold">
              <Sparkles size={13} />
              <span>THE COURTROOM</span>
            </div>

            <p className="text-xs text-court-cream/75">
              CLICK THE COURTHOUSE OR USE THE BUTTON BELOW TO ENTER
            </p>

            <button
              type="button"
              onClick={handleEnterCourtroom}
              className="mt-1 px-6 py-2.5 rounded-xl bg-gradient-to-r from-court-gold via-amber-400 to-court-gold hover:brightness-110 text-black font-court-title font-bold text-sm tracking-wider shadow-court-gold flex items-center space-x-2 transition-all active:scale-95"
            >
              <span>ENTER COURTROOM</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Subtle Transition Caption while entering */}
      {subStage === 'interior' && (
        <div className="pointer-events-none fixed inset-x-0 bottom-10 z-20 flex justify-center px-4">
          <div className="px-5 py-2 rounded-full bg-black/60 backdrop-blur-md border border-court-gold/30 text-xs tracking-[0.2em] uppercase text-court-gold font-semibold animate-in fade-in duration-500">
            Entering Virtual Courtroom Chamber...
          </div>
        </div>
      )}
    </div>
  );
};

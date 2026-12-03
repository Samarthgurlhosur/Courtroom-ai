import React, { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { LawyerAvatar } from '../3d/LawyerAvatar';
import { LawyerCustomizationConfig } from '../../types';

export type StudioCameraPreset =
  | 'compare_both'
  | 'front'
  | 'three_quarter'
  | 'side'
  | 'full_body'
  | 'face_closeup';

interface CharacterPreviewSceneProps {
  playerCustomization: LawyerCustomizationConfig;
  aiCustomization: LawyerCustomizationConfig;
  focusedSlot: 'player' | 'ai' | 'both';
  cameraPreset: StudioCameraPreset;
  resetCounter: number;
  reducedMotion: boolean;
}

const StudioCameraController: React.FC<{
  focusedSlot: 'player' | 'ai' | 'both';
  cameraPreset: StudioCameraPreset;
  resetCounter: number;
  controlsRef: React.RefObject<any>;
}> = ({ focusedSlot, cameraPreset, resetCounter, controlsRef }) => {
  const { camera } = useThree();
  const targetPos = useRef(new THREE.Vector3(0, 2.0, 5.2));
  const targetLook = useRef(new THREE.Vector3(0, 1.5, 0));
  const isAnimating = useRef(false);

  useEffect(() => {
    const focusX = focusedSlot === 'player' ? -1.15 : focusedSlot === 'ai' ? 1.15 : 0;
    const sideDir = focusedSlot === 'player' ? -1 : 1;

    if (focusedSlot === 'both' || cameraPreset === 'compare_both') {
      targetPos.current.set(0, 1.95, 5.1);
      targetLook.current.set(0, 1.45, 0);
    } else if (cameraPreset === 'face_closeup') {
      targetPos.current.set(focusX, 2.38, 1.45);
      targetLook.current.set(focusX, 2.32, 0.02);
    } else if (cameraPreset === 'front') {
      targetPos.current.set(focusX, 1.75, 3.3);
      targetLook.current.set(focusX, 1.55, 0);
    } else if (cameraPreset === 'three_quarter') {
      targetPos.current.set(focusX + sideDir * 1.45, 1.9, 2.75);
      targetLook.current.set(focusX, 1.6, 0);
    } else if (cameraPreset === 'side') {
      targetPos.current.set(focusX + sideDir * 2.55, 1.85, 0.25);
      targetLook.current.set(focusX, 1.6, 0);
    } else if (cameraPreset === 'full_body') {
      targetPos.current.set(focusX, 1.45, 4.15);
      targetLook.current.set(focusX, 1.35, 0);
    }

    isAnimating.current = true;
  }, [focusedSlot, cameraPreset, resetCounter]);

  useFrame((_, delta) => {
    if (!isAnimating.current) return;
    camera.position.lerp(targetPos.current, Math.min(1, delta * 5.5));
    if (controlsRef.current) {
      controlsRef.current.target.lerp(targetLook.current, Math.min(1, delta * 5.5));
      controlsRef.current.update();
    }
    if (
      camera.position.distanceTo(targetPos.current) < 0.02 &&
      (!controlsRef.current ||
        controlsRef.current.target.distanceTo(targetLook.current) < 0.02)
    ) {
      isAnimating.current = false;
    }
  });

  return null;
};

export const CharacterPreviewScene: React.FC<CharacterPreviewSceneProps> = ({
  playerCustomization,
  aiCustomization,
  focusedSlot,
  cameraPreset,
  resetCounter,
  reducedMotion,
}) => {
  const controlsRef = useRef<any>(null);

  return (
    <div className="relative w-full h-full min-h-[380px] bg-[#080A10] rounded-2xl overflow-hidden border border-court-gold/25 shadow-2xl">
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: [0, 1.95, 5.1], fov: 40, near: 0.1, far: 50 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#080A10']} />
        <fog attach="fog" args={['#080A10', 8, 20]} />

        {/* Studio Key, Fill & Rim Lighting */}
        <ambientLight intensity={0.7} color="#F3EADF" />
        <hemisphereLight args={['#DDE7F8', '#1F1610', 0.65]} />
        <directionalLight
          position={[3.5, 6.5, 5.5]}
          intensity={1.75}
          color="#FFF3DC"
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        <spotLight
          position={[-4, 5, -3]}
          angle={0.55}
          penumbra={0.8}
          intensity={1.4}
          color="#E5A93C"
        />
        <spotLight
          position={[4, 5, -3]}
          angle={0.55}
          penumbra={0.8}
          intensity={1.4}
          color="#6B93D6"
        />

        <StudioCameraController
          focusedSlot={focusedSlot}
          cameraPreset={cameraPreset}
          resetCounter={resetCounter}
          controlsRef={controlsRef}
        />

        <OrbitControls
          ref={controlsRef}
          enablePan={false}
          enableDamping={!reducedMotion}
          dampingFactor={0.08}
          minDistance={1.15}
          maxDistance={7.5}
          maxPolarAngle={Math.PI * 0.52}
          minPolarAngle={Math.PI * 0.15}
        />

        {/* Presentation Pedestals */}
        <group position={[-1.15, 0, 0]}>
          <mesh position={[0, -0.06, 0]} receiveShadow>
            <cylinderGeometry args={[0.78, 0.86, 0.12, 32]} />
            <meshStandardMaterial color="#181C28" roughness={0.4} metalness={0.3} />
          </mesh>
          <mesh position={[0, 0.005, 0]}>
            <cylinderGeometry args={[0.76, 0.76, 0.015, 32]} />
            <meshStandardMaterial color="#D4AF37" roughness={0.3} metalness={0.85} />
          </mesh>
        </group>

        <group position={[1.15, 0, 0]}>
          <mesh position={[0, -0.06, 0]} receiveShadow>
            <cylinderGeometry args={[0.78, 0.86, 0.12, 32]} />
            <meshStandardMaterial color="#181C28" roughness={0.4} metalness={0.3} />
          </mesh>
          <mesh position={[0, 0.005, 0]}>
            <cylinderGeometry args={[0.76, 0.76, 0.015, 32]} />
            <meshStandardMaterial color="#9E2A3B" roughness={0.3} metalness={0.75} />
          </mesh>
        </group>

        {/* Studio Backdrop Pillars */}
        {[-3.2, 0, 3.2].map((px, i) => (
          <mesh key={i} position={[px, 2.5, -3.5]}>
            <cylinderGeometry args={[0.16, 0.18, 6.2, 16]} />
            <meshStandardMaterial color="#16141A" roughness={0.75} />
          </mesh>
        ))}

        {/* MY LAWYER (Stage Left) */}
        <LawyerAvatar
          position={[-1.15, 0.01, 0]}
          rotation={[0, 0.12, 0]}
          suitColor={playerCustomization.outfit_color}
          tieColor="#3B82F6"
          isSpeaking={false}
          isObjecting={false}
          isPlayer={true}
          customization={playerCustomization}
        />

        {/* AI LAWYER (Stage Right) */}
        <LawyerAvatar
          position={[1.15, 0.01, 0]}
          rotation={[0, -0.12, 0]}
          suitColor={aiCustomization.outfit_color}
          tieColor="#B91C1C"
          isSpeaking={false}
          isObjecting={false}
          isPlayer={false}
          customization={aiCustomization}
        />

        <ContactShadows
          position={[0, -0.11, 0]}
          frames={1}
          opacity={0.6}
          scale={10}
          blur={2.2}
          far={4}
          color="#000000"
        />
      </Canvas>

      {/* Drag / Zoom Hint */}
      <div className="pointer-events-none absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-md border border-white/10 text-[10px] text-court-cream/70">
        Drag to rotate • Scroll/Pinch to zoom
      </div>
    </div>
  );
};

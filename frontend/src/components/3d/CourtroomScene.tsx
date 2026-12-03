import React, { useRef, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';

import { CourtroomEnvironment } from './CourtroomEnvironment';
import { JudgeAvatar } from './JudgeAvatar';
import { LawyerAvatar } from './LawyerAvatar';
import { useGameStore, CameraViewMode } from '../../store/useGameStore';

// Cinematic Camera Rig
const CameraRig: React.FC<{
  viewMode: CameraViewMode;
  allowOrbit: boolean;
}> = ({ viewMode, allowOrbit }) => {
  const targetPos = useRef(new THREE.Vector3(0, 4.2, 8.5));
  const targetLookAt = useRef(new THREE.Vector3(0, 2.5, -5));
  const currentLookAt = useRef(new THREE.Vector3(0, 2.5, -5));

  useFrame((state, delta) => {
    if (allowOrbit) return;

    if (viewMode === 'wide') {
      targetPos.current.set(0, 4.2, 8.5);
      targetLookAt.current.set(0, 2.4, -4.5);
    } else if (viewMode === 'judge') {
      targetPos.current.set(0, 3.2, -3.8);
      targetLookAt.current.set(0, 3.3, -9.2);
    } else if (viewMode === 'ai_lawyer') {
      targetPos.current.set(-2.8, 2.7, 2.5);
      targetLookAt.current.set(-5, 2.4, -1);
    } else if (viewMode === 'player') {
      targetPos.current.set(2.8, 2.7, 2.5);
      targetLookAt.current.set(5, 2.4, -1);
    } else if (viewMode === 'evidence') {
      targetPos.current.set(7.5, 4.2, 0.5);
      targetLookAt.current.set(12.6, 5.5, -4);
    }

    // Smooth lerp
    state.camera.position.lerp(targetPos.current, delta * 2.5);
    currentLookAt.current.lerp(targetLookAt.current, delta * 3.0);
    state.camera.lookAt(currentLookAt.current);
  });

  return null;
};

export const CourtroomScene: React.FC = () => {
  const {
    cameraView,
    cameraFixedMode,
    isGavelStriking,
    currentSpeaker,
    activeSpeakerReaction,
    session,
    playerSide,
    verdictData,
    playerCustomization,
    aiCustomization,
  } = useGameStore();

  const isPlayerSpeaking = currentSpeaker === 'player' && activeSpeakerReaction === 'speaking';
  const isPlayerObjecting = activeSpeakerReaction === 'objecting';
  const isAISpeaking = currentSpeaker === 'ai_lawyer';

  // Last cited exhibit to highlight screen in 3D
  const lastCitedExhibit = session?.dialogue_history?.slice(-1)[0]?.cited_exhibit_id || null;

  return (
    <div className="relative w-full h-full min-h-[420px] bg-[#0c0805] overflow-hidden select-none">
      <Canvas
        shadows
        camera={{ position: [0, 4.2, 8.5], fov: 48 }}
        gl={{ 
          antialias: true, 
          alpha: false, 
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.25
        }}
      >
        <Suspense fallback={null}>
          <CameraRig viewMode={cameraView} allowOrbit={!cameraFixedMode} />
          
          {!cameraFixedMode && (
            <OrbitControls 
              enablePan={false}
              maxPolarAngle={Math.PI / 2.1}
              minDistance={3.5}
              maxDistance={14}
            />
          )}

          {/* --- ENHANCED BRIGHT & CINEMATIC LIGHTING --- */}
          {/* Ambient Warm Balanced Glow */}
          <ambientLight intensity={1.3} color="#fffaf0" />

          {/* Natural Skylight & Floor Bounce (Lifts all deep shadows) */}
          <hemisphereLight args={['#ffffff', '#6b4c35', 1.2]} />

          {/* Golden Key Sun Shaft from High Arched Windows */}
          <directionalLight
            position={[-12, 16, 2]}
            intensity={2.8}
            color="#fff0db"
            castShadow
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
            shadow-camera-far={35}
            shadow-camera-left={-12}
            shadow-camera-right={12}
            shadow-camera-top={12}
            shadow-camera-bottom={-12}
          />

          {/* Front Courtroom Fill Light (Direct illumination on counsel & judge) */}
          <directionalLight
            position={[0, 8, 14]}
            intensity={1.4}
            color="#fff8ed"
          />

          {/* Spot Warm Accent on the Judge's Dais */}
          <spotLight
            position={[0, 9, -3]}
            target-position={[0, 3, -9]}
            intensity={3.2}
            angle={0.8}
            penumbra={0.5}
            color="#fff2db"
            castShadow
          />

          {/* Defense Table Fill Light */}
          <pointLight position={[5, 4.0, 0]} intensity={1.8} color="#bfdbfe" distance={10} />

          {/* Plaintiff / AI Lawyer Table Fill Light */}
          <pointLight position={[-5, 4.0, 0]} intensity={1.8} color="#fecaca" distance={10} />

          {/* --- ENVIRONMENT MESHES --- */}
          <CourtroomEnvironment citedExhibitId={lastCitedExhibit} />

          {/* --- 3D CHARACTERS --- */}
          {/* 1. Judge */}
          <JudgeAvatar 
            isGavelStriking={isGavelStriking} 
            currentSpeaker={currentSpeaker} 
          />

          {/* 2. AI Opposing Lawyer (Stage Left, x = -5) */}
          <LawyerAvatar
            position={[-5, 0.05, -1.8]}
            suitColor={aiCustomization?.outfit_color || "#451119"}
            tieColor="#b91c1c"
            isSpeaking={isAISpeaking}
            isObjecting={false}
            verdictReaction={verdictData?.winning_side === 'ai_lawyer' ? 'victory' : (verdictData ? 'disappointment' : 'idle')}
            isPlayer={false}
            customization={aiCustomization}
          />

          {/* 3. Player Lawyer (Stage Right, x = 5) */}
          <LawyerAvatar
            position={[5, 0.05, -1.8]}
            suitColor={playerCustomization?.outfit_color || "#172554"}
            tieColor="#3b82f6"
            isSpeaking={isPlayerSpeaking}
            isObjecting={isPlayerObjecting}
            verdictReaction={verdictData?.winning_side === 'player' ? 'victory' : (verdictData ? 'disappointment' : 'idle')}
            isPlayer={true}
            customization={playerCustomization}
          />
        </Suspense>
      </Canvas>

      {/* Camera Mode Pill / Controls in Corner */}
      <div className="absolute top-4 right-4 z-10 flex items-center space-x-2 bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10 text-xs text-white/80">
        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
        <span>3D Scene: {cameraView.toUpperCase()}</span>
      </div>
    </div>
  );
};

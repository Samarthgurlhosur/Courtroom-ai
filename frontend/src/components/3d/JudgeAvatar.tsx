import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface JudgeAvatarProps {
  isGavelStriking: boolean;
  currentSpeaker: 'player' | 'ai_lawyer' | 'judge';
}

export const JudgeAvatar: React.FC<JudgeAvatarProps> = ({ isGavelStriking, currentSpeaker }) => {
  const groupRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const armRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const time = state.clock.getElapsedTime();

    // 1. Gentle Idle Breathing
    if (groupRef.current) {
      groupRef.current.position.y = 2.45 + Math.sin(time * 1.8) * 0.02;
    }

    // 2. Head tracking based on active speaker
    if (headRef.current) {
      let targetRotY = 0;
      if (currentSpeaker === 'player') {
        targetRotY = -0.38; // Look toward defense/player table (stage right)
      } else if (currentSpeaker === 'ai_lawyer') {
        targetRotY = 0.38;  // Look toward opposing counsel table (stage left)
      } else {
        // Judge speaking: center, occasional slight nodding
        targetRotY = Math.sin(time * 2) * 0.08;
      }
      headRef.current.rotation.y = THREE.MathUtils.lerp(headRef.current.rotation.y, targetRotY, delta * 3);
      headRef.current.rotation.x = THREE.MathUtils.lerp(
        headRef.current.rotation.x, 
        currentSpeaker === 'judge' ? Math.sin(time * 3.5) * 0.05 + 0.05 : 0.05, 
        delta * 4
      );
    }

    // 3. Gavel Strike Animation
    if (armRef.current) {
      if (isGavelStriking) {
        // Dramatic strike cycle: raise high, then slam down rapidly
        const strikePhase = (time * 10) % (Math.PI * 2);
        const armAngle = strikePhase < Math.PI 
          ? -0.9 + Math.sin(strikePhase) * 1.1 
          : -0.9;
        armRef.current.rotation.x = THREE.MathUtils.lerp(armRef.current.rotation.x, armAngle, delta * 15);
      } else {
        // Rest arm on the bench
        armRef.current.rotation.x = THREE.MathUtils.lerp(armRef.current.rotation.x, -0.2, delta * 4);
        armRef.current.rotation.z = THREE.MathUtils.lerp(armRef.current.rotation.z, 0.1, delta * 4);
      }
    }
  });

  return (
    <group ref={groupRef} position={[0, 2.45, -9.5]}>
      {/* --- BODY / BLACK JUDICIAL ROBE --- */}
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.55, 0.9, 1.6, 16]} />
        <meshStandardMaterial color="#141414" roughness={0.8} />
      </mesh>

      {/* Robe Shoulder Yoke */}
      <mesh position={[0, 1.15, 0]} castShadow>
        <boxGeometry args={[1.5, 0.3, 0.8]} />
        <meshStandardMaterial color="#0a0a0a" roughness={0.7} />
      </mesh>

      {/* White Judicial Jabot / Collar Tabs */}
      <mesh position={[0, 1.05, 0.42]}>
        <boxGeometry args={[0.24, 0.4, 0.04]} />
        <meshStandardMaterial color="#ffffff" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.85, 0.44]}>
        <boxGeometry args={[0.28, 0.3, 0.02]} />
        <meshStandardMaterial color="#f0f0f0" roughness={0.5} />
      </mesh>

      {/* --- HEAD & FACE --- */}
      <group ref={headRef} position={[0, 1.55, 0.05]}>
        {/* Head Mesh */}
        <mesh castShadow>
          <sphereGeometry args={[0.38, 20, 20]} />
          <meshStandardMaterial color="#e0a980" roughness={0.6} />
        </mesh>

        {/* Dignified Silver/Gray Hair */}
        <mesh position={[0, 0.15, -0.05]}>
          <sphereGeometry args={[0.41, 16, 16]} />
          <meshStandardMaterial color="#c0c0c0" roughness={0.9} />
        </mesh>

        {/* Eyebrows */}
        <mesh position={[-0.14, 0.1, 0.35]}>
          <boxGeometry args={[0.12, 0.03, 0.04]} />
          <meshStandardMaterial color="#555" />
        </mesh>
        <mesh position={[0.14, 0.1, 0.35]}>
          <boxGeometry args={[0.12, 0.03, 0.04]} />
          <meshStandardMaterial color="#555" />
        </mesh>

        {/* Reading Glasses Frame */}
        <group position={[0, 0.05, 0.37]}>
          {/* Bridge */}
          <mesh>
            <boxGeometry args={[0.08, 0.02, 0.02]} />
            <meshStandardMaterial color="#d4a342" metalness={0.9} />
          </mesh>
          {/* Left Rim */}
          <mesh position={[-0.15, 0, 0]}>
            <torusGeometry args={[0.09, 0.015, 8, 16]} />
            <meshStandardMaterial color="#d4a342" metalness={0.9} />
          </mesh>
          {/* Right Rim */}
          <mesh position={[0.15, 0, 0]}>
            <torusGeometry args={[0.09, 0.015, 8, 16]} />
            <meshStandardMaterial color="#d4a342" metalness={0.9} />
          </mesh>
        </group>
      </group>

      {/* --- RIGHT ARM & GAVEL --- */}
      <group ref={armRef} position={[0.68, 1.1, 0.2]}>
        {/* Upper Arm in Robe Sleeve */}
        <mesh position={[0.1, -0.35, 0]} castShadow>
          <cylinderGeometry args={[0.18, 0.22, 0.7, 12]} />
          <meshStandardMaterial color="#141414" roughness={0.8} />
        </mesh>
        {/* Forearm */}
        <mesh position={[0.12, -0.8, 0.2]} rotation={[0.4, 0, 0]}>
          <cylinderGeometry args={[0.14, 0.16, 0.6, 12]} />
          <meshStandardMaterial color="#141414" roughness={0.8} />
        </mesh>
        {/* Hand */}
        <mesh position={[0.12, -1.05, 0.38]}>
          <sphereGeometry args={[0.1, 12, 12]} />
          <meshStandardMaterial color="#e0a980" />
        </mesh>

        {/* GAVEL IN HAND */}
        <group position={[0.12, -1.05, 0.45]} rotation={[-0.2, 0, 0]}>
          {/* Handle */}
          <mesh position={[0, 0.1, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.45, 8]} />
            <meshStandardMaterial color="#3d1d0c" roughness={0.3} metalness={0.2} />
          </mesh>
          {/* Head Hammer */}
          <mesh position={[0, 0.32, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.07, 0.07, 0.26, 12]} />
            <meshStandardMaterial color="#2d1508" roughness={0.2} metalness={0.3} />
          </mesh>
          {/* Brass Bands on Gavel Head */}
          <mesh position={[-0.1, 0.32, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.072, 0.072, 0.02, 12]} />
            <meshStandardMaterial color="#d4a342" metalness={0.9} />
          </mesh>
          <mesh position={[0.1, 0.32, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.072, 0.072, 0.02, 12]} />
            <meshStandardMaterial color="#d4a342" metalness={0.9} />
          </mesh>
        </group>
      </group>

      {/* Left Arm Resting */}
      <group position={[-0.68, 1.1, 0.2]}>
        <mesh position={[-0.1, -0.4, 0.1]}>
          <cylinderGeometry args={[0.18, 0.22, 0.75, 12]} />
          <meshStandardMaterial color="#141414" roughness={0.8} />
        </mesh>
        <mesh position={[-0.1, -0.85, 0.3]}>
          <sphereGeometry args={[0.1, 12, 12]} />
          <meshStandardMaterial color="#e0a980" />
        </mesh>
      </group>
    </group>
  );
};

import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface LawyerAvatarProps {
  position: [number, number, number];
  rotation?: [number, number, number];
  suitColor: string;
  tieColor: string;
  isSpeaking: boolean;
  isObjecting: boolean;
  verdictReaction?: 'victory' | 'disappointment' | 'idle';
  isPlayer?: boolean;
}

export const LawyerAvatar: React.FC<LawyerAvatarProps> = ({
  position,
  rotation = [0, 0, 0],
  suitColor,
  tieColor,
  isSpeaking,
  isObjecting,
  verdictReaction = 'idle',
  isPlayer = false
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const time = state.clock.getElapsedTime();

    // 1. Idle Torso breathing / subtle posture adjustments
    if (groupRef.current) {
      if (verdictReaction === 'victory') {
        groupRef.current.position.y = position[1] + Math.sin(time * 6) * 0.05 + 0.1;
      } else if (verdictReaction === 'disappointment') {
        groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, position[1] - 0.1, delta * 3);
      } else {
        groupRef.current.position.y = position[1] + Math.sin(time * 1.5 + (isPlayer ? 0 : 1)) * 0.015;
      }
    }

    // 2. Head movements
    if (headRef.current) {
      if (isObjecting) {
        // Sudden alert head tilt
        headRef.current.rotation.y = THREE.MathUtils.lerp(headRef.current.rotation.y, isPlayer ? -0.4 : 0.4, delta * 8);
        headRef.current.rotation.x = THREE.MathUtils.lerp(headRef.current.rotation.x, -0.15, delta * 8);
      } else if (isSpeaking) {
        // Expressive speech nodding
        headRef.current.rotation.x = THREE.MathUtils.lerp(headRef.current.rotation.x, Math.sin(time * 4) * 0.1 + 0.05, delta * 5);
        headRef.current.rotation.y = THREE.MathUtils.lerp(headRef.current.rotation.y, Math.sin(time * 2) * 0.15, delta * 4);
      } else if (verdictReaction === 'disappointment') {
        headRef.current.rotation.x = THREE.MathUtils.lerp(headRef.current.rotation.x, 0.4, delta * 3);
      } else {
        // Idle head looking forward towards Judge
        headRef.current.rotation.x = THREE.MathUtils.lerp(headRef.current.rotation.x, 0, delta * 2);
        headRef.current.rotation.y = THREE.MathUtils.lerp(headRef.current.rotation.y, 0, delta * 2);
      }
    }

    // 3. Right Arm Animations (Gestures, Objections, Victory)
    if (rightArmRef.current) {
      if (isObjecting) {
        // Dramatic point forward ("Objection!")
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, -1.5, delta * 10);
        rightArmRef.current.rotation.z = THREE.MathUtils.lerp(rightArmRef.current.rotation.z, -0.3, delta * 10);
      } else if (isSpeaking) {
        // Orator gesture: moving arm outward and back
        const gestureAngle = -0.6 + Math.sin(time * 3) * 0.35;
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, gestureAngle, delta * 4);
        rightArmRef.current.rotation.z = THREE.MathUtils.lerp(rightArmRef.current.rotation.z, -0.35 + Math.cos(time * 2.5) * 0.15, delta * 4);
      } else if (verdictReaction === 'victory') {
        // Fist pump in the air
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, -2.4, delta * 6);
        rightArmRef.current.rotation.z = THREE.MathUtils.lerp(rightArmRef.current.rotation.z, -0.5, delta * 6);
      } else if (verdictReaction === 'disappointment') {
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, 0.1, delta * 3);
        rightArmRef.current.rotation.z = THREE.MathUtils.lerp(rightArmRef.current.rotation.z, 0, delta * 3);
      } else {
        // Resting posture
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, -0.2, delta * 3);
        rightArmRef.current.rotation.z = THREE.MathUtils.lerp(rightArmRef.current.rotation.z, -0.15, delta * 3);
      }
    }

    // 4. Left Arm Animations
    if (leftArmRef.current) {
      if (verdictReaction === 'victory') {
        leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, -2.4, delta * 6);
        leftArmRef.current.rotation.z = THREE.MathUtils.lerp(leftArmRef.current.rotation.z, 0.5, delta * 6);
      } else {
        leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, -0.2, delta * 3);
        leftArmRef.current.rotation.z = THREE.MathUtils.lerp(leftArmRef.current.rotation.z, 0.15, delta * 3);
      }
    }
  });

  return (
    <group ref={groupRef} position={position} rotation={rotation}>
      {/* --- LEGS / PANTS (Standing behind desk) --- */}
      <mesh position={[-0.22, 0.6, 0]} castShadow>
        <cylinderGeometry args={[0.13, 0.15, 1.2, 12]} />
        <meshStandardMaterial color={suitColor} roughness={0.7} />
      </mesh>
      <mesh position={[0.22, 0.6, 0]} castShadow>
        <cylinderGeometry args={[0.13, 0.15, 1.2, 12]} />
        <meshStandardMaterial color={suitColor} roughness={0.7} />
      </mesh>

      {/* --- SUIT TORSO & JACKET --- */}
      <mesh position={[0, 1.6, 0]} castShadow>
        <boxGeometry args={[0.85, 0.95, 0.45]} />
        <meshStandardMaterial color={suitColor} roughness={0.6} />
      </mesh>

      {/* White Dress Shirt V-Neck */}
      <mesh position={[0, 1.75, 0.22]}>
        <boxGeometry args={[0.3, 0.4, 0.05]} />
        <meshStandardMaterial color="#ffffff" roughness={0.4} />
      </mesh>

      {/* Silk Tie */}
      <mesh position={[0, 1.62, 0.25]}>
        <boxGeometry args={[0.1, 0.45, 0.02]} />
        <meshStandardMaterial color={tieColor} roughness={0.3} />
      </mesh>

      {/* Jacket Lapels */}
      <mesh position={[-0.18, 1.7, 0.23]} rotation={[0, 0, -0.2]}>
        <boxGeometry args={[0.08, 0.5, 0.04]} />
        <meshStandardMaterial color={suitColor} roughness={0.5} />
      </mesh>
      <mesh position={[0.18, 1.7, 0.23]} rotation={[0, 0, 0.2]}>
        <boxGeometry args={[0.08, 0.5, 0.04]} />
        <meshStandardMaterial color={suitColor} roughness={0.5} />
      </mesh>

      {/* --- HEAD & HAIR --- */}
      <group ref={headRef} position={[0, 2.3, 0.02]}>
        {/* Head Mesh */}
        <mesh castShadow>
          <sphereGeometry args={[0.28, 18, 18]} />
          <meshStandardMaterial color="#eac096" roughness={0.6} />
        </mesh>

        {/* Styled Hair */}
        <mesh position={[0, 0.14, -0.04]}>
          <sphereGeometry args={[0.31, 16, 16]} />
          <meshStandardMaterial color={isPlayer ? "#2a1810" : "#1a1a1a"} roughness={0.8} />
        </mesh>

        {/* Eyes / Face Details */}
        <mesh position={[-0.1, 0.04, 0.26]}>
          <boxGeometry args={[0.05, 0.02, 0.02]} />
          <meshStandardMaterial color="#1a1a1a" />
        </mesh>
        <mesh position={[0.1, 0.04, 0.26]}>
          <boxGeometry args={[0.05, 0.02, 0.02]} />
          <meshStandardMaterial color="#1a1a1a" />
        </mesh>
      </group>

      {/* --- RIGHT ARM --- */}
      <group ref={rightArmRef} position={[0.48, 1.95, 0]}>
        {/* Sleeve Upper Arm */}
        <mesh position={[0.05, -0.3, 0]} castShadow>
          <cylinderGeometry args={[0.12, 0.14, 0.55, 12]} />
          <meshStandardMaterial color={suitColor} roughness={0.6} />
        </mesh>
        {/* Sleeve Forearm */}
        <mesh position={[0.08, -0.7, 0.1]} rotation={[0.3, 0, 0]}>
          <cylinderGeometry args={[0.1, 0.12, 0.5, 12]} />
          <meshStandardMaterial color={suitColor} roughness={0.6} />
        </mesh>
        {/* Hand */}
        <mesh position={[0.08, -0.96, 0.24]}>
          <sphereGeometry args={[0.08, 10, 10]} />
          <meshStandardMaterial color="#eac096" />
        </mesh>
      </group>

      {/* --- LEFT ARM --- */}
      <group ref={leftArmRef} position={[-0.48, 1.95, 0]}>
        <mesh position={[-0.05, -0.3, 0]} castShadow>
          <cylinderGeometry args={[0.12, 0.14, 0.55, 12]} />
          <meshStandardMaterial color={suitColor} roughness={0.6} />
        </mesh>
        <mesh position={[-0.08, -0.7, 0.1]} rotation={[0.3, 0, 0]}>
          <cylinderGeometry args={[0.1, 0.12, 0.5, 12]} />
          <meshStandardMaterial color={suitColor} roughness={0.6} />
        </mesh>
        <mesh position={[-0.08, -0.96, 0.24]}>
          <sphereGeometry args={[0.08, 10, 10]} />
          <meshStandardMaterial color="#eac096" />
        </mesh>
      </group>
    </group>
  );
};

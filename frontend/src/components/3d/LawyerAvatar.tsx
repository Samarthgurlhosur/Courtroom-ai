import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LawyerCustomizationConfig } from '../../types';

interface LawyerAvatarProps {
  position: [number, number, number];
  rotation?: [number, number, number];
  suitColor: string;
  tieColor: string;
  isSpeaking: boolean;
  isObjecting: boolean;
  verdictReaction?: 'victory' | 'disappointment' | 'idle';
  isPlayer?: boolean;
  customization?: LawyerCustomizationConfig | null;
}

/**
 * Builds a sculpted 3D human head geometry with anatomical cheek/jaw taper,
 * nose bridge contour, and frontal-hemisphere UV mapping aligned to 512x512 UV face textures.
 */
function buildSculptedHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.28, 36, 28);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Subtle cranial elongation & jawline taper
    if (y < 0) {
      const jawT = Math.min(1, Math.abs(y) / 0.28);
      x *= 1.0 - jawT * 0.16;
      z *= 1.0 - jawT * 0.08;
      y *= 1.08;
    } else {
      y *= 1.04;
    }

    // Subtle frontal nose bridge & brow contour (+Z)
    if (z > 0.14) {
      const nx = Math.abs(x) / 0.055;
      const ny = (y + 0.015) / 0.08;
      if (nx < 1.0 && Math.abs(ny) < 1.0) {
        const noseBump = (1 - nx * nx) * (1 - ny * ny) * 0.026;
        z += noseBump;
      }
    }

    pos.setXYZ(i, x, y, z);

    // Frontal-hemisphere UV projection (front -75..+75 deg -> UV [0.16..0.84])
    const theta = Math.atan2(x, z); // -PI..PI, 0 is +Z front
    const u = THREE.MathUtils.clamp(0.5 + (theta / (Math.PI * 0.78)) * 0.34, 0.03, 0.97);
    const v = THREE.MathUtils.clamp(0.5 + (y / 0.305) * 0.38, 0.03, 0.97);
    uv.setXY(i, u, v);
  }

  geo.computeVertexNormals();
  return geo;
}

export const LawyerAvatar: React.FC<LawyerAvatarProps> = ({
  position,
  rotation = [0, 0, 0],
  suitColor,
  tieColor,
  isSpeaking,
  isObjecting,
  verdictReaction = 'idle',
  isPlayer = false,
  customization = null,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const leftLidRef = useRef<THREE.Mesh>(null);
  const rightLidRef = useRef<THREE.Mesh>(null);

  const [faceTexture, setFaceTexture] = useState<THREE.Texture | null>(null);

  const headGeo = useMemo(() => buildSculptedHeadGeometry(), []);
  useEffect(() => {
    return () => {
      headGeo.dispose();
    };
  }, [headGeo]);

  // Load authenticated blob URL into Three.js texture cleanly with disposal
  useEffect(() => {
    let active = true;
    let loadedTex: THREE.Texture | null = null;

    if (customization?.has_custom_face && customization?.texture_blob_url) {
      const loader = new THREE.TextureLoader();
      loader.load(
        customization.texture_blob_url,
        (tex) => {
          if (!active) {
            tex.dispose();
            return;
          }
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = 4;
          tex.needsUpdate = true;
          loadedTex = tex;
          setFaceTexture(tex);
        },
        undefined,
        () => {
          if (active) setFaceTexture(null);
        }
      );
    } else {
      setFaceTexture(null);
    }

    return () => {
      active = false;
      if (loadedTex) {
        loadedTex.dispose();
      }
    };
  }, [customization?.has_custom_face, customization?.texture_blob_url]);

  const effectiveSuitColor = customization?.outfit_color || suitColor;
  const effectiveHairColor =
    customization?.hair_color || (isPlayer ? '#2A1810' : '#1A1A1A');
  const effectiveSkinTone = customization?.skin_tone || '#eac096';
  const headScaleX = customization?.face_geometry?.scale_x ?? 1.0;
  const headScaleY = customization?.face_geometry?.scale_y ?? 1.0;
  const hasCustomFace = Boolean(customization?.has_custom_face && faceTexture);

  useFrame((state, delta) => {
    const time = state.clock.getElapsedTime();

    // 1. Idle Torso breathing / subtle posture adjustments
    if (groupRef.current) {
      if (verdictReaction === 'victory') {
        groupRef.current.position.y = position[1] + Math.sin(time * 6) * 0.05 + 0.1;
      } else if (verdictReaction === 'disappointment') {
        groupRef.current.position.y = THREE.MathUtils.lerp(
          groupRef.current.position.y,
          position[1] - 0.1,
          delta * 3
        );
      } else {
        groupRef.current.position.y =
          position[1] + Math.sin(time * 1.5 + (isPlayer ? 0 : 1.1)) * 0.014;
      }
    }

    // 2. Head movements & subtle idle gaze
    if (headRef.current) {
      if (isObjecting) {
        headRef.current.rotation.y = THREE.MathUtils.lerp(
          headRef.current.rotation.y,
          isPlayer ? -0.4 : 0.4,
          delta * 8
        );
        headRef.current.rotation.x = THREE.MathUtils.lerp(
          headRef.current.rotation.x,
          -0.15,
          delta * 8
        );
      } else if (isSpeaking) {
        headRef.current.rotation.x = THREE.MathUtils.lerp(
          headRef.current.rotation.x,
          Math.sin(time * 4) * 0.1 + 0.05,
          delta * 5
        );
        headRef.current.rotation.y = THREE.MathUtils.lerp(
          headRef.current.rotation.y,
          Math.sin(time * 2) * 0.15,
          delta * 4
        );
      } else if (verdictReaction === 'disappointment') {
        headRef.current.rotation.x = THREE.MathUtils.lerp(
          headRef.current.rotation.x,
          0.4,
          delta * 3
        );
      } else {
        const idleYaw = Math.sin(time * 0.7 + (isPlayer ? 0 : 2.1)) * 0.05;
        const idlePitch = Math.sin(time * 0.9) * 0.025;
        headRef.current.rotation.x = THREE.MathUtils.lerp(
          headRef.current.rotation.x,
          idlePitch,
          delta * 2
        );
        headRef.current.rotation.y = THREE.MathUtils.lerp(
          headRef.current.rotation.y,
          idleYaw,
          delta * 2
        );
      }
    }

    // Natural blinking (default eyes)
    const blinkCycle = (time + (isPlayer ? 0 : 1.7)) % 4.2;
    const isBlinking = blinkCycle > 4.02;
    const lidScaleY = isBlinking ? 1.0 : 0.05;
    if (leftLidRef.current && rightLidRef.current) {
      leftLidRef.current.scale.y = lidScaleY;
      rightLidRef.current.scale.y = lidScaleY;
    }

    // 3. Right Arm Animations
    if (rightArmRef.current) {
      if (isObjecting) {
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(
          rightArmRef.current.rotation.x,
          -1.5,
          delta * 10
        );
        rightArmRef.current.rotation.z = THREE.MathUtils.lerp(
          rightArmRef.current.rotation.z,
          -0.3,
          delta * 10
        );
      } else if (isSpeaking) {
        const gestureAngle = -0.6 + Math.sin(time * 3) * 0.35;
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(
          rightArmRef.current.rotation.x,
          gestureAngle,
          delta * 4
        );
        rightArmRef.current.rotation.z = THREE.MathUtils.lerp(
          rightArmRef.current.rotation.z,
          -0.35 + Math.cos(time * 2.5) * 0.15,
          delta * 4
        );
      } else if (verdictReaction === 'victory') {
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(
          rightArmRef.current.rotation.x,
          -2.4,
          delta * 6
        );
        rightArmRef.current.rotation.z = THREE.MathUtils.lerp(
          rightArmRef.current.rotation.z,
          -0.5,
          delta * 6
        );
      } else if (verdictReaction === 'disappointment') {
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(
          rightArmRef.current.rotation.x,
          0.1,
          delta * 3
        );
        rightArmRef.current.rotation.z = THREE.MathUtils.lerp(
          rightArmRef.current.rotation.z,
          0,
          delta * 3
        );
      } else {
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(
          rightArmRef.current.rotation.x,
          -0.2,
          delta * 3
        );
        rightArmRef.current.rotation.z = THREE.MathUtils.lerp(
          rightArmRef.current.rotation.z,
          -0.15,
          delta * 3
        );
      }
    }

    // 4. Left Arm Animations
    if (leftArmRef.current) {
      if (verdictReaction === 'victory') {
        leftArmRef.current.rotation.x = THREE.MathUtils.lerp(
          leftArmRef.current.rotation.x,
          -2.4,
          delta * 6
        );
        leftArmRef.current.rotation.z = THREE.MathUtils.lerp(
          leftArmRef.current.rotation.z,
          0.5,
          delta * 6
        );
      } else {
        leftArmRef.current.rotation.x = THREE.MathUtils.lerp(
          leftArmRef.current.rotation.x,
          -0.2,
          delta * 3
        );
        leftArmRef.current.rotation.z = THREE.MathUtils.lerp(
          leftArmRef.current.rotation.z,
          0.15,
          delta * 3
        );
      }
    }
  });

  return (
    <group ref={groupRef} position={position} rotation={rotation}>
      {/* --- FORMAL BLACK FOOTWEAR --- */}
      <mesh position={[-0.22, 0.06, 0.06]} castShadow>
        <boxGeometry args={[0.17, 0.11, 0.34]} />
        <meshStandardMaterial color="#111216" roughness={0.35} metalness={0.2} />
      </mesh>
      <mesh position={[0.22, 0.06, 0.06]} castShadow>
        <boxGeometry args={[0.17, 0.11, 0.34]} />
        <meshStandardMaterial color="#111216" roughness={0.35} metalness={0.2} />
      </mesh>

      {/* --- LEGS / TROUSERS --- */}
      <mesh position={[-0.22, 0.62, 0]} castShadow>
        <cylinderGeometry args={[0.13, 0.145, 1.12, 14]} />
        <meshStandardMaterial color={effectiveSuitColor} roughness={0.72} />
      </mesh>
      <mesh position={[0.22, 0.62, 0]} castShadow>
        <cylinderGeometry args={[0.13, 0.145, 1.12, 14]} />
        <meshStandardMaterial color={effectiveSuitColor} roughness={0.72} />
      </mesh>

      {/* --- ADVOCATE COAT & TORSO --- */}
      <mesh position={[0, 1.6, 0]} castShadow>
        <boxGeometry args={[0.85, 0.95, 0.45]} />
        <meshStandardMaterial color={effectiveSuitColor} roughness={0.62} />
      </mesh>

      {/* Crisp White Dress Shirt */}
      <mesh position={[0, 1.78, 0.22]}>
        <boxGeometry args={[0.29, 0.38, 0.05]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.38} />
      </mesh>

      {/* White Shirt Collar */}
      <mesh position={[0, 2.02, 0.05]}>
        <cylinderGeometry args={[0.15, 0.16, 0.1, 14]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.35} />
      </mesh>

      {/* Traditional White Indian Advocate Neckband (Always White) */}
      <group position={[0, 1.88, 0.255]}>
        <mesh position={[-0.042, -0.06, 0]} rotation={[0, 0, -0.06]}>
          <boxGeometry args={[0.068, 0.22, 0.016]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.3} />
        </mesh>
        <mesh position={[0.042, -0.06, 0]} rotation={[0, 0, 0.06]}>
          <boxGeometry args={[0.068, 0.22, 0.016]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.3} />
        </mesh>
        {/* Neckband Knot */}
        <mesh position={[0, 0.06, 0.005]}>
          <boxGeometry args={[0.08, 0.045, 0.02]} />
          <meshStandardMaterial color="#F7F7F7" roughness={0.35} />
        </mesh>
      </group>

      {/* Subtle Tie Accent behind Neckband if needed */}
      <mesh position={[0, 1.56, 0.242]}>
        <boxGeometry args={[0.08, 0.22, 0.01]} />
        <meshStandardMaterial color={tieColor} roughness={0.35} />
      </mesh>

      {/* Tailored Coat Lapels */}
      <mesh position={[-0.19, 1.72, 0.23]} rotation={[0, 0, -0.18]}>
        <boxGeometry args={[0.09, 0.54, 0.045]} />
        <meshStandardMaterial color={effectiveSuitColor} roughness={0.55} />
      </mesh>
      <mesh position={[0.19, 1.72, 0.23]} rotation={[0, 0, 0.18]}>
        <boxGeometry args={[0.09, 0.54, 0.045]} />
        <meshStandardMaterial color={effectiveSuitColor} roughness={0.55} />
      </mesh>

      {/* Neck */}
      <mesh position={[0, 2.08, 0.02]}>
        <cylinderGeometry args={[0.11, 0.125, 0.18, 14]} />
        <meshStandardMaterial color={effectiveSkinTone} roughness={0.62} />
      </mesh>

      {/* --- SCULPTED 3D HEAD, UV FACE & HAIR --- */}
      <group
        ref={headRef}
        position={[0, 2.33, 0.02]}
        scale={[headScaleX, headScaleY, 1.0]}
      >
        {/* Sculpted Head Mesh with Frontal UV Mapping */}
        <mesh geometry={headGeo} castShadow receiveShadow>
          <meshStandardMaterial
            key={hasCustomFace ? 'custom-face' : 'default-face'}
            map={hasCustomFace ? faceTexture : null}
            color={hasCustomFace ? '#FFFFFF' : effectiveSkinTone}
            roughness={0.58}
            metalness={0.03}
          />
        </mesh>

        {/* Subtle 3D Ears */}
        <mesh position={[-0.275, -0.02, 0.0]} scale={[0.45, 0.9, 0.55]}>
          <sphereGeometry args={[0.075, 10, 10]} />
          <meshStandardMaterial color={effectiveSkinTone} roughness={0.65} />
        </mesh>
        <mesh position={[0.275, -0.02, 0.0]} scale={[0.45, 0.9, 0.55]}>
          <sphereGeometry args={[0.075, 10, 10]} />
          <meshStandardMaterial color={effectiveSkinTone} roughness={0.65} />
        </mesh>

        {/* Styled Hair Cap */}
        <mesh position={[0, 0.13, -0.05]} scale={[1.02, 0.92, 1.04]}>
          <sphereGeometry args={[0.295, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
          <meshStandardMaterial color={effectiveHairColor} roughness={0.82} />
        </mesh>

        {/* Default Eyes & Blinking Eyelids (shown when no custom UV face texture is applied) */}
        {!hasCustomFace && (
          <>
            <mesh position={[-0.095, 0.035, 0.258]}>
              <sphereGeometry args={[0.024, 10, 10]} />
              <meshStandardMaterial color="#1A1A1A" roughness={0.25} />
            </mesh>
            <mesh position={[0.095, 0.035, 0.258]}>
              <sphereGeometry args={[0.024, 10, 10]} />
              <meshStandardMaterial color="#1A1A1A" roughness={0.25} />
            </mesh>
            <mesh ref={leftLidRef} position={[-0.095, 0.042, 0.268]}>
              <boxGeometry args={[0.055, 0.045, 0.012]} />
              <meshStandardMaterial color={effectiveSkinTone} roughness={0.6} />
            </mesh>
            <mesh ref={rightLidRef} position={[0.095, 0.042, 0.268]}>
              <boxGeometry args={[0.055, 0.045, 0.012]} />
              <meshStandardMaterial color={effectiveSkinTone} roughness={0.6} />
            </mesh>
            {/* Eyebrows */}
            <mesh position={[-0.095, 0.085, 0.255]} rotation={[0, 0, 0.06]}>
              <boxGeometry args={[0.07, 0.015, 0.015]} />
              <meshStandardMaterial color={effectiveHairColor} roughness={0.8} />
            </mesh>
            <mesh position={[0.095, 0.085, 0.255]} rotation={[0, 0, -0.06]}>
              <boxGeometry args={[0.07, 0.015, 0.015]} />
              <meshStandardMaterial color={effectiveHairColor} roughness={0.8} />
            </mesh>
          </>
        )}
      </group>

      {/* --- RIGHT ARM --- */}
      <group ref={rightArmRef} position={[0.48, 1.95, 0]}>
        <mesh position={[0.05, -0.3, 0]} castShadow>
          <cylinderGeometry args={[0.12, 0.14, 0.55, 12]} />
          <meshStandardMaterial color={effectiveSuitColor} roughness={0.62} />
        </mesh>
        <mesh position={[0.08, -0.7, 0.1]} rotation={[0.3, 0, 0]}>
          <cylinderGeometry args={[0.1, 0.12, 0.5, 12]} />
          <meshStandardMaterial color={effectiveSuitColor} roughness={0.62} />
        </mesh>
        {/* White Shirt Cuff */}
        <mesh position={[0.08, -0.92, 0.2]} rotation={[0.3, 0, 0]}>
          <cylinderGeometry args={[0.088, 0.092, 0.05, 12]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.4} />
        </mesh>
        <mesh position={[0.08, -0.98, 0.25]}>
          <sphereGeometry args={[0.08, 12, 12]} />
          <meshStandardMaterial color={effectiveSkinTone} roughness={0.6} />
        </mesh>
      </group>

      {/* --- LEFT ARM --- */}
      <group ref={leftArmRef} position={[-0.48, 1.95, 0]}>
        <mesh position={[-0.05, -0.3, 0]} castShadow>
          <cylinderGeometry args={[0.12, 0.14, 0.55, 12]} />
          <meshStandardMaterial color={effectiveSuitColor} roughness={0.62} />
        </mesh>
        <mesh position={[-0.08, -0.7, 0.1]} rotation={[0.3, 0, 0]}>
          <cylinderGeometry args={[0.1, 0.12, 0.5, 12]} />
          <meshStandardMaterial color={effectiveSuitColor} roughness={0.62} />
        </mesh>
        <mesh position={[-0.08, -0.92, 0.2]} rotation={[0.3, 0, 0]}>
          <cylinderGeometry args={[0.088, 0.092, 0.05, 12]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.4} />
        </mesh>
        <mesh position={[-0.08, -0.98, 0.25]}>
          <sphereGeometry args={[0.08, 12, 12]} />
          <meshStandardMaterial color={effectiveSkinTone} roughness={0.6} />
        </mesh>
      </group>
    </group>
  );
};

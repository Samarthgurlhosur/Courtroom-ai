import React, { useMemo, useState, useEffect } from 'react';
import * as THREE from 'three';

interface CourtBuildingModelProps {
  doorOpenProgress: number;
  isHovered: boolean;
  isInteractive: boolean;
  onHoverChange: (hovered: boolean) => void;
  onEnterClick: () => void;
}

export const CourtBuildingModel: React.FC<CourtBuildingModelProps> = ({
  doorOpenProgress,
  isHovered,
  isInteractive,
  onHoverChange,
  onEnterClick,
}) => {
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    document.body.style.cursor = hovered && isInteractive ? 'pointer' : 'auto';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered, isInteractive]);

  const sandstoneMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#D8C7AE',
        roughness: 0.78,
        metalness: 0.05,
      }),
    []
  );

  const trimMarbleMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#EDE3D2',
        roughness: 0.55,
        metalness: 0.08,
      }),
    []
  );

  const darkStoneMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#3A322C',
        roughness: 0.72,
        metalness: 0.1,
      }),
    []
  );

  const domeCopperMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#9B7B46',
        roughness: 0.35,
        metalness: 0.65,
      }),
    []
  );

  const goldAccentMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#E5A93C',
        roughness: 0.28,
        metalness: 0.85,
        emissive: new THREE.Color('#E5A93C'),
        emissiveIntensity: isHovered ? 0.35 : 0.08,
      }),
    [isHovered]
  );

  const doorWoodMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#3E2214',
        roughness: 0.45,
        metalness: 0.15,
      }),
    []
  );

  const warmWindowMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#FFCF7A',
        emissive: new THREE.Color('#FFAA3B'),
        emissiveIntensity: isHovered ? 1.15 : 0.75,
        roughness: 0.2,
      }),
    [isHovered]
  );

  useEffect(() => {
    return () => {
      sandstoneMat.dispose();
      trimMarbleMat.dispose();
      darkStoneMat.dispose();
      domeCopperMat.dispose();
      goldAccentMat.dispose();
      doorWoodMat.dispose();
      warmWindowMat.dispose();
    };
  }, [
    sandstoneMat,
    trimMarbleMat,
    darkStoneMat,
    domeCopperMat,
    goldAccentMat,
    doorWoodMat,
    warmWindowMat,
  ]);

  const handlePointerOver = (e: any) => {
    e.stopPropagation();
    if (!isInteractive) return;
    setHovered(true);
    onHoverChange(true);
  };

  const handlePointerOut = () => {
    setHovered(false);
    onHoverChange(false);
  };

  const handleClick = (e: any) => {
    e.stopPropagation();
    if (!isInteractive) return;
    onEnterClick();
  };

  // Door swing angle (0 -> ~98 degrees inward)
  const doorAngle = doorOpenProgress * (Math.PI * 0.54);

  return (
    <group
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
    >
      {/* 1. GRAND PLINTH & WIDE ENTRANCE STAIRS */}
      <mesh position={[0, 0.35, 0]} receiveShadow castShadow material={darkStoneMat}>
        <boxGeometry args={[26, 0.7, 13]} />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map((step) => (
        <mesh
          key={step}
          position={[0, 0.06 + step * 0.11, 7.6 - step * 0.38]}
          receiveShadow
          castShadow
          material={trimMarbleMat}
        >
          <boxGeometry args={[9.2 - step * 0.18, 0.12, 0.45]} />
        </mesh>
      ))}

      {/* 2. SYMMETRICAL MAIN BUILDING BODY */}
      {/* Central Hall */}
      <mesh position={[0, 4.1, -0.5]} castShadow receiveShadow material={sandstoneMat}>
        <boxGeometry args={[10.5, 6.8, 9.5]} />
      </mesh>

      {/* Left Wing */}
      <mesh position={[-9.2, 3.4, -1.2]} castShadow receiveShadow material={sandstoneMat}>
        <boxGeometry args={[8.0, 5.4, 7.8]} />
      </mesh>

      {/* Right Wing */}
      <mesh position={[9.2, 3.4, -1.2]} castShadow receiveShadow material={sandstoneMat}>
        <boxGeometry args={[8.0, 5.4, 7.8]} />
      </mesh>

      {/* Wing Cornices & Balustrades */}
      {[-9.2, 9.2].map((wx, idx) => (
        <group key={idx} position={[wx, 6.25, -1.2]}>
          <mesh material={trimMarbleMat} castShadow>
            <boxGeometry args={[8.4, 0.35, 8.2]} />
          </mesh>
          <mesh position={[0, 0.4, 3.9]} material={trimMarbleMat}>
            <boxGeometry args={[8.2, 0.45, 0.25]} />
          </mesh>
        </group>
      ))}

      {/* 3. GRAND FRONT PORTICO & ARCHITECTURAL COLUMNS */}
      {/* Portico Roof Slab */}
      <mesh position={[0, 7.05, 5.1]} castShadow material={trimMarbleMat}>
        <boxGeometry args={[10.2, 0.45, 2.8]} />
      </mesh>

      {/* Triangular Pediment (true 3-sided architectural gable) */}
      <mesh
        position={[0, 8.16, 5.1]}
        rotation={[-Math.PI * 0.5, 0, 0]}
        scale={[1, 1, 0.3]}
        material={trimMarbleMat}
        castShadow
      >
        <cylinderGeometry args={[5.9, 5.9, 2.75, 3]} />
      </mesh>
      {/* Pediment Gold Trim */}
      <mesh position={[0, 7.35, 6.45]} material={goldAccentMat}>
        <boxGeometry args={[9.6, 0.08, 0.08]} />
      </mesh>

      {/* 6 Classical Fluted-Look Columns */}
      {[-4.2, -2.6, -1.1, 1.1, 2.6, 4.2].map((cx, i) => (
        <group key={i} position={[cx, 3.75, 5.7]}>
          {/* Base */}
          <mesh position={[0, -2.95, 0]} material={trimMarbleMat} castShadow>
            <boxGeometry args={[0.7, 0.35, 0.7]} />
          </mesh>
          {/* Shaft */}
          <mesh material={trimMarbleMat} castShadow receiveShadow>
            <cylinderGeometry args={[0.24, 0.29, 5.7, 16]} />
          </mesh>
          {/* Capital */}
          <mesh position={[0, 2.95, 0]} material={goldAccentMat} castShadow>
            <boxGeometry args={[0.68, 0.28, 0.68]} />
          </mesh>
        </group>
      ))}

      {/* 4. CENTRAL JUDICIAL DOME & FINIAL */}
      <group position={[0, 7.5, -0.5]}>
        {/* Drum Base */}
        <mesh position={[0, 0.8, 0]} material={trimMarbleMat} castShadow>
          <cylinderGeometry args={[3.2, 3.4, 1.6, 24]} />
        </mesh>
        {/* Dome */}
        <mesh position={[0, 1.7, 0]} material={domeCopperMat} castShadow>
          <sphereGeometry args={[3.05, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
        </mesh>
        {/* Gold Finial Spire */}
        <mesh position={[0, 5.1, 0]} material={goldAccentMat}>
          <cylinderGeometry args={[0.04, 0.14, 1.2, 12]} />
        </mesh>
        <mesh position={[0, 5.75, 0]} material={goldAccentMat}>
          <sphereGeometry args={[0.16, 12, 12]} />
        </mesh>
      </group>

      {/* 5. ARCHED WINDOWS WITH WARM INTERIOR LIGHTING */}
      {[-11.8, -9.2, -6.6, 6.6, 9.2, 11.8].map((wx, idx) => (
        <group key={idx} position={[wx, 3.6, 2.72]}>
          {/* Window Frame */}
          <mesh material={darkStoneMat}>
            <boxGeometry args={[1.35, 2.7, 0.14]} />
          </mesh>
          {/* Warm Glass */}
          <mesh position={[0, 0, 0.05]} material={warmWindowMat}>
            <boxGeometry args={[1.05, 2.4, 0.08]} />
          </mesh>
        </group>
      ))}

      {/* 6. GRAND ENTRANCE DOORWAY & ANIMATED DOUBLE DOORS */}
      {/* Doorway Recess / Interior Lobby Glow */}
      <mesh position={[0, 2.55, 4.27]}>
        <planeGeometry args={[3.1, 4.1]} />
        <meshBasicMaterial color="#FFB84D" />
      </mesh>
      <pointLight
        position={[0, 2.8, 3.9]}
        color="#FFBE6B"
        distance={10}
        intensity={1.5 + doorOpenProgress * 4.5 + (isHovered ? 1.2 : 0)}
      />

      {/* Door Frame */}
      <mesh position={[0, 4.75, 4.35]} material={goldAccentMat}>
        <boxGeometry args={[3.5, 0.25, 0.35]} />
      </mesh>
      <mesh position={[-1.65, 2.55, 4.35]} material={trimMarbleMat}>
        <boxGeometry args={[0.3, 4.2, 0.35]} />
      </mesh>
      <mesh position={[1.65, 2.55, 4.35]} material={trimMarbleMat}>
        <boxGeometry args={[0.3, 4.2, 0.35]} />
      </mesh>

      {/* Left Double Door (hinged at x = -1.48) */}
      <group position={[-1.48, 2.55, 4.32]} rotation={[0, -doorAngle, 0]}>
        <mesh position={[0.74, 0, 0]} castShadow material={doorWoodMat}>
          <boxGeometry args={[1.46, 4.05, 0.14]} />
        </mesh>
        {/* Brass Door Handle & Trim */}
        <mesh position={[1.28, -0.1, 0.09]} material={goldAccentMat}>
          <boxGeometry args={[0.07, 0.55, 0.06]} />
        </mesh>
      </group>

      {/* Right Double Door (hinged at x = +1.48) */}
      <group position={[1.48, 2.55, 4.32]} rotation={[0, doorAngle, 0]}>
        <mesh position={[-0.74, 0, 0]} castShadow material={doorWoodMat}>
          <boxGeometry args={[1.46, 4.05, 0.14]} />
        </mesh>
        {/* Brass Door Handle & Trim */}
        <mesh position={[-1.28, -0.1, 0.09]} material={goldAccentMat}>
          <boxGeometry args={[0.07, 0.55, 0.06]} />
        </mesh>
      </group>

      {/* Subtle Hover Highlight Halo around Entrance */}
      {isHovered && (
        <mesh position={[0, 2.6, 4.45]}>
          <ringGeometry args={[2.2, 2.35, 32]} />
          <meshBasicMaterial color="#FCD34D" transparent opacity={0.45} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
};

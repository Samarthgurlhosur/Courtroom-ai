import React, { useMemo, useEffect } from 'react';
import * as THREE from 'three';

export const CourtInteriorScene: React.FC = () => {
  const walnutMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#3A1F12',
        roughness: 0.42,
        metalness: 0.12,
      }),
    []
  );

  const floorWoodMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#2A1810',
        roughness: 0.35,
        metalness: 0.18,
      }),
    []
  );

  const wallPlasterMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#231D1A',
        roughness: 0.82,
      }),
    []
  );

  const brassMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#D9A83E',
        roughness: 0.28,
        metalness: 0.85,
      }),
    []
  );

  const crimsonCarpetMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#4F141C',
        roughness: 0.9,
      }),
    []
  );

  useEffect(() => {
    return () => {
      walnutMat.dispose();
      floorWoodMat.dispose();
      wallPlasterMat.dispose();
      brassMat.dispose();
      crimsonCarpetMat.dispose();
    };
  }, [walnutMat, floorWoodMat, wallPlasterMat, brassMat, crimsonCarpetMat]);

  return (
    <group position={[0, 0.7, -3.5]}>
      {/* Warm Interior Lighting */}
      <pointLight position={[0, 5.2, 0]} color="#FFD996" intensity={16} distance={20} />
      <pointLight position={[-4.5, 4.2, -1]} color="#FFBE6B" intensity={8} distance={14} />
      <pointLight position={[4.5, 4.2, -1]} color="#FFBE6B" intensity={8} distance={14} />

      {/* Polished Courtroom Floor */}
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={floorWoodMat}>
        <planeGeometry args={[16, 16]} />
      </mesh>

      {/* Central Crimson Judicial Aisle Runner */}
      <mesh position={[0, 0.01, 1.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={crimsonCarpetMat}>
        <planeGeometry args={[2.2, 9.5]} />
      </mesh>

      {/* Back & Side Walls */}
      <mesh position={[0, 3.6, -5.8]} material={wallPlasterMat} receiveShadow>
        <boxGeometry args={[16, 7.2, 0.3]} />
      </mesh>
      <mesh position={[-7.8, 3.6, 0]} material={wallPlasterMat} receiveShadow>
        <boxGeometry args={[0.3, 7.2, 16]} />
      </mesh>
      <mesh position={[7.8, 3.6, 0]} material={wallPlasterMat} receiveShadow>
        <boxGeometry args={[0.3, 7.2, 16]} />
      </mesh>

      {/* Wood Wainscoting Panels */}
      <mesh position={[0, 1.1, -5.6]} material={walnutMat}>
        <boxGeometry args={[15.5, 2.2, 0.1]} />
      </mesh>

      {/* ELEVATED JUDGE'S BENCH */}
      <group position={[0, 0, -4.2]}>
        {/* Raised Platform */}
        <mesh position={[0, 0.35, 0]} material={walnutMat} receiveShadow castShadow>
          <boxGeometry args={[6.4, 0.7, 2.6]} />
        </mesh>
        {/* Main Curved/Wide Desk */}
        <mesh position={[0, 1.25, 0.85]} material={walnutMat} castShadow receiveShadow>
          <boxGeometry args={[4.8, 1.25, 0.85]} />
        </mesh>
        {/* Brass Desk Trim */}
        <mesh position={[0, 1.88, 0.85]} material={brassMat}>
          <boxGeometry args={[4.86, 0.06, 0.9]} />
        </mesh>
        {/* Judge's High-Back Chair */}
        <mesh position={[0, 1.55, -0.35]} material={crimsonCarpetMat} castShadow>
          <boxGeometry args={[0.9, 1.7, 0.22]} />
        </mesh>
        {/* Backdrop Columns behind Judge */}
        {[-2.2, 2.2].map((cx, i) => (
          <mesh key={i} position={[cx, 3.2, -1.1]} material={walnutMat}>
            <cylinderGeometry args={[0.2, 0.22, 5.2, 12]} />
          </mesh>
        ))}
        {/* Golden Judicial Backdrop Plaque */}
        <mesh position={[0, 3.6, -1.25]} material={brassMat}>
          <boxGeometry args={[1.6, 1.6, 0.08]} />
        </mesh>
      </group>

      {/* WITNESS BOX (Left of Judge) */}
      <group position={[-3.9, 0, -2.5]}>
        <mesh position={[0, 0.25, 0]} material={walnutMat}>
          <boxGeometry args={[1.5, 0.5, 1.5]} />
        </mesh>
        <mesh position={[0, 0.85, 0.65]} material={walnutMat}>
          <boxGeometry args={[1.5, 0.85, 0.14]} />
        </mesh>
      </group>

      {/* COUNSEL TABLES (Plaintiff & Defense) */}
      {[-2.4, 2.4].map((tx, idx) => (
        <group key={idx} position={[tx, 0, -0.6]}>
          <mesh position={[0, 0.45, 0]} material={walnutMat} castShadow>
            <boxGeometry args={[2.5, 0.9, 1.1]} />
          </mesh>
          <mesh position={[0, 0.91, 0]} material={brassMat}>
            <boxGeometry args={[2.54, 0.04, 1.14]} />
          </mesh>
        </group>
      ))}

      {/* BARRIER RAIL */}
      <mesh position={[0, 0.55, 1.1]} material={walnutMat}>
        <boxGeometry args={[10.5, 0.14, 0.16]} />
      </mesh>
      {[-5, -2.5, -1.1, 1.1, 2.5, 5].map((px, i) => (
        <mesh key={i} position={[px, 0.28, 1.1]} material={walnutMat}>
          <boxGeometry args={[0.14, 0.56, 0.16]} />
        </mesh>
      ))}

      {/* COURTROOM SPECTATOR SEATING (Wooden Benches) */}
      {[2.3, 3.7, 5.1].map((bz, rIdx) => (
        <group key={rIdx} position={[0, 0, bz]}>
          {[-3.0, 3.0].map((bx, sIdx) => (
            <group key={sIdx} position={[bx, 0, 0]}>
              <mesh position={[0, 0.35, 0]} material={walnutMat}>
                <boxGeometry args={[3.4, 0.12, 0.65]} />
              </mesh>
              <mesh position={[0, 0.65, 0.28]} material={walnutMat}>
                <boxGeometry args={[3.4, 0.55, 0.1]} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
    </group>
  );
};

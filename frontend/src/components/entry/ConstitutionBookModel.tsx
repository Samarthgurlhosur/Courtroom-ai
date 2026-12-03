import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';

export interface BookAnimValues {
  openProgress: number;
  flipProgress: number;
  authFlipProgress: number;
  highlightIntensity: number;
  sweepProgress: number;
}

export interface ConstitutionBookModelProps {
  animValuesRef: React.MutableRefObject<BookAnimValues>;
  reducedMotion?: boolean;
  /** Subtle mouse parallax tilt */
  tilt?: { x: number; y: number };
  /** True when book is closed and waiting for user click to open */
  isClosed?: boolean;
  /** Click handler on the closed book cover */
  onBookClick?: () => void;
  /** Whether the interactive HTML page surfaces should be visible on the open book */
  showPageContent?: boolean;
  /** Content rendered directly onto the left physical 3D page */
  leftPageContent?: React.ReactNode;
  /** Content rendered directly onto the right physical 3D page */
  rightPageContent?: React.ReactNode;
  /** True while the Login <-> Register page turn animation is in flight */
  isTurningAuthPage?: boolean;
}

function createLeatherCoverTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1400;
  const ctx = canvas.getContext('2d')!;

  // Rich deep maroon-red leather gradient (#641B2B centerpiece with darker edges)
  const bg = ctx.createLinearGradient(0, 0, 1024, 1400);
  bg.addColorStop(0, '#4E1320');
  bg.addColorStop(0.5, '#641B2B');
  bg.addColorStop(1, '#3D0E18');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 1400);

  // Subtle leather pebble grain
  for (let i = 0; i < 26000; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1400;
    const alpha = Math.random() * 0.065;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha * 1.6})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Outer double gold embossed border
  ctx.strokeStyle = '#D9B44A';
  ctx.lineWidth = 11;
  ctx.strokeRect(52, 52, 920, 1296);

  ctx.strokeStyle = '#9E7B23';
  ctx.lineWidth = 3;
  ctx.strokeRect(74, 74, 876, 1252);

  // Corner ornamental filigree
  const corners = [
    [74, 74, 1, 1],
    [950, 74, -1, 1],
    [74, 1326, 1, -1],
    [950, 1326, -1, -1],
  ];
  ctx.strokeStyle = '#E5C158';
  ctx.lineWidth = 4;
  corners.forEach(([cx, cy, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * 64);
    ctx.lineTo(cx + dx * 64, cy + dy * 64);
    ctx.lineTo(cx + dx * 64, cy);
    ctx.stroke();
  });

  // Top gold embossed title
  ctx.fillStyle = '#E8C563';
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('THE CONSTITUTION', 512, 315);
  ctx.font = 'bold 78px Georgia, serif';
  ctx.fillText('OF INDIA', 512, 412);

  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(240, 468);
  ctx.lineTo(784, 468);
  ctx.stroke();

  // Detailed Gold Ashoka Chakra (24-spoke Dharma Chakra) + Pedestal Emblem
  ctx.save();
  ctx.translate(512, 685);
  ctx.strokeStyle = '#E8C563';
  ctx.fillStyle = '#E8C563';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 118, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 102, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fill();

  for (let s = 0; s < 24; s++) {
    const a = (s / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 22, Math.sin(a) * 22);
    ctx.lineTo(Math.cos(a) * 102, Math.sin(a) * 102);
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  // Abacus pedestal line below emblem
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-140, 152);
  ctx.lineTo(140, 152);
  ctx.moveTo(-105, 168);
  ctx.lineTo(105, 168);
  ctx.stroke();
  ctx.restore();

  // Bottom gold motto
  ctx.fillStyle = '#D1AC50';
  ctx.font = 'italic 30px Georgia, serif';
  ctx.fillText('SATYAMEVA JAYATE', 512, 985);
  ctx.font = 'italic 26px Georgia, serif';
  ctx.fillText('JUSTICE • LIBERTY • EQUALITY • FRATERNITY', 512, 1065);

  ctx.fillStyle = '#9C7B2F';
  ctx.font = 'bold 23px Georgia, serif';
  ctx.fillText('NYAYA AI DIGITAL EDITION', 512, 1215);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createPaperEdgeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#E7DAC1';
  ctx.fillRect(0, 0, 256, 512);
  for (let y = 0; y < 512; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(130, 100, 60, 0.22)' : 'rgba(255, 250, 240, 0.35)';
    ctx.fillRect(0, y, 256, 1.5);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createParchmentPageTexture(side: 'left' | 'right'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 700;
  const ctx = canvas.getContext('2d')!;

  const grad =
    side === 'left'
      ? ctx.createLinearGradient(0, 0, 512, 0)
      : ctx.createLinearGradient(512, 0, 0, 0);
  grad.addColorStop(0, '#F5ECD8');
  grad.addColorStop(0.85, '#EFE2C6');
  grad.addColorStop(1, '#CBB792'); // Gutter shadow near spine
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 700);

  // Subtle border rule
  ctx.strokeStyle = 'rgba(166, 124, 46, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(26, 26, 460, 648);

  // Faint decorative text lines for 3D page-flip visibility
  ctx.fillStyle = 'rgba(42, 34, 24, 0.16)';
  for (let y = 90; y < 610; y += 22) {
    const w = 320 + ((y * 37) % 90);
    ctx.fillRect(54, y, w, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const ConstitutionBookModel: React.FC<ConstitutionBookModelProps> = ({
  animValuesRef,
  reducedMotion = false,
  tilt = { x: 0, y: 0 },
  isClosed = false,
  onBookClick,
  showPageContent = false,
  leftPageContent,
  rightPageContent,
  isTurningAuthPage = false,
}) => {
  const rootRef = useRef<THREE.Group>(null);
  const frontWingRef = useRef<THREE.Group>(null);
  const backWingRef = useRef<THREE.Group>(null);
  const leftPageMeshRef = useRef<THREE.Mesh>(null);
  const leftWindGroupRef = useRef<THREE.Group>(null);
  const rightWindGroupRef = useRef<THREE.Group>(null);
  const rightTurnRef = useRef<THREE.Group>(null);
  const leftTurnRef = useRef<THREE.Group>(null);
  const authTurnRef = useRef<THREE.Group>(null);
  const sweepLightRef = useRef<THREE.PointLight>(null);

  const coverTexture = useMemo(() => createLeatherCoverTexture(), []);
  const edgeTexture = useMemo(() => createPaperEdgeTexture(), []);
  const leftPageTexture = useMemo(() => createParchmentPageTexture('left'), []);
  const rightPageTexture = useMemo(() => createParchmentPageTexture('right'), []);

  // Book physical dimensions
  const pageW = 2.4;
  const pageH = 3.35;
  const coverW = 2.52;
  const coverH = 3.5;
  const coverThick = 0.06;
  const blockThick = 0.24;

  // Build flexible subdivided page geometries (x=0 pinned at spine, x=pageW free outer edge)
  const windGeos = useMemo(() => {
    const makeSheet = () => {
      const geo = new THREE.PlaneGeometry(pageW, pageH, 16, 12);
      geo.translate(pageW * 0.5, 0, 0);
      const base = new Float32Array(geo.attributes.position.array);
      return { geo, base };
    };
    return {
      left1: makeSheet(),
      left2: makeSheet(),
      right1: makeSheet(),
      right2: makeSheet(),
      authTurn: makeSheet(),
    };
  }, [pageW, pageH]);

  useEffect(() => {
    return () => {
      coverTexture.dispose();
      edgeTexture.dispose();
      leftPageTexture.dispose();
      rightPageTexture.dispose();
      windGeos.left1.geo.dispose();
      windGeos.left2.geo.dispose();
      windGeos.right1.geo.dispose();
      windGeos.right2.geo.dispose();
      windGeos.authTurn.geo.dispose();
    };
  }, [coverTexture, edgeTexture, leftPageTexture, rightPageTexture, windGeos]);

  const leftPageMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: leftPageTexture,
        roughness: 0.86,
        metalness: 0.02,
        side: THREE.DoubleSide,
        emissive: new THREE.Color('#E5A93C'),
        emissiveIntensity: 0,
      }),
    [leftPageTexture]
  );

  const rightPageMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: rightPageTexture,
        roughness: 0.86,
        metalness: 0.02,
        side: THREE.DoubleSide,
        emissive: new THREE.Color('#E5A93C'),
        emissiveIntensity: 0,
      }),
    [rightPageTexture]
  );

  useFrame(({ clock }) => {
    const {
      openProgress,
      flipProgress,
      authFlipProgress,
      highlightIntensity,
      sweepProgress,
    } = animValuesRef.current;

    if (rootRef.current) {
      rootRef.current.position.x = -(coverW * 0.5) * (1 - openProgress);
      rootRef.current.rotation.x = THREE.MathUtils.lerp(
        rootRef.current.rotation.x,
        -0.1 + tilt.y * 0.05,
        0.08
      );
      rootRef.current.rotation.y = THREE.MathUtils.lerp(
        rootRef.current.rotation.y,
        tilt.x * 0.06,
        0.08
      );
    }

    if (frontWingRef.current) {
      frontWingRef.current.rotation.y = -openProgress * (Math.PI * 0.94);
    }
    if (backWingRef.current) {
      backWingRef.current.rotation.y = -openProgress * (Math.PI * 0.03);
    }
    if (leftPageMeshRef.current) {
      leftPageMeshRef.current.visible = openProgress > 0.05;
    }

    // Wind-driven organic vertex deformation on independent upper paper sheets
    const showWind = openProgress > 0.65;
    if (leftWindGroupRef.current) leftWindGroupRef.current.visible = showWind;
    if (rightWindGroupRef.current) rightWindGroupRef.current.visible = showWind;

    if (showWind && !reducedMotion) {
      const t = clock.getElapsedTime();
      // Occasional gentle breeze gust every ~9s
      const breeze = 1 + Math.max(0, Math.sin(t * 0.45) * Math.sin(t * 0.21)) * 1.25;

      const deformSheet = (
        sheet: { geo: THREE.PlaneGeometry; base: Float32Array },
        phaseOffset: number,
        zDirection: number,
        ampScale: number
      ) => {
        const pos = sheet.geo.attributes.position as THREE.BufferAttribute;
        const arr = pos.array as Float32Array;
        const base = sheet.base;
        for (let i = 0; i < arr.length; i += 3) {
          const bx = base[i];
          const by = base[i + 1];
          const u = Math.max(0, Math.min(1, bx / pageW)); // 0 at spine -> 1 at outer edge
          const vNorm = Math.min(1, Math.abs(by) / (pageH * 0.5)); // 0 center -> 1 top/bottom corners

          // Natural spine curvature arch + outer corner flutter
          const spineArch = Math.sin(u * Math.PI) * 0.055;
          const cornerWeight = 0.35 + vNorm * 0.65;
          const wave1 = Math.sin(t * 1.45 + u * 2.8 + by * 0.9 + phaseOffset);
          const wave2 = Math.cos(t * 2.1 - u * 1.9 + phaseOffset * 1.3) * 0.35;
          const lift = Math.pow(u, 1.55) * cornerWeight * (0.045 * ampScale) * breeze * (wave1 + wave2 + 0.65);

          arr[i + 2] = base[i + 2] + zDirection * (spineArch + lift);
        }
        pos.needsUpdate = true;
      };

      // Left sheets sit on the flipped back of frontWing (-Z local faces camera)
      deformSheet(windGeos.left1, 0.0, -1, 1.0);
      deformSheet(windGeos.left2, 1.4, -1, 1.35);
      // Right sheets face +Z local
      deformSheet(windGeos.right1, 2.3, 1, 0.9);
      deformSheet(windGeos.right2, 3.7, 1, 1.25);
    }

    // In-book Login <-> Register curved turning page (full ~173 deg physical turn)
    if (authTurnRef.current) {
      const active = authFlipProgress > 0.005 && authFlipProgress < 0.995;
      authTurnRef.current.visible = active;
      if (active) {
        authTurnRef.current.rotation.y = -authFlipProgress * Math.PI * 0.96;
        const pos = windGeos.authTurn.geo.attributes.position as THREE.BufferAttribute;
        const arr = pos.array as Float32Array;
        const base = windGeos.authTurn.base;
        const bend = Math.sin(authFlipProgress * Math.PI) * 0.28;
        for (let i = 0; i < arr.length; i += 3) {
          const u = base[i] / pageW;
          arr[i + 2] = base[i + 2] + Math.sin(u * Math.PI) * bend;
        }
        pos.needsUpdate = true;
      }
    }

    const rightFlipNorm = Math.min(1, Math.max(0, flipProgress));
    const leftFlipNorm = Math.min(1, Math.max(0, flipProgress - 1));
    if (rightTurnRef.current) {
      rightTurnRef.current.visible = rightFlipNorm > 0.001 && rightFlipNorm < 0.999;
      rightTurnRef.current.rotation.y = -rightFlipNorm * Math.PI * 0.92;
    }
    if (leftTurnRef.current) {
      leftTurnRef.current.visible = leftFlipNorm > 0.001 && leftFlipNorm < 0.999;
      leftTurnRef.current.rotation.y = -leftFlipNorm * Math.PI * 0.92;
    }

    if (sweepLightRef.current) {
      sweepLightRef.current.position.x = -2.6 + sweepProgress * 5.2;
      sweepLightRef.current.intensity = Math.sin(sweepProgress * Math.PI) * 4.5;
    }
    leftPageMat.emissiveIntensity = highlightIntensity * 0.22;
    rightPageMat.emissiveIntensity = highlightIntensity * 0.22;
  });

  // Materials
  const coverBackMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#4D1422',
        roughness: 0.58,
        metalness: 0.14,
      }),
    []
  );

  const coverFrontMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: coverTexture,
        roughness: 0.52,
        metalness: 0.22,
      }),
    [coverTexture]
  );

  const goldTrimMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#D9B44A',
        roughness: 0.28,
        metalness: 0.85,
      }),
    []
  );

  const pageEdgeMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: edgeTexture,
        roughness: 0.85,
        metalness: 0.02,
      }),
    [edgeTexture]
  );

  useEffect(() => {
    return () => {
      coverBackMat.dispose();
      coverFrontMat.dispose();
      goldTrimMat.dispose();
      pageEdgeMat.dispose();
      leftPageMat.dispose();
      rightPageMat.dispose();
    };
  }, [coverBackMat, coverFrontMat, goldTrimMat, pageEdgeMat, leftPageMat, rightPageMat]);

  return (
    <group
      ref={rootRef}
      position={[-(coverW * 0.5), 0, 0]}
      onClick={(e) => {
        if (isClosed && onBookClick) {
          e.stopPropagation();
          document.body.style.cursor = 'auto';
          onBookClick();
        }
      }}
      onPointerOver={(e) => {
        if (isClosed) {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }
      }}
      onPointerOut={() => {
        if (isClosed) {
          document.body.style.cursor = 'auto';
        }
      }}
    >
      {/* Soft Cover Light Sweep */}
      <pointLight
        ref={sweepLightRef}
        position={[-2.6, 0.5, 2.2]}
        color="#FFE29A"
        distance={7}
        intensity={0}
      />

      {/* Central Spine */}
      <group position={[0, 0, -blockThick * 0.5]}>
        <mesh material={coverBackMat} castShadow receiveShadow>
          <boxGeometry args={[0.24, coverH, blockThick + coverThick * 1.4]} />
        </mesh>
        {/* Gold Spine Ribs */}
        {[-1.2, -0.45, 0.45, 1.2].map((yPos, i) => (
          <mesh key={i} position={[0, yPos, (blockThick + coverThick) * 0.5]} material={goldTrimMat}>
            <boxGeometry args={[0.25, 0.045, 0.04]} />
          </mesh>
        ))}
      </group>

      {/* FRONT COVER / LEFT WING (Swings open from 0 deg to -170 deg around spine at x=0) */}
      <group ref={frontWingRef}>
        {/* Outer Front Cover */}
        <mesh
          position={[coverW * 0.5, 0, coverThick * 0.5 + 0.02]}
          castShadow
          receiveShadow
          material={[
            goldTrimMat,
            goldTrimMat,
            goldTrimMat,
            goldTrimMat,
            coverFrontMat,
            coverBackMat,
          ]}
        >
          <boxGeometry args={[coverW, coverH, coverThick]} />
        </mesh>

        {/* Left Page Block (attached to inside of front cover, visible once opened) */}
        <mesh
          ref={leftPageMeshRef}
          visible={false}
          position={[pageW * 0.5 + 0.06, 0, -blockThick * 0.45]}
          castShadow
          receiveShadow
          material={[
            pageEdgeMat,
            pageEdgeMat,
            pageEdgeMat,
            pageEdgeMat,
            pageEdgeMat,
            leftPageMat,
          ]}
        >
          <boxGeometry args={[pageW, pageH, blockThick * 0.8]} />
        </mesh>

        {/* Independent Wind-Animated Upper Left Paper Layers */}
        <group ref={leftWindGroupRef} visible={false} position={[0.06, 0, -blockThick * 0.86]}>
          <mesh geometry={windGeos.left1.geo} material={leftPageMat} position={[0, 0, -0.015]} castShadow />
          <mesh geometry={windGeos.left2.geo} material={leftPageMat} position={[0, 0, -0.032]} castShadow />
        </group>

        {/* Left Physical Page Interactive Content (Constitution Articles) */}
        {showPageContent && leftPageContent && (
          <group
            position={[pageW * 0.5 + 0.06, 0, -blockThick * 0.86 - 0.045]}
            rotation={[0, Math.PI, 0]}
          >
            <Html
              transform
              distanceFactor={2.36}
              style={{
                width: '390px',
                height: '545px',
                pointerEvents: 'auto',
              }}
            >
              <div className="w-[390px] h-[545px] overflow-hidden bg-gradient-to-br from-[#F7EEDB] via-[#F2E4C8] to-[#E6D3AE]">
                {leftPageContent}
              </div>
            </Html>
          </group>
        )}
      </group>

      {/* BACK COVER / RIGHT WING */}
      <group ref={backWingRef}>
        {/* Back Outer Cover */}
        <mesh
          position={[coverW * 0.5, 0, -blockThick - coverThick * 0.5]}
          castShadow
          receiveShadow
          material={coverBackMat}
        >
          <boxGeometry args={[coverW, coverH, coverThick]} />
        </mesh>

        {/* Right Page Block */}
        <mesh
          position={[pageW * 0.5 + 0.06, 0, -blockThick * 0.5]}
          castShadow
          receiveShadow
          material={[
            pageEdgeMat,
            pageEdgeMat,
            pageEdgeMat,
            pageEdgeMat,
            rightPageMat,
            pageEdgeMat,
          ]}
        >
          <boxGeometry args={[pageW, pageH, blockThick]} />
        </mesh>

        {/* Independent Wind-Animated Upper Right Paper Layers */}
        <group ref={rightWindGroupRef} visible={false} position={[0.06, 0, 0.01]}>
          <mesh geometry={windGeos.right1.geo} material={rightPageMat} position={[0, 0, 0.014]} castShadow />
          <mesh geometry={windGeos.right2.geo} material={rightPageMat} position={[0, 0, 0.03]} castShadow />
        </group>

        {/* Right Physical Page Interactive Content (Login / Register directly on page) */}
        {showPageContent && rightPageContent && (
          <group position={[pageW * 0.5 + 0.06, 0, 0.055]}>
            <Html
              transform
              distanceFactor={2.36}
              style={{
                width: '390px',
                height: '545px',
                pointerEvents: 'auto',
              }}
            >
              <div
                className={`w-[390px] h-[545px] overflow-hidden bg-gradient-to-bl from-[#F8F0DF] via-[#F3E6CC] to-[#E8D6B3] transition-opacity duration-200 ${
                  isTurningAuthPage ? 'opacity-25' : 'opacity-100'
                }`}
              >
                {rightPageContent}
              </div>
            </Html>
          </group>
        )}
      </group>

      {/* IN-BOOK LOGIN <-> REGISTER CURVED PAGE TURN */}
      <group ref={authTurnRef} visible={false} position={[0.04, 0, 0.06]}>
        <mesh geometry={windGeos.authTurn.geo} material={rightPageMat} castShadow />
      </group>

      {/* ANIMATED TURNING PAGES (Stage 2 Transition) */}
      <group ref={rightTurnRef} visible={false} position={[0, 0, 0.05]}>
        <mesh position={[pageW * 0.5, 0, 0]} castShadow material={rightPageMat}>
          <boxGeometry args={[pageW, pageH, 0.012]} />
        </mesh>
      </group>
      <group ref={leftTurnRef} visible={false} position={[0, 0, 0.06]}>
        <mesh position={[pageW * 0.5, 0, 0]} castShadow material={leftPageMat}>
          <boxGeometry args={[pageW, pageH, 0.012]} />
        </mesh>
      </group>
    </group>
  );
};

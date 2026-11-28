import React from 'react';
import * as THREE from 'three';

export const CourtroomEnvironment: React.FC<{ citedExhibitId?: string | null }> = ({ citedExhibitId }) => {
  return (
    <group>
      {/* --- FLOOR & CARPET --- */}
      {/* Main Courtroom Warm Polished Walnut Floor */}
      <mesh position={[0, -0.05, 0]} receiveShadow>
        <boxGeometry args={[26, 0.1, 28]} />
        <meshStandardMaterial color="#402719" roughness={0.25} metalness={0.08} />
      </mesh>

      {/* Central Regal Burgundy Carpet Runner */}
      <mesh position={[0, 0.01, 1]} receiveShadow>
        <boxGeometry args={[4.2, 0.02, 22]} />
        <meshStandardMaterial color="#801c24" roughness={0.8} />
      </mesh>

      {/* --- BACK WALL & MOLDING --- */}
      <mesh position={[0, 6, -11]} receiveShadow>
        <boxGeometry args={[26, 12, 0.6]} />
        <meshStandardMaterial color="#5a3c29" roughness={0.5} />
      </mesh>

      {/* Grand Courtroom Seal / Scales of Justice Emblem on Back Wall */}
      <group position={[0, 7.5, -10.65]}>
        {/* Brass Disc Backing */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[1.5, 1.5, 0.08, 32]} />
          <meshStandardMaterial color="#d4a342" metalness={0.8} roughness={0.25} />
        </mesh>
        {/* Scales Balance Beam */}
        <mesh position={[0, 0.2, 0.06]}>
          <boxGeometry args={[1.8, 0.06, 0.04]} />
          <meshStandardMaterial color="#f7df8b" metalness={0.9} roughness={0.2} />
        </mesh>
        {/* Scales Center Pillar */}
        <mesh position={[0, -0.1, 0.06]}>
          <cylinderGeometry args={[0.05, 0.08, 0.9, 16]} />
          <meshStandardMaterial color="#f7df8b" metalness={0.9} roughness={0.2} />
        </mesh>
        {/* Left Pan */}
        <mesh position={[-0.8, -0.4, 0.06]} rotation={[0, 0, Math.PI]}>
          <coneGeometry args={[0.28, 0.1, 16]} />
          <meshStandardMaterial color="#e5a93c" metalness={0.9} roughness={0.2} />
        </mesh>
        {/* Right Pan */}
        <mesh position={[0.8, -0.4, 0.06]} rotation={[0, 0, Math.PI]}>
          <coneGeometry args={[0.28, 0.1, 16]} />
          <meshStandardMaterial color="#e5a93c" metalness={0.9} roughness={0.2} />
        </mesh>
      </group>

      {/* Side Walls */}
      <mesh position={[-13, 6, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <boxGeometry args={[28, 12, 0.6]} />
        <meshStandardMaterial color="#543724" roughness={0.55} />
      </mesh>

      <mesh position={[13, 6, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <boxGeometry args={[28, 12, 0.6]} />
        <meshStandardMaterial color="#543724" roughness={0.55} />
      </mesh>

      {/* --- GRAND ARCHED WINDOWS (Sunlight Streams) --- */}
      {[-4, 4].map((zPos, idx) => (
        <group key={idx} position={[-12.65, 6, zPos]}>
          <mesh>
            <boxGeometry args={[0.1, 5, 2.8]} />
            <meshStandardMaterial color="#ffffff" emissive="#ffeacc" emissiveIntensity={1.2} roughness={0.05} />
          </mesh>
          {/* Window Frame Panes */}
          <mesh position={[0.06, 0, 0]}>
            <boxGeometry args={[0.04, 5.1, 0.1]} />
            <meshStandardMaterial color="#4a2c1b" roughness={0.3} />
          </mesh>
          <mesh position={[0.06, 0, 0]}>
            <boxGeometry args={[0.04, 0.1, 2.9]} />
            <meshStandardMaterial color="#4a2c1b" roughness={0.3} />
          </mesh>
        </group>
      ))}

      {/* --- ELEVATED JUDGE'S BENCH & DAIS --- */}
      {/* Raised Platform / Tier 1 */}
      <mesh position={[0, 0.4, -8.5]} receiveShadow>
        <boxGeometry args={[11, 0.8, 4.5]} />
        <meshStandardMaterial color="#5e3a24" roughness={0.35} />
      </mesh>
      {/* Tier 2 Higher Dais */}
      <mesh position={[0, 0.9, -9.2]} receiveShadow>
        <boxGeometry args={[7.5, 0.4, 3]} />
        <meshStandardMaterial color="#50301d" roughness={0.3} />
      </mesh>

      {/* Central Heavy Walnut Judge's Bench Desk */}
      <group position={[0, 2.1, -8.5]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[6.5, 1.8, 1.6]} />
          <meshStandardMaterial color="#633e27" roughness={0.25} metalness={0.05} />
        </mesh>
        {/* Bench Top Trim */}
        <mesh position={[0, 0.95, 0]}>
          <boxGeometry args={[6.8, 0.1, 1.8]} />
          <meshStandardMaterial color="#784d33" roughness={0.2} metalness={0.1} />
        </mesh>
        {/* Gavel Sounding Block */}
        <mesh position={[0.8, 1.05, 0.2]}>
          <cylinderGeometry args={[0.22, 0.25, 0.08, 16]} />
          <meshStandardMaterial color="#20120b" roughness={0.2} />
        </mesh>
        {/* Legal Codex / Law Books Stack */}
        <group position={[-1.8, 1.15, 0.1]}>
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[0.6, 0.12, 0.8]} />
            <meshStandardMaterial color="#7f1d1d" roughness={0.5} />
          </mesh>
          <mesh position={[0.02, 0.12, 0]}>
            <boxGeometry args={[0.55, 0.1, 0.75]} />
            <meshStandardMaterial color="#1e3a8a" roughness={0.5} />
          </mesh>
        </group>
        {/* Brass Desk Microphone */}
        <mesh position={[0, 1.25, 0.4]}>
          <cylinderGeometry args={[0.02, 0.02, 0.35, 8]} />
          <meshStandardMaterial color="#d4a342" metalness={0.8} />
        </mesh>
        <mesh position={[0, 1.45, 0.4]}>
          <sphereGeometry args={[0.04, 12, 12]} />
          <meshStandardMaterial color="#333" metalness={0.9} />
        </mesh>
      </group>

      {/* High-back Judge's Leather Chair */}
      <group position={[0, 2.3, -9.9]}>
        {/* Backrest */}
        <mesh castShadow>
          <boxGeometry args={[1.4, 2.2, 0.3]} />
          <meshStandardMaterial color="#1c1c1c" roughness={0.7} />
        </mesh>
        {/* Seat */}
        <mesh position={[0, -0.8, 0.5]} castShadow>
          <boxGeometry args={[1.3, 0.3, 1.2]} />
          <meshStandardMaterial color="#1f1f1f" roughness={0.7} />
        </mesh>
      </group>

      {/* --- WITNESS STAND (Stage Right) --- */}
      <group position={[5.2, 0.8, -7.5]}>
        {/* Enclosure Box */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[2.2, 1.5, 2]} />
          <meshStandardMaterial color="#593621" roughness={0.35} />
        </mesh>
        {/* Witness Microphone */}
        <mesh position={[0, 1.0, 0.4]}>
          <cylinderGeometry args={[0.02, 0.02, 0.4, 8]} />
          <meshStandardMaterial color="#d4a342" metalness={0.8} />
        </mesh>
      </group>

      {/* --- CEREMONIAL FLAGS (Left & Right of Dais) --- */}
      {[-4.8, 4.8].map((xPos, idx) => (
        <group key={idx} position={[xPos, 1.5, -9.6]}>
          {/* Brass Flagpole Base */}
          <mesh>
            <cylinderGeometry args={[0.3, 0.4, 0.2, 16]} />
            <meshStandardMaterial color="#d4a342" metalness={0.8} roughness={0.2} />
          </mesh>
          {/* Tall Brass Pole */}
          <mesh position={[0, 3.2, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 6.2, 12]} />
            <meshStandardMaterial color="#f7df8b" metalness={0.9} roughness={0.2} />
          </mesh>
          {/* Flag Fabric Drape */}
          <mesh position={[idx === 0 ? -0.7 : 0.7, 5.0, 0]} rotation={[0, 0.1, 0]}>
            <boxGeometry args={[1.4, 2.4, 0.04]} />
            <meshStandardMaterial 
              color={idx === 0 ? "#1e3a8a" : "#7f1d1d"} 
              roughness={0.8} 
            />
          </mesh>
        </group>
      ))}

      {/* --- LAWYER TABLES & CHAIRS --- */}
      {/* 1. Left Desk: AI Opposing Lawyer Table (Burgundy Accents) */}
      <group position={[-5, 0.75, -1]}>
        {/* Desk Table */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[4.2, 1.4, 2]} />
          <meshStandardMaterial color="#5c3823" roughness={0.25} metalness={0.08} />
        </mesh>
        {/* Desk Pad */}
        <mesh position={[0, 0.72, 0]}>
          <boxGeometry args={[2.5, 0.02, 1.4]} />
          <meshStandardMaterial color="#801c24" roughness={0.7} />
        </mesh>
        {/* Briefcase & Case Files */}
        <mesh position={[-1.2, 0.85, 0.2]} castShadow>
          <boxGeometry args={[0.7, 0.25, 0.5]} />
          <meshStandardMaterial color="#2d1d15" roughness={0.3} metalness={0.4} />
        </mesh>
        <mesh position={[0.8, 0.76, 0.1]}>
          <boxGeometry args={[0.8, 0.06, 1.0]} />
          <meshStandardMaterial color="#fdfbf7" roughness={0.8} />
        </mesh>
        {/* Table Placard: OPPOSING COUNSEL */}
        <mesh position={[0, 0.8, 0.9]} rotation={[-0.2, 0, 0]}>
          <boxGeometry args={[1.6, 0.25, 0.05]} />
          <meshStandardMaterial color="#f59e0b" metalness={0.9} />
        </mesh>
      </group>

      {/* 2. Right Desk: Player Lawyer Table (Navy Accents) */}
      <group position={[5, 0.75, -1]}>
        {/* Desk Table */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[4.2, 1.4, 2]} />
          <meshStandardMaterial color="#5c3823" roughness={0.25} metalness={0.08} />
        </mesh>
        {/* Desk Pad */}
        <mesh position={[0, 0.72, 0]}>
          <boxGeometry args={[2.5, 0.02, 1.4]} />
          <meshStandardMaterial color="#1e40af" roughness={0.7} />
        </mesh>
        {/* Laptop / Evidence Tablet */}
        <group position={[0, 0.75, 0]}>
          {/* Base */}
          <mesh>
            <boxGeometry args={[0.8, 0.02, 0.6]} />
            <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.2} />
          </mesh>
          {/* Screen open */}
          <mesh position={[0, 0.3, -0.28]} rotation={[-0.3, 0, 0]}>
            <boxGeometry args={[0.8, 0.55, 0.02]} />
            <meshStandardMaterial color="#22c55e" emissive="#15803d" emissiveIntensity={0.6} />
          </mesh>
        </group>
        {/* Evidence Folders */}
        <mesh position={[1.2, 0.75, 0.2]}>
          <boxGeometry args={[0.7, 0.08, 0.9]} />
          <meshStandardMaterial color="#fffbeb" roughness={0.8} />
        </mesh>
        {/* Table Placard: YOUR COUNSEL */}
        <mesh position={[0, 0.8, 0.9]} rotation={[-0.2, 0, 0]}>
          <boxGeometry args={[1.6, 0.25, 0.05]} />
          <meshStandardMaterial color="#f59e0b" metalness={0.9} />
        </mesh>
      </group>

      {/* --- WALL-MOUNTED INTERACTIVE EXHIBIT SCREEN --- */}
      {/* Mounted on Right Wall visible to courtroom */}
      <group position={[12.65, 5.5, -4]} rotation={[0, -Math.PI / 2, 0]}>
        {/* Screen Frame */}
        <mesh>
          <boxGeometry args={[5.2, 3.2, 0.15]} />
          <meshStandardMaterial color="#111" metalness={0.8} roughness={0.2} />
        </mesh>
        {/* Active Display Panel */}
        <mesh position={[0, 0, 0.08]}>
          <boxGeometry args={[4.8, 2.8, 0.02]} />
          <meshStandardMaterial 
            color={citedExhibitId ? "#1e293b" : "#0f172a"} 
            emissive={citedExhibitId ? "#38bdf8" : "#1e40af"} 
            emissiveIntensity={citedExhibitId ? 0.45 : 0.2} 
            roughness={0.1}
          />
        </mesh>
      </group>

      {/* --- COURTROOM SPECTATOR RAILING & GALLERY --- */}
      {/* Wooden Dividing Railing with Brass Balusters */}
      <group position={[0, 0.6, 4]}>
        {/* Top Rail Bar */}
        <mesh position={[0, 0.6, 0]}>
          <boxGeometry args={[22, 0.12, 0.2]} />
          <meshStandardMaterial color="#664028" roughness={0.25} />
        </mesh>
        {/* Center Gate Gap */}
        {[-8, -5, -2, 2, 5, 8].map((xBaluster, bIdx) => (
          <mesh key={bIdx} position={[xBaluster, 0, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 1.2, 12]} />
            <meshStandardMaterial color="#f59e0b" metalness={0.9} roughness={0.2} />
          </mesh>
        ))}
      </group>

      {/* Gallery Spectator Benches */}
      {[6.5, 9.5].map((zBench, rowIdx) => (
        <group key={rowIdx} position={[0, 0.5, zBench]}>
          {/* Left Bench */}
          <mesh position={[-6, 0, 0]}>
            <boxGeometry args={[8, 0.1, 0.8]} />
            <meshStandardMaterial color="#543724" roughness={0.35} />
          </mesh>
          <mesh position={[-6, 0.5, 0.35]}>
            <boxGeometry args={[8, 0.9, 0.08]} />
            <meshStandardMaterial color="#543724" roughness={0.35} />
          </mesh>
          {/* Right Bench */}
          <mesh position={[6, 0, 0]}>
            <boxGeometry args={[8, 0.1, 0.8]} />
            <meshStandardMaterial color="#543724" roughness={0.35} />
          </mesh>
          <mesh position={[6, 0.5, 0.35]}>
            <boxGeometry args={[8, 0.9, 0.08]} />
            <meshStandardMaterial color="#543724" roughness={0.35} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

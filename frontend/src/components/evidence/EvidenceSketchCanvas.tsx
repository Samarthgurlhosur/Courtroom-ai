import React, { useRef, useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  PenTool, Eraser, RotateCcw, Check, X, 
  Palette, Sparkles, HelpCircle 
} from 'lucide-react';
import { soundEffects } from '../audio/SoundEffects';
import { CustomEvidenceCreateRequest } from '../../types';

interface EvidenceSketchCanvasProps {
  onSave: (evidence: CustomEvidenceCreateRequest) => void;
  onClose: () => void;
}

export const EvidenceSketchCanvas: React.FC<EvidenceSketchCanvasProps> = ({ onSave, onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState('#f59e0b'); // gold default
  const [isEraser, setIsEraser] = useState(false);
  const [lineWidth, setLineWidth] = useState(4);
  const [clueTitle, setClueTitle] = useState('');
  const [clueDescription, setClueDescription] = useState('');
  const [clueFact, setClueFact] = useState('');
  const [clueRole, setClueRole] = useState<'physical_clue' | 'written_note' | 'map_sketch'>('physical_clue');

  const presetClues = [
    { title: "Chocolate Wrapper", fact: "Brand matches the wrapper left behind on the floor." },
    { title: "Handwritten Note", fact: "Handwriting confirms the author and timestamp." },
    { title: "Muddy Footprint", fact: "Tread pattern points toward the side entrance." },
    { title: "Scratched Paint Mark", fact: "Color and height match the impact location." }
  ];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set background to dark slate/black chalkboard
    ctx.fillStyle = '#141416';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle grid lines for blueprint feel
    ctx.strokeStyle = '#22252a';
    ctx.lineWidth = 1;
    for (let x = 0; x < canvas.width; x += 30) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += 30) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }
  }, []);

  const getCanvasCoords = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    if ('touches' in e) {
      const touch = e.touches[0];
      return {
        x: (touch.clientX - rect.left) * scaleX,
        y: (touch.clientY - rect.top) * scaleY
      };
    }
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const { x, y } = getCanvasCoords(e);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const { x, y } = getCanvasCoords(e);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.lineTo(x, y);
    ctx.strokeStyle = isEraser ? '#141416' : color;
    ctx.lineWidth = isEraser ? lineWidth * 3 : lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const handleClear = () => {
    soundEffects.playClick();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#141416';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#22252a';
    ctx.lineWidth = 1;
    for (let x = 0; x < canvas.width; x += 30) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(canvas.width, x);
      ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += 30) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }
  };

  const handleSave = () => {
    if (!clueTitle.trim()) {
      alert("Please give your clue a name (e.g. 'Chocolate Wrapper Found at Desk')");
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dataUrl = canvas.toDataURL('image/png');
    soundEffects.playChime();

    const payload: CustomEvidenceCreateRequest = {
      title: clueTitle.trim(),
      exhibit_label: `Exhibit — ${clueTitle.trim()}`,
      evidence_type: 'diagram',
      category: clueRole === 'written_note' ? 'documents' : 'physical_exhibits',
      description: clueDescription.trim() || `Hand-drawn clue sketch illustrating ${clueTitle.trim()}.`,
      critical_fact: clueFact.trim() || `Clue sketch proves key physical detail: ${clueTitle.trim()}.`,
      supports_side: 'defense',
      source_url: dataUrl,
      poster_url: dataUrl,
      timestamps: []
    };

    onSave(payload);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-4xl bg-court-bg border border-court-gold/40 rounded-3xl p-6 shadow-2xl flex flex-col max-h-[92vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-court-gold/40 flex items-center justify-center text-court-gold">
              <PenTool size={20} />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-xl font-bold font-court-title text-court-cream">
                  Draw & Create a Clue
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold">
                  Beginner Friendly
                </span>
              </div>
              <p className="text-xs text-court-cream/60">
                Sketch physical evidence (wrapper, shoe print, note, map) to prove what really happened!
              </p>
            </div>
          </div>

          <button
            onClick={() => { soundEffects.playClick(); onClose(); }}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition-all"
          >
            <X size={18} />
          </button>
        </div>

        {/* Quick Clue Inspiration Ideas */}
        <div className="mb-4 p-3 rounded-2xl bg-black/40 border border-white/5">
          <span className="text-[11px] font-bold text-court-gold uppercase tracking-wider block mb-1.5 flex items-center space-x-1">
            <Sparkles size={13} />
            <span>Need an idea? Click to fill:</span>
          </span>
          <div className="flex flex-wrap gap-2">
            {presetClues.map((item, idx) => (
              <button
                key={idx}
                onClick={() => {
                  setClueTitle(item.title);
                  setClueFact(item.fact);
                  setClueDescription(`Sketched clue showing ${item.title.toLowerCase()} found at the scene.`);
                }}
                className="px-2.5 py-1 rounded-lg bg-court-walnut/60 hover:bg-court-gold hover:text-black border border-white/10 text-xs text-court-cream/90 transition-all"
              >
                {item.title}
              </button>
            ))}
          </div>
        </div>

        {/* Main Canvas & Form Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 mb-4">
          {/* Canvas Area (7 Cols) */}
          <div className="md:col-span-7 flex flex-col items-center">
            {/* Toolbar */}
            <div className="w-full flex items-center justify-between bg-black/50 p-2 rounded-2xl border border-white/10 mb-2">
              {/* Color Swatches */}
              <div className="flex items-center space-x-1.5">
                {[
                  { hex: '#f59e0b', name: 'Gold' },
                  { hex: '#ef4444', name: 'Red' },
                  { hex: '#3b82f6', name: 'Blue' },
                  { hex: '#10b981', name: 'Green' },
                  { hex: '#ffffff', name: 'White' },
                ].map((c) => (
                  <button
                    key={c.hex}
                    onClick={() => { setColor(c.hex); setIsEraser(false); }}
                    className={`w-6 h-6 rounded-full border-2 transition-all ${
                      !isEraser && color === c.hex ? 'scale-110 border-white ring-2 ring-court-gold' : 'border-black/50 hover:scale-105'
                    }`}
                    style={{ backgroundColor: c.hex }}
                    title={c.name}
                  />
                ))}

                {/* Eraser */}
                <button
                  onClick={() => setIsEraser(!isEraser)}
                  className={`p-1.5 rounded-lg border transition-all ml-1 ${
                    isEraser ? 'bg-court-gold text-black border-court-gold' : 'bg-white/10 text-white/70 hover:text-white border-white/10'
                  }`}
                  title="Eraser"
                >
                  <Eraser size={14} />
                </button>
              </div>

              {/* Line Width & Clear */}
              <div className="flex items-center space-x-3 text-xs text-white/60">
                <div className="flex items-center space-x-1">
                  <span>Size:</span>
                  {[2, 4, 8].map((size) => (
                    <button
                      key={size}
                      onClick={() => setLineWidth(size)}
                      className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                        lineWidth === size ? 'bg-court-gold text-black' : 'bg-white/10 text-white/80'
                      }`}
                    >
                      {size}px
                    </button>
                  ))}
                </div>

                <button
                  onClick={handleClear}
                  className="p-1.5 rounded-lg bg-red-950/60 hover:bg-red-900 border border-red-500/30 text-red-200 text-xs flex items-center space-x-1"
                >
                  <RotateCcw size={12} />
                  <span>Clear</span>
                </button>
              </div>
            </div>

            {/* Drawing Canvas */}
            <div className="w-full relative rounded-2xl overflow-hidden border border-court-gold/30 shadow-inner bg-[#141416]">
              <canvas
                ref={canvasRef}
                width={500}
                height={320}
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onTouchStart={startDrawing}
                onTouchMove={draw}
                onTouchEnd={stopDrawing}
                className="w-full h-auto cursor-crosshair touch-none block"
              />
              <span className="absolute bottom-2 right-2 text-[10px] text-white/30 font-mono pointer-events-none">
                Draw here with mouse or finger
              </span>
            </div>
          </div>

          {/* Form Details Area (5 Cols) */}
          <div className="md:col-span-5 space-y-3">
            <div>
              <label className="text-xs font-bold text-court-gold block mb-1">
                Clue Name / Title *
              </label>
              <input
                type="text"
                value={clueTitle}
                onChange={(e) => setClueTitle(e.target.value)}
                placeholder="e.g. Candy Wrapper, Muddy Shoe Print"
                className="w-full bg-black/60 border border-court-gold/40 focus:border-court-gold rounded-xl py-2 px-3 text-xs text-court-cream focus:outline-none focus:ring-1 focus:ring-court-gold/50"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-court-gold block mb-1">
                What does this clue actually prove? *
              </label>
              <textarea
                value={clueFact}
                onChange={(e) => setClueFact(e.target.value)}
                rows={3}
                placeholder="e.g. This shows someone dropped the wrapper at 3:15 PM, proving they were in the hallway before the bell."
                className="w-full bg-black/60 border border-court-gold/40 focus:border-court-gold rounded-xl p-2.5 text-xs text-court-cream focus:outline-none focus:ring-1 focus:ring-court-gold/50 leading-relaxed"
              />
              <span className="text-[10px] text-white/40 block mt-0.5">
                Clue vs Claim: A clue shows physical facts, not just guesses.
              </span>
            </div>

            <div>
              <label className="text-xs font-bold text-court-gold block mb-1">
                Description / Where it was found
              </label>
              <input
                type="text"
                value={clueDescription}
                onChange={(e) => setClueDescription(e.target.value)}
                placeholder="e.g. Found on floor by Lab 3 door"
                className="w-full bg-black/60 border border-court-gold/40 focus:border-court-gold rounded-xl py-2 px-3 text-xs text-court-cream focus:outline-none focus:ring-1 focus:ring-court-gold/50"
              />
            </div>

            {/* Clue Category Selector */}
            <div>
              <label className="text-xs font-bold text-court-gold block mb-1">
                Clue Type
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'physical_clue', label: 'Physical Clue' },
                  { id: 'written_note', label: 'Note / Paper' },
                  { id: 'map_sketch', label: 'Scene Map' }
                ].map((type) => (
                  <button
                    key={type.id}
                    onClick={() => setClueRole(type.id as any)}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border transition-all ${
                      clueRole === type.id
                        ? 'bg-court-gold text-black border-court-gold'
                        : 'bg-white/5 text-white/70 border-white/10 hover:border-white/20'
                    }`}
                  >
                    {type.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Modal Action Bar */}
        <div className="flex items-center justify-end space-x-3 pt-4 border-t border-white/10">
          <button
            onClick={() => { soundEffects.playClick(); onClose(); }}
            className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white transition-all"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-court-gold to-amber-600 hover:brightness-110 active:scale-95 text-black font-extrabold text-xs tracking-wider flex items-center space-x-2 shadow-court-gold transition-all"
          >
            <Check size={16} />
            <span>SAVE CLUE TO CASE</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { X, ZoomIn, ZoomOut, ShieldCheck, Check, AlertTriangle } from 'lucide-react';

interface FaceCropEditorProps {
  file: File;
  slotLabel: string;
  onCancel: () => void;
  onConfirm: (croppedFile: File, consent: boolean) => void;
}

export const FaceCropEditor: React.FC<FaceCropEditorProps> = ({
  file,
  slotLabel,
  onCancel,
  onConfirm,
}) => {
  const [imageUrl, setImageUrl] = useState<string>('');
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [consent, setConsent] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setImageUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const handleMouseDown = (e: React.MouseEvent) => {
    setDragging(true);
    dragStartRef.current = { x: e.clientX - offset.x, y: e.clientY - offset.y };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragging) return;
    setOffset({
      x: Math.max(-120, Math.min(120, e.clientX - dragStartRef.current.x)),
      y: Math.max(-120, Math.min(120, e.clientY - dragStartRef.current.y)),
    });
  };

  const handleMouseUp = () => setDragging(false);

  const handleApplyCrop = async () => {
    if (!consent || !imgRef.current) return;

    const canvas = document.createElement('canvas');
    const outSize = 640;
    canvas.width = outSize;
    canvas.height = outSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = imgRef.current;
    const previewSize = 260;
    const ratio = outSize / previewSize;

    ctx.fillStyle = '#1a1512';
    ctx.fillRect(0, 0, outSize, outSize);

    const scaleBase = Math.max(
      previewSize / img.naturalWidth,
      previewSize / img.naturalHeight
    );
    const drawW = img.naturalWidth * scaleBase * zoom * ratio;
    const drawH = img.naturalHeight * scaleBase * zoom * ratio;
    const drawX = (outSize - drawW) * 0.5 + offset.x * ratio;
    const drawY = (outSize - drawH) * 0.5 + offset.y * ratio;

    ctx.drawImage(img, drawX, drawY, drawW, drawH);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const cropped = new File([blob], 'cropped_face.png', { type: 'image/png' });
        onConfirm(cropped, consent);
      },
      'image/png',
      0.95
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-[#12100E] border border-court-gold/35 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <h3 className="font-court-title text-base font-bold text-court-cream">
              Align Face — {slotLabel}
            </h3>
            <p className="text-[11px] text-court-cream/65">
              Center your front-facing face inside the oval guide.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/70"
          >
            <X size={16} />
          </button>
        </div>

        {/* Crop Viewport */}
        <div className="flex flex-col items-center space-y-3">
          <div
            className="relative w-[260px] h-[260px] rounded-xl overflow-hidden bg-black border border-white/15 cursor-move select-none"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
          >
            {imageUrl && (
              <img
                ref={imgRef}
                src={imageUrl}
                alt="Face alignment preview"
                draggable={false}
                className="absolute left-1/2 top-1/2 max-w-none pointer-events-none"
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px)) scale(${zoom})`,
                }}
              />
            )}
            {/* Oval Alignment Guide */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="w-[165px] h-[210px] rounded-full border-2 border-dashed border-court-gold/80 shadow-[0_0_0_999px_rgba(0,0,0,0.45)]" />
            </div>
          </div>

          {/* Zoom Controls */}
          <div className="flex items-center space-x-3 w-full max-w-[260px]">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.8, +(z - 0.15).toFixed(2)))}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-court-cream"
            >
              <ZoomOut size={15} />
            </button>
            <input
              type="range"
              min="0.8"
              max="2.4"
              step="0.05"
              value={zoom}
              onChange={(e) => setZoom(parseFloat(e.target.value))}
              className="flex-1 accent-amber-400"
            />
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.4, +(z + 0.15).toFixed(2)))}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-court-cream"
            >
              <ZoomIn size={15} />
            </button>
          </div>
        </div>

        {/* Single-Photo & Privacy Notice */}
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 p-3 space-y-1.5 text-[11px] text-court-cream/80">
          <div className="flex items-center space-x-1.5 text-court-gold font-semibold">
            <AlertTriangle size={13} />
            <span>3D Reconstruction & Privacy Notice</span>
          </div>
          <p className="leading-relaxed">
            Your photo is processed locally on this server using OpenCV facial alignment &amp; UV texture blending. A single front-facing photo cannot reconstruct an exact unseen side profile; side and back contours are smoothly blended to match your skin tone.
          </p>
          <p className="text-[10px] text-court-cream/60">
            Stored privately for your account only. Never shared publicly or used for model training. You may delete it anytime.
          </p>
        </div>

        {/* Consent Checkbox */}
        <label className="flex items-start space-x-2.5 cursor-pointer text-xs text-court-cream/90">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 accent-amber-500 w-4 h-4 rounded"
          />
          <span>
            I consent to local processing and private storage of this photograph for my 3D courtroom character.
          </span>
        </label>

        {/* Actions */}
        <div className="flex items-center justify-end space-x-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-court-cream/80"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!consent}
            onClick={handleApplyCrop}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-court-gold to-amber-500 text-black font-bold text-xs flex items-center space-x-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ShieldCheck size={14} />
            <span>Generate 3D Face</span>
          </button>
        </div>
      </div>
    </div>
  );
};

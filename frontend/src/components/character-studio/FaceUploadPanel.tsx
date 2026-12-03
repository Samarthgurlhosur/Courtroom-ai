import React, { useRef, useState } from 'react';
import { Upload, Trash2, RotateCcw, Loader2, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import { FaceCropEditor } from './FaceCropEditor';

interface FaceUploadPanelProps {
  slot: 'player' | 'ai';
  slotLabel: string;
  hasCustomFace: boolean;
  isProcessing: boolean;
  error: string | null;
  onUploadProcessedFace: (croppedFile: File, consent: boolean) => Promise<void>;
  onDeleteFace: () => Promise<void>;
  onResetDefault: () => Promise<void>;
}

const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/jpg'];
const MAX_SIZE_BYTES = 10 * 1024 * 1024;

export const FaceUploadPanel: React.FC<FaceUploadPanelProps> = ({
  slot,
  slotLabel,
  hasCustomFace,
  isProcessing,
  error,
  onUploadProcessedFace,
  onDeleteFace,
  onResetDefault,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLocalError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type.toLowerCase())) {
      setLocalError('Unsupported format. Please choose a PNG or JPG/JPEG image.');
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      setLocalError('File exceeds 10 MB maximum size limit.');
      return;
    }
    setPendingFile(file);
  };

  const activeError = localError || error;

  return (
    <div className="space-y-2.5">
      <input
        ref={fileInputRef}
        type="file"
        accept=".png,.jpg,.jpeg,image/png,image/jpeg"
        onChange={handleFileSelected}
        className="hidden"
        id={`face-upload-input-${slot}`}
      />

      {/* Primary Upload / Replace Button */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={isProcessing}
          onClick={() => fileInputRef.current?.click()}
          className="flex-1 min-w-[170px] px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-court-gold/90 to-amber-500/90 hover:brightness-110 text-black font-bold text-xs tracking-wide flex items-center justify-center space-x-2 shadow-md transition-all disabled:opacity-50"
        >
          {isProcessing ? (
            <>
              <Loader2 size={14} className="animate-spin" />
              <span>Reconstructing 3D Face...</span>
            </>
          ) : (
            <>
              <Upload size={14} />
              <span>{hasCustomFace ? 'REPLACE FACE PHOTO' : 'UPLOAD FACE PHOTO'}</span>
            </>
          )}
        </button>

        {hasCustomFace && (
          <button
            type="button"
            disabled={isProcessing}
            onClick={onDeleteFace}
            title="Delete uploaded face photo"
            className="px-3 py-2.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 text-xs font-semibold flex items-center space-x-1 transition-colors disabled:opacity-50"
          >
            <Trash2 size={14} />
            <span>Delete Face</span>
          </button>
        )}

        <button
          type="button"
          disabled={isProcessing}
          onClick={onResetDefault}
          title="Reset character to default face and outfit"
          className="px-3 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-court-cream/80 text-xs font-semibold flex items-center space-x-1 transition-colors disabled:opacity-50"
        >
          <RotateCcw size={13} />
          <span>Reset Default</span>
        </button>
      </div>

      {/* Status & Guidance */}
      {hasCustomFace && !activeError && !isProcessing && (
        <div className="flex items-center space-x-1.5 text-[11px] text-emerald-400">
          <CheckCircle2 size={13} />
          <span>Personalized 3D face applied (private &amp; saved to your account)</span>
        </div>
      )}

      {activeError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-[11px]"
        >
          <div className="flex items-start space-x-1.5">
            <AlertCircle size={14} className="mt-0.5 flex-shrink-0" />
            <span>{activeError}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setLocalError(null);
              fileInputRef.current?.click();
            }}
            className="flex-shrink-0 inline-flex items-center space-x-1 px-2 py-0.5 rounded bg-red-500/20 hover:bg-red-500/30 text-red-200 font-semibold"
          >
            <RefreshCw size={11} />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Crop & Alignment Modal */}
      {pendingFile && (
        <FaceCropEditor
          file={pendingFile}
          slotLabel={slotLabel}
          onCancel={() => setPendingFile(null)}
          onConfirm={async (croppedFile, consent) => {
            setPendingFile(null);
            await onUploadProcessedFace(croppedFile, consent);
          }}
        />
      )}
    </div>
  );
};

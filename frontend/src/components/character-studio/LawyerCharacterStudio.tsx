import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Camera,
  Eye,
  RotateCcw,
  SkipForward,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import { useGameStore } from '../../store/useGameStore';
import { api } from '../../services/api';
import {
  DEFAULT_AI_CUSTOMIZATION,
  DEFAULT_PLAYER_CUSTOMIZATION,
} from '../../types';
import { soundEffects } from '../audio/SoundEffects';
import {
  CharacterPreviewScene,
  StudioCameraPreset,
} from './CharacterPreviewScene';
import { OutfitCustomizer } from './OutfitCustomizer';
import { FaceUploadPanel } from './FaceUploadPanel';

export const LawyerCharacterStudio: React.FC = () => {
  const {
    setScreen,
    reducedMotion,
    playerCustomization,
    aiCustomization,
    setCharacterCustomization,
    loadCharacterCustomizations,
  } = useGameStore();

  const [focusedSlot, setFocusedSlot] = useState<'player' | 'ai' | 'both'>('both');
  const [cameraPreset, setCameraPreset] =
    useState<StudioCameraPreset>('compare_both');
  const [resetCounter, setResetCounter] = useState(0);
  const [mobileTab, setMobileTab] = useState<'player' | 'ai'>('player');

  const [processingSlot, setProcessingSlot] = useState<'player' | 'ai' | null>(
    null
  );
  const [errors, setErrors] = useState<{ player: string | null; ai: string | null }>({
    player: null,
    ai: null,
  });

  useEffect(() => {
    loadCharacterCustomizations();
  }, []);

  const handleSelectCamera = (
    preset: StudioCameraPreset,
    slotOverride?: 'player' | 'ai' | 'both'
  ) => {
    soundEffects.playClick();
    if (slotOverride) {
      setFocusedSlot(slotOverride);
    } else if (preset === 'compare_both') {
      setFocusedSlot('both');
    } else if (focusedSlot === 'both') {
      setFocusedSlot(mobileTab);
    }
    setCameraPreset(preset);
    setResetCounter((c) => c + 1);
  };

  const handleOutfitChange = async (
    slot: 'player' | 'ai',
    color: string,
    name: string
  ) => {
    const current = slot === 'player' ? playerCustomization : aiCustomization;
    // Optimistic immediate 3D preview update
    setCharacterCustomization(slot, {
      ...current,
      outfit_color: color,
      outfit_name: name,
    });

    try {
      const saved = await api.updateCharacterOutfit(
        slot,
        color,
        name,
        current.hair_color
      );
      setCharacterCustomization(slot, {
        ...current,
        ...saved,
        texture_blob_url: current.texture_blob_url,
      });
    } catch (err: any) {
      setErrors((prev) => ({
        ...prev,
        [slot]: err?.message || 'Failed to save outfit selection.',
      }));
    }
  };

  const handleHairChange = async (slot: 'player' | 'ai', hairColor: string) => {
    const current = slot === 'player' ? playerCustomization : aiCustomization;
    setCharacterCustomization(slot, {
      ...current,
      hair_color: hairColor,
    });

    try {
      const saved = await api.updateCharacterOutfit(
        slot,
        current.outfit_color,
        current.outfit_name,
        hairColor
      );
      setCharacterCustomization(slot, {
        ...current,
        ...saved,
        texture_blob_url: current.texture_blob_url,
      });
    } catch (err: any) {
      setErrors((prev) => ({
        ...prev,
        [slot]: err?.message || 'Failed to save hair selection.',
      }));
    }
  };

  const handleFaceUpload = async (
    slot: 'player' | 'ai',
    croppedFile: File,
    consent: boolean
  ) => {
    setProcessingSlot(slot);
    setErrors((prev) => ({ ...prev, [slot]: null }));
    setFocusedSlot(slot);
    setCameraPreset('three_quarter');
    setResetCounter((c) => c + 1);

    try {
      const updated = await api.uploadCharacterFace(slot, croppedFile, consent);
      const blobUrl = await api.fetchCharacterTextureBlobUrl(slot);
      const current = slot === 'player' ? playerCustomization : aiCustomization;
      setCharacterCustomization(slot, {
        ...current,
        ...updated,
        texture_blob_url: blobUrl,
      });
      soundEffects.playChime();
    } catch (err: any) {
      setErrors((prev) => ({
        ...prev,
        [slot]:
          err?.message ||
          'No clear front-facing human face detected. Please try another photograph.',
      }));
    } finally {
      setProcessingSlot(null);
    }
  };

  const handleDeleteFace = async (slot: 'player' | 'ai') => {
    setProcessingSlot(slot);
    setErrors((prev) => ({ ...prev, [slot]: null }));
    try {
      const updated = await api.deleteCharacterFace(slot);
      const current = slot === 'player' ? playerCustomization : aiCustomization;
      setCharacterCustomization(slot, {
        ...current,
        ...updated,
        has_custom_face: false,
        texture_blob_url: null,
      });
    } catch (err: any) {
      setErrors((prev) => ({
        ...prev,
        [slot]: err?.message || 'Failed to delete face photograph.',
      }));
    } finally {
      setProcessingSlot(null);
    }
  };

  const handleResetDefault = async (slot: 'player' | 'ai') => {
    setProcessingSlot(slot);
    setErrors((prev) => ({ ...prev, [slot]: null }));
    try {
      const updated = await api.resetCharacterCustomization(slot);
      const defaults =
        slot === 'player'
          ? DEFAULT_PLAYER_CUSTOMIZATION
          : DEFAULT_AI_CUSTOMIZATION;
      setCharacterCustomization(slot, {
        ...defaults,
        ...updated,
        has_custom_face: false,
        texture_blob_url: null,
      });
    } catch (err: any) {
      setErrors((prev) => ({
        ...prev,
        [slot]: err?.message || 'Failed to reset character.',
      }));
    } finally {
      setProcessingSlot(null);
    }
  };

  const handleSkip = () => {
    soundEffects.playClick();
    setScreen('difficulty');
  };

  const handleContinue = () => {
    soundEffects.playGavelStrike();
    setScreen('difficulty');
  };

  return (
    <div className="min-h-screen bg-[#0B0908] text-court-cream pt-20 pb-8 px-4 md:px-8 flex flex-col">
      <div className="max-w-7xl mx-auto w-full flex-1 flex flex-col gap-5">
        {/* Studio Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <div className="inline-flex items-center space-x-2 text-[11px] uppercase tracking-[0.22em] text-court-gold font-bold">
              <Sparkles size={13} />
              <span>Courtroom Character Studio</span>
            </div>
            <h1 className="font-court-title text-2xl sm:text-3xl font-extrabold text-white tracking-wide mt-1">
              Customize Your Counsel &amp; Opponent
            </h1>
            <p className="text-xs text-court-cream/70 mt-0.5">
              Personalize both 3D lawyers with tailored advocate attire and single-photo facial reconstruction, or proceed with defaults.
            </p>
          </div>

          {/* Camera Presets Toolbar */}
          <div className="flex flex-wrap items-center gap-1.5 bg-stone-900/70 p-1.5 rounded-xl border border-white/10">
            <span className="px-2 text-[10px] uppercase tracking-wider text-court-gold font-bold flex items-center space-x-1">
              <Camera size={12} />
              <span className="hidden sm:inline">View</span>
            </span>
            {(
              [
                ['compare_both', 'Compare Both'],
                ['front', 'Front'],
                ['three_quarter', '3/4'],
                ['side', 'Side'],
                ['full_body', 'Full Body'],
                ['face_closeup', 'Face Close-Up'],
              ] as [StudioCameraPreset, string][]
            ).map(([preset, label]) => (
              <button
                key={preset}
                type="button"
                onClick={() => handleSelectCamera(preset)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                  cameraPreset === preset
                    ? 'bg-court-gold text-black'
                    : 'text-court-cream/75 hover:bg-white/10'
                }`}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleSelectCamera('compare_both', 'both')}
              title="Reset Camera"
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-court-gold"
            >
              <RotateCcw size={13} />
            </button>
          </div>
        </div>

        {/* Interactive 3D Dual-Character Stage */}
        <div className="relative h-[380px] sm:h-[430px] w-full">
          <CharacterPreviewScene
            playerCustomization={playerCustomization}
            aiCustomization={aiCustomization}
            focusedSlot={focusedSlot}
            cameraPreset={cameraPreset}
            resetCounter={resetCounter}
            reducedMotion={reducedMotion}
          />

          {/* Floating Character Focus Pills */}
          <div className="pointer-events-none absolute top-3 inset-x-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => handleSelectCamera('three_quarter', 'player')}
              className={`pointer-events-auto px-3 py-1 rounded-full text-[11px] font-bold tracking-wider uppercase border backdrop-blur-md transition-all flex items-center space-x-1.5 ${
                focusedSlot === 'player'
                  ? 'bg-blue-600/80 border-blue-400 text-white'
                  : 'bg-black/60 border-court-gold/30 text-court-gold hover:bg-black/80'
              }`}
            >
              <User size={12} />
              <span>MY LAWYER</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectCamera('three_quarter', 'ai')}
              className={`pointer-events-auto px-3 py-1 rounded-full text-[11px] font-bold tracking-wider uppercase border backdrop-blur-md transition-all flex items-center space-x-1.5 ${
                focusedSlot === 'ai'
                  ? 'bg-red-700/80 border-red-400 text-white'
                  : 'bg-black/60 border-court-gold/30 text-court-gold hover:bg-black/80'
              }`}
            >
              <Eye size={12} />
              <span>AI LAWYER</span>
            </button>
          </div>
        </div>

        {/* Mobile Single-Character Switcher */}
        <div className="flex md:hidden items-center justify-center space-x-2 bg-stone-900/80 p-1 rounded-xl border border-white/10">
          <button
            type="button"
            onClick={() => {
              setMobileTab('player');
              handleSelectCamera('three_quarter', 'player');
            }}
            className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${
              mobileTab === 'player'
                ? 'bg-court-gold text-black'
                : 'text-court-cream/75'
            }`}
          >
            MY LAWYER
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileTab('ai');
              handleSelectCamera('three_quarter', 'ai');
            }}
            className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${
              mobileTab === 'ai'
                ? 'bg-court-gold text-black'
                : 'text-court-cream/75'
            }`}
          >
            AI LAWYER
          </button>
        </div>

        {/* Dual Independent Customization Panels */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* MY LAWYER PANEL */}
          <section
            className={`rounded-2xl bg-stone-900/60 border p-5 space-y-4 transition-all ${
              focusedSlot === 'player'
                ? 'border-blue-500/60 shadow-[0_0_25px_rgba(59,130,246,0.15)]'
                : 'border-white/10'
            } ${mobileTab === 'player' ? 'block' : 'hidden md:block'}`}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 className="font-court-title text-lg font-bold text-white flex items-center space-x-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                  <span>MY LAWYER</span>
                </h2>
                <p className="text-[11px] text-court-cream/65">
                  Your personal courtroom advocate representation
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleSelectCamera('face_closeup', 'player')}
                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-court-gold border border-court-gold/25"
              >
                Inspect Face
              </button>
            </div>

            <FaceUploadPanel
              slot="player"
              slotLabel="My Lawyer"
              hasCustomFace={playerCustomization.has_custom_face}
              isProcessing={processingSlot === 'player'}
              error={errors.player}
              onUploadProcessedFace={(f, c) => handleFaceUpload('player', f, c)}
              onDeleteFace={() => handleDeleteFace('player')}
              onResetDefault={() => handleResetDefault('player')}
            />

            <OutfitCustomizer
              selectedColor={playerCustomization.outfit_color}
              selectedHairColor={playerCustomization.hair_color}
              onSelectOutfit={(c, n) => handleOutfitChange('player', c, n)}
              onSelectHair={(hc) => handleHairChange('player', hc)}
              disabled={processingSlot === 'player'}
            />
          </section>

          {/* AI LAWYER PANEL */}
          <section
            className={`rounded-2xl bg-stone-900/60 border p-5 space-y-4 transition-all ${
              focusedSlot === 'ai'
                ? 'border-red-500/60 shadow-[0_0_25px_rgba(239,68,68,0.15)]'
                : 'border-white/10'
            } ${mobileTab === 'ai' ? 'block' : 'hidden md:block'}`}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 className="font-court-title text-lg font-bold text-white flex items-center space-x-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                  <span>AI LAWYER</span>
                </h2>
                <p className="text-[11px] text-court-cream/65">
                  Your opposing counsel in the virtual courtroom
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleSelectCamera('face_closeup', 'ai')}
                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-court-gold border border-court-gold/25"
              >
                Inspect Face
              </button>
            </div>

            <FaceUploadPanel
              slot="ai"
              slotLabel="AI Lawyer"
              hasCustomFace={aiCustomization.has_custom_face}
              isProcessing={processingSlot === 'ai'}
              error={errors.ai}
              onUploadProcessedFace={(f, c) => handleFaceUpload('ai', f, c)}
              onDeleteFace={() => handleDeleteFace('ai')}
              onResetDefault={() => handleResetDefault('ai')}
            />

            <OutfitCustomizer
              selectedColor={aiCustomization.outfit_color}
              selectedHairColor={aiCustomization.hair_color}
              onSelectOutfit={(c, n) => handleOutfitChange('ai', c, n)}
              onSelectHair={(hc) => handleHairChange('ai', hc)}
              disabled={processingSlot === 'ai'}
            />
          </section>
        </div>

        {/* Bottom Action Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={() => handleSelectCamera('compare_both', 'both')}
            className="w-full sm:w-auto px-5 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold tracking-wider uppercase text-court-cream flex items-center justify-center space-x-2"
          >
            <Users size={15} className="text-court-gold" />
            <span>PREVIEW BOTH</span>
          </button>

          <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleSkip}
              className="w-full sm:w-auto px-5 py-3 rounded-xl bg-stone-800/80 hover:bg-stone-700/80 border border-white/15 text-xs font-bold tracking-wider uppercase text-court-cream/85 flex items-center justify-center space-x-2"
            >
              <SkipForward size={15} />
              <span>SKIP CUSTOMIZATION</span>
            </button>

            <button
              type="button"
              onClick={handleContinue}
              className="w-full sm:w-auto px-7 py-3 rounded-xl bg-gradient-to-r from-court-gold via-amber-500 to-amber-600 hover:brightness-110 text-black font-court-title font-extrabold text-xs sm:text-sm tracking-wider shadow-court-gold flex items-center justify-center space-x-2"
            >
              <span>CONTINUE TO LEVEL SELECT</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

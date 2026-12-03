import React from 'react';
import { Check } from 'lucide-react';
import { ADVOCATE_OUTFIT_PRESETS } from '../../types';

interface OutfitCustomizerProps {
  selectedColor: string;
  selectedHairColor: string;
  onSelectOutfit: (color: string, name: string) => void;
  onSelectHair: (hairColor: string) => void;
  disabled?: boolean;
}

const HAIR_PRESETS = [
  { id: 'jet', name: 'Jet Black', color: '#1A1A1A' },
  { id: 'espresso', name: 'Dark Espresso', color: '#2A1810' },
  { id: 'chestnut', name: 'Chestnut', color: '#4E2C1B' },
  { id: 'silver', name: 'Silver Counsel', color: '#6E737D' },
];

export const OutfitCustomizer: React.FC<OutfitCustomizerProps> = ({
  selectedColor,
  selectedHairColor,
  onSelectOutfit,
  onSelectHair,
  disabled = false,
}) => {
  return (
    <div className="space-y-3">
      <div>
        <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-court-cream/75 font-semibold mb-1.5">
          <span>Advocate Coat Colour</span>
          <span className="text-[10px] text-court-gold normal-case">
            White shirt & neckband preserved
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {ADVOCATE_OUTFIT_PRESETS.map((preset) => {
            const isSelected =
              selectedColor.toLowerCase() === preset.color.toLowerCase();
            return (
              <button
                key={preset.id}
                type="button"
                disabled={disabled}
                onClick={() => onSelectOutfit(preset.color, preset.name)}
                title={preset.name}
                className={`group flex items-center space-x-2 px-2.5 py-1.5 rounded-lg border text-xs transition-all ${
                  isSelected
                    ? 'border-court-gold bg-court-gold/15 text-white shadow-sm'
                    : 'border-white/10 bg-white/5 text-court-cream/75 hover:border-white/25'
                } disabled:opacity-50`}
              >
                <span
                  className="w-4 h-4 rounded-full border border-white/30 flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: preset.color }}
                >
                  {isSelected && <Check size={10} className="text-court-gold" />}
                </span>
                <span className="text-[11px] font-medium">{preset.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="text-[11px] uppercase tracking-wider text-court-cream/75 font-semibold mb-1.5">
          Hair Tone
        </div>
        <div className="flex items-center gap-2">
          {HAIR_PRESETS.map((hp) => {
            const isSelected =
              selectedHairColor.toLowerCase() === hp.color.toLowerCase();
            return (
              <button
                key={hp.id}
                type="button"
                disabled={disabled}
                onClick={() => onSelectHair(hp.color)}
                title={hp.name}
                className={`w-7 h-7 rounded-full border-2 flex items-center justify-center transition-all ${
                  isSelected
                    ? 'border-court-gold scale-110'
                    : 'border-white/20 hover:border-white/50'
                }`}
                style={{ backgroundColor: hp.color }}
              >
                {isSelected && <Check size={12} className="text-court-gold" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

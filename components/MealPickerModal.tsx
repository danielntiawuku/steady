'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import { formatFriendlyDate, toDateKey } from '@/lib/date-utils';
import { MEAL_OPTIONS, MEAL_SLOT_META } from '@/lib/routine-data';
import type { MealEntry, MealSlot } from '@/lib/types';
import { DrawerModal } from './ui-primitives';

interface MealPickerModalProps {
  open: boolean;
  slot: MealSlot;
  selectedDate: string;
  currentEntry: MealEntry;
  initialCustomMode?: boolean;
  onClose: () => void;
  onSave: (slot: MealSlot, entry: MealEntry) => void;
}

export function MealPickerModal({
  open,
  slot,
  selectedDate,
  currentEntry,
  initialCustomMode = false,
  onClose,
  onSave,
}: MealPickerModalProps) {
  const options = MEAL_OPTIONS.filter((o) => o.slot === slot);
  const firstOption = options[0];

  const [customMode, setCustomMode] = useState(initialCustomMode);
  const [selectedName, setSelectedName] = useState(() => {
    if (currentEntry.name) return currentEntry.name;
    if (initialCustomMode) return '';
    return firstOption?.name ?? '';
  });
  const [selectedOptionId, setSelectedOptionId] = useState<string | undefined>(() => {
    if (currentEntry.name) return currentEntry.optionId;
    if (initialCustomMode) return undefined;
    return firstOption?.id;
  });
  const [hasProtein, setHasProtein] = useState(() => {
    if (currentEntry.name) return currentEntry.hasProtein;
    if (initialCustomMode) return true;
    return firstOption?.defaultProtein ?? true;
  });
  const [hasVegetables, setHasVegetables] = useState(() => {
    if (currentEntry.name) return currentEntry.hasVegetables;
    if (initialCustomMode) return slot !== 'breakfast';
    return firstOption?.defaultVegetables ?? slot !== 'breakfast';
  });
  const [note, setNote] = useState(() => currentEntry.note ?? '');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = selectedName.trim();
    if (!cleaned) return;
    onSave(slot, {
      completed: true,
      optionId: customMode ? undefined : selectedOptionId,
      name: cleaned,
      note: note.trim() || undefined,
      hasProtein,
      hasVegetables,
      loggedAt: new Date().toISOString(),
    });
    onClose();
  };

  return (
    <DrawerModal
      open={open}
      onClose={onClose}
      title={MEAL_SLOT_META[slot].label}
      subtitle={`Logging for ${formatFriendlyDate(selectedDate, toDateKey()).toLowerCase()} · moderate, balanced portion`}
    >
      <form onSubmit={handleSave} className="space-y-4">
        <div className="inline-flex p-0.5 bg-linen border border-hairline rounded-xl">
          <button
            type="button"
            onClick={() => setCustomMode(false)}
            className={`px-3 min-h-[36px] rounded-[10px] text-[13px] font-medium transition-colors ${
              !customMode ? 'bg-paper text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            Routine options
          </button>
          <button
            type="button"
            onClick={() => {
              setCustomMode(true);
              setSelectedOptionId(undefined);
            }}
            className={`px-3 min-h-[36px] rounded-[10px] text-[13px] font-medium transition-colors ${
              customMode ? 'bg-paper text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            Homemade / custom
          </button>
        </div>

        {!customMode ? (
          <div className="space-y-2">
            {options.map((opt) => {
              const active = selectedOptionId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setSelectedOptionId(opt.id);
                    setSelectedName(opt.name);
                    setHasProtein(opt.defaultProtein);
                    setHasVegetables(opt.defaultVegetables);
                  }}
                  className={`w-full text-left rounded-2xl p-3.5 border transition-colors flex items-center justify-between gap-3 ${
                    active
                      ? 'bg-sage-soft/50 border-sage'
                      : 'bg-paper border-hairline hover:border-hairline-strong'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-[14px] font-medium text-ink">{opt.name}</p>
                    <p className="text-[12px] text-ink-muted mt-0.5">{opt.portionNote}</p>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                      active
                        ? 'bg-sage border-sage text-cream'
                        : 'border-hairline-strong text-transparent'
                    }`}
                  >
                    <Check className="w-3 h-3 stroke-[2.5]" />
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div>
            <label
              htmlFor="custom-meal-name"
              className="block text-[13px] font-medium text-ink-muted mb-1.5"
            >
              What did you have?
            </label>
            <input
              id="custom-meal-name"
              type="text"
              required
              placeholder="e.g. Waakye with egg and salad"
              value={selectedName}
              onChange={(e) => setSelectedName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-paper border border-hairline-strong px-3.5 text-[14px] text-ink placeholder:text-ink-soft focus:outline-none focus:ring-2 focus:ring-sage"
            />
          </div>
        )}

        <div className="pt-2 border-t border-hairline flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setHasProtein((v) => !v)}
            className={`min-h-[40px] px-3.5 rounded-xl text-[13px] font-medium border transition-colors flex items-center gap-1.5 ${
              hasProtein
                ? 'bg-sage-soft border-sage-border text-sage'
                : 'bg-paper border-hairline text-ink-muted'
            }`}
          >
            <Check className={`w-3.5 h-3.5 ${hasProtein ? 'opacity-100' : 'opacity-30'}`} />
            <span>Included protein</span>
          </button>

          <button
            type="button"
            onClick={() => setHasVegetables((v) => !v)}
            className={`min-h-[40px] px-3.5 rounded-xl text-[13px] font-medium border transition-colors flex items-center gap-1.5 ${
              hasVegetables
                ? 'bg-sage-soft border-sage-border text-sage'
                : 'bg-paper border-hairline text-ink-muted'
            }`}
          >
            <Check className={`w-3.5 h-3.5 ${hasVegetables ? 'opacity-100' : 'opacity-30'}`} />
            <span>Included vegetables</span>
          </button>
        </div>

        <div>
          <label
            htmlFor="meal-note"
            className="block text-[13px] font-medium text-ink-muted mb-1.5"
          >
            Note (optional)
          </label>
          <input
            id="meal-note"
            type="text"
            placeholder="e.g. Light oil, felt comfortably full"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full min-h-[44px] rounded-xl bg-paper border border-hairline-strong px-3.5 text-[14px] text-ink placeholder:text-ink-soft focus:outline-none focus:ring-2 focus:ring-sage"
          />
        </div>

        <button
          type="submit"
          disabled={!selectedName.trim()}
          className="w-full min-h-[48px] rounded-2xl bg-sage text-cream text-[14px] font-medium hover:bg-sage-hover disabled:opacity-45 transition-colors"
        >
          Save {MEAL_SLOT_META[slot].shortLabel.toLowerCase()}
        </button>
      </form>
    </DrawerModal>
  );
}

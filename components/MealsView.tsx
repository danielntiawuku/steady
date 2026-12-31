'use client';

import { useState } from 'react';
import { Check, Plus, ShieldAlert } from 'lucide-react';
import {
  HEALTH_GUIDANCE_NOTE,
  IMPORTANT_RULES,
  MEAL_OPTIONS,
  MEAL_SLOT_META,
} from '@/lib/routine-data';
import { formatFriendlyDate, toDateKey } from '@/lib/date-utils';
import type { DayRecord, MealOption, MealSlot } from '@/lib/types';
import { ResilientImage } from './ui-primitives';

type MealsTab = MealSlot | 'rules';

interface MealsViewProps {
  initialTab?: MealsTab;
  selectedDate: string;
  dayRecord: DayRecord;
  onSelectMeal: (slot: MealSlot, option: MealOption) => void;
  onOpenCustomMeal: (slot: MealSlot) => void;
}

const TABS: { id: MealsTab; label: string }[] = [
  { id: 'breakfast', label: 'Morning' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'supper', label: 'Supper' },
  { id: 'rules', label: 'Rules' },
];

export function MealsView({
  initialTab = 'breakfast',
  selectedDate,
  dayRecord,
  onSelectMeal,
  onOpenCustomMeal,
}: MealsViewProps) {
  const [activeTab, setActiveTab] = useState<MealsTab>(initialTab);
  const dateLabel = formatFriendlyDate(selectedDate, toDateKey());

  const activeSlot: MealSlot | null = activeTab === 'rules' ? null : activeTab;
  const options = activeSlot ? MEAL_OPTIONS.filter((m) => m.slot === activeSlot) : [];
  const loggedEntry = activeSlot ? dayRecord.meals[activeSlot] : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-ink">
            Meals
          </h1>
          <p className="text-[15px] text-ink-muted mt-1">
            Moderate, satisfying plates with protein and vegetables — no calorie counting.
          </p>
        </div>

        {/* Clean interactive segmented control */}
        <div
          className="inline-flex items-center p-1 bg-linen border border-hairline rounded-2xl self-start sm:self-auto"
          role="tablist"
          aria-label="Meal sections"
        >
          {TABS.map((tab) => {
            const isActive = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 min-h-[40px] rounded-xl text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage ${
                  isActive
                    ? 'bg-paper text-ink shadow-xs border border-hairline'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {activeSlot ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Editorial food photography panel */}
          <div className="lg:col-span-5 bg-paper border border-hairline rounded-3xl overflow-hidden">
            <div className="aspect-[4/3] w-full overflow-hidden">
              <ResilientImage
                src={MEAL_SLOT_META[activeSlot].image}
                alt={MEAL_SLOT_META[activeSlot].imageAlt}
                fallbackLabel={MEAL_SLOT_META[activeSlot].label}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-5">
              <h2 className="font-display text-xl font-medium text-ink">
                {MEAL_SLOT_META[activeSlot].label}
              </h2>
              <p className="text-[14px] text-ink-muted mt-1.5 leading-relaxed">
                {MEAL_SLOT_META[activeSlot].guidance}
              </p>
              {loggedEntry?.completed && loggedEntry.name ? (
                <div className="mt-4 pt-3 border-t border-hairline text-[13px] text-sage flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    Logged for {dateLabel.toLowerCase()}: <strong className="font-semibold">{loggedEntry.name}</strong>
                  </span>
                </div>
              ) : (
                <p className="mt-4 pt-3 border-t border-hairline text-[13px] text-ink-soft">
                  Tap any option to log it for {dateLabel.toLowerCase()}.
                </p>
              )}
            </div>
          </div>

          {/* Meal options list */}
          <div className="lg:col-span-7 space-y-3">
            {options.map((opt) => {
              const isSelected =
                loggedEntry?.completed &&
                (loggedEntry.optionId === opt.id || loggedEntry.name === opt.name);

              return (
                <div
                  key={opt.id}
                  className={`bg-paper rounded-2xl p-5 border transition-colors ${
                    isSelected ? 'border-sage bg-sage-soft/35' : 'border-hairline hover:border-hairline-strong'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[12px] text-ink-muted">
                        <span>{opt.portionNote}</span>
                        {opt.tags.map((tag) => (
                          <span key={tag}>
                            <span aria-hidden="true" className="mx-1.5 text-hairline-strong">
                              ·
                            </span>
                            {tag}
                          </span>
                        ))}
                      </p>
                      <h3 className="font-display text-lg font-medium text-ink mt-1">
                        {opt.name}
                      </h3>
                      <p className="text-[14px] text-ink-muted mt-1.5 leading-relaxed">
                        {opt.description}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectMeal(activeSlot, opt)}
                      className={`min-h-[44px] px-4 rounded-xl text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage ${
                        isSelected
                          ? 'bg-sage-soft text-sage border border-sage-border'
                          : 'bg-sage text-cream hover:bg-sage-hover'
                      }`}
                    >
                      {isSelected ? (
                        <>
                          <Check className="w-4 h-4" />
                          <span>Logged</span>
                        </>
                      ) : (
                        <span>Had this</span>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => onOpenCustomMeal(activeSlot)}
              className="w-full min-h-[56px] rounded-2xl border border-dashed border-hairline-strong bg-cream/60 hover:bg-linen text-ink text-[14px] font-medium flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage"
            >
              <Plus className="w-4 h-4 text-sage" />
              <span>Log another homemade meal</span>
            </button>
          </div>
        </div>
      ) : (
        /* Important Rules Tab */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-paper border border-hairline rounded-3xl px-5 py-2 sm:px-7 sm:py-3">
            {IMPORTANT_RULES.map((rule, index) => (
              <div
                key={rule.title}
                className="py-4 border-b border-hairline last:border-b-0 flex gap-4 items-start"
              >
                <span className="text-[14px] font-medium tabular-nums text-sage pt-0.5 shrink-0 w-7">
                  {String(index + 1).padStart(2, '0')}.
                </span>
                <div>
                  <h3 className="text-[16px] font-semibold text-ink leading-snug">{rule.title}</h3>
                  <p className="text-[14px] text-ink-muted mt-1 leading-relaxed">{rule.detail}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="bg-sage-soft/55 border border-sage-border rounded-3xl p-5">
              <h2 className="font-display text-lg font-medium text-ink">Remember</h2>
              <p className="text-[14px] text-ink-muted mt-2 leading-relaxed">
                Weight loss is a gradual process. You do not need to starve yourself to see steady
                change — you need consistency, balanced meals, movement, and patience.
              </p>
              <p className="text-[14px] font-medium text-sage mt-3">
                No starving, no guilt, just consistency.
              </p>
            </div>

            <div className="bg-paper border border-hairline rounded-3xl p-5 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-morning shrink-0 mt-0.5" />
              <p className="text-[13px] text-ink-muted leading-relaxed">{HEALTH_GUIDANCE_NOTE}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck,
  Footprints,
  Leaf,
  LineChart,
  Settings,
  ShieldCheck,
  Utensils,
} from 'lucide-react';
import { APP_MOTTO } from '@/lib/routine-data';

interface OnboardingViewProps {
  initialName?: string;
  onComplete: (userName: string) => void;
}

const APP_PARTS: {
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    title: 'Today',
    description: 'Your calm daily checklist for morning water, meals, gentle movement, and rest.',
    icon: CalendarCheck,
  },
  {
    title: 'Meals',
    description: 'Balanced everyday meal ideas, custom homemade logging, and the 7 important rules.',
    icon: Utensils,
  },
  {
    title: 'Exercise',
    description: 'An 8-week walking and strength guide with a background timer and 150-min weekly goal.',
    icon: Footprints,
  },
  {
    title: 'Progress',
    description: 'Weekly movement charts, habit check-ins, and waist tracking — optional weight, no fixed target.',
    icon: LineChart,
  },
  {
    title: 'Settings',
    description: 'Class-friendly reminders, timer alarm sound & vibration, and private JSON backup/restore.',
    icon: Settings,
  },
];

export function OnboardingView({ initialName = '', onComplete }: OnboardingViewProps) {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);

  const handleFinish = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = name.trim().slice(0, 40);
    if (!cleaned) {
      setError('Please enter your first name or a nickname so we can greet you.');
      return;
    }
    setError(null);
    onComplete(cleaned);
  };

  return (
    <div className="min-h-screen bg-cream text-ink flex flex-col items-center justify-center px-4 py-8 pt-safe pb-safe">
      <div className="w-full max-w-lg">
        {/* Minimal brand + progress dots */}
        <div className="flex items-center justify-between mb-6 px-1">
          <div className="inline-flex items-center gap-2 text-ink">
            <span className="w-8 h-8 rounded-xl bg-sage-soft border border-sage-border flex items-center justify-center text-sage">
              <Leaf className="w-4 h-4" />
            </span>
            <span className="font-display text-xl font-semibold tracking-tight">Steady</span>
          </div>

          <div className="flex items-center gap-1.5" aria-label={`Step ${step + 1} of 3`}>
            {[0, 1, 2].map((idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-all ${
                  idx === step
                    ? 'w-6 bg-sage'
                    : idx < step
                      ? 'w-3 bg-sage/45'
                      : 'w-2 bg-hairline-strong'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Step card */}
        <div className="bg-paper border border-hairline rounded-3xl p-6 sm:p-8 shadow-xs">
          <AnimatePresence mode="wait">
            {step === 0 ? (
              <motion.div
                key="welcome"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-5"
              >
                <div>
                  <p className="text-[12.5px] font-medium text-sage tracking-wide uppercase">
                    Welcome
                  </p>
                  <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-ink mt-1.5 text-balance">
                    A gentle journal for steady habits
                  </h1>
                </div>

                <p className="text-[15px] text-ink-muted leading-relaxed">
                  Steady helps you build sustainable habits around balanced meals, water, gentle
                  movement, and rest — without calorie counting, strict rules, or resetting streaks.
                </p>

                <div className="rounded-2xl bg-sage-soft/70 border border-sage-border px-4 py-3.5 text-[14px] text-ink font-medium">
                  &ldquo;{APP_MOTTO}&rdquo;
                </div>

                <div className="flex items-start gap-2.5 text-[13px] text-ink-muted leading-relaxed pt-1">
                  <ShieldCheck className="w-4 h-4 text-sage shrink-0 mt-0.5" />
                  <span>
                    100% private and offline. No account needed — everything stays saved directly
                    on your phone across refreshes and restarts.
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="w-full min-h-[50px] rounded-2xl bg-sage text-cream text-[14.5px] font-medium hover:bg-sage-hover transition-colors flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage"
                >
                  <span>See how it works</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </motion.div>
            ) : null}

            {step === 1 ? (
              <motion.div
                key="tour"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-5"
              >
                <div>
                  <p className="text-[12.5px] font-medium text-sage tracking-wide uppercase">
                    Quick tour
                  </p>
                  <h1 className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-ink mt-1">
                    What each part is for
                  </h1>
                </div>

                <div className="divide-y divide-hairline">
                  {APP_PARTS.map((part) => {
                    const Icon = part.icon;
                    return (
                      <div key={part.title} className="py-3 flex items-start gap-3.5">
                        <span className="w-9 h-9 rounded-xl bg-cream border border-hairline flex items-center justify-center text-sage shrink-0 mt-0.5">
                          <Icon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[15px] font-medium text-ink">{part.title}</p>
                          <p className="text-[13px] text-ink-muted leading-snug mt-0.5">
                            {part.description}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setStep(0)}
                    className="min-h-[48px] px-4 rounded-2xl border border-hairline-strong bg-paper text-ink text-[14px] font-medium hover:bg-linen transition-colors flex items-center gap-1.5"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="flex-1 min-h-[48px] rounded-2xl bg-sage text-cream text-[14.5px] font-medium hover:bg-sage-hover transition-colors flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage"
                  >
                    <span>Continue</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            ) : null}

            {step === 2 ? (
              <motion.form
                key="name"
                onSubmit={handleFinish}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-5"
              >
                <div>
                  <p className="text-[12.5px] font-medium text-sage tracking-wide uppercase">
                    Make it yours
                  </p>
                  <h1 className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-ink mt-1">
                    What should we call you?
                  </h1>
                  <p className="text-[14px] text-ink-muted mt-1.5 leading-relaxed">
                    We&apos;ll use your name to greet you gently each day.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="onboarding-name"
                    className="block text-[13px] font-medium text-ink-muted mb-1.5"
                  >
                    First name or nickname
                  </label>
                  <input
                    id="onboarding-name"
                    type="text"
                    value={name}
                    maxLength={40}
                    autoFocus
                    onChange={(e) => {
                      setName(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="e.g. Ama"
                    className="w-full min-h-[50px] rounded-2xl bg-cream border border-hairline-strong px-4 text-[16px] text-ink placeholder:text-ink-soft focus:outline-none focus:ring-2 focus:ring-sage"
                  />
                  {error ? (
                    <p className="text-[12.5px] text-danger mt-2">{error}</p>
                  ) : null}
                </div>

                <p className="text-[12.5px] text-ink-soft leading-relaxed">
                  Saved safely on this device — it won&apos;t disappear when you refresh, close the
                  app, or restart your phone. You can update it anytime in Settings.
                </p>

                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="min-h-[48px] px-4 rounded-2xl border border-hairline-strong bg-paper text-ink text-[14px] font-medium hover:bg-linen transition-colors flex items-center gap-1.5"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>
                  <button
                    type="submit"
                    className="flex-1 min-h-[48px] rounded-2xl bg-sage text-cream text-[14.5px] font-medium hover:bg-sage-hover transition-colors flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage"
                  >
                    <span>Start my journal</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </motion.form>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

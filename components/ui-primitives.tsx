'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Leaf, X } from 'lucide-react';

interface ProgressRingProps {
  value: number; // 0..1
  size?: number;
  strokeWidth?: number;
  centerLabel: string;
  subLabel?: string;
}

export function ProgressRing({
  value,
  size = 64,
  strokeWidth = 6,
  centerLabel,
  subLabel,
}: ProgressRingProps) {
  const clamped = Math.max(0, Math.min(1, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped);

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      aria-label={`${Math.round(clamped * 100)}% progress`}
    >
      <svg width={size} height={size} className="-rotate-90" viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#e3dfd3"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#3e6250"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-[stroke-dashoffset] duration-300 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
        <span className="text-sm font-semibold tabular-nums text-ink">{centerLabel}</span>
        {subLabel ? <span className="text-[10px] text-ink-muted mt-0.5">{subLabel}</span> : null}
      </div>
    </div>
  );
}

interface CheckRowProps {
  checked: boolean;
  onToggle: () => void;
  title: string;
  subtitle?: string;
  trailing?: React.ReactNode;
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
}

export function CheckRow({
  checked,
  onToggle,
  title,
  subtitle,
  trailing,
  secondaryAction,
}: CheckRowProps) {
  return (
    <div className="flex items-center gap-3 py-3.5 border-b border-hairline last:border-b-0 min-h-[56px]">
      <button
        type="button"
        onClick={onToggle}
        role="checkbox"
        aria-checked={checked}
        className="flex items-center gap-3.5 flex-1 min-w-0 text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage rounded-xl py-0.5"
      >
        <span
          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-all duration-150 border ${
            checked
              ? 'bg-sage border-sage text-white scale-100'
              : 'bg-paper border-hairline-strong text-transparent group-hover:border-sage'
          }`}
          aria-hidden="true"
        >
          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
        </span>
        <span className="flex-1 min-w-0">
          <span
            className={`block text-[15px] font-medium leading-snug transition-colors ${
              checked ? 'text-ink-muted line-through decoration-sage/50' : 'text-ink'
            }`}
          >
            {title}
          </span>
          {subtitle ? (
            <span className="block text-[13px] text-ink-muted mt-0.5 leading-snug truncate">
              {subtitle}
            </span>
          ) : null}
        </span>
      </button>

      {trailing ? <div className="shrink-0">{trailing}</div> : null}

      {secondaryAction ? (
        <button
          type="button"
          onClick={secondaryAction.onClick}
          className="min-h-[44px] px-3 text-[13px] font-medium text-sage hover:bg-sage-soft rounded-xl transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage"
        >
          {secondaryAction.label}
        </button>
      ) : null}
    </div>
  );
}

interface DrawerModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export function DrawerModal({ open, onClose, title, subtitle, children }: DrawerModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-ink/35 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full md:max-w-lg bg-cream rounded-t-3xl md:rounded-3xl border border-hairline shadow-xl max-h-[88vh] flex flex-col overflow-hidden"
          >
            <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1 rounded-full bg-hairline-strong" />
            </div>
            <div className="flex items-start justify-between gap-4 px-5 pt-4 md:pt-5 pb-3 border-b border-hairline shrink-0">
              <div className="min-w-0">
                <h2
                  id="drawer-modal-title"
                  className="font-display text-xl font-medium text-ink leading-tight"
                >
                  {title}
                </h2>
                {subtitle ? (
                  <p className="text-[13px] text-ink-muted mt-1 leading-snug">{subtitle}</p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-full text-ink-muted hover:text-ink hover:bg-linen transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-5 py-4 overflow-y-auto pb-safe">{children}</div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function ResilientImage({ src, alt, className = '', fallbackLabel }: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-sage-soft via-linen to-cream text-sage/70 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Leaf className="w-7 h-7 mb-1.5 opacity-60" />
        {fallbackLabel ? (
          <span className="text-xs font-medium text-ink-muted">{fallbackLabel}</span>
        ) : null}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function ToastBanner({ message }: { message: string | null }) {
  return (
    <AnimatePresence>
      {message ? (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-ink text-cream text-[13px] font-medium shadow-lg whitespace-nowrap max-w-[92vw] truncate"
        >
          {message}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export function SwitchToggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex items-center w-12 h-7 rounded-full transition-colors duration-150 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage focus-visible:ring-offset-2 focus-visible:ring-offset-cream ${
        checked ? 'bg-sage' : 'bg-hairline-strong'
      }`}
    >
      <span
        className={`inline-block w-5 h-5 rounded-full bg-paper shadow-sm transition-transform duration-150 ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

import { useEffect } from 'react';
import { motion } from 'motion/react';
import { Activity } from 'lucide-react';

interface DashboardEntranceProps {
  onComplete: () => void;
}

const EASE = [0.16, 1, 0.3, 1] as const;

export function DashboardEntrance({ onComplete }: DashboardEntranceProps) {
  useEffect(() => {
    const timer = window.setTimeout(onComplete, 1150);
    const onKey = () => onComplete();
    window.addEventListener('keydown', onKey, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [onComplete]);

  return (
    <motion.div
      key="finpulse-entrance"
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.025, filter: 'blur(6px)' }}
      transition={{ duration: 0.45, ease: EASE }}
      onClick={onComplete}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#000000] text-[#F8FAFC] select-none cursor-pointer overflow-hidden"
      role="presentation"
    >
      {/* Ambient Radial Obsidian Glow */}
      <motion.div
        initial={{ opacity: 0, scale: 0.7 }}
        animate={{ opacity: [0, 0.55, 0.35], scale: [0.7, 1.08, 1] }}
        transition={{ duration: 1.0, ease: EASE }}
        className="pointer-events-none absolute w-[480px] h-[480px] rounded-full bg-[radial-gradient(circle,rgba(56,189,248,0.18)_0%,rgba(129,140,248,0.08)_45%,transparent_72%)]"
      />

      {/* Subtle Orbital Ring */}
      <motion.div
        initial={{ opacity: 0, scale: 0.82, rotate: -18 }}
        animate={{ opacity: [0, 0.7, 0.4], scale: 1, rotate: 0 }}
        transition={{ duration: 0.9, ease: EASE }}
        className="pointer-events-none absolute w-72 h-72 rounded-full border border-[#38BDF8]/20"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.9, rotate: 12 }}
        animate={{ opacity: [0, 0.45, 0.25], scale: 1.08, rotate: 0 }}
        transition={{ duration: 1.05, ease: EASE }}
        className="pointer-events-none absolute w-96 h-96 rounded-full border border-[#818CF8]/15"
      />

      {/* Center Brand Reveal */}
      <div className="relative z-10 flex flex-col items-center text-center px-6">
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: EASE }}
          className="mb-4 w-12 h-12 rounded-xl border border-[#38BDF8]/40 bg-[#0A0A0A] flex items-center justify-center shadow-[0_0_28px_-4px_rgba(56,189,248,0.45)]"
        >
          <Activity className="w-6 h-6 text-[#38BDF8]" />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12, letterSpacing: '0.06em' }}
          animate={{ opacity: 1, y: 0, letterSpacing: '-0.03em' }}
          transition={{ duration: 0.55, delay: 0.08, ease: EASE }}
          className="font-display text-3xl sm:text-4xl font-extrabold text-[#F8FAFC]"
        >
          FinPulse <span className="text-[#38BDF8]">AI</span>
        </motion.div>

        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.22, ease: EASE }}
          className="mt-2 text-xs sm:text-sm font-mono text-[#94A3B8]"
        >
          Global Equities · Futures · FX · Macro Intelligence
        </motion.p>

        {/* Precision Gradient Progress Line */}
        <div className="mt-6 w-52 h-[2px] rounded-full bg-[#171717] overflow-hidden">
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: '0%' }}
            transition={{ duration: 0.88, delay: 0.12, ease: EASE }}
            className="h-full w-full bg-gradient-to-r from-[#38BDF8] via-[#818CF8] to-[#10B981]"
          />
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.6 }}
        transition={{ delay: 0.45, duration: 0.4 }}
        className="absolute bottom-7 text-[11px] font-mono text-[#71717a]"
      >
        Click anywhere to skip
      </motion.div>
    </motion.div>
  );
}

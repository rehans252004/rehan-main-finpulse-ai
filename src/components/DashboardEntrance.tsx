import { useEffect } from 'react';
import { motion } from 'motion/react';

interface DashboardEntranceProps {
  onComplete: () => void;
}

const EASE = [0.16, 1, 0.3, 1] as const;

export function DashboardEntrance({ onComplete }: DashboardEntranceProps) {
  useEffect(() => {
    const timer = window.setTimeout(onComplete, 1050);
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
      initial={{ clipPath: 'inset(0% 0% 0% 0%)', opacity: 1 }}
      animate={{ clipPath: 'inset(0% 0% 0% 0%)', opacity: 1 }}
      exit={{
        clipPath: 'inset(0% 0% 100% 0%)',
        transition: { duration: 0.55, ease: EASE },
      }}
      onClick={onComplete}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#000000] text-[#F8FAFC] select-none cursor-pointer overflow-hidden"
      role="presentation"
    >
      {/* Subtle Ambient Aurora Glow */}
      <motion.div
        initial={{ opacity: 0, scale: 0.88 }}
        animate={{ opacity: [0, 0.65, 0.45], scale: [0.88, 1.04, 1] }}
        transition={{ duration: 0.9, ease: EASE }}
        className="pointer-events-none absolute w-[640px] h-[320px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(56,189,248,0.16)_0%,rgba(129,140,248,0.09)_45%,transparent_72%)] blur-2xl"
      />

      <div className="relative z-10 flex flex-col items-center text-center px-6">
        {/* Precision SVG Market Pulse Draw */}
        <svg
          width="136"
          height="46"
          viewBox="0 0 136 46"
          fill="none"
          aria-hidden="true"
          className="mb-5 overflow-visible"
        >
          <defs>
            <linearGradient id="entrancePulseGrad" x1="4" y1="23" x2="132" y2="23" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.2" />
              <stop offset="45%" stopColor="#38BDF8" />
              <stop offset="78%" stopColor="#818CF8" />
              <stop offset="100%" stopColor="#10B981" />
            </linearGradient>
          </defs>
          <motion.path
            d="M4 27 H34 L43 17 L53 36 L65 8 L77 32 L86 21 H132"
            stroke="url(#entrancePulseGrad)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0.4 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.62, ease: EASE }}
          />
          <motion.circle
            cx="132"
            cy="21"
            r="3"
            fill="#10B981"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: [0, 1.4, 1], opacity: [0, 1, 0.9] }}
            transition={{ duration: 0.35, delay: 0.52, ease: EASE }}
          />
        </svg>

        {/* Masked Kinetic Wordmark Reveal */}
        <div className="overflow-hidden">
          <motion.div
            initial={{ y: '115%', opacity: 0 }}
            animate={{ y: '0%', opacity: 1 }}
            transition={{ duration: 0.55, delay: 0.1, ease: EASE }}
            className="font-display text-4xl sm:text-5xl font-extrabold tracking-[-0.035em] text-[#F8FAFC]"
          >
            FinPulse <span className="bg-gradient-to-r from-[#38BDF8] to-[#818CF8] bg-clip-text text-transparent">AI</span>
          </motion.div>
        </div>

        {/* Expanding Horizon Hairline */}
        <motion.div
          initial={{ scaleX: 0, opacity: 0 }}
          animate={{ scaleX: 1, opacity: 1 }}
          transition={{ duration: 0.58, delay: 0.2, ease: EASE }}
          className="mt-4 h-px w-44 origin-center bg-gradient-to-r from-transparent via-[#38BDF8]/70 to-transparent"
        />

        {/* Masked Subtitle */}
        <div className="overflow-hidden mt-3">
          <motion.p
            initial={{ y: '110%', opacity: 0 }}
            animate={{ y: '0%', opacity: 1 }}
            transition={{ duration: 0.48, delay: 0.28, ease: EASE }}
            className="text-xs sm:text-sm font-mono tracking-[0.04em] text-[#94A3B8]"
          >
            Markets · Quant Risk · ATS Intelligence
          </motion.p>
        </div>
      </div>
    </motion.div>
  );
}

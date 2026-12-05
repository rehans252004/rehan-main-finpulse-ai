import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { RefreshCw, ShieldCheck } from 'lucide-react';

interface CaptchaGateProps {
  onVerified: () => void;
}

const EASE = [0.16, 1, 0.3, 1] as const;
const CAPTCHA_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateCaptchaCode(length = 6): string {
  const bytes = new Uint32Array(length);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 1_000_000);
    }
  }
  let code = '';
  for (let i = 0; i < length; i++) {
    code += CAPTCHA_ALPHABET[bytes[i] % CAPTCHA_ALPHABET.length];
  }
  return code;
}

export function CaptchaGate({ onVerified }: CaptchaGateProps) {
  const [code, setCode] = useState<string>(() => generateCaptchaCode(6));
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const drawCaptcha = useCallback((targetCode: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = 264;
    const height = 68;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Obsidian background
    ctx.fillStyle = '#050507';
    ctx.fillRect(0, 0, width, height);

    // Subtle grid lines
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 22; x < width; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 17; y < height; y += 17) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Interference curves
    const strokeColors = [
      'rgba(56, 189, 248, 0.32)',
      'rgba(129, 140, 248, 0.28)',
      'rgba(148, 163, 184, 0.22)',
    ];
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = strokeColors[i % strokeColors.length];
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      const y1 = 10 + Math.random() * (height - 20);
      const y2 = 10 + Math.random() * (height - 20);
      ctx.moveTo(4, y1);
      ctx.bezierCurveTo(
        width * 0.33,
        Math.random() * height,
        width * 0.66,
        Math.random() * height,
        width - 4,
        y2
      );
      ctx.stroke();
    }

    // Noise dots
    for (let i = 0; i < 42; i++) {
      ctx.fillStyle =
        i % 2 === 0 ? 'rgba(56, 189, 248, 0.25)' : 'rgba(248, 250, 252, 0.16)';
      ctx.beginPath();
      ctx.arc(Math.random() * width, Math.random() * height, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Characters with rotation & jitter
    const glyphPalette = ['#F8FAFC', '#38BDF8', '#E2E8F0', '#A5B4FC', '#F8FAFC', '#7DD3FC'];
    const step = (width - 36) / targetCode.length;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';

    for (let i = 0; i < targetCode.length; i++) {
      const ch = targetCode[i];
      const x = 22 + i * step + step * 0.42 + (Math.random() - 0.5) * 4;
      const y = height / 2 + (Math.random() - 0.5) * 10;
      const angle = (Math.random() - 0.5) * 0.36;
      const fontSize = 25 + Math.floor(Math.random() * 4);

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.font = `700 ${fontSize}px "Outfit", ui-sans-serif, system-ui, sans-serif`;
      ctx.fillStyle = glyphPalette[i % glyphPalette.length];
      ctx.fillText(ch, 0, 0);
      ctx.restore();
    }
  }, []);

  useEffect(() => {
    drawCaptcha(code);
  }, [code, drawCaptcha]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const refreshCode = useCallback(() => {
    setCode(generateCaptchaCode(6));
    setInput('');
    setError(null);
    inputRef.current?.focus();
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (verified) return;

    const cleaned = input.trim().toUpperCase();
    if (!cleaned) {
      setError('Please enter the 6-character security code.');
      return;
    }

    if (cleaned === code) {
      setError(null);
      setVerified(true);
      window.setTimeout(() => {
        onVerified();
      }, 220);
      return;
    }

    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    setInput('');
    if (nextAttempts >= 3) {
      setAttempts(0);
      setCode(generateCaptchaCode(6));
      setError('Code mismatch. A fresh verification code has been generated.');
    } else {
      setError('Incorrect code. Please check the characters and try again.');
    }
    inputRef.current?.focus();
  };

  return (
    <motion.div
      key="finpulse-captcha-gate"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.22, ease: EASE } }}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#000000] text-[#F8FAFC] px-4 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="captcha-gate-title"
    >
      {/* Subtle Ambient Glow matching DashboardEntrance */}
      <div className="pointer-events-none absolute w-[560px] h-[300px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(56,189,248,0.14)_0%,rgba(129,140,248,0.08)_45%,transparent_72%)] blur-2xl" />

      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: EASE }}
        className="relative z-10 w-full max-w-md rounded-2xl border border-[#222222] bg-[#0A0A0A] p-6 sm:p-7 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#222222]">
          <div>
            <div className="font-display text-xl font-extrabold tracking-[-0.03em] text-[#F8FAFC]">
              FinPulse <span className="text-[#38BDF8]">AI</span>
            </div>
            <p id="captcha-gate-title" className="mt-0.5 text-xs text-[#94A3B8]">
              Security Verification · Confirm human access
            </p>
          </div>
          <div className="w-9 h-9 rounded-xl border border-[#222222] bg-[#000000] flex items-center justify-center text-[#38BDF8] shrink-0">
            <ShieldCheck className="w-4.5 h-4.5" />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="flex-1 rounded-xl border border-[#222222] bg-[#050507] overflow-hidden flex items-center justify-center">
              <canvas
                ref={canvasRef}
                width={264}
                height={68}
                className="w-[264px] h-[68px] select-none"
                aria-label="Security verification code image"
              />
            </div>
            <button
              type="button"
              onClick={refreshCode}
              title="Generate a new verification code"
              aria-label="Generate a new verification code"
              className="h-[68px] px-3.5 rounded-xl border border-[#222222] bg-[#000000] hover:bg-[#171717] hover:border-[#38BDF8]/50 text-[#94A3B8] hover:text-[#F8FAFC] transition-colors flex items-center justify-center shrink-0"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          <div>
            <label
              htmlFor="captcha-code-input"
              className="block text-xs font-medium text-[#94A3B8] mb-1.5"
            >
              Enter the 6 characters shown above
            </label>
            <input
              ref={inputRef}
              id="captcha-code-input"
              type="text"
              value={input}
              onChange={(e) => {
                setInput(e.target.value.toUpperCase());
                if (error) setError(null);
              }}
              maxLength={8}
              autoComplete="off"
              spellCheck={false}
              placeholder="e.g. K7M4P9"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#222222] bg-[#000000] text-sm font-mono tracking-[0.22em] uppercase text-[#F8FAFC] placeholder:text-[#71717A] placeholder:tracking-normal placeholder:normal-case focus:outline-none focus:border-[#38BDF8]"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-[#F43F5E]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={verified}
            className="w-full ai-cta py-2.5 px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-80"
          >
            {verified ? (
              <>
                <ShieldCheck className="w-4 h-4" />
                <span>Verified · Entering Terminal</span>
              </>
            ) : (
              <span>Verify &amp; Enter Dashboard</span>
            )}
          </button>
        </form>
      </motion.div>
    </motion.div>
  );
}

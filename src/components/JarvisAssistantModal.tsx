import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send, Volume2, VolumeX, X, Loader2 } from 'lucide-react';
import type {
  ActiveModule,
  AssistantAction,
  AssistantCommandResponse,
} from '../types/finance';
import { safeFetchJson } from '../utils/safeFetch';

interface JarvisAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeModule: ActiveModule;
  selectedTicker: string;
  onExecuteAction: (action: AssistantAction) => string | null;
  onLogQuery?: (entry: string) => void;
}

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  actionSummary?: string | null;
  followUps?: string[];
}

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResult {
  0: SpeechRecognitionAlternative;
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResult>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const SAMPLE_PROMPTS = [
  'Show top gainers',
  'Check correlation anomalies',
  'Compare NVDA and AMD',
  'Semiconductor stocks',
  'Company news for Meta',
  'Backtest NVDA strategy performance',
  'Open multi-asset Market Screener',
];

export function JarvisAssistantModal({
  isOpen,
  onClose,
  activeModule,
  selectedTicker,
  onExecuteAction,
  onLogQuery,
}: JarvisAssistantModalProps) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'FinPulse Assistant ready. Ask for market metrics, company comparisons, sector heatmaps, risk diagnostics, research reports, or finance career opportunities using text or voice.',
      followUps: SAMPLE_PROMPTS.slice(0, 3),
    },
  ]);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 60);
    } else {
      if (recognitionRef.current && isListening) {
        recognitionRef.current.stop();
        setIsListening(false);
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }
  }, [isOpen]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [turns, loading]);

  const speakText = (text: string) => {
    if (!voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.03;
    window.speechSynthesis.speak(utterance);
  };

  const submitCommand = async (rawText: string) => {
    const command = rawText.trim();
    if (!command || loading) return;

    setInput('');
    setVoiceError(null);
    const userTurn: ChatTurn = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: command,
    };
    setTurns((prev) => [...prev, userTurn]);
    setLoading(true);

    try {
      const res = await safeFetchJson<AssistantCommandResponse>('/api/assistant/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          command,
          activeModule,
          selectedTicker,
        }),
      });
      if (!res.ok || !res.data) {
        throw new Error(res.errorMessage || 'Assistant command failed');
      }

      const payload = res.data;
      const actionSummary = payload.action ? onExecuteAction(payload.action) : null;
      if (onLogQuery) {
        onLogQuery(
          `[${new Date().toISOString().slice(11, 19)}Z] "${command}" -> ${
            actionSummary || payload.action?.type || 'query'
          }`
        );
      }

      const assistantTurn: ChatTurn = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: payload.reply,
        actionSummary,
        followUps: payload.suggestedFollowUps,
      };
      setTurns((prev) => [...prev, assistantTurn]);
      if (payload.spokenSummary) {
        speakText(payload.spokenSummary);
      }
    } catch (err) {
      setTurns((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: 'assistant',
          text:
            err instanceof Error
              ? err.message
              : 'Unable to process command right now.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const toggleVoiceRecognition = () => {
    setVoiceError(null);
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceError(
        'Voice recognition is not supported in this browser. Type your command below instead.'
      );
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      setIsListening(false);
      if (transcript) {
        submitCommand(transcript);
      }
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      setVoiceError(
        event.error === 'not-allowed'
          ? 'Microphone permission was denied. Enable microphone access or use text commands.'
          : `Voice capture error: ${event.error}`
      );
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#000000]/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="FinPulse AI Assistant"
    >
      <div className="w-full max-w-lg bg-white dark:bg-[#0A0A0A] border-l border-slate-200 dark:border-[#222222] h-full flex flex-col shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#222222] flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
              FinPulse <span className="text-[#38BDF8]">AI</span> Command Assistant
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Voice &amp; text navigation, market queries, and analytical workflows
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const next = !voiceEnabled;
                setVoiceEnabled(next);
                if (!next && 'speechSynthesis' in window) {
                  window.speechSynthesis.cancel();
                }
              }}
              aria-label={voiceEnabled ? 'Mute voice readout' : 'Enable voice readout'}
              title={voiceEnabled ? 'Voice readout on' : 'Voice readout off'}
              className={`p-2 rounded-lg border text-xs transition-colors ${
                voiceEnabled
                  ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-sky-700 dark:text-[#38BDF8]'
                  : 'border-slate-200 dark:border-[#222222] text-slate-600 dark:text-[#94A3B8] hover:bg-slate-50 dark:hover:bg-[#171717]'
              }`}
            >
              {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close AI Assistant"
              className="p-2 rounded-lg border border-slate-200 dark:border-[#222222] text-slate-600 dark:text-[#94A3B8] hover:bg-slate-50 dark:hover:bg-[#171717]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Message Feed */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-4">
          {turns.map((turn) => (
            <div
              key={turn.id}
              className={`flex flex-col ${
                turn.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[90%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                  turn.role === 'user'
                    ? 'ai-cta'
                    : 'bg-slate-100 dark:bg-[#000000] text-slate-800 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#222222]'
                }`}
              >
                {turn.text}
                {turn.actionSummary && (
                  <div className="mt-2 pt-2 border-t border-slate-200 dark:border-[#222222] text-xs font-mono text-sky-700 dark:text-[#38BDF8]">
                    Action executed: {turn.actionSummary}
                  </div>
                )}
              </div>

              {turn.role === 'assistant' && turn.followUps && turn.followUps.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {turn.followUps.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => submitCommand(prompt)}
                      className="px-2.5 py-1 text-xs rounded-md border border-slate-200 dark:border-[#222222] text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC] hover:bg-slate-50 dark:hover:bg-[#171717] text-left transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-[#38BDF8]">
              <Loader2 className="w-4 h-4 animate-spin" />
              Processing financial query...
            </div>
          )}
        </div>

        {/* Quick Commands Bar */}
        <div className="px-5 py-2.5 border-t border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000]">
          <div className="text-xs font-medium text-slate-500 dark:text-[#8E8E93] mb-1.5">
            Sample Commands
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_PROMPTS.slice(0, 3).map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => submitCommand(sample)}
                className="px-2.5 py-1 text-xs rounded-md bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-[#222222] text-slate-700 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#171717]"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>

        {/* Input & Voice Controls */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitCommand(input);
          }}
          className="p-4 border-t border-slate-200 dark:border-[#222222] space-y-2"
        >
          {voiceError && (
            <div className="text-xs text-[#F43F5E]">{voiceError}</div>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleVoiceRecognition}
              aria-label={isListening ? 'Stop voice capture' : 'Start voice command'}
              className={`p-2.5 rounded-lg border transition-colors shrink-0 ${
                isListening
                  ? 'border-[#F43F5E] bg-[#F43F5E] text-white ai-pulse-ring'
                  : 'border-slate-200 dark:border-[#222222] text-slate-700 dark:text-[#94A3B8] hover:bg-slate-50 dark:hover:bg-[#171717]'
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isListening
                  ? 'Listening for voice command...'
                  : 'Ask FinPulse or issue a navigation command...'
              }
              aria-label="FinPulse AI command input"
              className="flex-1 px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-[#222222] bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
            />

            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send command"
              className="ai-cta p-2.5 rounded-lg disabled:opacity-50 shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

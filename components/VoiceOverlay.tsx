'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Mic, MicOff, PhoneOff, Send, VolumeX } from 'lucide-react';
import { base64ToFloat32, computeRmsAmplitude, float32ToInt16Base64 } from '@/lib/audio-utils';
import type { MemoryItem } from '@/lib/ihab-persona';
import type { MemoryCategory, UserSettings } from '@/lib/validation';
import { AiOrb, type OrbState } from './AiOrb';

interface VoiceOverlayProps {
  isOpen: boolean;
  onClose: (transcriptLog: Array<{ role: 'user' | 'assistant'; text: string }>) => void;
  settings: UserSettings;
  memories: MemoryItem[];
  userName: string | null;
  onSaveMemory: (memory: { content: string; category: MemoryCategory; importance: number }) => void;
  onProposeTask: (task: { title: string; details: string; toolName: string }) => void;
}

const VISUALIZER_BARS = [
  0.35, 0.55, 0.78, 0.92, 0.68, 0.85, 1.0, 0.76, 0.9, 0.64, 0.88, 0.95, 0.72, 0.58, 0.42, 0.3,
];

export function VoiceOverlay(props: VoiceOverlayProps) {
  if (!props.isOpen) return null;
  return <VoiceSessionDialog {...props} />;
}

function VoiceSessionDialog({
  onClose,
  settings,
  memories,
  userName,
  onSaveMemory,
  onProposeTask,
}: VoiceOverlayProps) {
  const prefersReducedMotion = useReducedMotion();
  const [status, setStatus] = useState<'connecting' | 'ready' | 'error'>('connecting');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [orbState, setOrbState] = useState<OrbState>('thinking');
  const [amplitude, setAmplitude] = useState(0);
  const [userTranscript, setUserTranscript] = useState('');
  const [assistantTranscript, setAssistantTranscript] = useState('');
  const [quickText, setQuickText] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef<number>(0);
  const isMutedRef = useRef<boolean>(false);
  const transcriptLogRef = useRef<Array<{ role: 'user' | 'assistant'; text: string }>>([]);
  const currentAssistantTurnRef = useRef<string>('');
  const currentUserTurnRef = useRef<string>('');

  const clearPlaybackQueue = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
    activeSourcesRef.current.clear();
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }
    setOrbState('listening');
    setAmplitude(0);
  }, []);

  const teardownSession = useCallback(() => {
    clearPlaybackQueue();
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (inputCtxRef.current) {
      void inputCtxRef.current.close();
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      void outputCtxRef.current.close();
      outputCtxRef.current = null;
    }
    if (wsRef.current) {
      try {
        if (wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'close' }));
        }
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
  }, [clearPlaybackQueue]);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    let cancelled = false;
    transcriptLogRef.current = [];
    currentAssistantTurnRef.current = '';
    currentUserTurnRef.current = '';

    const start = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            sampleRate: 16000,
            echoCancellation: true,
            noiseSuppression: true,
          },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        mediaStreamRef.current = stream;

        const inputCtx = new AudioContext({ sampleRate: 16000 });
        const outputCtx = new AudioContext({ sampleRate: 24000 });
        inputCtxRef.current = inputCtx;
        outputCtxRef.current = outputCtx;
        nextStartTimeRef.current = outputCtx.currentTime;

        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const ws = new WebSocket(`${protocol}//${window.location.host}/api/live`);
        wsRef.current = ws;

        ws.onopen = () => {
          if (cancelled) return;
          ws.send(
            JSON.stringify({
              type: 'setup',
              voiceName: settings.voiceName,
              dialectTone: settings.dialectTone,
              memories: memories.filter((m) => m.active).slice(0, 12),
              userName,
            })
          );
        };

        ws.onmessage = (event) => {
          if (cancelled) return;
          let msg: Record<string, unknown>;
          try {
            msg = JSON.parse(event.data as string) as Record<string, unknown>;
          } catch {
            return;
          }

          if (msg.type === 'ready') {
            setStatus('ready');
            setOrbState('listening');
          } else if (msg.type === 'audio' && typeof msg.data === 'string') {
            const float32 = base64ToFloat32(msg.data);
            const amp = computeRmsAmplitude(float32);
            setOrbState('speaking');
            setAmplitude(amp);

            const ctx = outputCtxRef.current;
            if (ctx && float32.length > 0) {
              const audioBuffer = ctx.createBuffer(1, float32.length, 24000);
              audioBuffer.getChannelData(0).set(float32);

              const source = ctx.createBufferSource();
              source.buffer = audioBuffer;
              source.connect(ctx.destination);

              const now = ctx.currentTime;
              const startTime = Math.max(now, nextStartTimeRef.current);
              source.start(startTime);
              nextStartTimeRef.current = startTime + audioBuffer.duration;

              activeSourcesRef.current.add(source);
              source.onended = () => {
                activeSourcesRef.current.delete(source);
                if (activeSourcesRef.current.size === 0) {
                  setOrbState('listening');
                  setAmplitude(0.05);
                }
              };
            }
          } else if (msg.type === 'interrupted') {
            clearPlaybackQueue();
          } else if (msg.type === 'inputTranscript' && typeof msg.text === 'string') {
            currentUserTurnRef.current += msg.text;
            setUserTranscript(currentUserTurnRef.current);
          } else if (msg.type === 'outputTranscript' && typeof msg.text === 'string') {
            currentAssistantTurnRef.current += msg.text;
            setAssistantTranscript(currentAssistantTurnRef.current);
          } else if (msg.type === 'turnComplete') {
            if (currentUserTurnRef.current.trim()) {
              transcriptLogRef.current.push({
                role: 'user',
                text: currentUserTurnRef.current.trim(),
              });
              currentUserTurnRef.current = '';
            }
            if (currentAssistantTurnRef.current.trim()) {
              transcriptLogRef.current.push({
                role: 'assistant',
                text: currentAssistantTurnRef.current.trim(),
              });
              currentAssistantTurnRef.current = '';
            }
          } else if (msg.type === 'memory_saved' && msg.memory) {
            onSaveMemory(
              msg.memory as { content: string; category: MemoryCategory; importance: number }
            );
          } else if (msg.type === 'agent_task' && msg.task) {
            onProposeTask(msg.task as { title: string; details: string; toolName: string });
          } else if (msg.type === 'error' && typeof msg.message === 'string') {
            setStatus('error');
            setErrorMsg(msg.message);
            setOrbState('error');
          }
        };

        ws.onerror = () => {
          if (cancelled) return;
          setStatus('error');
          setErrorMsg('تعذر الاتصال بخادم الصوت المباشر.');
          setOrbState('error');
        };

        const source = inputCtx.createMediaStreamSource(stream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        processor.onaudioprocess = (e) => {
          if (cancelled || isMutedRef.current) return;
          const socket = wsRef.current;
          if (!socket || socket.readyState !== WebSocket.OPEN) return;

          const inputData = e.inputBuffer.getChannelData(0);
          const amp = computeRmsAmplitude(inputData);
          if (activeSourcesRef.current.size === 0) {
            setAmplitude(amp);
          }
          const base64 = float32ToInt16Base64(inputData);
          socket.send(JSON.stringify({ type: 'audio', data: base64 }));
        };

        source.connect(processor);
        processor.connect(inputCtx.destination);
      } catch (err) {
        if (cancelled) return;
        setStatus('error');
        setErrorMsg(
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'محتاجين إذن الميكروفون عشان تبدأ المكالمة الصوتية.'
            : 'تعذر تشغيل الميكروفون أو الاتصال الصوتي.'
        );
        setOrbState('error');
      }
    };

    void start();

    return () => {
      cancelled = true;
      teardownSession();
    };
  }, [
    settings.voiceName,
    settings.dialectTone,
    memories,
    userName,
    onSaveMemory,
    onProposeTask,
    clearPlaybackQueue,
    teardownSession,
  ]);

  const handleEndCall = () => {
    if (currentUserTurnRef.current.trim()) {
      transcriptLogRef.current.push({ role: 'user', text: currentUserTurnRef.current.trim() });
    }
    if (currentAssistantTurnRef.current.trim()) {
      transcriptLogRef.current.push({
        role: 'assistant',
        text: currentAssistantTurnRef.current.trim(),
      });
    }
    const log = [...transcriptLogRef.current];
    teardownSession();
    onClose(log);
  };

  const handleSendTextInCall = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickText.trim();
    if (!trimmed || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: 'text', text: trimmed }));
    transcriptLogRef.current.push({ role: 'user', text: trimmed });
    setUserTranscript(trimmed);
    setQuickText('');
  };

  const effectiveOrbState: OrbState = status === 'error' ? 'error' : orbState;
  const activeEnergy =
    status === 'error' ? 0.15 : isMuted ? 0.08 : Math.max(0.18, Math.min(1, amplitude * 2.4 + 0.18));

  return (
    <motion.div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="مكالمة صوتية مباشرة مع إيهاب"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="fixed inset-0 z-50 bg-[#050714]/96 backdrop-blur-2xl flex flex-col justify-between p-6 sm:p-10 overflow-hidden"
    >
      {/* Ambient midnight glow behind voice orb */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            effectiveOrbState === 'error'
              ? 'radial-gradient(circle at 50% 45%, rgba(239,68,68,0.18), transparent 65%)'
              : effectiveOrbState === 'speaking'
                ? 'radial-gradient(circle at 50% 45%, rgba(236,72,153,0.2), rgba(124,58,237,0.16) 45%, transparent 72%)'
                : 'radial-gradient(circle at 50% 45%, rgba(34,211,238,0.16), rgba(124,58,237,0.18) 45%, transparent 72%)',
        }}
      />

      {/* Top Voice Session Header */}
      <div className="relative z-10 flex items-center justify-between max-w-3xl w-full mx-auto">
        <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm text-[#9AA3C2]">
          <span className="font-[family-name:var(--font-display)] font-semibold text-[#F5F7FF]">
            IHAB AI Voice
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5 text-[#F5F7FF]">
            {isMuted ? <MicOff className="w-3.5 h-3.5 text-rose-400" /> : <Mic className="w-3.5 h-3.5 text-[#22D3EE]" />}
            <span>
              {status === 'connecting'
                ? 'جاري تجهيز الاتصال...'
                : status === 'error'
                  ? 'تعذر الاتصال'
                  : orbState === 'speaking'
                    ? 'إيهاب بيتكلم'
                    : isMuted
                      ? 'الميكروفون مكتوم'
                      : 'بيسمعك دلوقتي'}
            </span>
          </span>
          <span aria-hidden="true">·</span>
          <span>صوت {settings.voiceName}</span>
        </div>

        <button
          type="button"
          onClick={handleEndCall}
          className="min-h-[40px] px-4 rounded-xl glass-panel border border-white/[0.12] text-xs font-medium text-[#F5F7FF] hover:border-[#8B5CF6]/50 transition-colors whitespace-nowrap"
        >
          إغلاق
        </button>
      </div>

      {/* Central Crystal Orb + Audio Waveform Bars + Transcripts */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center space-y-6 max-w-2xl w-full mx-auto">
        <AiOrb state={effectiveOrbState} amplitude={amplitude} size="voice" />

        {/* Real-Time Neon Audio Visualizer */}
        {status !== 'error' && (
          <div
            aria-label="مؤشر نشاط الصوت المباشر"
            className="flex items-center justify-center gap-1.5 h-10"
          >
            {VISUALIZER_BARS.map((weight, idx) => {
              const scaleY = prefersReducedMotion ? 0.35 : Math.max(0.18, activeEnergy * weight);
              return (
                <motion.span
                  key={idx}
                  className="w-1.5 h-8 rounded-full origin-center"
                  style={{
                    background:
                      effectiveOrbState === 'speaking'
                        ? 'linear-gradient(to top, #7C3AED, #EC4899)'
                        : 'linear-gradient(to top, #3B82F6, #22D3EE)',
                  }}
                  animate={
                    prefersReducedMotion
                      ? { scaleY: 0.3 }
                      : {
                          scaleY: [scaleY * 0.55, scaleY, scaleY * 0.45],
                        }
                  }
                  transition={{
                    duration: 0.55 + (idx % 4) * 0.12,
                    repeat: Infinity,
                    ease: 'easeInOut',
                    delay: idx * 0.04,
                  }}
                />
              );
            })}
          </div>
        )}

        {errorMsg ? (
          <div
            role="alert"
            className="px-4 py-3 rounded-2xl bg-rose-500/12 border border-rose-400/35 text-sm text-rose-200 max-w-md backdrop-blur-md"
          >
            {errorMsg}
          </div>
        ) : (
          <div className="space-y-3 w-full min-h-[84px]">
            {userTranscript && (
              <p dir="auto" className="text-sm text-[#22D3EE] leading-relaxed">
                أنت: {userTranscript}
              </p>
            )}
            {assistantTranscript ? (
              <p dir="auto" className="text-lg sm:text-xl font-medium text-[#F5F7FF] leading-relaxed">
                {assistantTranscript}
              </p>
            ) : (
              <p className="text-sm text-[#9AA3C2]">
                اتكلم عادي بالعامية المصرية، وتقدر تقاطعني في أي وقت.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Bottom Voice Controls */}
      <div className="relative z-10 max-w-xl w-full mx-auto space-y-4">
        <form onSubmit={handleSendTextInCall} className="flex items-center gap-2">
          <input
            type="text"
            dir={quickText ? 'auto' : 'rtl'}
            value={quickText}
            onChange={(e) => setQuickText(e.target.value)}
            placeholder="أو ابعت رسالة سريعة أثناء المكالمة"
            aria-label="إرسال رسالة نصية أثناء المكالمة"
            className="flex-1 glass-panel border border-[#8B5CF6]/35 rounded-xl px-4 py-2.5 text-sm text-[#F5F7FF] placeholder-[#9AA3C2]/75 focus:outline-none focus:border-[#22D3EE]/60"
          />
          <button
            type="submit"
            disabled={!quickText.trim() || status !== 'ready'}
            aria-label="إرسال الرسالة في المكالمة"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white hover:brightness-110 disabled:opacity-40 transition-all"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>

        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => setIsMuted((prev) => !prev)}
            aria-label={isMuted ? 'تشغيل الميكروفون' : 'كتم الميكروفون'}
            className={`min-w-[54px] min-h-[54px] rounded-full flex items-center justify-center border transition-all ${
              isMuted
                ? 'bg-rose-500/20 border-rose-400/45 text-rose-200'
                : 'glass-panel border-[#22D3EE]/35 text-[#22D3EE] hover:border-[#22D3EE]/70'
            }`}
          >
            {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          {orbState === 'speaking' && (
            <button
              type="button"
              onClick={clearPlaybackQueue}
              className="min-h-[54px] px-5 rounded-full bg-[#8B5CF6]/20 border border-[#A855F7]/50 text-[#E9D5FF] text-sm font-medium flex items-center gap-2 hover:bg-[#8B5CF6]/30 transition-colors whitespace-nowrap"
            >
              <VolumeX className="w-4 h-4" />
              <span>قاطع إيهاب</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleEndCall}
            aria-label="إنهاء المكالمة الصوتية"
            className="min-h-[54px] px-6 rounded-full bg-gradient-to-r from-rose-600 to-pink-600 text-white text-sm font-semibold flex items-center gap-2 shadow-[0_0_24px_rgba(244,63,94,0.4)] hover:brightness-110 transition-all whitespace-nowrap"
          >
            <PhoneOff className="w-4 h-4" />
            <span>إنهاء المكالمة</span>
          </button>
        </div>
      </div>
    </motion.div>
  );
}

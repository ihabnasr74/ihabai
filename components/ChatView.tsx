'use client';

import React, { useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { motion } from 'motion/react';
import gsap from 'gsap';
import Lenis from 'lenis';
import {
  Brain,
  Calculator,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FileText,
  Globe,
  Play,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { AgentTaskRecord, ChatSource, MessageRecord } from '@/lib/ihab-store';
import { AiOrb, type OrbState } from './AiOrb';

export interface LiveToolNotice {
  id: string;
  name: string;
  summary: string;
}

interface ChatViewProps {
  messages: MessageRecord[];
  streamingText: string;
  streamingSources: ChatSource[];
  liveTools: LiveToolNotice[];
  isStreaming: boolean;
  orbState: OrbState;
  errorBanner: string | null;
  onDismissError: () => void;
  onQuickPrompt: (prompt: string) => void;
  onOpenVoice: () => void;
  tasks: AgentTaskRecord[];
  executingTaskId: string | null;
  onApproveAndExecuteTask: (task: AgentTaskRecord) => void;
  onDismissTask: (taskId: string) => void;
  memoriesUsedCount: number;
  composerSlot: React.ReactNode;
}

const QUICK_STARTERS = [
  {
    icon: CalendarClock,
    iconClass: 'text-[#22D3EE]',
    borderHover: 'hover:border-[#22D3EE]/50',
    title: 'تخطيط اليوم',
    subtitle: 'رتب مهامي وأولوياتي',
    prompt: 'بقولك إيه يا إيهاب، عايز نرتب خطة شغلي النهاردة ونقسم المهام بطريقة عملية.',
  },
  {
    icon: Globe,
    iconClass: 'text-[#EC4899]',
    borderHover: 'hover:border-[#EC4899]/50',
    title: 'بحث الويب',
    subtitle: 'أحدث الأخبار بالمصادر',
    prompt: 'إيه أحدث أخبار وتطورات الذكاء الاصطناعي الأسبوع ده؟ لخصلي أهم 3 نقط بالمصادر.',
  },
  {
    icon: Calculator,
    iconClass: 'text-[#38BDF8]',
    borderHover: 'hover:border-[#38BDF8]/50',
    title: 'حساب الميزانية',
    subtitle: 'تخطيط مالي سريع',
    prompt: 'احسبلي لو دخلي الشهري 35000 جنيه وعايز أوفر 25% وأدفع التزامات 14500، يتبقى كام للمصاريف اليومية؟',
  },
  {
    icon: Brain,
    iconClass: 'text-[#C084FC]',
    borderHover: 'hover:border-[#C084FC]/50',
    title: 'تفعيل الذاكرة',
    subtitle: 'احفظ تفضيلاتي الشخصية',
    prompt: 'أهلاً يا إيهاب، احفظ عندك إني بحب القهوة السادة وشغال مطور برمجيات وبفضل الردود المختصرة.',
  },
];

export function ChatView({
  messages,
  streamingText,
  streamingSources,
  liveTools,
  isStreaming,
  orbState,
  errorBanner,
  onDismissError,
  onQuickPrompt,
  onOpenVoice,
  tasks,
  executingTaskId,
  onApproveAndExecuteTask,
  onDismissTask,
  memoriesUsedCount,
  composerSlot,
}: ChatViewProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const lenisRef = useRef<Lenis | null>(null);

  const isEmpty = messages.length === 0 && !isStreaming && !streamingText;

  useEffect(() => {
    if (!isEmpty || !heroRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      gsap.from('.hero-stagger', {
        y: 18,
        opacity: 0,
        duration: 0.75,
        stagger: 0.08,
        ease: 'expo.out',
        clearProps: 'transform,opacity',
      });
    }, heroRef);

    return () => ctx.revert();
  }, [isEmpty]);

  useEffect(() => {
    const wrapper = scrollContainerRef.current;
    if (!wrapper || isEmpty) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const content = wrapper.firstElementChild as HTMLElement | null;
    if (!content) return;

    const lenis = new Lenis({
      wrapper,
      content,
      lerp: 0.12,
      smoothWheel: true,
    });
    lenisRef.current = lenis;

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [isEmpty]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, streamingText]);

  const pendingTasks = tasks.filter((t) => t.status === 'pending' || t.status === 'approved');

  return (
    <div dir="rtl" className="flex-1 flex flex-col min-h-0 relative">
      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-4 sm:px-8 py-4 sm:py-6">
        <div className="max-w-4xl mx-auto min-h-full flex flex-col">
          {errorBanner && (
            <div
              role="alert"
              className="mb-4 px-4 py-3 rounded-xl bg-rose-500/12 border border-rose-400/35 text-xs sm:text-sm text-rose-200 flex items-center justify-between gap-3 backdrop-blur-md"
            >
              <span>{errorBanner}</span>
              <button
                type="button"
                onClick={onDismissError}
                className="text-xs font-medium underline shrink-0"
              >
                إغلاق
              </button>
            </div>
          )}

          {isEmpty ? (
            <div
              ref={heroRef}
              className="flex-1 flex flex-col items-center justify-center text-center py-4 sm:py-8 space-y-6 sm:space-y-7"
            >
              <div className="hero-stagger">
                <AiOrb
                  state={errorBanner ? 'error' : orbState}
                  size="hero"
                  onClick={onOpenVoice}
                  ariaLabel="اضغط لبدء مكالمة صوتية مباشرة مع إيهاب"
                />
              </div>

              <div className="hero-stagger space-y-2.5 max-w-2xl">
                <h1 className="font-[family-name:var(--font-display)] text-3xl sm:text-5xl font-bold tracking-tight text-[#F5F7FF] [text-wrap:balance] drop-shadow-[0_0_24px_rgba(139,92,246,0.3)]">
                  أهلاً بيك، أنا إيهاب
                </h1>
                <p className="text-base sm:text-lg font-medium text-[#E2E8F0]">
                  مساعدك الذكي الشخصي
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm text-[#9AA3C2]">
                  <span>محادثات ذكية</span>
                  <span aria-hidden="true">·</span>
                  <span>صوت مباشر</span>
                  <span aria-hidden="true">·</span>
                  <span>ذاكرة طويلة المدى</span>
                  <span aria-hidden="true">·</span>
                  <span>تحليل ملفات</span>
                  <span aria-hidden="true">·</span>
                  <span>وكيل مهام</span>
                </div>
              </div>

              {/* Centered OrionAI Glass Prompt Box */}
              <div className="hero-stagger w-full">{composerSlot}</div>

              {/* 4 Neon Feature Starter Cards Below Prompt Box */}
              <div className="hero-stagger w-full max-w-3xl grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                {QUICK_STARTERS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <motion.button
                      key={item.title}
                      type="button"
                      whileHover={{ y: -3, scale: 1.015 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => onQuickPrompt(item.prompt)}
                      className={`group p-4 rounded-2xl glass-panel border border-white/[0.1] ${item.borderHover} hover:shadow-[0_0_24px_rgba(139,92,246,0.22)] transition-all duration-200 flex flex-col items-center justify-center gap-2`}
                    >
                      <div className="w-10 h-10 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Icon className={`w-5 h-5 ${item.iconClass}`} />
                      </div>
                      <div>
                        <div className="text-xs sm:text-sm font-semibold text-[#F5F7FF]">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-[#9AA3C2] mt-0.5">{item.subtitle}</div>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="max-w-3xl w-full mx-auto space-y-6 pb-6">
              {memoriesUsedCount > 0 && (
                <div className="text-center text-xs text-[#C084FC] tabular-nums">
                  تم استدعاء {memoriesUsedCount} من ذاكرتك الشخصية في المحادثة دي
                </div>
              )}

              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <motion.article
                    key={msg.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                    className={`flex flex-col ${isUser ? 'items-start' : 'items-stretch'}`}
                  >
                    {isUser ? (
                      <div className="max-w-[88%] sm:max-w-[78%] rounded-2xl bg-gradient-to-br from-[#1C1E42]/90 to-[#141735]/90 border border-[#8B5CF6]/30 px-4 py-3 text-sm sm:text-base text-[#F5F7FF] leading-relaxed shadow-[0_8px_24px_rgba(6,7,20,0.45)]">
                        {msg.attachmentNames && msg.attachmentNames.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#22D3EE] mb-2 pb-2 border-b border-white/[0.08]">
                            <FileText className="w-3.5 h-3.5 shrink-0" />
                            <span>{msg.attachmentNames.join(' · ')}</span>
                          </div>
                        )}
                        <div dir="auto" className="whitespace-pre-wrap">
                          {msg.content}
                        </div>
                      </div>
                    ) : (
                      <div className="w-full py-2 px-4 sm:px-5 rounded-2xl glass-panel border border-white/[0.08] space-y-3">
                        <div className="flex items-center gap-2 text-xs text-[#9AA3C2]">
                          <span className="font-[family-name:var(--font-display)] font-semibold bg-gradient-to-r from-[#22D3EE] to-[#A855F7] bg-clip-text text-transparent">
                            IHAB AI
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>إيهاب</span>
                        </div>

                        <div
                          dir="auto"
                          className="prose prose-invert prose-sm sm:prose-base max-w-none prose-headings:font-semibold prose-headings:text-[#F5F7FF] prose-p:text-[#E2E8F0] prose-p:leading-7 prose-a:text-[#22D3EE] prose-strong:text-white prose-code:text-[#67E8F9] prose-code:bg-white/[0.07] prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-pre:bg-[#060714]/90 prose-pre:border prose-pre:border-[#8B5CF6]/25"
                        >
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>
                            {msg.content}
                          </ReactMarkdown>
                        </div>

                        {msg.sourceUrls && msg.sourceUrls.length > 0 && (
                          <div className="pt-2 border-t border-white/[0.07] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#9AA3C2]">
                            <span className="text-[#F5F7FF]/85 font-medium">المصادر:</span>
                            {msg.sourceUrls.map((url, idx) => {
                              let host = url;
                              try {
                                host = new URL(url).hostname.replace(/^www\./, '');
                              } catch {
                                // keep raw url
                              }
                              return (
                                <a
                                  key={`${url}_${idx}`}
                                  href={url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[#22D3EE] hover:underline"
                                >
                                  <span>{host}</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </motion.article>
                );
              })}

              {liveTools.length > 0 && (
                <div className="space-y-1.5 text-xs text-[#CBD5E1]">
                  {liveTools.map((tool) => (
                    <div
                      key={tool.id}
                      className="flex items-center gap-2 px-3.5 py-2 rounded-xl glass-panel border border-[#8B5CF6]/25"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#22D3EE] shrink-0" />
                      <span>{tool.summary}</span>
                    </div>
                  ))}
                </div>
              )}

              {isStreaming && (
                <div
                  className="w-full py-3 px-4 sm:px-5 rounded-2xl glass-panel border border-[#8B5CF6]/30 space-y-3"
                  data-testid="streaming-reply"
                >
                  <div className="flex items-center gap-2 text-xs text-[#9AA3C2]">
                    <span className="font-[family-name:var(--font-display)] font-semibold bg-gradient-to-r from-[#22D3EE] to-[#A855F7] bg-clip-text text-transparent">
                      IHAB AI
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{streamingText ? 'بيكتبلك...' : 'بيفكر...'}</span>
                  </div>

                  {streamingText ? (
                    <div
                      dir="auto"
                      className="prose prose-invert prose-sm sm:prose-base max-w-none prose-p:text-[#E2E8F0] prose-p:leading-7 prose-a:text-[#22D3EE] prose-pre:bg-[#060714]/90 prose-pre:border prose-pre:border-[#8B5CF6]/25"
                    >
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {streamingText}
                      </ReactMarkdown>
                    </div>
                  ) : (
                    <div className="space-y-2 max-w-md animate-pulse">
                      <div className="h-3.5 bg-[#8B5CF6]/25 rounded w-3/4" />
                      <div className="h-3.5 bg-[#22D3EE]/20 rounded w-1/2" />
                    </div>
                  )}

                  {streamingSources.length > 0 && (
                    <div className="pt-2 flex flex-wrap items-center gap-3 text-xs text-[#22D3EE]">
                      {streamingSources.map((s) => (
                        <a
                          key={s.url}
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 hover:underline"
                        >
                          <span>{s.title || s.url}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {pendingTasks.length > 0 && (
                <div className="space-y-3 pt-2">
                  {pendingTasks.slice(0, 3).map((task) => {
                    const isRunning = executingTaskId === task.id;
                    return (
                      <div
                        key={task.id}
                        className="rounded-2xl glass-panel border border-[#A855F7]/35 p-4 space-y-3"
                      >
                        <div className="space-y-1">
                          <div className="text-xs text-[#22D3EE] font-medium">
                            مهمة مقترحة من الوكيل · {task.toolName}
                          </div>
                          <h3 className="text-sm font-semibold text-[#F5F7FF]">{task.title}</h3>
                          {task.details && (
                            <p className="text-xs text-[#9AA3C2] leading-relaxed">{task.details}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isRunning}
                            onClick={() => onApproveAndExecuteTask(task)}
                            className="min-h-[38px] px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white text-xs font-semibold hover:brightness-110 disabled:opacity-50 flex items-center gap-1.5 transition-all whitespace-nowrap"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>{isRunning ? 'جاري التنفيذ...' : 'موافقة وتنفيذ'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={isRunning}
                            onClick={() => onDismissTask(task.id)}
                            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/[0.06] text-[#9AA3C2] hover:text-[#F5F7FF] text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>تجاهل</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {tasks
                .filter((t) => t.status === 'executed' && t.resultSummary)
                .slice(0, 1)
                .map((doneTask) => (
                  <div
                    key={doneTask.id}
                    className="rounded-2xl glass-panel border border-[#22D3EE]/30 p-4 space-y-2"
                  >
                    <div className="flex items-center gap-2 text-xs text-[#22D3EE] font-medium">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>تم تنفيذ المهمة: {doneTask.title}</span>
                    </div>
                    <div dir="auto" className="prose prose-invert prose-xs max-w-none text-[#E2E8F0]">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {doneTask.resultSummary || ''}
                      </ReactMarkdown>
                    </div>
                  </div>
                ))}

              <div ref={bottomRef} />
            </div>
          )}
        </div>
      </div>

      {!isEmpty && composerSlot}
    </div>
  );
}

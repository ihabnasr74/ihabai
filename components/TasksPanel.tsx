'use client';

import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { motion } from 'motion/react';
import { CheckCircle2, CheckSquare, Play, Plus, XCircle } from 'lucide-react';
import type { AgentTaskRecord } from '@/lib/ihab-store';

interface TasksPanelProps {
  tasks: AgentTaskRecord[];
  executingTaskId: string | null;
  onCreateTask: (input: { title: string; details: string; toolName: string }) => void;
  onApproveAndExecuteTask: (task: AgentTaskRecord) => void;
  onDismissTask: (taskId: string) => void;
  onBackToChat: () => void;
}

const STATUS_LABELS = {
  pending: 'في انتظار موافقتك',
  approved: 'تمت الموافقة',
  executed: 'تم التنفيذ',
  dismissed: 'تم التجاهل',
} as const;

export function TasksPanel({
  tasks,
  executingTaskId,
  onCreateTask,
  onApproveAndExecuteTask,
  onDismissTask,
  onBackToChat,
}: TasksPanelProps) {
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [toolName, setToolName] = useState('deep_research');
  const [error, setError] = useState<string | null>(null);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('اكتب عنوان المهمة الأول.');
      return;
    }
    setError(null);
    onCreateTask({
      title: title.trim(),
      details: details.trim() || title.trim(),
      toolName,
    });
    setTitle('');
    setDetails('');
  };

  return (
    <motion.div
      dir="rtl"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="flex-1 overflow-y-auto px-4 sm:px-8 py-6"
    >
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
          <div>
            <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[#F5F7FF] flex items-center gap-2.5">
              <CheckSquare className="w-6 h-6 text-[#A855F7]" />
              <span>نظام الوكيل والمهام المعتمدة</span>
            </h1>
            <p className="text-sm text-[#9AA3C2] mt-1">
              أي مهمة بيقترحها إيهاب أو بتضيفها هنا بتحتاج موافقتك الأول قبل ما تتنفذ بالكامل.
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToChat}
            className="min-h-[40px] px-4 py-2 rounded-xl glass-panel border border-white/[0.1] text-xs font-medium text-[#F5F7FF] hover:border-[#8B5CF6]/50 transition-colors whitespace-nowrap"
          >
            الرجوع للشات
          </button>
        </div>

        <form
          onSubmit={handleCreate}
          className="rounded-2xl glass-panel border border-[#8B5CF6]/35 p-4 space-y-3 shadow-[0_0_24px_rgba(124,58,237,0.12)]"
        >
          <div className="text-xs font-medium text-[#F5F7FF]">تكليف الوكيل بمهمة جديدة</div>
          <input
            type="text"
            dir="auto"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="عنوان المهمة (مثلاً: اعمل خطة إطلاق منتج SaaS في السوق المصري)"
            aria-label="عنوان المهمة"
            className="w-full rounded-xl bg-[#060714]/80 border border-white/[0.1] px-3.5 py-2.5 text-sm text-[#F5F7FF] placeholder-[#9AA3C2]/70 focus:outline-none focus:border-[#A855F7]/70"
          />
          <textarea
            rows={2}
            dir="auto"
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="تفاصيل إضافية أو معايير التنفيذ..."
            aria-label="تفاصيل المهمة"
            className="w-full rounded-xl bg-[#060714]/80 border border-white/[0.1] px-3.5 py-2.5 text-sm text-[#F5F7FF] placeholder-[#9AA3C2]/70 focus:outline-none focus:border-[#A855F7]/70 resize-none"
          />
          {error && <p className="text-xs text-rose-400">{error}</p>}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              aria-label="أداة التنفيذ"
              value={toolName}
              onChange={(e) => setToolName(e.target.value)}
              className="min-h-[38px] rounded-xl bg-[#060714]/85 border border-white/[0.1] px-3 text-xs text-[#F5F7FF] focus:outline-none focus:border-[#8B5CF6]/60"
            >
              <option value="deep_research">بحث وتحليل ويب (deep_research)</option>
              <option value="action_plan">خطة عمل تنفيذية (action_plan)</option>
              <option value="code_audit">مراجعة تقنية (code_audit)</option>
            </select>

            <button
              type="submit"
              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#6D28D9] via-[#7C3AED] to-[#A855F7] text-white text-xs font-semibold shadow-[0_4px_18px_rgba(124,58,237,0.35)] hover:brightness-110 flex items-center gap-1.5 transition-all whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة لقائمة الموافقة</span>
            </button>
          </div>
        </form>

        {tasks.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] glass-panel p-10 text-center space-y-2">
            <p className="text-sm text-[#F5F7FF] font-medium">مفيش مهام للوكيل حالياً</p>
            <p className="text-xs text-[#9AA3C2]">
              اطلب من إيهاب يعملك خطة أو بحث، وهيقترحلك مهمة هنا توافق عليها وتتنفذ.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {tasks.map((task) => {
              const isRunning = executingTaskId === task.id;
              const isPending = task.status === 'pending' || task.status === 'approved';
              return (
                <div
                  key={task.id}
                  className="rounded-2xl glass-panel border border-white/[0.1] p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs text-[#9AA3C2]">
                        <span className="text-[#22D3EE] font-medium">{task.toolName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{STATUS_LABELS[task.status]}</span>
                      </div>
                      <h2 className="text-base font-semibold text-[#F5F7FF]">{task.title}</h2>
                    </div>

                    {task.status === 'executed' && (
                      <CheckCircle2 className="w-5 h-5 text-[#22D3EE] shrink-0" />
                    )}
                  </div>

                  {task.details && (
                    <p dir="auto" className="text-xs sm:text-sm text-[#9AA3C2] leading-relaxed">
                      {task.details}
                    </p>
                  )}

                  {isPending && (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={isRunning}
                        onClick={() => onApproveAndExecuteTask(task)}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white text-xs font-semibold hover:brightness-110 disabled:opacity-50 flex items-center gap-1.5 transition-all whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>{isRunning ? 'جاري التنفيذ...' : 'موافقة وتنفيذ'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isRunning}
                        onClick={() => onDismissTask(task.id)}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/[0.06] text-[#9AA3C2] hover:text-[#F5F7FF] text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>تجاهل</span>
                      </button>
                    </div>
                  )}

                  {task.resultSummary && (
                    <div
                      dir="auto"
                      className="pt-3 border-t border-white/[0.07] prose prose-invert prose-sm max-w-none text-[#E2E8F0] prose-a:text-[#22D3EE]"
                    >
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {task.resultSummary}
                      </ReactMarkdown>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </motion.div>
  );
}

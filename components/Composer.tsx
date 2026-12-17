'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  FileText,
  Globe,
  Image as ImageIcon,
  Mic,
  Paperclip,
  Send,
  Sparkles,
  Square,
  X,
} from 'lucide-react';

export interface PendingAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  base64: string;
  previewUrl?: string;
}

interface ComposerProps {
  onSend: (text: string, attachments: PendingAttachment[]) => void;
  isStreaming: boolean;
  onStopStreaming: () => void;
  webSearchEnabled: boolean;
  onToggleWebSearch: () => void;
  toolsEnabled: boolean;
  onToggleTools: () => void;
  onOpenVoice: () => void;
  openFileSignal?: number;
  variant?: 'hero' | 'docked';
}

const MAX_FILES = 4;
const MAX_SIZE_BYTES = 8 * 1024 * 1024;
const ACCEPTED_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/json',
];

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const commaIndex = res.indexOf(',');
      resolve(commaIndex >= 0 ? res.slice(commaIndex + 1) : res);
    };
    reader.onerror = () => reject(new Error(`تعذر قراءة الملف ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export function Composer({
  onSend,
  isStreaming,
  onStopStreaming,
  webSearchEnabled,
  onToggleWebSearch,
  toolsEnabled,
  onToggleTools,
  onOpenVoice,
  openFileSignal = 0,
  variant = 'docked',
}: ComposerProps) {
  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (openFileSignal > 0) {
      fileInputRef.current?.click();
    }
  }, [openFileSignal]);

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setFileError(null);

    const nextList: PendingAttachment[] = [...attachments];
    for (const file of Array.from(files)) {
      if (nextList.length >= MAX_FILES) {
        setFileError(`أقصى حد ${MAX_FILES} ملفات في الرسالة الواحدة.`);
        break;
      }
      const inferredMime =
        file.type ||
        (file.name.endsWith('.md')
          ? 'text/markdown'
          : file.name.endsWith('.txt')
            ? 'text/plain'
            : '');
      if (!ACCEPTED_TYPES.includes(inferredMime)) {
        setFileError(`النوع "${file.name}" غير مدعوم. ارفع PDF أو صور أو ملفات نصية.`);
        continue;
      }
      if (file.size > MAX_SIZE_BYTES) {
        setFileError(`الملف "${file.name}" أكبر من 8 ميجابايت.`);
        continue;
      }

      try {
        const base64 = await readFileAsBase64(file);
        const isImg = inferredMime.startsWith('image/');
        nextList.push({
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          mimeType: inferredMime,
          size: file.size,
          base64,
          previewUrl: isImg ? URL.createObjectURL(file) : undefined,
        });
      } catch (err) {
        setFileError(err instanceof Error ? err.message : 'حصلت مشكلة في تحميل الملف.');
      }
    }

    setAttachments(nextList);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => {
      const target = prev.find((a) => a.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((a) => a.id !== id);
    });
  };

  const submitMessage = () => {
    const trimmed = text.trim();
    if (!trimmed && attachments.length === 0) return;
    if (isStreaming) return;

    const finalPrompt = trimmed || 'حلل الملفات المرفقة دي ولخصلي أهم النقط بالعامية المصرية.';
    onSend(finalPrompt, attachments);
    setText('');
    setAttachments([]);
    setFileError(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitMessage();
    }
  };

  const handleInputResize = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);
    const el = e.target;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  };

  return (
    <div
      dir="rtl"
      className={
        variant === 'hero'
          ? 'w-full max-w-3xl mx-auto'
          : 'w-full max-w-3xl mx-auto px-4 pb-4 pt-2'
      }
    >
      {fileError && (
        <div
          role="alert"
          className="mb-2.5 px-3.5 py-2 rounded-xl bg-rose-500/12 border border-rose-400/30 text-xs text-rose-200 flex items-center justify-between gap-2 backdrop-blur-md"
        >
          <span>{fileError}</span>
          <button
            type="button"
            onClick={() => setFileError(null)}
            aria-label="إغلاق تنبيه الملف"
            className="text-rose-200 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="relative rounded-3xl glass-panel border border-[#8B5CF6]/45 shadow-[0_0_40px_rgba(124,58,237,0.2),inset_0_1px_0_rgba(255,255,255,0.12)] transition-all duration-200 focus-within:border-[#A855F7]/85 focus-within:shadow-[0_0_48px_rgba(139,92,246,0.34),0_0_18px_rgba(34,211,238,0.16)]">
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 px-4 pt-3.5">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white/[0.06] border border-[#8B5CF6]/25 text-xs text-[#F5F7FF]"
              >
                {att.previewUrl ? (
                  <img
                    src={att.previewUrl}
                    alt={att.name}
                    className="w-6 h-6 rounded object-cover"
                  />
                ) : att.mimeType === 'application/pdf' ? (
                  <FileText className="w-4 h-4 text-[#22D3EE] shrink-0" />
                ) : (
                  <ImageIcon className="w-4 h-4 text-[#A855F7] shrink-0" />
                )}
                <span className="max-w-[140px] truncate">{att.name}</span>
                <span className="text-[11px] text-[#9AA3C2] tabular-nums">
                  {Math.max(1, Math.round(att.size / 1024))} KB
                </span>
                <button
                  type="button"
                  onClick={() => removeAttachment(att.id)}
                  aria-label={`إزالة الملف ${att.name}`}
                  className="text-[#9AA3C2] hover:text-white p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="px-4 sm:px-5 pt-3.5 sm:pt-4 pb-2.5 sm:pb-3">
          <textarea
            ref={textareaRef}
            rows={variant === 'hero' ? 2 : 1}
            dir={text ? 'auto' : 'rtl'}
            value={text}
            onChange={handleInputResize}
            onKeyDown={handleKeyDown}
            placeholder="اسأل إيهاب أي حاجة... أو ارفع مستند أو صورة"
            aria-label="اكتب رسالتك لإيهاب"
            className="w-full resize-none bg-transparent text-sm sm:text-base text-[#F5F7FF] placeholder-[#9AA3C2]/80 focus:outline-none leading-relaxed max-h-[180px]"
          />
        </div>

        <div className="flex items-center justify-between gap-1.5 sm:gap-2 px-3 sm:px-4 pb-3 pt-2 border-t border-white/[0.07]">
          <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.csv,.json"
              onChange={(e) => void handleFilesSelected(e.target.files)}
              className="hidden"
              aria-label="اختيار ملفات للتحليل"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="إرفاق ملف أو صورة"
              className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/[0.05] border border-white/[0.08] text-xs text-[#CBD5E1] hover:text-[#F5F7FF] hover:border-[#22D3EE]/45 hover:bg-white/[0.09] flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0"
            >
              <Paperclip className="w-3.5 h-3.5 text-[#22D3EE] shrink-0" />
              <span className="hidden sm:inline">ملف أو صورة</span>
            </button>

            <button
              type="button"
              onClick={onToggleWebSearch}
              aria-pressed={webSearchEnabled}
              className={`min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs flex items-center gap-1 sm:gap-1.5 transition-all whitespace-nowrap shrink-0 border ${
                webSearchEnabled
                  ? 'bg-[#22D3EE]/14 text-[#67E8F9] border-[#22D3EE]/40 shadow-[0_0_14px_rgba(34,211,238,0.18)]'
                  : 'bg-white/[0.04] text-[#9AA3C2] hover:text-[#F5F7FF] hover:bg-white/[0.08] border-white/[0.08]'
              }`}
            >
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <span>بحث الويب</span>
            </button>

            <button
              type="button"
              onClick={onToggleTools}
              aria-pressed={toolsEnabled}
              className={`min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs flex items-center gap-1 sm:gap-1.5 transition-all whitespace-nowrap shrink-0 border ${
                toolsEnabled
                  ? 'bg-[#8B5CF6]/20 text-[#DDD6FE] border-[#A855F7]/45 shadow-[0_0_14px_rgba(139,92,246,0.22)]'
                  : 'bg-white/[0.04] text-[#9AA3C2] hover:text-[#F5F7FF] hover:bg-white/[0.08] border-white/[0.08]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>الوكيل</span>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <motion.button
              type="button"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={onOpenVoice}
              aria-label="بدء محادثة صوتية مباشرة"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-white/[0.06] border border-white/[0.12] text-[#22D3EE] hover:border-[#22D3EE]/50 hover:bg-[#22D3EE]/12 transition-colors"
            >
              <Mic className="w-4 h-4" />
            </motion.button>

            {isStreaming ? (
              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
                onClick={onStopStreaming}
                aria-label="إيقاف التوليد"
                className="min-w-[40px] min-h-[40px] px-4 flex items-center justify-center gap-1.5 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-100 hover:bg-rose-500/30 text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>إيقاف</span>
              </motion.button>
            ) : (
              <motion.button
                type="button"
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.95 }}
                onClick={submitMessage}
                disabled={!text.trim() && attachments.length === 0}
                aria-label="إرسال الرسالة"
                className="min-w-[42px] min-h-[40px] px-4 flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#EC4899] text-white text-xs font-semibold shadow-[0_0_22px_rgba(168,85,247,0.48)] hover:shadow-[0_0_28px_rgba(236,72,153,0.58)] disabled:opacity-35 disabled:shadow-none disabled:cursor-not-allowed transition-all whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">إرسال</span>
              </motion.button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

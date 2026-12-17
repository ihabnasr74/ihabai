'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Download, Settings, Trash2, X } from 'lucide-react';
import {
  ALLOWED_DIALECT_TONES,
  ALLOWED_MODELS,
  ALLOWED_THINKING_LEVELS,
  ALLOWED_VOICES,
  type DialectTone,
  type UserSettings,
  type VoiceOption,
} from '@/lib/validation';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: UserSettings;
  onUpdateSettings: (next: UserSettings) => void;
  onExportConversations: () => void;
  onClearAllConversations: () => void;
  conversationCount: number;
}

const VOICE_DESCRIPTIONS: Record<VoiceOption, string> = {
  Zephyr: 'Zephyr — متوازن وودود',
  Puck: 'Puck — نشيط وسريع',
  Charon: 'Charon — هادي وعميق',
  Kore: 'Kore — واضح ومرتب',
  Fenrir: 'Fenrir — حازم وواثق',
};

const TONE_LABELS: Record<DialectTone, string> = {
  'cairo-chill': 'صاحبك الجدع (ودود وخفيف الدم)',
  'cairo-smart': 'عملي ومباشر (ذكي ومختصر)',
  'tech-buddy': 'زميلك التقني (مصري + مصطلحات Tech)',
};

export function SettingsModal({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  onExportConversations,
  onClearAllConversations,
  conversationCount,
}: SettingsModalProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  if (!isOpen) return null;

  return (
    <motion.div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="إعدادات IHAB AI"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 bg-[#03040E]/80 backdrop-blur-md flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl glass-panel border border-[#8B5CF6]/40 shadow-[0_0_48px_rgba(124,58,237,0.28)] p-6 space-y-6 text-[#F5F7FF]"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-[#A855F7]" />
            <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold">
              إعدادات إيهاب
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الإعدادات"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#9AA3C2] hover:text-[#F5F7FF] hover:bg-white/[0.08] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <section className="space-y-2.5">
          <label htmlFor="voice-select" className="block text-sm font-medium text-[#F5F7FF]">
            إعدادات الصوت المباشر (Gemini Live)
          </label>
          <select
            id="voice-select"
            value={settings.voiceName}
            onChange={(e) =>
              onUpdateSettings({ ...settings, voiceName: e.target.value as VoiceOption })
            }
            className="w-full min-h-[44px] rounded-xl bg-[#060714]/90 border border-white/[0.12] px-3.5 text-sm text-[#F5F7FF] focus:outline-none focus:border-[#A855F7]/70"
          >
            {ALLOWED_VOICES.map((v) => (
              <option key={v} value={v}>
                {VOICE_DESCRIPTIONS[v]}
              </option>
            ))}
          </select>
        </section>

        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label htmlFor="model-select" className="block text-sm font-medium text-[#F5F7FF]">
              نموذج الذكاء الاصطناعي
            </label>
            <select
              id="model-select"
              value={settings.preferredModel}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  preferredModel: e.target.value as UserSettings['preferredModel'],
                })
              }
              className="w-full min-h-[44px] rounded-xl bg-[#060714]/90 border border-white/[0.12] px-3.5 text-sm text-[#F5F7FF] focus:outline-none focus:border-[#A855F7]/70"
            >
              {ALLOWED_MODELS.map((m) => (
                <option key={m} value={m}>
                  {m === 'gemini-3.5-flash-lite'
                    ? 'Gemini 3.5 Lite (الافتراضي · فائق السرعة)'
                    : m === 'gemini-3.8-flash'
                      ? 'Gemini 3.8 Flash (متطور وعميق)'
                      : 'Gemini 4 Flash (حصة محدودة يومياً)'}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label htmlFor="thinking-select" className="block text-sm font-medium text-[#F5F7FF]">
              عمق التفكير (Thinking)
            </label>
            <select
              id="thinking-select"
              value={settings.thinkingLevel}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  thinkingLevel: e.target.value as UserSettings['thinkingLevel'],
                })
              }
              className="w-full min-h-[44px] rounded-xl bg-[#060714]/90 border border-white/[0.12] px-3.5 text-sm text-[#F5F7FF] focus:outline-none focus:border-[#A855F7]/70"
            >
              {ALLOWED_THINKING_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl === 'low' ? 'سريع (Low)' : lvl === 'medium' ? 'متوازن (Medium)' : 'عميق (High)'}
                </option>
              ))}
            </select>
          </div>
        </section>

        <section className="space-y-2.5">
          <label htmlFor="tone-select" className="block text-sm font-medium text-[#F5F7FF]">
            شخصية العامية المصرية
          </label>
          <select
            id="tone-select"
            value={settings.dialectTone}
            onChange={(e) =>
              onUpdateSettings({ ...settings, dialectTone: e.target.value as DialectTone })
            }
            className="w-full min-h-[44px] rounded-xl bg-[#060714]/90 border border-white/[0.12] px-3.5 text-sm text-[#F5F7FF] focus:outline-none focus:border-[#A855F7]/70"
          >
            {ALLOWED_DIALECT_TONES.map((tone) => (
              <option key={tone} value={tone}>
                {TONE_LABELS[tone]}
              </option>
            ))}
          </select>
        </section>

        <section className="space-y-3.5 pt-2 border-t border-white/[0.08]">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-[#F5F7FF]">الذاكرة التلقائية</div>
              <div className="text-xs text-[#9AA3C2]">
                استخراج وحفظ تفضيلاتك ومعلوماتك تلقائياً بعد كل محادثة.
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.autoMemory}
              aria-label="تفعيل الذاكرة التلقائية"
              onClick={() => onUpdateSettings({ ...settings, autoMemory: !settings.autoMemory })}
              className={`min-w-[52px] h-7 rounded-full p-1 transition-all ${
                settings.autoMemory
                  ? 'bg-gradient-to-r from-[#7C3AED] to-[#A855F7] shadow-[0_0_16px_rgba(139,92,246,0.45)]'
                  : 'bg-white/[0.12]'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                  settings.autoMemory ? '-translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-[#F5F7FF]">بحث الويب التلقائي</div>
              <div className="text-xs text-[#9AA3C2]">
                تفعيل بحث جوجل في الأسئلة اللي محتاجة معلومات حديثة.
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.webSearchEnabled}
              aria-label="تفعيل بحث الويب التلقائي"
              onClick={() =>
                onUpdateSettings({ ...settings, webSearchEnabled: !settings.webSearchEnabled })
              }
              className={`min-w-[52px] h-7 rounded-full p-1 transition-all ${
                settings.webSearchEnabled
                  ? 'bg-gradient-to-r from-[#3B82F6] to-[#22D3EE] shadow-[0_0_16px_rgba(34,211,238,0.4)]'
                  : 'bg-white/[0.12]'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                  settings.webSearchEnabled ? '-translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </section>

        <section className="space-y-3 pt-4 border-t border-white/[0.08]">
          <div className="text-sm font-medium text-[#F5F7FF] tabular-nums">
            إدارة المحادثات ({conversationCount} محادثة)
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onExportConversations}
              disabled={conversationCount === 0}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-white/[0.06] border border-[#22D3EE]/30 text-xs font-medium text-[#F5F7FF] hover:bg-[#22D3EE]/12 disabled:opacity-40 flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-[#22D3EE]" />
              <span>تصدير المحادثات (JSON)</span>
            </button>

            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                disabled={conversationCount === 0}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-500/12 border border-rose-400/30 text-xs font-medium text-rose-200 hover:bg-rose-500/20 disabled:opacity-40 flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4" />
                <span>مسح كل المحادثات</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearAllConversations();
                    setConfirmClear(false);
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-500 whitespace-nowrap"
                >
                  تأكيد المسح النهائي
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-white/[0.06] text-xs text-[#9AA3C2] hover:text-white whitespace-nowrap"
                >
                  إلغاء
                </button>
              </div>
            )}
          </div>
        </section>
      </motion.div>
    </motion.div>
  );
}

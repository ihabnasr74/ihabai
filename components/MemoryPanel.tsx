'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Brain, Plus, Search, ToggleLeft, ToggleRight, Trash2 } from 'lucide-react';
import type { MemoryRecord } from '@/lib/ihab-store';
import type { MemoryCategory } from '@/lib/validation';

interface MemoryPanelProps {
  memories: MemoryRecord[];
  onAddMemory: (input: { content: string; category: MemoryCategory; importance: number }) => void;
  onToggleMemory: (id: string, active: boolean) => void;
  onDeleteMemory: (id: string) => void;
  onBackToChat: () => void;
}

const CATEGORY_LABELS: Record<'all' | MemoryCategory, string> = {
  all: 'الكل',
  preference: 'تفضيلات',
  fact: 'حقائق',
  project: 'مشاريع',
  relationship: 'علاقات',
};

export function MemoryPanel({
  memories,
  onAddMemory,
  onToggleMemory,
  onDeleteMemory,
  onBackToChat,
}: MemoryPanelProps) {
  const [filterCategory, setFilterCategory] = useState<'all' | MemoryCategory>('all');
  const [search, setSearch] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newCategory, setNewCategory] = useState<MemoryCategory>('preference');
  const [newImportance, setNewImportance] = useState(4);
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return memories.filter((m) => {
      if (filterCategory !== 'all' && m.category !== filterCategory) return false;
      if (q && !m.content.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [memories, filterCategory, search]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newContent.trim();
    if (trimmed.length < 2) {
      setFormError('اكتب معلومة واضحة من حرفين على الأقل.');
      return;
    }
    setFormError(null);
    onAddMemory({
      content: trimmed,
      category: newCategory,
      importance: newImportance,
    });
    setNewContent('');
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
              <Brain className="w-6 h-6 text-[#C084FC]" />
              <span>الذاكرة طويلة المدى</span>
            </h1>
            <p className="text-sm text-[#9AA3C2] mt-1">
              الحاجات اللي إيهاب فاكرها عنك وبيسترجعها تلقائياً في المحادثات الجاية.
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
          onSubmit={handleSubmit}
          className="rounded-2xl glass-panel border border-[#8B5CF6]/35 p-4 space-y-3 shadow-[0_0_24px_rgba(124,58,237,0.12)]"
        >
          <label htmlFor="memory-input" className="block text-xs font-medium text-[#F5F7FF]">
            إضافة ذاكرة جديدة يدوياً
          </label>
          <textarea
            id="memory-input"
            rows={2}
            dir="auto"
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            placeholder="مثال: أنا بحب القهوة التركي زيادة وبشتغل حالياً على إطلاق متجر إلكتروني..."
            className="w-full rounded-xl bg-[#060714]/80 border border-white/[0.1] px-3.5 py-2.5 text-sm text-[#F5F7FF] placeholder-[#9AA3C2]/70 focus:outline-none focus:border-[#A855F7]/70 resize-none"
          />
          {formError && <p className="text-xs text-rose-400">{formError}</p>}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <select
                aria-label="تصنيف الذاكرة"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as MemoryCategory)}
                className="min-h-[38px] rounded-xl bg-[#060714]/85 border border-white/[0.1] px-3 text-xs text-[#F5F7FF] focus:outline-none focus:border-[#8B5CF6]/60"
              >
                <option value="preference">تفضيل شخصي</option>
                <option value="fact">حقيقة عامة</option>
                <option value="project">مشروع حالي</option>
                <option value="relationship">علاقات وشبكة</option>
              </select>

              <select
                aria-label="أهمية الذاكرة"
                value={newImportance}
                onChange={(e) => setNewImportance(Number(e.target.value))}
                className="min-h-[38px] rounded-xl bg-[#060714]/85 border border-white/[0.1] px-3 text-xs text-[#F5F7FF] focus:outline-none focus:border-[#8B5CF6]/60"
              >
                <option value={5}>أهمية 5 / 5</option>
                <option value={4}>أهمية 4 / 5</option>
                <option value={3}>أهمية 3 / 5</option>
                <option value={2}>أهمية 2 / 5</option>
                <option value={1}>أهمية 1 / 5</option>
              </select>
            </div>

            <button
              type="submit"
              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#6D28D9] via-[#7C3AED] to-[#A855F7] text-white text-xs font-semibold shadow-[0_4px_18px_rgba(124,58,237,0.35)] hover:brightness-110 flex items-center gap-1.5 transition-all whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>حفظ في الذاكرة</span>
            </button>
          </div>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-xl glass-panel border border-white/[0.08] overflow-x-auto">
            {(['all', 'preference', 'fact', 'project', 'relationship'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filterCategory === cat
                    ? 'bg-[#8B5CF6]/25 text-[#F5F7FF] border border-[#8B5CF6]/40'
                    : 'text-[#9AA3C2] hover:text-[#F5F7FF] border border-transparent'
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>

          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-[#9AA3C2] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث في الذاكرة..."
              aria-label="ابحث في الذاكرة"
              className="w-full rounded-xl glass-panel border border-white/[0.1] pr-8 pl-3 py-2 text-xs text-[#F5F7FF] placeholder-[#9AA3C2]/70 focus:outline-none focus:border-[#22D3EE]/50"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] glass-panel p-10 text-center space-y-2">
            <p className="text-sm text-[#F5F7FF] font-medium">مفيش ذكريات مطابقة دلوقتي</p>
            <p className="text-xs text-[#9AA3C2]">
              اتكلم مع إيهاب في الشات أو ضيف معلومة فوق وهتتحفظ هنا تلقائياً.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.07] rounded-2xl border border-white/[0.1] glass-panel overflow-hidden">
            {filtered.map((mem) => (
              <div
                key={mem.id}
                className="p-4 flex items-start justify-between gap-4 transition-colors hover:bg-white/[0.03]"
              >
                <div className="space-y-1.5 min-w-0">
                  <p
                    dir="auto"
                    className={`text-sm leading-relaxed ${
                      mem.active ? 'text-[#F5F7FF]' : 'text-[#9AA3C2] line-through'
                    }`}
                  >
                    {mem.content}
                  </p>
                  <div className="flex items-center gap-2 text-xs text-[#9AA3C2] tabular-nums">
                    <span className="text-[#C084FC]">{CATEGORY_LABELS[mem.category]}</span>
                    <span aria-hidden="true">·</span>
                    <span>الأهمية {mem.importance}/5</span>
                    <span aria-hidden="true">·</span>
                    <span>{mem.active ? 'مفعلة' : 'موقوفة مؤقتاً'}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleMemory(mem.id, !mem.active)}
                    aria-label={`${mem.active ? 'تعطيل' : 'تفعيل'} الذاكرة: ${mem.content.slice(0, 30)}`}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#22D3EE] hover:bg-white/[0.06] transition-colors"
                  >
                    {mem.active ? (
                      <ToggleRight className="w-5 h-5" />
                    ) : (
                      <ToggleLeft className="w-5 h-5 text-[#9AA3C2]" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteMemory(mem.id)}
                    aria-label={`حذف الذاكرة: ${mem.content.slice(0, 30)}`}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#9AA3C2] hover:text-rose-400 hover:bg-white/[0.06] transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

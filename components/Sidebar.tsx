'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import type { User } from 'firebase/auth';
import { motion } from 'motion/react';
import {
  Brain,
  CheckSquare,
  FileText,
  Globe,
  LogIn,
  LogOut,
  MessageSquarePlus,
  Mic,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import type { ConversationRecord } from '@/lib/ihab-store';
import { AiOrb } from './AiOrb';

export type WorkspacePanel = 'chat' | 'memory' | 'tasks';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  authReady: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  conversations: ConversationRecord[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onDeleteConversation: (id: string) => void;
  activePanel: WorkspacePanel;
  onSelectPanel: (panel: WorkspacePanel) => void;
  onOpenVoice: () => void;
  onOpenFileAnalyzer: () => void;
  onActivateWebSearch: () => void;
  onOpenSettings: () => void;
  memoryCount: number;
  pendingTaskCount: number;
}

export function Sidebar({
  isOpen,
  onClose,
  user,
  authReady,
  onSignIn,
  onSignOut,
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewChat,
  onDeleteConversation,
  activePanel,
  onSelectPanel,
  onOpenVoice,
  onOpenFileAnalyzer,
  onActivateWebSearch,
  onOpenSettings,
  memoryCount,
  pendingTaskCount,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [nowMs, setNowMs] = useState(0);

  useEffect(() => {
    const initTimer = setTimeout(() => setNowMs(Date.now()), 0);
    const interval = setInterval(() => setNowMs(Date.now()), 60000);
    return () => {
      clearTimeout(initTimer);
      clearInterval(interval);
    };
  }, []);

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.lastMessagePreview.toLowerCase().includes(q)
    );
  }, [conversations, searchQuery]);

  const formatRelativeTime = (ms: number) => {
    if (!nowMs) return 'دلوقتي';
    const diffMin = Math.floor((nowMs - ms) / 60000);
    if (diffMin < 1) return 'دلوقتي';
    if (diffMin < 60) return `منذ ${diffMin} د`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `منذ ${diffHr} س`;
    const diffDay = Math.floor(diffHr / 24);
    return `منذ ${diffDay} ي`;
  };

  const sidebarContent = (
    <aside
      dir="rtl"
      aria-label="الشريط الجانبي وسجل المحادثات"
      className="flex flex-col h-full w-[280px] bg-[#080B1D]/95 backdrop-blur-2xl border-r border-white/[0.08] text-[#F5F7FF] select-none relative z-20"
    >
      {/* Top Brand Lockup */}
      <div className="flex items-center justify-between px-4 py-4 border-b border-white/[0.06]">
        <div className="flex items-center gap-2.5 min-w-0">
          <AiOrb state="idle" size="compact" />
          <span className="font-[family-name:var(--font-display)] text-lg font-bold tracking-tight text-[#F5F7FF] whitespace-nowrap">
            IHAB AI
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق القائمة الجانبية"
          className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#9AA3C2] hover:text-[#F5F7FF] hover:bg-white/[0.06] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary Purple Gradient New Chat Button */}
      <div className="p-3.5">
        <motion.button
          type="button"
          whileHover={{ scale: 1.015 }}
          whileTap={{ scale: 0.985 }}
          onClick={() => {
            onSelectPanel('chat');
            onNewChat();
            onClose();
          }}
          className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#6D28D9] via-[#7C3AED] to-[#A855F7] text-white text-sm font-semibold shadow-[0_8px_26px_rgba(124,58,237,0.38)] hover:shadow-[0_10px_30px_rgba(168,85,247,0.52)] transition-shadow whitespace-nowrap shrink-0"
        >
          <MessageSquarePlus className="w-4 h-4 shrink-0" />
          <span>محادثة جديدة</span>
        </motion.button>
      </div>

      {/* Navigation Sections: AI Agents & AI Tools & Settings */}
      <nav aria-label="أقسام المساعد" className="px-3 pb-3 space-y-3 border-b border-white/[0.06]">
        <div className="space-y-1">
          <div className="px-2.5 text-[11px] font-medium text-[#9AA3C2]/80">
            وكلاء الذكاء
          </div>
          <button
            type="button"
            onClick={() => {
              onSelectPanel('tasks');
              onClose();
            }}
            className={`w-full min-h-[40px] flex items-center justify-between px-2.5 py-2 rounded-xl text-sm transition-all ${
              activePanel === 'tasks'
                ? 'bg-[#8B5CF6]/18 text-[#F5F7FF] border border-[#8B5CF6]/35 font-medium shadow-[0_0_16px_rgba(139,92,246,0.16)]'
                : 'text-[#9AA3C2] hover:text-[#F5F7FF] hover:bg-white/[0.05] border border-transparent'
            }`}
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <CheckSquare className="w-4 h-4 text-[#A855F7] shrink-0" />
              <span>مهام الوكيل</span>
            </span>
            <span className="text-xs text-[#22D3EE] tabular-nums">{pendingTaskCount}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenVoice();
              onClose();
            }}
            className="w-full min-h-[40px] flex items-center justify-between px-2.5 py-2 rounded-xl text-sm text-[#9AA3C2] hover:text-[#F5F7FF] hover:bg-white/[0.05] border border-transparent transition-all"
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <Mic className="w-4 h-4 text-[#22D3EE] shrink-0" />
              <span>صوت مباشر</span>
            </span>
          </button>
        </div>

        <div className="space-y-1">
          <div className="px-2.5 text-[11px] font-medium text-[#9AA3C2]/80">
            أدوات الذكاء
          </div>
          <button
            type="button"
            onClick={() => {
              onSelectPanel('memory');
              onClose();
            }}
            className={`w-full min-h-[40px] flex items-center justify-between px-2.5 py-2 rounded-xl text-sm transition-all ${
              activePanel === 'memory'
                ? 'bg-[#8B5CF6]/18 text-[#F5F7FF] border border-[#8B5CF6]/35 font-medium shadow-[0_0_16px_rgba(139,92,246,0.16)]'
                : 'text-[#9AA3C2] hover:text-[#F5F7FF] hover:bg-white/[0.05] border border-transparent'
            }`}
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <Brain className="w-4 h-4 text-[#C084FC] shrink-0" />
              <span>الذاكرة طويلة المدى</span>
            </span>
            <span className="text-xs text-[#C084FC] tabular-nums">{memoryCount}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectPanel('chat');
              onOpenFileAnalyzer();
              onClose();
            }}
            className="w-full min-h-[40px] flex items-center justify-between px-2.5 py-2 rounded-xl text-sm text-[#9AA3C2] hover:text-[#F5F7FF] hover:bg-white/[0.05] border border-transparent transition-all"
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <FileText className="w-4 h-4 text-[#38BDF8] shrink-0" />
              <span>تحليل الملفات والصور</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectPanel('chat');
              onActivateWebSearch();
              onClose();
            }}
            className="w-full min-h-[40px] flex items-center justify-between px-2.5 py-2 rounded-xl text-sm text-[#9AA3C2] hover:text-[#F5F7FF] hover:bg-white/[0.05] border border-transparent transition-all"
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <Globe className="w-4 h-4 text-[#EC4899] shrink-0" />
              <span>بحث الويب الذكي</span>
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            onClose();
          }}
          className="w-full min-h-[40px] flex items-center justify-between px-2.5 py-2 rounded-xl text-sm text-[#9AA3C2] hover:text-[#F5F7FF] hover:bg-white/[0.05] transition-colors"
        >
          <span className="flex items-center gap-2.5 whitespace-nowrap">
            <Settings className="w-4 h-4 text-[#9AA3C2] shrink-0" />
            <span>الإعدادات</span>
          </span>
        </button>
      </nav>

      {/* Search Conversation History */}
      <div className="px-3 pt-3 pb-2">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#9AA3C2] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث في المحادثات..."
            aria-label="ابحث في المحادثات"
            className="w-full bg-[#0D122A]/80 border border-white/[0.08] rounded-xl pr-8 pl-3 py-2 text-xs text-[#F5F7FF] placeholder-[#9AA3C2]/70 focus:outline-none focus:border-[#8B5CF6]/60 transition-colors"
          />
        </div>
      </div>

      {/* Conversation History List */}
      <div className="flex-1 overflow-y-auto px-2 pb-3 space-y-1">
        <div className="px-2 py-1.5 text-xs font-medium text-[#9AA3C2]/90">
          سجل المحادثات
        </div>

        {filteredConversations.length === 0 ? (
          <div className="px-3 py-5 text-center text-xs text-[#9AA3C2]/80">
            {conversations.length === 0
              ? 'لسه مفيش محادثات، ابدأ الكلام مع إيهاب دلوقتي.'
              : 'مفيش نتائج مطابقة للبحث.'}
          </div>
        ) : (
          filteredConversations.map((conv) => {
            const isActive = activePanel === 'chat' && conv.id === activeConversationId;
            return (
              <div
                key={conv.id}
                className={`group flex items-center gap-1 rounded-xl transition-all ${
                  isActive
                    ? 'bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 text-[#F5F7FF]'
                    : 'text-[#9AA3C2] border border-transparent hover:bg-white/[0.04] hover:text-[#F5F7FF]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectPanel('chat');
                    onSelectConversation(conv.id);
                    onClose();
                  }}
                  className="flex-1 min-w-0 text-right px-2.5 py-2 focus:outline-none"
                >
                  <div className="text-sm font-medium truncate">{conv.title}</div>
                  <div className="flex items-center gap-1.5 text-[11px] text-[#9AA3C2]/80 mt-0.5 tabular-nums">
                    <span>{conv.mode === 'voice' ? 'صوت' : 'شات'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatRelativeTime(conv.updatedAtMs)}</span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteConversation(conv.id)}
                  aria-label={`حذف محادثة ${conv.title}`}
                  className="opacity-70 lg:opacity-0 group-hover:opacity-100 focus:opacity-100 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#9AA3C2] hover:text-rose-400 hover:bg-white/[0.06] transition-all shrink-0 ml-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Bottom User Profile / Google Auth */}
      <div className="p-3 border-t border-white/[0.07]">
        {!authReady ? (
          <div className="h-12 rounded-xl bg-white/[0.04] animate-pulse" />
        ) : user ? (
          <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[#0E1330]/80 border border-[#8B5CF6]/20">
            <div className="flex items-center gap-2.5 min-w-0">
              {user.photoURL ? (
                <Image
                  src={user.photoURL}
                  alt={user.displayName || 'صورة الحساب'}
                  width={34}
                  height={34}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover border border-[#22D3EE]/40 shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#7C3AED] to-[#22D3EE] text-white flex items-center justify-center text-xs font-semibold shrink-0">
                  {(user.displayName || user.email || 'U')[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#F5F7FF] truncate">
                  {user.displayName || 'مستخدم مسجل'}
                </div>
                <div className="text-[11px] text-[#9AA3C2] truncate">
                  {user.email || 'حساب سحابي'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              aria-label="تسجيل الخروج"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#9AA3C2] hover:text-[#F5F7FF] hover:bg-white/[0.08] transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[#0F1535]/90 border border-[#8B5CF6]/30 text-xs font-medium text-[#F5F7FF] hover:bg-[#171E47] hover:border-[#22D3EE]/50 transition-colors whitespace-nowrap"
          >
            <LogIn className="w-4 h-4 text-[#22D3EE] shrink-0" />
            <span>تسجيل الدخول بحساب جوجل</span>
          </button>
        )}
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-full shrink-0">{sidebarContent}</div>

      {isOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" dir="ltr">
          <div className="relative z-10 h-full">{sidebarContent}</div>
          <div
            className="flex-1 bg-black/70 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
        </div>
      )}
    </>
  );
}

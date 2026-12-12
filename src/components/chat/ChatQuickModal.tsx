'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  MessageSquare,
  X,
  ExternalLink,
  Send,
} from 'lucide-react';
import { Conversation, ChatMessage, UserRole, AuthUser } from '@/types';
import { cn } from '@/lib/utils';

interface ChatQuickModalProps {
  isOpen: boolean;
  onClose: () => void;
  conversations: Conversation[];
  messages: ChatMessage[];
  currentUser: AuthUser | null;
  currentRole: UserRole;
  onSendMessage: (conversationId: string, content: string) => void | Promise<void>;
  onMarkConversationAsRead?: (conversationId: string) => void;
  onOpenFullChat: (conversationId?: string) => void;
}

export const ChatQuickModal: React.FC<ChatQuickModalProps> = ({
  isOpen,
  onClose,
  conversations,
  messages,
  currentUser,
  onSendMessage,
  onMarkConversationAsRead,
  onOpenFullChat,
}) => {
  const [selectedConvId, setSelectedConvId] = useState<string>(
    conversations[0]?.id || 'conv-support'
  );
  const [quickInput, setQuickInput] = useState('');
  const [isSending, setIsSending] = useState(false);

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const onMarkReadRef = useRef(onMarkConversationAsRead);
  onMarkReadRef.current = onMarkConversationAsRead;

  const activeConv = conversations.find((c) => c.id === selectedConvId) || conversations[0];
  const activeMessages = activeConv
    ? messages.filter((m) => m.conversationId === activeConv.id).slice(-30)
    : [];

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  }, [isOpen, activeConv?.id, activeMessages.length]);

  useEffect(() => {
    if (isOpen && activeConv && (activeConv.unreadCount || 0) > 0) {
      onMarkReadRef.current?.(activeConv.id);
    }
  }, [isOpen, activeConv?.id, activeConv?.unreadCount]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickInput.trim() || !activeConv || isSending) return;
    const text = quickInput.trim();
    setIsSending(true);
    try {
      await onSendMessage(activeConv.id, text);
      setQuickInput('');
    } finally {
      setIsSending(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Hộp thoại chat nhanh"
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-end justify-center sm:justify-end p-3 sm:p-6 bg-[#0F172A]/45"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl w-full max-w-md shadow-float border border-[#E2E8F0] overflow-hidden flex flex-col h-[min(540px,calc(100vh-1.5rem))] sm:h-[min(560px,calc(100vh-3rem))]"
      >
        {/* Header */}
        <div className="px-4 py-3.5 bg-[#0F172A] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#DC2626] text-white flex items-center justify-center shrink-0">
              <MessageSquare className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <h4 className="font-semibold text-sm text-white truncate">Tin nhắn trung tâm</h4>
              <p className="text-[11px] text-slate-400 truncate">Trao đổi trực tiếp với học vụ &amp; lớp học</p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                onOpenFullChat(activeConv?.id);
                onClose();
              }}
              className="h-8 px-2.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white transition-colors inline-flex items-center gap-1.5 text-xs cursor-pointer"
              title="Mở toàn màn hình"
            >
              <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span className="hidden sm:inline">Toàn màn hình</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Đóng hộp chat nhanh"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* Conversation Tabs */}
        <div className="p-2 px-3 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center gap-1.5 overflow-x-auto shrink-0">
          {conversations.length === 0 ? (
            <span className="text-xs text-[#64748B] py-1 px-1">Chưa có kênh trao đổi</span>
          ) : (
            conversations.slice(0, 6).map((c) => {
              const isSelected = activeConv?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedConvId(c.id)}
                  className={cn(
                    'h-7 px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 shrink-0 border cursor-pointer',
                    isSelected
                      ? 'bg-[#0F172A] text-white border-[#0F172A]'
                      : 'bg-white text-[#475569] hover:bg-[#F1F5F9] border-[#E2E8F0]'
                  )}
                >
                  <span className="truncate max-w-[130px]">{c.title}</span>
                  {c.unreadCount && c.unreadCount > 0 ? (
                    <span
                      className={cn(
                        'min-w-[16px] h-4 px-1 rounded font-mono tabular text-[10px] flex items-center justify-center',
                        isSelected ? 'bg-[#DC2626] text-white' : 'bg-[#FFF1F2] text-[#DC2626]'
                      )}
                    >
                      {c.unreadCount}
                    </span>
                  ) : null}
                </button>
              );
            })
          )}
        </div>

        {/* Message Stream */}
        <div
          ref={messagesContainerRef}
          className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F8FAFC] text-xs"
        >
          {conversations.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 space-y-2 text-[#64748B]">
              <MessageSquare className="w-7 h-7 text-[#94A3B8]" strokeWidth={1.5} />
              <p className="text-[13px] font-semibold text-[#0F172A]">Chưa có cuộc trò chuyện</p>
              <p className="text-xs text-[#64748B]">
                Mở trang Tin nhắn toàn màn hình để tạo kênh trao đổi mới.
              </p>
            </div>
          ) : activeMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 space-y-2 text-[#64748B]">
              <MessageSquare className="w-7 h-7 text-[#94A3B8]" strokeWidth={1.5} />
              <p className="text-[13px] font-semibold text-[#0F172A]">Chưa có tin nhắn</p>
              <p className="text-xs text-[#64748B]">Nhập nội dung bên dưới để bắt đầu trao đổi.</p>
            </div>
          ) : (
            activeMessages.map((m) => {
              const isMe = Boolean(currentUser && m.senderId === currentUser.id);

              return (
                <div
                  key={m.id}
                  className={cn(
                    'flex items-start gap-2 max-w-[85%]',
                    isMe ? 'ml-auto flex-row-reverse' : 'mr-auto'
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={m.senderAvatar}
                    alt={m.senderName}
                    className="w-6 h-6 rounded-full object-cover border border-[#E2E8F0] shrink-0 mt-0.5"
                  />
                  <div className={cn('space-y-1 min-w-0', isMe ? 'text-right' : 'text-left')}>
                    <div className="text-[11px] text-[#64748B]">
                      <span className="font-semibold text-[#0F172A]">{m.senderName}</span> ·{' '}
                      <span className="font-mono">{m.timestamp}</span>
                    </div>
                    <div
                      className={cn(
                        'px-3 py-2 rounded-xl leading-relaxed break-words',
                        isMe
                          ? 'bg-[#DC2626] text-white rounded-tr-sm'
                          : 'bg-white text-[#0F172A] border border-[#E2E8F0] rounded-tl-sm'
                      )}
                    >
                      {m.content}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Quick Send Input */}
        <form onSubmit={handleSend} className="p-3 bg-white border-t border-[#E2E8F0] flex items-center gap-2 shrink-0">
          <input
            type="text"
            value={quickInput}
            onChange={(e) => setQuickInput(e.target.value)}
            disabled={!activeConv || isSending}
            placeholder={activeConv ? 'Nhập tin nhắn nhanh' : 'Chưa chọn cuộc trò chuyện'}
            className="flex-1 h-9 px-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626] focus:outline-none disabled:opacity-60 transition-colors"
          />
          <button
            type="submit"
            disabled={!activeConv || isSending || !quickInput.trim()}
            className="w-9 h-9 rounded-xl btn-accent disabled:bg-slate-200 disabled:border-slate-200 disabled:text-slate-400 flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="Gửi tin nhắn nhanh"
          >
            <Send className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </form>
      </div>
    </div>,
    document.body
  );
};

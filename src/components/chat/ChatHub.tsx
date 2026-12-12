'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  MessageSquare,
  Send,
  Search,
  Plus,
  Paperclip,
  Video,
  Phone,
  Check,
  CheckCheck,
  MoreVertical,
  Users,
  ShieldCheck,
  GraduationCap,
  User,
  Heart,
  Sparkles,
  ExternalLink,
  X,
  Clock,
  Pin,
  Smile,
  FileText,
  AlertCircle,
  ChevronLeft
} from 'lucide-react';
import { Conversation, ChatMessage, UserRole, AuthUser } from '@/types';
import { cn, sanitizeExternalUrl } from '@/lib/utils';

export interface ChatParticipantOption {
  id: string;
  name: string;
  role: string;
}

interface ChatHubProps {
  conversations: Conversation[];
  messages: ChatMessage[];
  currentUser: AuthUser | null;
  currentRole: UserRole;
  initialConversationId?: string;
  availableParticipants?: ChatParticipantOption[];
  onSendMessage: (conversationId: string, content: string, attachmentUrl?: string, attachmentName?: string) => void | Promise<void>;
  onCreateConversation?: (title: string, type: Conversation['type'], participantIds: string[]) => void | Conversation | null | Promise<Conversation | null | void>;
  onMarkConversationAsRead: (conversationId: string) => void;
  onUpdateConversation?: (updated: Conversation) => void | Promise<void>;
}

export const ChatHub: React.FC<ChatHubProps> = ({
  conversations,
  messages,
  currentUser,
  currentRole,
  initialConversationId,
  availableParticipants = [],
  onSendMessage,
  onCreateConversation,
  onMarkConversationAsRead,
  onUpdateConversation,
}) => {
  const [selectedConversationId, setSelectedConversationId] = useState<string>(
    initialConversationId || conversations[0]?.id || 'conv-support'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [inputText, setInputText] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [isAttachOpen, setIsAttachOpen] = useState(false);
  const [isNewConvOpen, setIsNewConvOpen] = useState(false);
  const [newConvTitle, setNewConvTitle] = useState('');
  const [newConvType, setNewConvType] = useState<Conversation['type']>('direct');
  const [selectedParticipantIds, setSelectedParticipantIds] = useState<string[]>([]);
  const [showMobileChat, setShowMobileChat] = useState(false);
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [announcementInput, setAnnouncementInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const onMarkReadRef = useRef(onMarkConversationAsRead);
  onMarkReadRef.current = onMarkConversationAsRead;
  const appliedInitialIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (
      initialConversationId &&
      appliedInitialIdRef.current !== initialConversationId &&
      conversations.some((c) => c.id === initialConversationId)
    ) {
      appliedInitialIdRef.current = initialConversationId;
      setSelectedConversationId(initialConversationId);
      setShowMobileChat(true);
    }
  }, [initialConversationId, conversations]);

  // Active conversation
  const activeConversation = useMemo(() => {
    return conversations.find((c) => c.id === selectedConversationId) || conversations[0];
  }, [conversations, selectedConversationId]);

  // Messages of the active conversation
  const currentMessages = useMemo(() => {
    if (!activeConversation) return [];
    return messages.filter((m) => m.conversationId === activeConversation.id);
  }, [messages, activeConversation]);

  // Safe vertical-only auto scroll inside message container without horizontal ancestor blowouts
  useEffect(() => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  }, [currentMessages.length, activeConversation?.id]);

  // Mark as read only when the active conversation actually has unread messages
  useEffect(() => {
    if (activeConversation && (activeConversation.unreadCount || 0) > 0) {
      onMarkReadRef.current(activeConversation.id);
    }
  }, [activeConversation?.id, activeConversation?.unreadCount]);

  useEffect(() => {
    if (!isNewConvOpen && !isPinModalOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsNewConvOpen(false);
        setIsPinModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isNewConvOpen, isPinModalOpen]);

  // Filtered conversations
  const filteredConversations = useMemo(() => {
    return conversations.filter((c) => {
      const matchType =
        filterType === 'all' ||
        (filterType === 'support' && c.type === 'support') ||
        (filterType === 'group' && c.type === 'group') ||
        (filterType === 'direct' && c.type === 'direct');

      const matchSearch =
        !searchQuery.trim() ||
        c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.lastMessage && c.lastMessage.toLowerCase().includes(searchQuery.toLowerCase()));

      return matchType && matchSearch;
    });
  }, [conversations, filterType, searchQuery]);

  // Handle Send Message
  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSending) return;

    const rawAttach = attachmentUrl.trim();
    const safeAttach = rawAttach ? sanitizeExternalUrl(rawAttach) : undefined;
    if (rawAttach && !safeAttach) {
      setAttachmentError('Liên kết đính kèm phải bắt đầu bằng https:// hoặc http://.');
      return;
    }
    setAttachmentError(null);
    if (!inputText.trim() && !safeAttach) return;

    if (activeConversation) {
      setIsSending(true);
      try {
        await onSendMessage(
          activeConversation.id,
          inputText.trim(),
          safeAttach,
          attachmentName.trim() || undefined
        );
        setInputText('');
        setAttachmentUrl('');
        setAttachmentName('');
        setIsAttachOpen(false);
      } finally {
        setIsSending(false);
      }
    }
  };

  const handleUpdateTicketStatus = (newStatus: 'open' | 'in_progress' | 'resolved') => {
    if (!activeConversation) return;
    const updated: Conversation = {
      ...activeConversation,
      ticketStatus: newStatus,
    };
    if (onUpdateConversation) {
      onUpdateConversation(updated);
    }
    const statusText = newStatus === 'resolved' ? 'Đã giải quyết xong' : newStatus === 'in_progress' ? 'Đang điều phối xử lý' : 'Đang chờ tiếp nhận';
    onSendMessage(
      activeConversation.id,
      `[Hệ thống] Trạng thái yêu cầu hỗ trợ đã được cập nhật: "${statusText}".`
    );
  };

  const handlePinAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConversation || !announcementInput.trim()) return;
    const updated: Conversation = {
      ...activeConversation,
      pinnedAnnouncement: {
        content: announcementInput.trim(),
        pinnedBy: currentUser?.name || 'Thầy Cô / Học Vụ',
        pinnedAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      },
    };
    if (onUpdateConversation) {
      onUpdateConversation(updated);
    }
    setIsPinModalOpen(false);
    setAnnouncementInput('');
  };

  const handleUnpinAnnouncement = () => {
    if (!activeConversation) return;
    const updated: Conversation = {
      ...activeConversation,
      pinnedAnnouncement: undefined,
    };
    if (onUpdateConversation) {
      onUpdateConversation(updated);
    }
  };

  const handleQuickSendMeet = () => {
    if (!activeConversation) return;
    const randomRoom = `meet-${Math.random().toString(36).substring(2, 5)}-${Math.random().toString(36).substring(2, 6)}`;
    const meetUrl = `https://meet.google.com/${randomRoom}`;
    onSendMessage(
      activeConversation.id,
      `Phòng học Google Meet trực tuyến đã sẵn sàng: ${meetUrl}. Mời phụ huynh và học sinh tham gia lớp học.`
    );
  };

  // Quick message templates based on role
  const quickTemplates = useMemo(() => {
    switch (currentRole) {
      case 'student':
        return [
          'Em chào thầy/cô, em muốn hỏi thêm về bài tập hôm nay ạ.',
          'Em xin phép vào lớp muộn 10 phút do kẹt xe ạ.',
          'Thầy/cô cho em xin link video ghi hình buổi học vừa rồi với ạ.',
        ];
      case 'tutor':
        return [
          'Thầy/cô đã đăng tải tài liệu ôn tập mới lên mục Thư viện nhé!',
          'Nhắc cả lớp hoàn thành bài tập về nhà trước 21h hôm nay.',
          'Buổi học hôm nay cả lớp tiếp thu bài rất tích cực, khen ngợi các em!',
        ];
      case 'parent':
        return [
          'Chào thầy cô, tôi muốn hỏi thăm tiến độ học tập tuần này của cháu.',
          'Gia đình xin phép cho cháu nghỉ học buổi tới vì có việc đột xuất.',
          'Tôi vừa hoàn tất đóng học phí kỳ này qua VietQR, trung tâm kiểm tra giúp.',
        ];
      case 'admin':
      default:
        return [
          'Trung tâm đã ghi nhận yêu cầu và xếp phòng học bù cho em nhé!',
          'Học vụ đã cập nhật lịch học mới trên hệ thống, bạn kiểm tra lại nhé.',
          'Thông báo: Lịch học tuần tới sẽ học trực tuyến qua Google Meet.',
        ];
    }
  }, [currentRole]);

  const getRoleBadge = (role: UserRole) => {
    switch (role) {
      case 'admin':
        return <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#0F172A] text-white">Học vụ</span>;
      case 'tutor':
        return <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#F1F5F9] text-[#0F172A] border border-[#E2E8F0]">Giảng viên</span>;
      case 'parent':
        return <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0]">Phụ huynh</span>;
      case 'student':
        return <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#FFF1F2] text-[#DC2626]">Học viên</span>;
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-soft overflow-hidden h-[calc(100vh-140px)] min-h-[560px] max-h-[780px] flex flex-col md:flex-row w-full max-w-full min-w-0">
      {/* LEFT COLUMN: CONVERSATION LIST */}
      <div
        className={cn(
          "w-full md:w-72 lg:w-80 border-r border-[#E2E8F0] flex flex-col shrink-0 bg-[#F8FAFC] min-w-0 overflow-hidden h-full",
          showMobileChat ? "hidden md:flex" : "flex"
        )}
      >
        <div className="p-4 border-b border-[#E2E8F0] bg-white shrink-0">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#DC2626] text-white flex items-center justify-center shrink-0">
                <MessageSquare className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <h3 className="font-bold text-[#0F172A] text-[15px] truncate">Hộp thư &amp; liên lạc</h3>
            </div>
            {onCreateConversation && (
              <button
                type="button"
                onClick={() => setIsNewConvOpen(true)}
                className="w-8 h-8 rounded-lg hover:bg-[#F1F5F9] text-[#475569] hover:text-[#0F172A] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                title="Tạo hội thoại mới"
              >
                <Plus className="w-4 h-4" strokeWidth={1.75} />
              </button>
            )}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.75} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm liên hệ hoặc lớp học"
              className="w-full h-9 pl-9 pr-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626] focus:outline-none transition-colors"
            />
          </div>

          <div className="flex items-center gap-1.5 mt-2.5 overflow-x-auto pb-0.5 min-w-0">
            {[
              { id: 'all', label: 'Tất cả' },
              { id: 'support', label: 'Học vụ' },
              { id: 'group', label: 'Nhóm lớp' },
              { id: 'direct', label: 'Trực tiếp' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterType(f.id)}
                className={cn(
                  "h-7 px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border cursor-pointer",
                  filterType === f.id
                    ? "bg-[#0F172A] text-white border-[#0F172A]"
                    : "bg-white text-[#475569] hover:bg-[#F1F5F9] border-[#E2E8F0]"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#F1F5F9] min-w-0">
          {filteredConversations.length === 0 ? (
            <div className="p-8 text-center text-[#64748B] text-xs">
              Không tìm thấy cuộc trò chuyện nào
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const isSelected = activeConversation?.id === conv.id;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => {
                    setSelectedConversationId(conv.id);
                    setShowMobileChat(true);
                  }}
                  className={cn(
                    "w-full p-3.5 text-left flex items-start gap-3 transition-colors relative min-w-0 cursor-pointer",
                    isSelected ? "bg-white border-l-[3px] border-l-[#DC2626]" : "hover:bg-white/70 border-l-[3px] border-l-transparent"
                  )}
                >
                  <div className="relative shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={conv.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'}
                      alt={conv.title}
                      className="w-9 h-9 rounded-lg object-cover border border-[#E2E8F0]"
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <h4 className="text-[13px] font-semibold text-[#0F172A] truncate">
                        {conv.title}
                      </h4>
                      {conv.lastMessageTime && (
                        <span className="text-[11px] font-mono text-[#64748B] shrink-0">
                          {conv.lastMessageTime}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-[#64748B] truncate leading-snug">
                      {conv.lastMessage || 'Bắt đầu cuộc trò chuyện mới'}
                    </p>

                    <div className="flex items-center justify-between mt-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-[#64748B]">
                          {conv.type === 'support' ? 'Hỗ trợ' : conv.type === 'group' ? 'Lớp học' : 'Cá nhân'}
                        </span>
                        {conv.type === 'support' && (
                          <span
                            className={cn(
                              "px-1.5 py-0.5 rounded text-[10px] font-semibold",
                              conv.ticketStatus === 'resolved'
                                ? "bg-[#F0FDF4] text-[#16A34A]"
                                : conv.ticketStatus === 'in_progress'
                                ? "bg-[#F1F5F9] text-[#0F172A]"
                                : "bg-[#FFF1F2] text-[#DC2626]"
                            )}
                          >
                            {conv.ticketStatus === 'resolved'
                              ? 'Đã xử lý'
                              : conv.ticketStatus === 'in_progress'
                              ? 'Đang xử lý'
                              : 'Chờ tiếp nhận'}
                          </span>
                        )}
                      </div>
                      {conv.unreadCount && conv.unreadCount > 0 ? (
                        <span className="min-w-[18px] h-[18px] px-1 rounded bg-[#DC2626] text-white text-[10px] font-mono tabular flex items-center justify-center">
                          {conv.unreadCount}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* ============================================================== */}
      {/* RIGHT COLUMN: ACTIVE CHAT THREAD                               */}
      {/* ============================================================== */}
      <div
        className={cn(
          "flex-1 min-w-0 flex flex-col bg-white overflow-hidden h-full",
          !showMobileChat ? "hidden md:flex" : "flex"
        )}
      >
        {activeConversation ? (
          <>
            {/* Chat Header */}
            <div className="p-3 sm:p-4 px-4 sm:px-6 border-b border-slate-100 flex items-center justify-between bg-white shrink-0 min-w-0">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setShowMobileChat(false)}
                  className="md:hidden p-1.5 -ml-1 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
                  title="Quay lại danh sách hội thoại"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeConversation.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'}
                  alt={activeConversation.title}
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl object-cover border border-slate-200 shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <h3 className="font-bold text-slate-900 text-sm truncate">{activeConversation.title}</h3>
                    {activeConversation.isPinned && (
                      <Pin className="w-3 h-3 text-amber-500 fill-amber-400 rotate-45 shrink-0" />
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[#737373] mt-0.5 truncate">
                    <span className="truncate">{(activeConversation.participants || []).length} thành viên</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons & Status */}
              <div className="flex items-center gap-2 shrink-0">
                {activeConversation.type === 'support' && (
                  <>
                    {currentRole === 'admin' ? (
                      <div className="flex items-center gap-1.5 bg-[#FAFAFA] border border-[#171717]/10 rounded-lg px-2.5 h-8 text-xs">
                        <span className="text-xs text-[#737373] hidden sm:inline">Trạng thái:</span>
                        <select
                          value={activeConversation.ticketStatus || 'in_progress'}
                          onChange={(e) => handleUpdateTicketStatus(e.target.value as any)}
                          className="bg-transparent text-xs font-medium text-[#171717] focus:outline-none cursor-pointer"
                        >
                          <option value="open">Chờ tiếp nhận</option>
                          <option value="in_progress">Đang xử lý</option>
                          <option value="resolved">Đã giải quyết</option>
                        </select>
                      </div>
                    ) : (
                      <span
                        className={cn(
                          "px-2.5 py-1 rounded-md text-xs font-medium border",
                          activeConversation.ticketStatus === 'resolved'
                            ? "bg-[#F0FDF4] text-[#16A34A] border-[#BBF7D0]"
                            : activeConversation.ticketStatus === 'in_progress'
                            ? "bg-[#F1F5F9] text-[#0F172A] border-[#E2E8F0]"
                            : "bg-[#FFF1F2] text-[#DC2626] border-[#FECDD3]"
                        )}
                      >
                        {activeConversation.ticketStatus === 'resolved'
                          ? 'Đã giải quyết'
                          : activeConversation.ticketStatus === 'in_progress'
                          ? 'Đang xử lý'
                          : 'Chờ tiếp nhận'}
                      </span>
                    )}
                  </>
                )}

                {activeConversation.type === 'group' && (currentRole === 'admin' || currentRole === 'tutor') && (
                  <button
                    type="button"
                    onClick={() => setIsPinModalOpen(true)}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#F4F4F5] hover:bg-[#E5E5E5] text-[#171717] text-xs font-medium transition-colors shrink-0"
                    title="Ghim thông báo lớp học"
                  >
                    <Pin className="w-3.5 h-3.5 text-[#525252]" strokeWidth={1.5} />
                    <span className="hidden sm:inline">Ghim thông báo</span>
                  </button>
                )}

                {(currentRole === 'admin' || currentRole === 'tutor') && (
                  <button
                    type="button"
                    onClick={handleQuickSendMeet}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg btn-accent text-xs font-medium shrink-0"
                    title="Tạo phòng Google Meet và gửi vào chat"
                  >
                    <Video className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span className="hidden sm:inline">Gửi link Meet</span>
                  </button>
                )}
              </div>
            </div>

            {/* Pinned Announcement Bar */}
            {activeConversation.pinnedAnnouncement && (
              <div className="bg-amber-50/95 border-b border-amber-200 px-4 py-2.5 flex items-start justify-between gap-3 text-xs text-amber-950 shrink-0 animate-in fade-in">
                <div className="flex items-start gap-2.5 min-w-0">
                  <Pin className="w-4 h-4 text-amber-600 fill-amber-500 shrink-0 mt-0.5 rotate-45" />
                  <div className="min-w-0">
                    <span className="font-bold text-[10px] text-amber-800 uppercase tracking-wider block">
                      Thông Báo Ghim • {activeConversation.pinnedAnnouncement.pinnedBy} ({activeConversation.pinnedAnnouncement.pinnedAt})
                    </span>
                    <p className="mt-0.5 text-xs text-slate-800 font-medium leading-relaxed break-words">
                      {activeConversation.pinnedAnnouncement.content}
                    </p>
                  </div>
                </div>
                {(currentRole === 'admin' || currentRole === 'tutor') && (
                  <button
                    type="button"
                    onClick={handleUnpinAnnouncement}
                    className="text-amber-700 hover:text-amber-900 text-[11px] font-bold underline shrink-0 hover:opacity-80"
                  >
                    Bỏ ghim
                  </button>
                )}
              </div>
            )}

            {/* Chat Message Stream */}
            <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-slate-50/40 min-w-0">
              {/* Security Banner */}
              <div className="text-center py-2 px-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-medium border border-slate-200/60 max-w-full text-center leading-normal">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Kênh liên lạc chính thức được mã hóa & giám sát chất lượng bởi Trung tâm EduConnect</span>
                </span>
              </div>

              {currentMessages.length === 0 ? (
                <div className="py-12 flex flex-col items-center justify-center text-center space-y-2 text-slate-400">
                  <div className="w-11 h-11 rounded-2xl bg-orange-50 text-orange-500 flex items-center justify-center border border-orange-100">
                    <MessageSquare className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-bold text-slate-700">Chưa có tin nhắn nào trong kênh này</p>
                  <p className="text-[11px] text-slate-400 max-w-xs">
                    Hãy nhập tin nhắn hoặc chọn mẫu câu nhanh bên dưới để bắt đầu trao đổi.
                  </p>
                </div>
              ) : currentMessages.map((msg) => {
                const isMe = Boolean(currentUser && msg.senderId === currentUser.id);
                const rawMeetMatch = msg.content.match(/https?:\/\/meet\.google\.com\/[^\s]+/)?.[0];
                const safeMeetHref = sanitizeExternalUrl(rawMeetMatch);
                const safeAttachmentHref = sanitizeExternalUrl(msg.attachmentUrl);

                return (
                  <div
                    key={msg.id}
                    className={cn(
                      "flex items-start gap-2.5 max-w-[85%] sm:max-w-[75%]",
                      isMe ? "ml-auto flex-row-reverse" : "mr-auto"
                    )}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={msg.senderAvatar}
                      alt={msg.senderName}
                      className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0 mt-0.5"
                    />

                    <div className={cn("space-y-1", isMe ? "items-end text-right" : "items-start text-left")}>
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <span className="font-bold text-slate-800">{msg.senderName}</span>
                        {getRoleBadge(msg.senderRole)}
                        <span className="text-slate-400 text-[10px]">{msg.timestamp}</span>
                      </div>

                      <div
                        className={cn(
                          "p-3.5 rounded-xl text-[13px] leading-relaxed",
                          isMe
                            ? "bg-[#DC2626] text-white rounded-tr-sm"
                            : "bg-white text-[#0F172A] border border-[#E2E8F0] rounded-tl-sm"
                        )}
                      >
                        <p className="whitespace-pre-wrap">{msg.content}</p>

                        {/* Interactive Google Meet Room Card */}
                        {safeMeetHref && (
                          <div
                            className={cn(
                              "mt-2.5 p-3 rounded-lg border flex items-center justify-between gap-3",
                              isMe
                                ? "bg-black/15 border-white/20 text-white"
                                : "bg-[#FAFAFA] border-[#171717]/10 text-[#171717]"
                            )}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className={cn(
                                  "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
                                  isMe
                                    ? "bg-white/15 text-white"
                                    : "bg-[#171717] text-white"
                                )}
                              >
                                <Video className="w-4 h-4" strokeWidth={1.5} />
                              </div>
                              <div className="min-w-0">
                                <span className={cn("text-xs font-medium block truncate", isMe ? "text-white" : "text-[#171717]")}>
                                  Phòng học trực tuyến Google Meet
                                </span>
                                <span className={cn("text-[11px] block truncate", isMe ? "text-white/80" : "text-[#737373]")}>
                                  Bấm để mở phòng học
                                </span>
                              </div>
                            </div>
                            <a
                              href={safeMeetHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={cn(
                                "h-8 px-3 rounded-lg text-xs font-medium shrink-0 transition-colors inline-flex items-center gap-1",
                                isMe
                                  ? "bg-white text-[#171717] hover:bg-neutral-100"
                                  : "btn-accent"
                              )}
                            >
                              <span>Vào lớp</span>
                              <ExternalLink className="w-3 h-3" strokeWidth={1.5} />
                            </a>
                          </div>
                        )}

                        {/* Attachment Preview Card */}
                        {safeAttachmentHref && (
                          <div
                            className={cn(
                              "mt-2.5 p-2 rounded-lg border flex items-center justify-between gap-2",
                              isMe
                                ? "bg-black/15 border-white/20 text-white"
                                : "bg-[#FAFAFA] border-[#171717]/10 text-[#525252]"
                            )}
                          >
                            <div className="flex items-center gap-2 truncate">
                              <FileText className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                              <span className="text-xs font-medium truncate">
                                {msg.attachmentName || 'Tài liệu đính kèm'}
                              </span>
                            </div>
                            <a
                              href={safeAttachmentHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1 rounded transition-colors shrink-0 hover:opacity-80"
                            >
                              <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
                            </a>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quick Templates Bar */}
            <div className="px-4 py-2 bg-white border-t border-[#171717]/[0.08] flex items-center gap-1.5 overflow-x-auto min-w-0 w-full shrink-0">
              <span className="text-xs text-[#737373] shrink-0">Mẫu nhanh:</span>
              {quickTemplates.map((template, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setInputText(template)}
                  className="h-7 px-2.5 rounded-md bg-[#FAFAFA] hover:bg-[#F4F4F5] text-[#525252] hover:text-[#171717] text-xs border border-[#171717]/10 whitespace-nowrap shrink-0 transition-colors"
                >
                  {template}
                </button>
              ))}
            </div>

            {/* Attachment Input Overlay (if opened) */}
            {isAttachOpen && (
              <div className="p-3 bg-amber-50/70 border-t border-amber-200/60 space-y-1.5 animate-in fade-in min-w-0 w-full shrink-0">
                <div className="flex items-center gap-2">
                  <Paperclip className="w-4 h-4 text-amber-600 shrink-0" />
                  <input
                    type="text"
                    value={attachmentName}
                    onChange={(e) => setAttachmentName(e.target.value)}
                    placeholder="Tên tài liệu / đề thi..."
                    className="w-1/3 min-w-0 px-3 py-1.5 rounded-xl bg-white border border-amber-200 text-xs"
                  />
                  <input
                    type="url"
                    value={attachmentUrl}
                    onChange={(e) => {
                      setAttachmentUrl(e.target.value);
                      if (attachmentError) setAttachmentError(null);
                    }}
                    placeholder="Đường dẫn https:// (Google Drive, Slide, Meet...)"
                    className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-white border border-amber-200 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setIsAttachOpen(false);
                      setAttachmentError(null);
                    }}
                    className="p-1 text-slate-400 hover:text-slate-600 shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {attachmentError && (
                  <p className="text-[11px] font-semibold text-rose-600 pl-6">{attachmentError}</p>
                )}
              </div>
            )}

            {/* Message Input Form */}
            <form onSubmit={handleSend} className="p-3 sm:p-4 bg-white border-t border-slate-100 flex items-center gap-2 shrink-0 min-w-0 w-full">
              <button
                type="button"
                onClick={() => setIsAttachOpen(!isAttachOpen)}
                className={cn(
                  "p-2.5 rounded-2xl transition-colors shrink-0",
                  isAttachOpen
                    ? "bg-amber-100 text-amber-800"
                    : "text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                )}
                title="Đính kèm tài liệu / liên kết"
              >
                <Paperclip className="w-4 h-4" />
              </button>

              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Nhập nội dung tin nhắn (nhấn Enter để gửi)"
                className="flex-1 min-w-0 h-10 px-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626] focus:outline-none transition-colors"
              />

              <button
                type="submit"
                disabled={isSending || (!inputText.trim() && !attachmentUrl.trim())}
                className="w-10 h-10 rounded-xl btn-accent disabled:bg-slate-200 disabled:border-slate-200 text-white disabled:text-slate-400 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
            <div className="w-14 h-14 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
              <MessageSquare className="w-7 h-7" />
            </div>
            <h4 className="text-base font-bold text-slate-800">Chọn cuộc trò chuyện để bắt đầu</h4>
            <p className="text-xs text-slate-400 max-w-sm">
              Bạn có thể trao đổi với Ban Học Vụ, Giảng viên phụ trách lớp hoặc Phụ huynh học sinh.
            </p>
          </div>
        )}
      </div>

      {/* New Conversation Modal */}
      {isNewConvOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Tạo kênh trao đổi mới"
            onClick={() => setIsNewConvOpen(false)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-orange-100 space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-base">Tạo Kênh Trao Đổi Mới</h3>
                <button
                  type="button"
                  onClick={() => setIsNewConvOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tên kênh trao đổi</label>
                  <input
                    type="text"
                    value={newConvTitle}
                    onChange={(e) => setNewConvTitle(e.target.value)}
                    placeholder="Ví dụ: Lớp Ôn Thi THPT Quốc Gia - Tổ Toán"
                    className="w-full px-3.5 py-2 rounded-xl bg-orange-50/40 border border-orange-200/80 text-xs focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Loại hội thoại</label>
                  <select
                    value={newConvType}
                    onChange={(e) => setNewConvType(e.target.value as Conversation['type'])}
                    className="w-full px-3 py-2 rounded-xl bg-orange-50/40 border border-orange-200/80 text-xs focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400 focus:outline-none"
                  >
                    <option value="direct">Trao đổi cá nhân 1:1</option>
                    <option value="group">Nhóm lớp học / Nhóm chuyên môn</option>
                    <option value="support">Kênh hỗ trợ học vụ</option>
                  </select>
                </div>

                {availableParticipants.length > 0 && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Chọn thành viên tham gia ({selectedParticipantIds.length})
                    </label>
                    <div className="max-h-36 overflow-y-auto border border-orange-100 rounded-xl p-2 space-y-1 bg-orange-50/30">
                      {availableParticipants
                        .filter((p) => p.id !== currentUser?.id)
                        .map((p) => {
                          const checked = selectedParticipantIds.includes(p.id);
                          return (
                            <label
                              key={p.id}
                              className="flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-white cursor-pointer text-xs"
                            >
                              <div className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setSelectedParticipantIds((prev) => [...prev, p.id]);
                                    } else {
                                      setSelectedParticipantIds((prev) => prev.filter((id) => id !== p.id));
                                    }
                                  }}
                                  className="rounded accent-orange-600"
                                />
                                <span className="font-semibold text-slate-800">{p.name}</span>
                              </div>
                              <span className="text-[10px] text-slate-400 uppercase font-bold">{p.role}</span>
                            </label>
                          );
                        })}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsNewConvOpen(false)}
                  className="px-4 py-2 rounded-full border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (newConvTitle.trim() && onCreateConversation) {
                      const participants = Array.from(
                        new Set([
                          ...(currentUser?.id ? [currentUser.id] : []),
                          ...selectedParticipantIds,
                        ])
                      );
                      const created = await onCreateConversation(
                        newConvTitle.trim(),
                        newConvType,
                        participants.length > 0 ? participants : ['adm-1']
                      );
                      if (created && created.id) {
                        setSelectedConversationId(created.id);
                        setShowMobileChat(true);
                      }
                      setIsNewConvOpen(false);
                      setNewConvTitle('');
                      setSelectedParticipantIds([]);
                    }
                  }}
                  className="h-9 px-4 rounded-lg btn-accent text-xs font-medium"
                >
                  Tạo kênh
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Pinned Announcement Modal */}
      {isPinModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Ghim thông báo quan trọng"
            onClick={() => setIsPinModalOpen(false)}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl p-6 max-w-md w-full shadow-float border border-orange-100 space-y-4 animate-in zoom-in-95"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Pin className="w-5 h-5 text-amber-500 rotate-45" />
                  <h3 className="font-bold text-slate-900 text-sm">Ghim Thông Báo Quan Trọng</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPinModalOpen(false)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handlePinAnnouncement} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nội dung thông báo cần ghim cho cả lớp:
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={announcementInput}
                    onChange={(e) => setAnnouncementInput(e.target.value)}
                    placeholder="Ví dụ: Lịch thi thử THPT Quốc Gia tổ chức vào 8:00 sáng Chủ Nhật. Cả lớp ôn kỹ chuyên đề Oxyz và Tích phân nhé!"
                    className="w-full p-3 rounded-xl bg-orange-50/40 border border-orange-200/80 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsPinModalOpen(false)}
                    className="px-4 py-2 rounded-full border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="h-9 px-4 rounded-lg btn-accent text-xs font-medium"
                  >
                    Ghim thông báo
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

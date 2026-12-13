'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Search, MessageSquare, Plus, ChevronRight, LogOut, Menu } from 'lucide-react';
import { UserRole, AdminRole, AuthUser, AppNotification, Conversation, ChatMessage } from '@/types';
import { NotificationPopover } from '../notifications/NotificationPopover';
import { getShortVietnameseName } from '@/lib/utils';
import { getTabRouteHref } from './Sidebar';

const ChatQuickModal = dynamic(
  () => import('../chat/ChatQuickModal').then((m) => m.ChatQuickModal),
  { ssr: false }
);
const GlobalSearchModal = dynamic(
  () => import('../search/GlobalSearchModal').then((m) => m.GlobalSearchModal),
  { ssr: false }
);

interface HeaderProps {
  currentRole: UserRole;
  activeTab: string;
  onOpenAddEventModal?: () => void;
  currentAdminRole?: AdminRole;
  currentUser?: AuthUser | null;
  onLogout?: () => void;
  notifications?: AppNotification[];
  onMarkAsRead?: (id: string) => void;
  onMarkAllAsRead?: () => void;
  onDeleteNotification?: (id: string) => void;
  onClearAllNotifications?: () => void;
  onSelectNotification?: (notification: AppNotification) => void;
  onNavigateTab?: (targetTab: string, entityId?: string) => void;
  conversations?: Conversation[];
  chatMessages?: ChatMessage[];
  onSendMessage?: (conversationId: string, content: string) => void | Promise<void>;
  onMarkConversationAsRead?: (conversationId: string) => void;
  onToggleMobileMenu?: () => void;
  hideQuickChat?: boolean;
}

export const Header = React.memo(function Header({
  currentRole,
  activeTab,
  onOpenAddEventModal,
  currentAdminRole = 'super_admin',
  currentUser,
  onLogout,
  notifications = [],
  onMarkAsRead = () => {},
  onMarkAllAsRead = () => {},
  onDeleteNotification = () => {},
  onClearAllNotifications = () => {},
  onSelectNotification,
  onNavigateTab,
  conversations = [],
  chatMessages = [],
  onSendMessage = () => {},
  onMarkConversationAsRead = () => {},
  onToggleMobileMenu,
  hideQuickChat = false,
}: HeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [isQuickChatOpen, setIsQuickChatOpen] = useState(false);

  const totalUnreadMessages = conversations.reduce((acc, c) => acc + (c.unreadCount || 0), 0);

  // Ctrl+K / Cmd+K shortcut for Global Search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchModalOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const getBreadcrumb = () => {
    const roleMap: Record<UserRole, string> = {
      admin: 'Quản trị',
      tutor: 'Giảng viên',
      student: 'Học viên',
      parent: 'Phụ huynh',
    };

    const segmentMap: Record<string, string> = {
      schedule: 'Lịch tổng quan',
      courses: currentRole === 'admin' ? 'Quản lý khóa học' : 'Đăng ký khóa học',
      'courses-manager': 'Quản lý khóa học',
      admissions: 'Tuyển sinh & cấp tài khoản',
      'admissions-leads': 'Tuyển sinh & cấp tài khoản',
      accounts: 'Tài khoản & phân quyền',
      students: 'Quản lý học sinh',
      tuition: 'Học phí & doanh thu',
      analytics: 'Báo cáo & phân tích',
      tutors: 'Đội ngũ gia sư',
      settings: 'Cài đặt hệ thống',
      earnings: 'Bảng kê thu nhập',
      availability: 'Đăng ký lịch rảnh',
      attendance: 'Điểm danh lớp',
      homework: currentRole === 'tutor' ? 'Giao & chấm bài tập' : 'Bài tập & thi thử',
      'homework-management': 'Giao & chấm bài tập',
      quizzes: 'Ngân hàng đề thi',
      classes: 'Lớp phụ trách',
      dashboard: 'Góc học tập',
      'student-dashboard': 'Góc học tập',
      'student-schedule': 'Thời khóa biểu',
      'online-room': 'Lớp học trực tuyến',
      'student-tuition': 'Thanh toán học phí',
      progress: 'Tiến độ học tập',
      'parent-tuition': 'Kiểm soát học phí',
      'schedule-view': 'Lịch học của con',
      messages: 'Hộp thư & liên lạc',
      resources: 'Kho tài liệu & video',
      'learning-resources': 'Kho tài liệu & video',
      profile: 'Hồ sơ cá nhân',
    };

    const lastSegment = pathname?.split('/').filter(Boolean).pop() || activeTab;
    return {
      root: 'EduConnect',
      role: roleMap[currentRole],
      page: segmentMap[lastSegment] || segmentMap[activeTab] || 'Tổng quan',
    };
  };

  const breadcrumb = getBreadcrumb();

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSearchModalOpen(true);
  };

  return (
    <>
      <header className="h-16 px-4 md:px-8 bg-white/95 backdrop-blur-sm flex items-center justify-between gap-4 border-b border-[#E2E8F0] z-30 sticky top-0">
        {/* Mobile Menu Button + Breadcrumb */}
        <div className="flex items-center gap-2 text-[13px] min-w-0">
          {onToggleMobileMenu && (
            <button
              type="button"
              onClick={onToggleMobileMenu}
              className="md:hidden p-2 -ml-1 rounded-lg text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A] transition-colors"
              aria-label="Mở menu"
            >
              <Menu className="w-4 h-4" strokeWidth={1.75} />
            </button>
          )}
          <Link href="/" className="text-[#64748B] hover:text-[#0F172A] transition-colors hidden sm:inline">
            {breadcrumb.root}
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-[#CBD5E1] hidden sm:inline shrink-0" strokeWidth={1.75} />
          <span className="text-[#475569] hidden sm:inline truncate">{breadcrumb.role}</span>
          <ChevronRight className="w-3.5 h-3.5 text-[#CBD5E1] hidden sm:inline shrink-0" strokeWidth={1.75} />
          <span className="font-semibold text-[#0F172A] truncate">{breadcrumb.page}</span>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2.5 shrink-0">
          <form onSubmit={handleSearchSubmit} className="relative hidden md:block">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setIsSearchModalOpen(true)}
              placeholder="Tìm kiếm"
              className="w-60 lg:w-72 h-9 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl pl-9 pr-14 text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626] transition-colors"
            />
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.75} />
            <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-mono text-[#64748B] bg-white rounded border border-[#E2E8F0] pointer-events-none">
              ⌘K
            </kbd>
          </form>

          <div className="flex items-center gap-1.5 relative">
            <NotificationPopover
              notifications={notifications}
              currentRole={currentRole}
              onMarkAsRead={onMarkAsRead}
              onMarkAllAsRead={onMarkAllAsRead}
              onDeleteNotification={onDeleteNotification}
              onClearAllNotifications={onClearAllNotifications}
              onSelectNotification={onSelectNotification}
              onNavigateTab={onNavigateTab}
            />

            {!hideQuickChat && (
              <button
                type="button"
                onClick={() => setIsQuickChatOpen(true)}
                className="w-9 h-9 rounded-xl bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-[#475569] hover:text-[#0F172A] transition-colors relative cursor-pointer"
                title="Tin nhắn & liên lạc"
                aria-label="Mở hộp chat nhanh"
              >
                <MessageSquare className="w-4 h-4" strokeWidth={1.75} />
                {totalUnreadMessages > 0 && (
                  <span className="min-w-[16px] h-4 px-1 rounded bg-[#DC2626] text-white text-[10px] font-mono tabular flex items-center justify-center absolute -top-1 -right-1">
                    {totalUnreadMessages}
                  </span>
                )}
              </button>
            )}
          </div>

          {currentRole === 'admin' &&
            (currentAdminRole === 'super_admin' || currentAdminRole === 'academic_coordinator') &&
            onOpenAddEventModal && (
              <button
                type="button"
                onClick={onOpenAddEventModal}
                className="h-9 px-3.5 rounded-xl btn-accent text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" strokeWidth={2} />
                <span>Thêm ca học</span>
              </button>
            )}

          {onLogout && (
            <div className="flex items-center gap-1.5 pl-2 border-l border-[#E2E8F0]">
              {currentUser && (
                <Link
                  href="/profile"
                  className="hidden xl:flex items-center gap-2 h-9 px-2.5 rounded-xl hover:bg-[#F1F5F9] transition-colors"
                >
                  {currentUser.avatar ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={currentUser.avatar}
                      alt={currentUser.name}
                      className="w-6 h-6 rounded-md object-cover border border-[#E2E8F0]"
                    />
                  ) : (
                    <span className="w-6 h-6 rounded-md bg-[#FFF1F2] text-[#DC2626] border border-[#FECDD3] flex items-center justify-center text-[11px] font-bold">
                      {currentUser.name.trim().charAt(0).toUpperCase() || 'U'}
                    </span>
                  )}
                  <span className="text-xs font-semibold text-[#0F172A]">
                    {getShortVietnameseName(currentUser.name)}
                  </span>
                </Link>
              )}
              <button
                type="button"
                onClick={onLogout}
                className="w-9 h-9 rounded-xl text-[#64748B] hover:text-[#DC2626] hover:bg-[#FFF1F2] flex items-center justify-center transition-colors cursor-pointer"
                title="Đăng xuất"
                aria-label="Đăng xuất"
              >
                <LogOut className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          )}
        </div>
      </header>

      {isSearchModalOpen && (
        <GlobalSearchModal
          isOpen={isSearchModalOpen}
          initialQuery={searchQuery}
          onClose={() => setIsSearchModalOpen(false)}
        />
      )}

      {isQuickChatOpen && (
        <ChatQuickModal
          isOpen={isQuickChatOpen}
          onClose={() => setIsQuickChatOpen(false)}
          conversations={conversations}
          messages={chatMessages}
          currentUser={currentUser || null}
          currentRole={currentRole}
          onSendMessage={onSendMessage}
          onMarkConversationAsRead={onMarkConversationAsRead}
          onOpenFullChat={(convId) => {
            const base = getTabRouteHref(currentRole, 'messages');
            router.push(convId ? `${base}?conversationId=${encodeURIComponent(convId)}` : base);
          }}
        />
      )}
    </>
  );
});

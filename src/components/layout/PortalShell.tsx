'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname, useRouter } from 'next/navigation';
import { Sidebar, getTabRouteHref } from './Sidebar';
import { Header } from './Header';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiClient } from '@/lib/apiClient';
import {
  AppNotification,
  ChatMessage,
  Classroom,
  Conversation,
  ScheduleEvent,
  Student,
  Tutor,
} from '@/types';
import { useToast } from '@/components/shared/ToastNotification';

const AddEventModal = dynamic(
  () => import('@/components/admin/AddEventModal').then((m) => m.AddEventModal),
  { ssr: false }
);

export function PortalShell({ children }: { children: React.ReactNode }) {
  const { user, loading, logout, hasTutorPermission } = useAuth();
  const canUseMessages = !user || user.role !== 'tutor' || hasTutorPermission('tutor.messages.use');
  const router = useRouter();
  const pathname = usePathname();
  const { showToast } = useToast();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isAddEventOpen, setIsAddEventOpen] = useState(false);

  const [notifications, setNotifications] = useState<AppNotification[]>(
    () => apiClient.peek<{ success: boolean; data: AppNotification[] }>('/api/notifications')?.data || []
  );
  const [conversations, setConversations] = useState<Conversation[]>(
    () => apiClient.peek<{ success: boolean; conversations: Conversation[]; messages: ChatMessage[] }>('/api/conversations')?.conversations || []
  );
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(
    () => apiClient.peek<{ success: boolean; conversations: Conversation[]; messages: ChatMessage[] }>('/api/conversations')?.messages || []
  );

  // Lazy-loaded data for global AddEventModal (only when opened)
  const [modalTutors, setModalTutors] = useState<Tutor[]>([]);
  const [modalEvents, setModalEvents] = useState<ScheduleEvent[]>([]);
  const [modalClassrooms, setModalClassrooms] = useState<Classroom[]>([]);
  const [modalStudents, setModalStudents] = useState<Student[]>([]);
  const markedReadInFlightRef = useRef<Set<string>>(new Set());

  const userId = user?.id;
  const userRole = user?.role;

  const loadHeaderFeeds = useCallback(async (force = false) => {
    if (!userId) return;
    try {
      const notifPromise = apiClient.get<{ success: boolean; data: AppNotification[] }>(
        '/api/notifications',
        { force }
      );
      if (canUseMessages) {
        const [notifRes, convRes] = await Promise.all([
          notifPromise,
          apiClient.get<{ success: boolean; conversations: Conversation[]; messages: ChatMessage[] }>(
            '/api/conversations',
            { force }
          ),
        ]);
        setNotifications(notifRes.data || []);
        setConversations(convRes.conversations || []);
        setChatMessages(convRes.messages || []);
      } else {
        const notifRes = await notifPromise;
        setNotifications(notifRes.data || []);
        setConversations([]);
        setChatMessages([]);
      }
    } catch {
      // Non-blocking header feed load
    }
  }, [userId, canUseMessages]);

  useEffect(() => {
    loadHeaderFeeds();
  }, [loadHeaderFeeds]);

  useEffect(() => {
    const handleChatUpdated = (e: Event) => {
      const customEvent = e as CustomEvent<{ source?: string }>;
      if (customEvent.detail?.source !== 'shell') {
        loadHeaderFeeds(true);
      }
    };
    window.addEventListener('educonnect:chat-updated', handleChatUpdated);
    return () => window.removeEventListener('educonnect:chat-updated', handleChatUpdated);
  }, [loadHeaderFeeds]);

  const handleOpenAddEventModal = useCallback(async () => {
    setIsAddEventOpen(true);
    try {
      const [tRes, eRes, cRes, sRes] = await Promise.all([
        apiClient.get<{ success: boolean; data: Tutor[] }>('/api/tutors'),
        apiClient.get<{ success: boolean; data: ScheduleEvent[] }>('/api/schedule'),
        apiClient.get<{ success: boolean; data: Classroom[] }>('/api/classrooms'),
        apiClient.get<{ success: boolean; data: Student[] }>('/api/students'),
      ]);
      setModalTutors(tRes.data || []);
      setModalEvents(eRes.data || []);
      setModalClassrooms(cRes.data || []);
      setModalStudents(sRes.data || []);
    } catch {
      // ignore
    }
  }, []);

  const handleAddEvent = useCallback(
    async (newEv: ScheduleEvent) => {
      try {
        await apiClient.post('/api/schedule', newEv);
        showToast(`Đã xếp lịch "${newEv.title}" thành công!`, 'success');
        window.dispatchEvent(new CustomEvent('educonnect:schedule-updated'));
        loadHeaderFeeds(true);
      } catch (err: any) {
        showToast(err.message || 'Không thể xếp ca học.', 'warning');
      }
    },
    [loadHeaderFeeds, showToast]
  );

  const handleMarkAsRead = useCallback(async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    await apiClient.patch('/api/notifications', { id }).catch(() => {});
  }, []);

  const handleMarkAllAsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    await apiClient.patch('/api/notifications', { markAll: true }).catch(() => {});
    showToast('Đã đánh dấu tất cả thông báo là đã đọc!', 'success');
  }, [showToast]);

  const handleDeleteNotification = useCallback(async (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    await apiClient.del(`/api/notifications?id=${encodeURIComponent(id)}`).catch(() => {});
  }, []);

  const handleClearAllNotifications = useCallback(async () => {
    setNotifications([]);
    await apiClient.del('/api/notifications?clearAll=1').catch(() => {});
    showToast('Đã xóa toàn bộ thông báo.', 'info');
  }, [showToast]);

  const handleSelectNotification = useCallback(
    (item: AppNotification) => {
      handleMarkAsRead(item.id);
      if (item.targetTab && userRole) {
        const targetHref = getTabRouteHref(userRole, item.targetTab);
        const url = item.entityId
          ? `${targetHref}?highlight=${encodeURIComponent(item.entityId)}`
          : targetHref;
        router.push(url);
      }
    },
    [handleMarkAsRead, router, userRole]
  );

  const handleNavigateTab = useCallback(
    (tab: string, entityId?: string) => {
      if (!userRole) return;
      const href = getTabRouteHref(userRole, tab);
      router.push(entityId ? `${href}?highlight=${encodeURIComponent(entityId)}` : href);
    },
    [router, userRole]
  );

  const handleSendQuickMessage = useCallback(
    async (conversationId: string, content: string) => {
      try {
        const res = await apiClient.post<{ success: boolean; data: ChatMessage }>(
          `/api/conversations/${encodeURIComponent(conversationId)}/messages`,
          { content }
        );
        setChatMessages((prev) => [...prev, res.data]);
        setConversations((prev) =>
          prev.map((c) =>
            c.id === conversationId ? { ...c, lastMessage: content, lastMessageTime: 'Vừa xong' } : c
          )
        );
        window.dispatchEvent(new CustomEvent('educonnect:chat-updated', { detail: { source: 'shell' } }));
        showToast('Đã gửi tin nhắn!', 'success');
      } catch (err: any) {
        showToast(err.message || 'Gửi tin nhắn thất bại.', 'warning');
      }
    },
    [showToast]
  );

  const handleMarkConversationAsRead = useCallback(async (conversationId: string) => {
    if (!conversationId || markedReadInFlightRef.current.has(conversationId)) return;

    let didClearUnread = false;
    setConversations((prev) => {
      const target = prev.find((c) => c.id === conversationId);
      if (!target || (target.unreadCount || 0) === 0) {
        return prev;
      }
      didClearUnread = true;
      return prev.map((c) => (c.id === conversationId ? { ...c, unreadCount: 0 } : c));
    });

    if (!didClearUnread) return;
    markedReadInFlightRef.current.add(conversationId);
    try {
      await apiClient.patch(`/api/conversations/${encodeURIComponent(conversationId)}`, {
        unreadCount: 0,
      });
      window.dispatchEvent(new CustomEvent('educonnect:chat-updated', { detail: { source: 'shell' } }));
    } catch {
      // Non-blocking mark-read failure
    } finally {
      markedReadInFlightRef.current.delete(conversationId);
    }
  }, []);

  const handleCloseMobileMenu = useCallback(() => setIsMobileMenuOpen(false), []);
  const handleToggleMobileMenu = useCallback(() => setIsMobileMenuOpen((prev) => !prev), []);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login?expired=1');
    }
  }, [loading, router, user]);

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-soft p-8 text-center space-y-3 max-w-sm w-full">
          <div className="w-7 h-7 border-2 border-[#DC2626] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-[13px] font-semibold text-[#0F172A]">
            {loading
              ? 'Đang xác thực phiên làm việc'
              : 'Phiên đăng nhập đã hết hạn, đang chuyển về trang đăng nhập'}
          </p>
          {!loading && !user && (
            <a
              href="/login?expired=1"
              className="inline-flex items-center justify-center h-9 px-4 rounded-xl btn-accent text-xs font-semibold mt-2"
            >
              Đăng nhập lại
            </a>
          )}
        </div>
      </div>
    );
  }

  const activeSegment = pathname?.split('/').filter(Boolean).pop() || 'schedule';

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#0F172A] relative overflow-x-hidden">
      <Sidebar
        currentRole={user.role}
        activeTab={activeSegment}
        currentAdminRole={user.adminRole}
        currentUser={user}
        onLogout={logout}
        isOpen={isMobileMenuOpen}
        onClose={handleCloseMobileMenu}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden relative z-10">
        <Header
          currentRole={user.role}
          activeTab={activeSegment}
          onOpenAddEventModal={handleOpenAddEventModal}
          currentAdminRole={user.adminRole}
          currentUser={user}
          onLogout={logout}
          notifications={notifications}
          onMarkAsRead={handleMarkAsRead}
          onMarkAllAsRead={handleMarkAllAsRead}
          onDeleteNotification={handleDeleteNotification}
          onClearAllNotifications={handleClearAllNotifications}
          onSelectNotification={handleSelectNotification}
          onNavigateTab={handleNavigateTab}
          conversations={conversations}
          chatMessages={chatMessages}
          onSendMessage={handleSendQuickMessage}
          onMarkConversationAsRead={handleMarkConversationAsRead}
          onToggleMobileMenu={handleToggleMobileMenu}
          hideQuickChat={!canUseMessages}
        />

        <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-6 min-w-0 overflow-x-hidden animate-fade-in-soft">
          {children}
        </main>
      </div>

      {isAddEventOpen && (
        <AddEventModal
          isOpen={isAddEventOpen}
          onClose={() => setIsAddEventOpen(false)}
          onAddEvent={handleAddEvent}
          existingEvents={modalEvents}
          tutors={modalTutors}
          classrooms={modalClassrooms}
          students={modalStudents}
        />
      )}
    </div>
  );
}

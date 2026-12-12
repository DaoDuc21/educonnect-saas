'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChatHub, ChatParticipantOption } from './ChatHub';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiClient } from '@/lib/apiClient';
import { ChatMessage, Conversation, Student, Tutor } from '@/types';
import { useToast } from '@/components/shared/ToastNotification';
import { PortalPageSkeleton } from '@/components/shared/PortalPageSkeleton';

export function ChatPageClient() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [conversations, setConversations] = useState<Conversation[]>(
    () => apiClient.peek<{ success: boolean; conversations: Conversation[]; messages: ChatMessage[] }>('/api/conversations')?.conversations || []
  );
  const [messages, setMessages] = useState<ChatMessage[]>(
    () => apiClient.peek<{ success: boolean; conversations: Conversation[]; messages: ChatMessage[] }>('/api/conversations')?.messages || []
  );
  const [participants, setParticipants] = useState<ChatParticipantOption[]>(() => {
    const tuts = apiClient.peek<{ success: boolean; data: Tutor[] }>('/api/tutors')?.data || [];
    const stus = apiClient.peek<{ success: boolean; data: Student[] }>('/api/students')?.data || [];
    return [
      ...tuts.map((t) => ({ id: t.id, name: t.name, role: 'Giảng viên' })),
      ...stus.map((s) => ({ id: s.id, name: s.name, role: 'Học viên' })),
    ];
  });
  const [initialConvId, setInitialConvId] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(() => !apiClient.peek('/api/conversations'));
  const markedReadInFlightRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const convId = new URLSearchParams(window.location.search).get('conversationId');
      if (convId) setInitialConvId(convId);
    }
  }, []);

  const loadChat = useCallback(async () => {
    try {
      const [chatRes, tutRes, stuRes] = await Promise.all([
        apiClient.get<{
          success: boolean;
          conversations: Conversation[];
          messages: ChatMessage[];
        }>('/api/conversations'),
        apiClient.get<{ success: boolean; data: Tutor[] }>('/api/tutors').catch(() => ({ data: [] as Tutor[] })),
        apiClient.get<{ success: boolean; data: Student[] }>('/api/students').catch(() => ({ data: [] as Student[] })),
      ]);
      setConversations(chatRes.conversations || []);
      setMessages(chatRes.messages || []);

      const options: ChatParticipantOption[] = [
        ...(tutRes.data || []).map((t) => ({ id: t.id, name: t.name, role: 'Giảng viên' })),
        ...(stuRes.data || []).map((s) => ({ id: s.id, name: s.name, role: 'Học viên' })),
      ];
      setParticipants(options);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadChat();
  }, [loadChat]);

  useEffect(() => {
    const handleChatUpdated = async (e: Event) => {
      const customEvent = e as CustomEvent<{ source?: string }>;
      if (customEvent.detail?.source === 'page') return;
      try {
        const chatRes = await apiClient.get<{
          success: boolean;
          conversations: Conversation[];
          messages: ChatMessage[];
        }>('/api/conversations', { force: true });
        setConversations(chatRes.conversations || []);
        setMessages(chatRes.messages || []);
      } catch {
        // ignore background refresh error
      }
    };
    window.addEventListener('educonnect:chat-updated', handleChatUpdated);
    return () => window.removeEventListener('educonnect:chat-updated', handleChatUpdated);
  }, []);

  const handleSendMessage = useCallback(
    async (conversationId: string, content: string, attachmentUrl?: string, attachmentName?: string) => {
      try {
        const res = await apiClient.post<{ success: boolean; data: ChatMessage }>(
          `/api/conversations/${encodeURIComponent(conversationId)}/messages`,
          { content, attachmentUrl, attachmentName }
        );
        setMessages((prev) => [...prev, res.data]);
        setConversations((prev) =>
          prev.map((c) =>
            c.id === conversationId
              ? { ...c, lastMessage: content || attachmentName || 'Tệp đính kèm', lastMessageTime: 'Vừa xong' }
              : c
          )
        );
        window.dispatchEvent(new CustomEvent('educonnect:chat-updated', { detail: { source: 'page' } }));
      } catch (err: any) {
        showToast(err.message || 'Gửi tin nhắn thất bại.', 'warning');
      }
    },
    [showToast]
  );

  const handleCreateConversation = useCallback(
    async (title: string, type: Conversation['type'], participantIds: string[]) => {
      try {
        const res = await apiClient.post<{ success: boolean; data: Conversation }>(
          '/api/conversations',
          { title, type, participantIds }
        );
        setConversations((prev) => [res.data, ...prev]);
        window.dispatchEvent(new CustomEvent('educonnect:chat-updated', { detail: { source: 'page' } }));
        showToast(`Đã tạo kênh trao đổi: ${title}`, 'success');
        return res.data;
      } catch (err: any) {
        showToast(err.message || 'Không thể tạo kênh trao đổi.', 'warning');
        return null;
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
      window.dispatchEvent(new CustomEvent('educonnect:chat-updated', { detail: { source: 'page' } }));
    } catch {
      // Non-blocking mark-read failure
    } finally {
      markedReadInFlightRef.current.delete(conversationId);
    }
  }, []);

  const handleUpdateConversation = useCallback(async (updated: Conversation) => {
    setConversations((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    try {
      await apiClient.patch(`/api/conversations/${encodeURIComponent(updated.id)}`, updated);
      window.dispatchEvent(new CustomEvent('educonnect:chat-updated', { detail: { source: 'page' } }));
    } catch {
      // Non-blocking update failure
    }
  }, []);

  if (!user) return null;
  if (loading) {
    return <PortalPageSkeleton variant="table" label="Đang tải hộp thư..." />;
  }

  return (
    <ChatHub
      conversations={conversations}
      messages={messages}
      currentUser={user}
      currentRole={user.role}
      initialConversationId={initialConvId}
      availableParticipants={participants}
      onSendMessage={handleSendMessage}
      onCreateConversation={handleCreateConversation}
      onMarkConversationAsRead={handleMarkConversationAsRead}
      onUpdateConversation={handleUpdateConversation}
    />
  );
}

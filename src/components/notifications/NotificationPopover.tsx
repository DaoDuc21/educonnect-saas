'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Bell,
  BellOff,
  Check,
  CheckCheck,
  Trash2,
  BookOpen,
  WalletCards,
  CalendarDays,
  UserCheck,
  AlertCircle,
  CheckCircle2,
  Info,
  ExternalLink,
} from 'lucide-react';
import { AppNotification, UserRole } from '@/types';
import { cn } from '@/lib/utils';

export interface NotificationPopoverProps {
  notifications?: AppNotification[];
  currentRole: UserRole;
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onDeleteNotification: (id: string) => void;
  onClearAllNotifications: () => void;
  onSelectNotification?: (notification: AppNotification) => void;
  onNavigateTab?: (targetTab: string, entityId?: string) => void;
  className?: string;
}

export function getNotificationTypeConfig(type: AppNotification['type']) {
  switch (type) {
    case 'homework':
      return {
        icon: BookOpen,
        label: 'Bài tập',
        iconBg: 'bg-[#F1F5F9] text-[#475569]',
        badge: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
        dot: 'bg-[#64748B]',
      };
    case 'tuition':
      return {
        icon: WalletCards,
        label: 'Học phí',
        iconBg: 'bg-[#F1F5F9] text-[#475569]',
        badge: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
        dot: 'bg-[#16A34A]',
      };
    case 'schedule':
      return {
        icon: CalendarDays,
        label: 'Lịch học',
        iconBg: 'bg-[#F1F5F9] text-[#475569]',
        badge: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
        dot: 'bg-[#64748B]',
      };
    case 'registration':
      return {
        icon: UserCheck,
        label: 'Đăng ký',
        iconBg: 'bg-[#FFF1F2] text-[#DC2626]',
        badge: 'bg-[#FFF1F2] text-[#DC2626] border-[#FECDD3]',
        dot: 'bg-[#DC2626]',
      };
    case 'warning':
      return {
        icon: AlertCircle,
        label: 'Cảnh báo',
        iconBg: 'bg-[#FEF2F2] text-[#DC2626]',
        badge: 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]',
        dot: 'bg-[#DC2626]',
      };
    case 'success':
      return {
        icon: CheckCircle2,
        label: 'Hoàn tất',
        iconBg: 'bg-[#F0FDF4] text-[#16A34A]',
        badge: 'bg-[#F0FDF4] text-[#16A34A] border-[#BBF7D0]',
        dot: 'bg-[#16A34A]',
      };
    case 'info':
    default:
      return {
        icon: Info,
        label: 'Thông tin',
        iconBg: 'bg-[#F1F5F9] text-[#475569]',
        badge: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
        dot: 'bg-[#64748B]',
      };
  }
}

export function formatNotificationTime(timestamp: string, createdAt?: string): string {
  if (
    timestamp.includes('trước') ||
    timestamp.includes('vừa') ||
    timestamp.includes('Vừa') ||
    timestamp.includes('Hôm nay') ||
    timestamp.includes('Hôm qua')
  ) {
    return timestamp;
  }

  const dateToParse = createdAt || timestamp;
  const parsed = Date.parse(dateToParse);
  if (isNaN(parsed)) return timestamp;

  const now = Date.now();
  const diffMs = now - parsed;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHours = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSec < 60) return 'Vừa xong';
  if (diffMin < 60) return `${diffMin} phút trước`;
  if (diffHours < 24) return `${diffHours} giờ trước`;
  if (diffDays === 1) {
    const d = new Date(parsed);
    const hours = d.getHours().toString().padStart(2, '0');
    const mins = d.getMinutes().toString().padStart(2, '0');
    return `Hôm qua ${hours}:${mins}`;
  }
  return new Date(parsed).toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function NotificationPopover({
  notifications = [],
  currentRole,
  onMarkAsRead,
  onMarkAllAsRead,
  onDeleteNotification,
  onClearAllNotifications,
  onSelectNotification,
  onNavigateTab,
  className,
}: NotificationPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState<'all' | 'unread'>('all');

  const popoverRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  // Role-filtered notifications
  const roleNotifications = useMemo(() => {
    return notifications.filter((n) => {
      if (Array.isArray(n.targetRole)) {
        return n.targetRole.includes(currentRole) || n.targetRole.includes('all' as any);
      }
      return n.targetRole === 'all' || n.targetRole === currentRole;
    });
  }, [notifications, currentRole]);

  // Unread count
  const unreadCount = useMemo(() => {
    return roleNotifications.filter((n) => !n.isRead).length;
  }, [roleNotifications]);

  // Filtered view items
  const displayedNotifications = useMemo(() => {
    if (activeFilter === 'unread') {
      return roleNotifications.filter((n) => !n.isRead);
    }
    return roleNotifications;
  }, [roleNotifications, activeFilter]);

  // Dismiss listeners
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        popoverRef.current &&
        !popoverRef.current.contains(target) &&
        triggerRef.current &&
        !triggerRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleItemClick = (item: AppNotification) => {
    if (!item.isRead) {
      onMarkAsRead(item.id);
    }
    if (onSelectNotification) {
      onSelectNotification(item);
    } else if (item.targetTab && onNavigateTab) {
      onNavigateTab(item.targetTab, item.entityId);
    }
    setIsOpen(false);
  };

  return (
    <div className={cn('relative', className)}>
      {/* Trigger Bell Button */}
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={cn(
          'w-9 h-9 rounded-xl bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-[#475569] hover:text-[#0F172A] transition-colors relative cursor-pointer',
          isOpen && 'bg-[#F1F5F9] text-[#0F172A] border-[#CBD5E1]'
        )}
        title={unreadCount > 0 ? `Thông báo (${unreadCount} chưa đọc)` : 'Thông báo'}
        aria-label={`Trung tâm thông báo, ${unreadCount} thông báo chưa đọc`}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
      >
        <Bell className="w-4 h-4" strokeWidth={1.75} />
        {unreadCount > 0 && (
          <span
            className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 bg-[#DC2626] text-white text-[10px] font-mono tabular rounded flex items-center justify-center pointer-events-none"
            aria-hidden="true"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Popover Dropdown */}
      {isOpen && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Danh sách thông báo"
          className="absolute right-0 mt-2 w-[380px] sm:w-[400px] max-w-[calc(100vw-1.5rem)] bg-white rounded-2xl shadow-float border border-[#E2E8F0] z-50 overflow-hidden flex flex-col max-h-[85vh] sm:max-h-[540px]"
        >
          <div className="p-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-[#0F172A]">Thông báo</span>
                {unreadCount > 0 && (
                  <span className="text-xs font-mono tabular font-semibold text-[#DC2626]">
                    {unreadCount} mới
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={unreadCount === 0}
                  onClick={onMarkAllAsRead}
                  className="px-2 py-1 rounded-lg text-xs font-semibold text-[#475569] hover:text-[#0F172A] hover:bg-white disabled:opacity-40 disabled:pointer-events-none transition-colors flex items-center gap-1 cursor-pointer"
                  title="Đánh dấu tất cả là đã đọc"
                >
                  <CheckCheck className="w-3.5 h-3.5 text-[#475569]" strokeWidth={1.75} />
                  <span>Đã đọc tất cả</span>
                </button>

                <button
                  type="button"
                  disabled={roleNotifications.length === 0}
                  onClick={onClearAllNotifications}
                  className="p-1.5 rounded-lg text-[#64748B] hover:text-[#DC2626] hover:bg-white disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                  title="Xóa tất cả thông báo"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1 mt-2.5 bg-[#E2E8F0]/70 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setActiveFilter('all')}
                className={cn(
                  'flex-1 h-7 px-2.5 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer',
                  activeFilter === 'all'
                    ? 'bg-white text-[#0F172A] shadow-soft'
                    : 'text-[#475569] hover:text-[#0F172A]'
                )}
              >
                <span>Tất cả</span>
                <span className="font-mono tabular text-[11px] text-[#64748B]">
                  {roleNotifications.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveFilter('unread')}
                className={cn(
                  'flex-1 h-7 px-2.5 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer',
                  activeFilter === 'unread'
                    ? 'bg-white text-[#0F172A] shadow-soft'
                    : 'text-[#475569] hover:text-[#0F172A]'
                )}
              >
                <span>Chưa đọc</span>
                <span className={cn('font-mono tabular text-[11px]', unreadCount > 0 ? 'text-[#DC2626]' : 'text-[#64748B]')}>
                  {unreadCount}
                </span>
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#F1F5F9] max-h-[380px]">
            {displayedNotifications.length === 0 ? (
              <div className="p-8 text-center flex flex-col items-center justify-center">
                {activeFilter === 'unread' ? (
                  <>
                    <div className="w-10 h-10 rounded-xl bg-[#F1F5F9] text-[#475569] flex items-center justify-center mb-3">
                      <CheckCircle2 className="w-5 h-5" strokeWidth={1.75} />
                    </div>
                    <p className="text-[13px] font-semibold text-[#0F172A]">Đã đọc hết thông báo</p>
                    <p className="text-xs text-[#64748B] mt-1 max-w-xs">
                      Không còn thông báo chưa đọc nào trong phân hệ này.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveFilter('all')}
                      className="mt-3 h-8 px-3 rounded-lg text-xs font-semibold bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#0F172A] transition-colors cursor-pointer"
                    >
                      Xem tất cả thông báo
                    </button>
                  </>
                ) : (
                  <>
                    <div className="w-10 h-10 rounded-xl bg-[#F1F5F9] text-[#64748B] flex items-center justify-center mb-3">
                      <BellOff className="w-5 h-5" strokeWidth={1.75} />
                    </div>
                    <p className="text-[13px] font-semibold text-[#0F172A]">Chưa có thông báo</p>
                    <p className="text-xs text-[#64748B] mt-1 max-w-xs">
                      Các cập nhật về lịch học, bài tập và học phí sẽ xuất hiện tại đây.
                    </p>
                  </>
                )}
              </div>
            ) : (
              displayedNotifications.map((item) => {
                const config = getNotificationTypeConfig(item.type);
                const TypeIcon = config.icon;
                const formattedTime = formatNotificationTime(item.timestamp, item.createdAt);

                return (
                  <div
                    key={item.id}
                    onClick={() => handleItemClick(item)}
                    className={cn(
                      'p-3.5 transition-colors cursor-pointer group flex items-start gap-3 relative',
                      !item.isRead
                        ? 'bg-[#F8FAFC] hover:bg-[#F1F5F9] border-l-[3px] border-l-[#DC2626]'
                        : 'bg-white hover:bg-[#F8FAFC] border-l-[3px] border-l-transparent'
                    )}
                  >
                    <div
                      className={cn(
                        'w-8 h-8 rounded-lg flex items-center justify-center shrink-0',
                        config.iconBg
                      )}
                    >
                      <TypeIcon className="w-4 h-4" strokeWidth={1.75} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', config.dot)} />
                          <span className="text-[11px] font-semibold text-[#475569]">
                            {config.label}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono text-[#64748B] shrink-0">
                          {formattedTime}
                        </span>
                      </div>

                      <h4
                        className={cn(
                          'text-xs line-clamp-1',
                          !item.isRead ? 'font-semibold text-[#0F172A]' : 'font-medium text-[#475569]'
                        )}
                      >
                        {item.title}
                      </h4>
                      <p className="text-xs text-[#64748B] line-clamp-2 mt-0.5 leading-relaxed">
                        {item.message}
                      </p>

                      {item.targetTab && (
                        <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#DC2626]">
                          <span>Mở chi tiết</span>
                          <ExternalLink className="w-3 h-3" strokeWidth={1.75} />
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col items-center gap-1 opacity-70 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                      {!item.isRead && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onMarkAsRead(item.id);
                          }}
                          className="p-1 rounded-md text-[#64748B] hover:text-[#0F172A] hover:bg-white transition-colors"
                          title="Đánh dấu đã đọc"
                        >
                          <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteNotification(item.id);
                        }}
                        className="p-1 rounded-md text-[#64748B] hover:text-[#DC2626] hover:bg-white transition-colors"
                        title="Xóa thông báo"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

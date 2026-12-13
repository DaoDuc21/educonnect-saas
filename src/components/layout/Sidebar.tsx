'use client';

import React, { useCallback } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  CalendarDays,
  Users,
  GraduationCap,
  WalletCards,
  Clock,
  BookOpenCheck,
  LayoutDashboard,
  CheckSquare,
  FileText,
  Settings,
  LogOut,
  Video,
  Award,
  ShieldCheck,
  BookOpen,
  BarChart3,
  FolderOpen,
  MessageSquare,
  X,
  ClipboardCheck,
  UserCog,
} from 'lucide-react';
import type { UserRole, AdminRole, AuthUser, TutorPermissionKey } from '@/types';
import { cn } from '@/lib/utils';
import { apiClient } from '@/lib/apiClient';
import { BrandMark } from '@/components/shared/BrandMark';

const ROUTE_PREFETCH_APIS: Record<string, string[]> = {
  '/admin/schedule': ['/api/schedule', '/api/tutors', '/api/classrooms', '/api/students'],
  '/admin/courses': ['/api/courses', '/api/registrations', '/api/tutors'],
  '/admin/accounts': ['/api/users', '/api/permissions', '/api/tutors', '/api/students', '/api/parents', '/api/courses'],
  '/admin/admissions': ['/api/admissions'],
  '/admin/tutors': ['/api/tutors'],
  '/admin/students': ['/api/students', '/api/courses', '/api/attendance'],
  '/admin/tuition': ['/api/invoices', '/api/students', '/api/courses'],
  '/admin/resources': ['/api/resources', '/api/courses'],
  '/admin/messages': ['/api/conversations'],
  '/admin/analytics': ['/api/analytics?range=6m', '/api/attendance', '/api/homework', '/api/invoices', '/api/schedule'],
  '/tutor/earnings': ['/api/schedule', '/api/attendance', '/api/tutors'],
  '/tutor/availability': ['/api/tutors'],
  '/tutor/attendance': ['/api/attendance', '/api/schedule'],
  '/tutor/homework': ['/api/homework', '/api/schedule'],
  '/tutor/quizzes': ['/api/quizzes', '/api/courses'],
  '/tutor/resources': ['/api/resources', '/api/courses'],
  '/tutor/messages': ['/api/conversations'],
  '/tutor/classes': ['/api/schedule', '/api/courses'],
  '/student/dashboard': ['/api/students', '/api/schedule', '/api/homework', '/api/resources', '/api/quizzes'],
  '/student/schedule': ['/api/schedule'],
  '/student/homework': ['/api/homework', '/api/quizzes'],
  '/student/online-room': ['/api/schedule'],
  '/student/courses': ['/api/courses', '/api/registrations'],
  '/student/resources': ['/api/resources', '/api/courses'],
  '/student/messages': ['/api/conversations'],
  '/student/tuition': ['/api/invoices'],
  '/parent/progress': ['/api/students', '/api/attendance'],
  '/parent/tuition': ['/api/invoices', '/api/students'],
  '/parent/resources': ['/api/resources', '/api/courses'],
  '/parent/messages': ['/api/conversations'],
  '/parent/schedule': ['/api/schedule', '/api/students'],
};

interface SidebarProps {
  currentRole: UserRole;
  activeTab?: string;
  onTabChange?: (tab: string) => void;
  currentAdminRole?: AdminRole;
  currentUser?: AuthUser | null;
  onLogout?: () => void;
  isOpen?: boolean;
  onClose?: () => void;
}

export function getTabRouteHref(role: UserRole, tabId: string): string {
  if (tabId === 'profile') return '/profile';
  const map: Record<UserRole, Record<string, string>> = {
    admin: {
      schedule: '/admin/schedule',
      'courses-manager': '/admin/courses',
      accounts: '/admin/accounts',
      'admissions-leads': '/admin/admissions',
      tutors: '/admin/tutors',
      students: '/admin/students',
      tuition: '/admin/tuition',
      'learning-resources': '/admin/resources',
      messages: '/admin/messages',
      analytics: '/admin/analytics',
      settings: '/admin/settings',
    },
    tutor: {
      earnings: '/tutor/earnings',
      availability: '/tutor/availability',
      attendance: '/tutor/attendance',
      'homework-management': '/tutor/homework',
      quizzes: '/tutor/quizzes',
      'learning-resources': '/tutor/resources',
      messages: '/tutor/messages',
      classes: '/tutor/classes',
    },
    student: {
      'student-dashboard': '/student/dashboard',
      'student-schedule': '/student/schedule',
      homework: '/student/homework',
      'online-room': '/student/online-room',
      courses: '/student/courses',
      'learning-resources': '/student/resources',
      messages: '/student/messages',
      'student-tuition': '/student/tuition',
    },
    parent: {
      progress: '/parent/progress',
      'parent-tuition': '/parent/tuition',
      'learning-resources': '/parent/resources',
      messages: '/parent/messages',
      'schedule-view': '/parent/schedule',
    },
  };
  return map[role]?.[tabId] || '/';
}

export const Sidebar = React.memo(function Sidebar({
  currentRole,
  activeTab,
  onTabChange,
  currentAdminRole = 'super_admin',
  currentUser,
  onLogout,
  isOpen = false,
  onClose = () => {},
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const handlePrefetchRoute = useCallback(
    (href: string) => {
      router.prefetch(href);
      const urls = ROUTE_PREFETCH_APIS[href];
      if (urls) {
        for (const url of urls) {
          apiClient.prefetch(url);
        }
      }
    },
    [router]
  );

  const getNavItems = () => {
    switch (currentRole) {
      case 'admin': {
        if (currentAdminRole === 'academic_coordinator') {
          return [
            { id: 'schedule', label: 'Lịch tổng quan', icon: CalendarDays },
            { id: 'courses-manager', label: 'Quản lý khóa học', icon: BookOpenCheck },
            { id: 'students', label: 'Quản lý học sinh', icon: Users },
            { id: 'learning-resources', label: 'Kho tài liệu & video', icon: FolderOpen },
            { id: 'messages', label: 'Tin nhắn & liên lạc', icon: MessageSquare },
            { id: 'tutors', label: 'Danh sách gia sư', icon: GraduationCap },
            { id: 'tuition', label: 'Đối soát học phí', icon: WalletCards },
            { id: 'analytics', label: 'Báo cáo & phân tích', icon: BarChart3 },
          ];
        }

        if (currentAdminRole === 'admissions') {
          return [
            { id: 'admissions-leads', label: 'Tuyển sinh & ghi danh', icon: Users },
            { id: 'messages', label: 'Tin nhắn & liên lạc', icon: MessageSquare },
            { id: 'schedule', label: 'Tra cứu lịch trống', icon: CalendarDays },
            { id: 'tutors', label: 'Đội ngũ gia sư', icon: GraduationCap },
          ];
        }

        return [
          { id: 'schedule', label: 'Lịch tổng quan', icon: CalendarDays },
          { id: 'courses-manager', label: 'Quản lý khóa học', icon: BookOpenCheck },
          { id: 'accounts', label: 'Tài khoản & phân quyền', icon: ShieldCheck },
          { id: 'admissions-leads', label: 'Tuyển sinh & cấp acc', icon: Users },
          { id: 'tutors', label: 'Gia sư & thù lao', icon: GraduationCap },
          { id: 'students', label: 'Quản lý học sinh', icon: Users },
          { id: 'tuition', label: 'Học phí & doanh thu', icon: WalletCards },
          { id: 'learning-resources', label: 'Kho tài liệu & video', icon: FolderOpen },
          { id: 'messages', label: 'Tin nhắn & liên lạc', icon: MessageSquare },
          { id: 'analytics', label: 'Báo cáo & phân tích', icon: BarChart3 },
          { id: 'settings', label: 'Cài đặt hệ thống', icon: Settings },
        ];
      }
      case 'tutor': {
        const allTutorNav: Array<{
          id: string;
          label: string;
          icon: typeof LayoutDashboard;
          perm: TutorPermissionKey;
        }> = [
          { id: 'earnings', label: 'Thu nhập & thống kê', icon: LayoutDashboard, perm: 'tutor.earnings.view' },
          { id: 'availability', label: 'Lịch & giờ rảnh', icon: Clock, perm: 'tutor.schedule.view' },
          { id: 'attendance', label: 'Điểm danh & đánh giá', icon: CheckSquare, perm: 'tutor.attendance.manage' },
          { id: 'homework-management', label: 'Giao & chấm bài tập', icon: BookOpen, perm: 'tutor.homework.manage' },
          { id: 'quizzes', label: 'Ngân hàng đề thi', icon: ClipboardCheck, perm: 'tutor.quizzes.manage' },
          { id: 'learning-resources', label: 'Kho tài liệu', icon: FolderOpen, perm: 'tutor.resources.manage' },
          { id: 'messages', label: 'Hộp thư trao đổi', icon: MessageSquare, perm: 'tutor.messages.use' },
          { id: 'classes', label: 'Lớp đang phụ trách', icon: BookOpenCheck, perm: 'tutor.schedule.view' },
        ];
        const granted = currentUser?.tutorPermissions;
        if (!Array.isArray(granted)) return allTutorNav;
        return allTutorNav.filter((item) => granted.includes(item.perm));
      }
      case 'student':
        return [
          { id: 'student-dashboard', label: 'Góc học tập', icon: LayoutDashboard },
          { id: 'student-schedule', label: 'Thời khóa biểu', icon: CalendarDays },
          { id: 'homework', label: 'Bài tập & thi thử', icon: BookOpen },
          { id: 'online-room', label: 'Phòng học trực tuyến', icon: Video },
          { id: 'courses', label: 'Đăng ký khóa học', icon: BookOpenCheck },
          { id: 'learning-resources', label: 'Tài liệu học tập', icon: FolderOpen },
          { id: 'messages', label: 'Hộp thư trao đổi', icon: MessageSquare },
          { id: 'student-tuition', label: 'Học phí của tôi', icon: WalletCards },
        ];
      case 'parent':
        return [
          { id: 'progress', label: 'Tiến độ & điểm danh', icon: Award },
          { id: 'parent-tuition', label: 'Kiểm soát học phí', icon: FileText },
          { id: 'learning-resources', label: 'Tài liệu của con', icon: FolderOpen },
          { id: 'messages', label: 'Trao đổi với trung tâm', icon: MessageSquare },
          { id: 'schedule-view', label: 'Lịch học của con', icon: CalendarDays },
        ];
    }
  };

  const navItems = getNavItems();

  const roleBadge = currentUser
    ? currentUser.role === 'admin'
      ? currentUser.adminRole === 'super_admin'
        ? 'Chủ trung tâm'
        : currentUser.adminRole === 'academic_coordinator'
        ? 'Điều phối học vụ'
        : 'Tư vấn tuyển sinh'
      : currentUser.role === 'tutor'
      ? currentUser.tutorType === 'tutor'
        ? 'Gia sư 1:1'
        : 'Giảng viên'
      : currentUser.role === 'student'
      ? 'Học viên'
      : 'Phụ huynh'
    : 'Thành viên';

  return (
    <>
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-[#0F172A]/40 z-40 md:hidden transition-opacity"
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          'w-64 bg-white border-r border-[#E2E8F0] flex flex-col justify-between h-screen shrink-0 select-none z-50 transition-transform duration-200 ease-modern',
          'fixed inset-y-0 left-0 md:sticky md:top-0',
          isOpen ? 'translate-x-0 shadow-float' : '-translate-x-full md:translate-x-0'
        )}
      >
        <div className="p-4 flex-1 overflow-y-auto">
          <div className="flex items-center justify-between px-1 pb-4 border-b border-[#F1F5F9]">
            <Link href="/" className="min-w-0">
              <BrandMark size="sm" subtitle={roleBadge} surface="light" />
            </Link>

            <button
              type="button"
              onClick={onClose}
              className="md:hidden p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors"
              aria-label="Đóng menu"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>

          <div className="mt-5">
            <span className="text-xs font-semibold text-[#64748B] px-2.5 mb-2 block">
              Điều hướng
            </span>
            <nav aria-label="Menu chức năng" className="space-y-0.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const href = getTabRouteHref(currentRole, item.id);
                const isActive = pathname ? pathname === href : activeTab === item.id;
                return (
                  <Link
                    key={item.id}
                    href={href}
                    onMouseEnter={() => handlePrefetchRoute(href)}
                    onFocus={() => handlePrefetchRoute(href)}
                    onClick={() => {
                      if (onTabChange) onTabChange(item.id);
                      onClose();
                    }}
                    className={cn(
                      'relative w-full h-9 flex items-center gap-2.5 px-2.5 rounded-lg text-[13.5px] transition-colors',
                      isActive
                        ? 'bg-[#FFF1F2] text-[#DC2626] font-semibold'
                        : 'text-[#475569] font-medium hover:text-[#0F172A] hover:bg-[#F8FAFC]'
                    )}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#DC2626]"
                      />
                    )}
                    <span className="w-4 h-4 flex items-center justify-center shrink-0">
                      <Icon
                        className={cn('w-4 h-4', isActive ? 'text-[#DC2626]' : 'text-[#64748B]')}
                        strokeWidth={1.75}
                      />
                    </span>
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Quiet Footer Profile Row */}
        <div className="p-3 border-t border-[#E2E8F0]">
          <div className="p-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between gap-2">
            <Link href="/profile" onClick={onClose} className="flex items-center gap-2.5 overflow-hidden flex-1 min-w-0">
              {currentUser?.avatar ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={currentUser.avatar}
                  alt={currentUser?.name || 'Người dùng'}
                  className="w-8 h-8 rounded-lg object-cover border border-[#E2E8F0] shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-lg bg-[#FFF1F2] text-[#DC2626] border border-[#FECDD3] flex items-center justify-center text-xs font-bold shrink-0">
                  {(currentUser?.name || 'E').trim().charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <span className="font-semibold text-xs text-[#0F172A] truncate block leading-tight">
                  {currentUser?.name || 'Đang tải'}
                </span>
                <span className="text-[11px] text-[#64748B] truncate block mt-0.5">{roleBadge}</span>
              </div>
            </Link>

            <div className="flex items-center gap-0.5 shrink-0">
              <Link
                href="/profile"
                onClick={onClose}
                title="Hồ sơ & đổi mật khẩu"
                className="p-1.5 text-[#64748B] hover:text-[#0F172A] hover:bg-white rounded-md transition-colors"
              >
                <UserCog className="w-4 h-4" strokeWidth={1.75} />
              </Link>
              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  title="Đăng xuất"
                  className="p-1.5 text-[#64748B] hover:text-[#DC2626] hover:bg-white rounded-md transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" strokeWidth={1.75} />
                </button>
              )}
            </div>
          </div>
        </div>
      </aside>
    </>
  );
});

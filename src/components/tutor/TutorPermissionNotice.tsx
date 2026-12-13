'use client';

import React from 'react';
import Link from 'next/link';
import { ShieldAlert, ArrowRight } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { getTabRouteHref } from '@/components/layout/Sidebar';
import type { TutorPermissionKey } from '@/types';

const TUTOR_FALLBACK_ORDER: Array<{ key: TutorPermissionKey; tabId: string; label: string }> = [
  { key: 'tutor.schedule.view', tabId: 'classes', label: 'Lớp đang phụ trách' },
  { key: 'tutor.attendance.manage', tabId: 'attendance', label: 'Điểm danh & đánh giá' },
  { key: 'tutor.homework.manage', tabId: 'homework-management', label: 'Giao & chấm bài tập' },
  { key: 'tutor.quizzes.manage', tabId: 'quizzes', label: 'Ngân hàng đề thi' },
  { key: 'tutor.resources.manage', tabId: 'learning-resources', label: 'Kho tài liệu' },
  { key: 'tutor.earnings.view', tabId: 'earnings', label: 'Thu nhập & thống kê' },
  { key: 'tutor.messages.use', tabId: 'messages', label: 'Hộp thư trao đổi' },
];

export function TutorPermissionNotice({
  featureName,
}: {
  featureName: string;
}) {
  const { user, hasTutorPermission } = useAuth();
  const nextAvailable = TUTOR_FALLBACK_ORDER.find(
    (item) => user?.role === 'tutor' && hasTutorPermission(item.key)
  );

  return (
    <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-soft p-8 max-w-xl mx-auto text-center space-y-4 my-6">
      <div className="w-12 h-12 rounded-2xl bg-[#FFF1F2] text-[#DC2626] border border-[#FECDD3] flex items-center justify-center mx-auto">
        <ShieldAlert className="w-6 h-6" />
      </div>
      <div className="space-y-1.5">
        <h3 className="text-lg font-bold text-[#0F172A]">
          Chức năng "{featureName}" đang được giới hạn
        </h3>
        <p className="text-xs text-[#64748B] leading-relaxed">
          Quản trị viên trung tâm hiện đang tạm tắt quyền truy cập phân hệ này đối với tài khoản Giảng viên / Gia sư.
          Vui lòng liên hệ Ban Điều Hành nếu bạn cần mở lại quyền.
        </p>
      </div>
      <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
        {nextAvailable ? (
          <Link
            href={getTabRouteHref('tutor', nextAvailable.tabId)}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl btn-accent text-xs font-semibold"
          >
            <span>Đi tới {nextAvailable.label}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        ) : (
          <Link
            href="/profile"
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl btn-accent text-xs font-semibold"
          >
            <span>Xem hồ sơ cá nhân</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>
    </div>
  );
}

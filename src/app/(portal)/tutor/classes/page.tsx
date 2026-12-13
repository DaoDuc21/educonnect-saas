'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiClient } from '@/lib/apiClient';
import { ScheduleEvent } from '@/types';
import { getVietnameseDayLabel } from '@/lib/utils';
import { PortalPageSkeleton } from '@/components/shared/PortalPageSkeleton';
import { useAuth } from '@/components/providers/AuthProvider';
import { TutorPermissionNotice } from '@/components/tutor/TutorPermissionNotice';

export default function TutorClassesPage() {
  const { user, hasTutorPermission } = useAuth();
  const canViewSchedule = !user || hasTutorPermission('tutor.schedule.view');
  const [events, setEvents] = useState<ScheduleEvent[]>(
    () => apiClient.peek<{ success: boolean; data: ScheduleEvent[] }>('/api/schedule')?.data || []
  );
  const [loading, setLoading] = useState(() => !apiClient.peek('/api/schedule'));

  useEffect(() => {
    if (!canViewSchedule) {
      setLoading(false);
      return;
    }
    apiClient
      .get<{ success: boolean; data: ScheduleEvent[] }>('/api/schedule')
      .then((res) => setEvents(res.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [canViewSchedule]);

  if (user?.role === 'tutor' && !canViewSchedule) {
    return <TutorPermissionNotice featureName="Lớp học đang phụ trách" />;
  }
  if (loading) {
    return <PortalPageSkeleton variant="cards" label="Đang tải danh sách lớp..." />;
  }

  return (
    <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-soft">
      <h2 className="text-xl font-bold text-slate-900 mb-4">Các Lớp Học Đang Phụ Trách</h2>
      {events.length === 0 ? (
        <p className="text-xs text-slate-500 py-8 text-center">Hiện chưa có lớp học nào được phân công cho bạn.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {events.map((ev) => (
            <div key={ev.id} className="p-4 rounded-2xl bg-[#F5F3EF] border border-slate-200 flex flex-col justify-between space-y-3">
              <div>
                <span className="text-xs font-bold text-slate-500">
                  {getVietnameseDayLabel(ev.dayOfWeek)} • {ev.dateStr} ({ev.startTime} - {ev.endTime})
                </span>
                <h4 className="font-bold text-sm text-slate-900 mt-1">{ev.title}</h4>
                <p className="text-xs text-slate-600 mt-1">
                  {ev.room} • {ev.studentNames.length > 0 ? ev.studentNames.join(', ') : `${ev.studentIds.length} học sinh`}
                </p>
              </div>
              <Link
                href="/tutor/attendance"
                className="self-start px-3.5 py-1.5 rounded-full bg-slate-900 hover:bg-black text-white text-xs font-semibold transition-colors"
              >
                Điểm danh lớp này
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

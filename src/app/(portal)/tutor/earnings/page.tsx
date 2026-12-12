'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { RealtimeSalaryCard } from '@/components/tutor/RealtimeSalaryCard';
import { AttendanceModal } from '@/components/tutor/AttendanceModal';
import { CreateHomeworkModal } from '@/components/tutor/CreateHomeworkModal';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiClient } from '@/lib/apiClient';
import { AttendanceRecord, HomeworkAssignment, ScheduleEvent, Tutor } from '@/types';
import { CheckSquare } from 'lucide-react';
import { useToast } from '@/components/shared/ToastNotification';
import { PortalPageSkeleton } from '@/components/shared/PortalPageSkeleton';

export default function TutorEarningsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [events, setEvents] = useState<ScheduleEvent[]>(
    () => apiClient.peek<{ success: boolean; data: ScheduleEvent[] }>('/api/schedule')?.data || []
  );
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(
    () => apiClient.peek<{ success: boolean; data: AttendanceRecord[] }>('/api/attendance')?.data || []
  );
  const [tutorProfile, setTutorProfile] = useState<Tutor | null>(() => {
    const tuts = apiClient.peek<{ success: boolean; data: Tutor[] }>('/api/tutors')?.data || [];
    return user ? tuts.find((t) => t.id === user.id) || null : null;
  });
  const [isAttendanceOpen, setIsAttendanceOpen] = useState(false);
  const [isCreateHwOpen, setIsCreateHwOpen] = useState(false);
  const [loading, setLoading] = useState(() => !apiClient.peek('/api/schedule'));

  const userId = user?.id;

  const loadData = useCallback(async () => {
    if (!userId) return;
    try {
      const [evRes, attRes, tutRes] = await Promise.all([
        apiClient.get<{ success: boolean; data: ScheduleEvent[] }>('/api/schedule'),
        apiClient.get<{ success: boolean; data: AttendanceRecord[] }>('/api/attendance'),
        apiClient.get<{ success: boolean; data: Tutor[] }>('/api/tutors'),
      ]);
      setEvents(evRes.data || []);
      setAttendance(attRes.data || []);
      setTutorProfile((tutRes.data || []).find((t) => t.id === userId) || null);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!user) return null;
  if (loading) {
    return <PortalPageSkeleton variant="dashboard" label="Đang tải bảng kê thù lao..." />;
  }

  const nextClass = events[0];

  return (
    <div className="space-y-6">
      <RealtimeSalaryCard
        tutorName={user.name}
        hourlyRate={tutorProfile?.hourlyRate || 350000}
        completedHours={tutorProfile?.completedHoursThisMonth}
        totalEarnings={tutorProfile?.totalEarningsThisMonth}
        events={events}
        attendanceRecords={attendance}
      />

      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-soft flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-base text-slate-900">
            {nextClass
              ? `Buổi Dạy: ${nextClass.title} (${nextClass.startTime} - ${nextClass.endTime})`
              : 'Chưa có buổi dạy nào được xếp'}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {nextClass
              ? `${nextClass.room} • ${nextClass.studentIds.length} học sinh • Ngày ${nextClass.dateStr}`
              : 'Liên hệ Điều phối Học vụ để nhận lịch dạy mới.'}
          </p>
        </div>
        {nextClass && (
          <button
            type="button"
            onClick={() => setIsAttendanceOpen(true)}
            className="px-5 py-2.5 rounded-full bg-slate-900 hover:bg-black text-white text-xs font-bold flex items-center gap-2 shadow-soft transition-all self-start md:self-auto"
          >
            <CheckSquare className="w-4 h-4 text-amber-300" />
            <span>Mở giao diện điểm danh & đánh giá</span>
          </button>
        )}
      </div>

      <AttendanceModal
        isOpen={isAttendanceOpen}
        onClose={() => setIsAttendanceOpen(false)}
        initialRecords={attendance}
        onSave={async (updated) => {
          try {
            const sessionId = nextClass?.id || 'ev-1';
            const res = await apiClient.post<{ success: boolean; data: AttendanceRecord[] }>(
              '/api/attendance',
              { sessionId, records: updated }
            );
            setAttendance(res.data || updated);
            showToast('Đã lưu điểm danh buổi học!', 'success');
          } catch (err: any) {
            showToast(err.message || 'Không thể lưu điểm danh.', 'warning');
          }
        }}
        onOpenHomeworkModal={() => setIsCreateHwOpen(true)}
      />

      <CreateHomeworkModal
        isOpen={isCreateHwOpen}
        onClose={() => setIsCreateHwOpen(false)}
        events={events}
        onCreateHomework={async (hw: HomeworkAssignment) => {
          try {
            await apiClient.post('/api/homework', hw);
            showToast(`Đã giao bài tập "${hw.title}"!`, 'success');
          } catch (err: any) {
            showToast(err.message || 'Không thể giao bài tập.', 'warning');
          }
        }}
      />
    </div>
  );
}

'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AttendanceModal } from '@/components/tutor/AttendanceModal';
import { CreateHomeworkModal } from '@/components/tutor/CreateHomeworkModal';
import { apiClient } from '@/lib/apiClient';
import { AttendanceRecord, HomeworkAssignment, ScheduleEvent } from '@/types';
import { CheckSquare, Star } from 'lucide-react';
import { useToast } from '@/components/shared/ToastNotification';
import { PortalPageSkeleton } from '@/components/shared/PortalPageSkeleton';
import { useAuth } from '@/components/providers/AuthProvider';
import { TutorPermissionNotice } from '@/components/tutor/TutorPermissionNotice';

export default function TutorAttendancePage() {
  const { user, hasTutorPermission } = useAuth();
  const canManageAttendance = !user || hasTutorPermission('tutor.attendance.manage');
  const { showToast } = useToast();
  const [events, setEvents] = useState<ScheduleEvent[]>(
    () => apiClient.peek<{ success: boolean; data: ScheduleEvent[] }>('/api/schedule')?.data || []
  );
  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    () => apiClient.peek<{ success: boolean; data: ScheduleEvent[] }>('/api/schedule')?.data?.[0]?.id || ''
  );
  const [records, setRecords] = useState<AttendanceRecord[]>(
    () => apiClient.peek<{ success: boolean; data: AttendanceRecord[] }>('/api/attendance')?.data || []
  );
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isHwOpen, setIsHwOpen] = useState(false);
  const [loading, setLoading] = useState(() => !apiClient.peek('/api/attendance'));

  const loadData = useCallback(async () => {
    if (!canManageAttendance) {
      setLoading(false);
      return;
    }
    try {
      const [evRes, attRes] = await Promise.all([
        apiClient.get<{ success: boolean; data: ScheduleEvent[] }>('/api/schedule'),
        apiClient.get<{ success: boolean; data: AttendanceRecord[] }>('/api/attendance'),
      ]);
      const evs = evRes.data || [];
      setEvents(evs);
      if (evs[0]) setSelectedSessionId((prev) => prev || evs[0].id);
      setRecords(attRes.data || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [canManageAttendance]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (user?.role === 'tutor' && !canManageAttendance) {
    return <TutorPermissionNotice featureName="Điểm danh & đánh giá buổi học" />;
  }
  if (loading) {
    return <PortalPageSkeleton variant="table" label="Đang tải dữ liệu điểm danh..." />;
  }

  const activeSession = events.find((e) => e.id === selectedSessionId) || events[0];
  const sessionRecords = activeSession
    ? records.filter((r) => r.sessionId === activeSession.id)
    : records;

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex-1 min-w-0">
          <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
            Chọn Ca Dạy Cần Điểm Danh
          </label>
          <select
            value={selectedSessionId}
            onChange={(e) => setSelectedSessionId(e.target.value)}
            className="w-full sm:max-w-md bg-[#F5F3EF] border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-900"
          >
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title} ({ev.dateStr} • {ev.startTime}-{ev.endTime})
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          disabled={!activeSession}
          onClick={() => setIsModalOpen(true)}
          className="px-5 py-2.5 rounded-full bg-slate-900 hover:bg-black disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 shadow-soft self-start sm:self-auto"
        >
          <CheckSquare className="w-4 h-4 text-amber-300" />
          <span>Điểm Danh Ca Học Này</span>
        </button>
      </div>

      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-soft">
        <h3 className="text-lg font-bold text-slate-900 pb-4 border-b border-slate-100">
          Nhật Ký Điểm Danh {activeSession ? `— ${activeSession.title}` : ''}
        </h3>
        {sessionRecords.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">
            Chưa có bản ghi điểm danh cho buổi học này. Bấm &ldquo;Điểm Danh Ca Học Này&rdquo; để bắt đầu.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 mt-2">
            {sessionRecords.map((att) => (
              <div key={att.id} className="py-3 flex items-center justify-between text-xs">
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={att.studentAvatar} alt={att.studentName} className="w-8 h-8 rounded-full object-cover" />
                  <div>
                    <span className="font-bold text-slate-900 block">{att.studentName}</span>
                    <span className="text-slate-500">{att.remarks}</span>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span
                    className={`font-bold px-2.5 py-0.5 rounded-full ${
                      att.status === 'present'
                        ? 'bg-emerald-100 text-emerald-700'
                        : att.status === 'late'
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {att.status === 'present' ? 'Có mặt' : att.status === 'late' ? 'Muộn' : 'Vắng'}
                  </span>
                  <span className="font-bold text-amber-500 flex items-center gap-0.5">
                    {att.comprehensionRating} <Star className="w-3 h-3 fill-amber-400" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <AttendanceModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        initialRecords={sessionRecords}
        onSave={async (updated) => {
          if (!activeSession) return;
          try {
            const res = await apiClient.post<{ success: boolean; data: AttendanceRecord[] }>(
              '/api/attendance',
              { sessionId: activeSession.id, records: updated }
            );
            setRecords((prev) => [
              ...res.data,
              ...prev.filter((r) => r.sessionId !== activeSession.id),
            ]);
            showToast('Đã lưu điểm danh buổi học!', 'success');
          } catch (err: any) {
            showToast(err.message || 'Không thể lưu điểm danh.', 'warning');
          }
        }}
        onOpenHomeworkModal={() => setIsHwOpen(true)}
      />

      <CreateHomeworkModal
        isOpen={isHwOpen}
        onClose={() => setIsHwOpen(false)}
        events={events}
        defaultSessionId={activeSession?.id}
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

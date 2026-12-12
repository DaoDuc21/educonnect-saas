'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChildSwitcher } from '@/components/parent/ChildSwitcher';
import { ProgressFeed } from '@/components/parent/ProgressFeed';
import { apiClient } from '@/lib/apiClient';
import {
  AttendanceRecord,
  HabitProgressItem,
  HomeworkAssignment,
  HomeworkSubmission,
  ScheduleEvent,
  Student,
} from '@/types';
import { PortalPageSkeleton } from '@/components/shared/PortalPageSkeleton';

interface Student360Response {
  student: Student;
  attendance: AttendanceRecord[];
  attendanceRate: number | null;
  homeworkAssignments: HomeworkAssignment[];
  homeworkSubmissions: HomeworkSubmission[];
  avgHomeworkScore: number | null;
  events: ScheduleEvent[];
}

export default function ParentProgressPage() {
  const [childrenList, setChildrenList] = useState<Student[]>(
    () => apiClient.peek<{ success: boolean; data: Student[] }>('/api/students')?.data || []
  );
  const [selectedChildId, setSelectedChildId] = useState<string>(
    () => apiClient.peek<{ success: boolean; data: Student[] }>('/api/students')?.data?.[0]?.id || ''
  );
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(
    () => apiClient.peek<{ success: boolean; data: AttendanceRecord[] }>('/api/attendance')?.data || []
  );
  const [childDetail, setChildDetail] = useState<Student360Response | null>(() => {
    const firstId = apiClient.peek<{ success: boolean; data: Student[] }>('/api/students')?.data?.[0]?.id;
    return firstId
      ? apiClient.peek<{ success: boolean; data: Student360Response }>(`/api/students/${encodeURIComponent(firstId)}`)?.data || null
      : null;
  });
  const [loading, setLoading] = useState(() => !apiClient.peek('/api/students'));

  useEffect(() => {
    Promise.all([
      apiClient.get<{ success: boolean; data: Student[] }>('/api/students'),
      apiClient.get<{ success: boolean; data: AttendanceRecord[] }>('/api/attendance'),
    ])
      .then(([sRes, aRes]) => {
        const list = sRes.data || [];
        setChildrenList(list);
        if (list[0]) setSelectedChildId((prev) => prev || list[0].id);
        setAttendance(aRes.data || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const loadChildDetail = useCallback(async (studentId: string) => {
    if (!studentId) return;
    const detailUrl = `/api/students/${encodeURIComponent(studentId)}`;
    const cached = apiClient.peek<{ success: boolean; data: Student360Response }>(detailUrl);
    if (cached?.data) {
      setChildDetail(cached.data);
    }
    try {
      const res = await apiClient.get<{ success: boolean; data: Student360Response }>(detailUrl);
      setChildDetail(res.data || null);
    } catch {
      if (!cached?.data) setChildDetail(null);
    }
  }, []);

  useEffect(() => {
    if (selectedChildId) {
      loadChildDetail(selectedChildId);
    }
  }, [selectedChildId, loadChildDetail]);

  const realHabits: HabitProgressItem[] = useMemo(() => {
    const stu = childDetail?.student;
    if (!stu) return [];
    const childAtt = childDetail?.attendance || [];
    const childSubs = childDetail?.homeworkSubmissions || [];
    const childHws = childDetail?.homeworkAssignments || [];
    const childEvents = childDetail?.events || [];

    return stu.enrolledCourses.map((courseTitle, idx) => {
      const matchingEvent = childEvents.find((ev) =>
        ev.title.toLowerCase().includes(courseTitle.toLowerCase().split(' ')[0])
      );
      const latestSub = childSubs.find((sub) => {
        const hw = childHws.find((h) => h.id === sub.homeworkId);
        return hw && (hw.sessionTitle.toLowerCase().includes(courseTitle.toLowerCase().split(' ')[0]) || idx === 0);
      });
      const latestAtt = childAtt[idx] || childAtt[0];
      return {
        id: `habit-${stu.id}-${idx}`,
        courseTitle,
        tutorName: matchingEvent?.tutorName || latestAtt?.date ? (matchingEvent?.tutorName || 'Giảng viên EduConnect') : 'Giảng viên EduConnect',
        tutorAvatar:
          matchingEvent?.tutorAvatar ||
          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
        completedSessions: Math.max(1, childAtt.length),
        totalSessions: Math.max(childAtt.length, childEvents.length || 12),
        homeworkScore: latestSub?.score ?? childDetail?.avgHomeworkScore ?? 0,
        attendanceStatus: latestAtt?.status || 'present',
        feedback:
          latestSub?.tutorFeedback ||
          latestAtt?.remarks ||
          'Đang theo học ổn định theo lộ trình trung tâm.',
        latestDate: latestAtt?.date || matchingEvent?.dateStr || 'Mới cập nhật',
      };
    });
  }, [childDetail]);

  if (loading) {
    return <PortalPageSkeleton variant="dashboard" label="Đang tải tiến độ học tập..." />;
  }

  const currentChild = childrenList.find((c) => c.id === selectedChildId) || childrenList[0];

  if (!currentChild) {
    return (
      <div className="bg-white rounded-3xl p-10 text-center text-xs text-slate-500">
        Chưa có dữ liệu học sinh liên kết với tài khoản phụ huynh này.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={currentChild.id}
        onSelectChild={setSelectedChildId}
        attendanceRecords={attendance}
        habits={realHabits}
        attendanceRateOverride={childDetail?.attendanceRate}
        avgHomeworkScoreOverride={childDetail?.avgHomeworkScore}
      />
      <ProgressFeed
        child={currentChild}
        habits={realHabits}
        attendanceRate={childDetail?.attendanceRate ?? null}
        avgScore={childDetail?.avgHomeworkScore ?? null}
        completedSessionsCount={childDetail?.attendance.length}
        totalSessionsCount={Math.max(childDetail?.attendance.length || 0, childDetail?.events.length || 0)}
      />
    </div>
  );
}

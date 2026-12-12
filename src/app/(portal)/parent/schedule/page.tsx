'use client';

import React, { useEffect, useState } from 'react';
import { ChildSwitcher } from '@/components/parent/ChildSwitcher';
import { StudentTimetable } from '@/components/student/StudentTimetable';
import { apiClient } from '@/lib/apiClient';
import { AttendanceRecord, ScheduleEvent, Student } from '@/types';
import { PortalPageSkeleton } from '@/components/shared/PortalPageSkeleton';

export default function ParentSchedulePage() {
  const [childrenList, setChildrenList] = useState<Student[]>(
    () => apiClient.peek<{ success: boolean; data: Student[] }>('/api/students')?.data || []
  );
  const [selectedChildId, setSelectedChildId] = useState<string>(
    () => apiClient.peek<{ success: boolean; data: Student[] }>('/api/students')?.data?.[0]?.id || ''
  );
  const [events, setEvents] = useState<ScheduleEvent[]>(
    () => apiClient.peek<{ success: boolean; data: ScheduleEvent[] }>('/api/schedule')?.data || []
  );
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(
    () => apiClient.peek<{ success: boolean; data: AttendanceRecord[] }>('/api/attendance')?.data || []
  );
  const [loading, setLoading] = useState(
    () => !(apiClient.peek('/api/students') && apiClient.peek('/api/schedule'))
  );

  useEffect(() => {
    Promise.all([
      apiClient.get<{ success: boolean; data: Student[] }>('/api/students'),
      apiClient.get<{ success: boolean; data: ScheduleEvent[] }>('/api/schedule'),
      apiClient.get<{ success: boolean; data: AttendanceRecord[] }>('/api/attendance'),
    ])
      .then(([sRes, eRes, aRes]) => {
        const list = sRes.data || [];
        setChildrenList(list);
        if (list[0]) setSelectedChildId((prev) => prev || list[0].id);
        setEvents(eRes.data || []);
        setAttendance(aRes.data || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <PortalPageSkeleton variant="schedule" label="Đang tải thời khóa biểu của con..." />;
  }

  const currentChild = childrenList.find((c) => c.id === selectedChildId) || childrenList[0];
  if (!currentChild) {
    return (
      <div className="bg-white rounded-3xl p-10 text-center text-xs text-slate-500">
        Chưa có học sinh nào được liên kết.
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
      />
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-soft">
        <h3 className="text-xl font-bold text-slate-900 mb-2">
          Lịch Học Tuần Của {currentChild.name}
        </h3>
        <p className="text-xs text-slate-500 mb-6">
          Theo dõi thời gian biểu các buổi học đã được trung tâm sắp xếp
        </p>
        <StudentTimetable events={events} studentName={currentChild.name} studentId={currentChild.id} />
      </div>
    </div>
  );
}

'use client';

import React, { useEffect, useState } from 'react';
import { StudentTimetable } from '@/components/student/StudentTimetable';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiClient } from '@/lib/apiClient';
import { ScheduleEvent } from '@/types';
import { PortalPageSkeleton } from '@/components/shared/PortalPageSkeleton';

export default function StudentSchedulePage() {
  const { user } = useAuth();
  const [events, setEvents] = useState<ScheduleEvent[]>(
    () => apiClient.peek<{ success: boolean; data: ScheduleEvent[] }>('/api/schedule')?.data || []
  );
  const [loading, setLoading] = useState(() => !apiClient.peek('/api/schedule'));

  useEffect(() => {
    apiClient
      .get<{ success: boolean; data: ScheduleEvent[] }>('/api/schedule')
      .then((res) => setEvents(res.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (!user) return null;
  if (loading) {
    return <PortalPageSkeleton variant="schedule" label="Đang tải thời khóa biểu..." />;
  }

  return <StudentTimetable events={events} studentName={user.name} studentId={user.id} />;
}

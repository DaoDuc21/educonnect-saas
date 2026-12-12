'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AnalyticsDashboard, ServerAnalyticsPayload } from '@/components/admin/AnalyticsDashboard';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiClient } from '@/lib/apiClient';
import {
  AttendanceRecord,
  Classroom,
  Course,
  HomeworkAssignment,
  HomeworkSubmission,
  ScheduleEvent,
  Student,
  TuitionInvoice,
  Tutor,
} from '@/types';
import { useRouter } from 'next/navigation';
import { getTabRouteHref } from '@/components/layout/Sidebar';
import { PortalPageSkeleton } from '@/components/shared/PortalPageSkeleton';

export default function AdminAnalyticsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [timeRange, setTimeRange] = useState<'3m' | '6m' | 'year'>('6m');
  const [serverAnalytics, setServerAnalytics] = useState<ServerAnalyticsPayload | null>(
    () => apiClient.peek<{ success: boolean; data: ServerAnalyticsPayload }>('/api/analytics?range=6m')?.data || null
  );
  const [accessDenied, setAccessDenied] = useState(false);
  const [data, setData] = useState<{
    attendanceRecords: AttendanceRecord[];
    homeworkList: HomeworkAssignment[];
    submissionsList: HomeworkSubmission[];
    invoices: TuitionInvoice[];
    events: ScheduleEvent[];
    tutors: Tutor[];
    students: Student[];
    courses: Course[];
    classrooms: Classroom[];
  }>(() => ({
    attendanceRecords: apiClient.peek<{ success: boolean; data: AttendanceRecord[] }>('/api/attendance')?.data || [],
    homeworkList: apiClient.peek<{ success: boolean; assignments: HomeworkAssignment[]; submissions: HomeworkSubmission[] }>('/api/homework')?.assignments || [],
    submissionsList: apiClient.peek<{ success: boolean; assignments: HomeworkAssignment[]; submissions: HomeworkSubmission[] }>('/api/homework')?.submissions || [],
    invoices: apiClient.peek<{ success: boolean; data: TuitionInvoice[] }>('/api/invoices')?.data || [],
    events: apiClient.peek<{ success: boolean; data: ScheduleEvent[] }>('/api/schedule')?.data || [],
    tutors: apiClient.peek<{ success: boolean; data: Tutor[] }>('/api/tutors')?.data || [],
    students: apiClient.peek<{ success: boolean; data: Student[] }>('/api/students')?.data || [],
    courses: apiClient.peek<{ success: boolean; data: Course[] }>('/api/courses')?.data || [],
    classrooms: apiClient.peek<{ success: boolean; data: Classroom[] }>('/api/classrooms')?.data || [],
  }));
  const [loading, setLoading] = useState(
    () => !apiClient.peek('/api/analytics?range=6m') && user?.adminRole !== 'admissions'
  );

  const loadAnalyticsOnly = useCallback(async (range: '3m' | '6m' | 'year') => {
    try {
      const res = await apiClient.get<{ success: boolean; data: ServerAnalyticsPayload }>(
        `/api/analytics?range=${encodeURIComponent(range)}`
      );
      setServerAnalytics(res.data || null);
      setAccessDenied(false);
    } catch (err: any) {
      if (err?.status === 403) {
        setAccessDenied(true);
      }
    }
  }, []);

  const loadData = useCallback(async () => {
    try {
      const [analyticsRes, att, hw, inv, ev, tut, stu, crs, cls] = await Promise.all([
        apiClient.get<{ success: boolean; data: ServerAnalyticsPayload }>('/api/analytics?range=6m'),
        apiClient.get<{ success: boolean; data: AttendanceRecord[] }>('/api/attendance'),
        apiClient.get<{ success: boolean; assignments: HomeworkAssignment[]; submissions: HomeworkSubmission[] }>('/api/homework'),
        apiClient.get<{ success: boolean; data: TuitionInvoice[] }>('/api/invoices'),
        apiClient.get<{ success: boolean; data: ScheduleEvent[] }>('/api/schedule'),
        apiClient.get<{ success: boolean; data: Tutor[] }>('/api/tutors'),
        apiClient.get<{ success: boolean; data: Student[] }>('/api/students'),
        apiClient.get<{ success: boolean; data: Course[] }>('/api/courses'),
        apiClient.get<{ success: boolean; data: Classroom[] }>('/api/classrooms'),
      ]);
      setServerAnalytics(analyticsRes.data || null);
      setData({
        attendanceRecords: att.data || [],
        homeworkList: hw.assignments || [],
        submissionsList: hw.submissions || [],
        invoices: inv.data || [],
        events: ev.data || [],
        tutors: tut.data || [],
        students: stu.data || [],
        courses: crs.data || [],
        classrooms: cls.data || [],
      });
    } catch (err: any) {
      if (err?.status === 403 || user?.adminRole === 'admissions') {
        setAccessDenied(true);
      }
    } finally {
      setLoading(false);
    }
  }, [user?.adminRole]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!user) return null;
  if (loading) {
    return <PortalPageSkeleton variant="dashboard" label="Đang tổng hợp báo cáo phân tích..." />;
  }

  return (
    <AnalyticsDashboard
      {...data}
      currentAdminRole={accessDenied ? 'admissions' : (user.adminRole || 'academic_coordinator')}
      serverAnalytics={serverAnalytics}
      timeRange={timeRange}
      onTimeRangeChange={(next) => {
        setTimeRange(next);
        loadAnalyticsOnly(next);
      }}
      onNavigateTab={(tab) => router.push(getTabRouteHref('admin', tab))}
    />
  );
}

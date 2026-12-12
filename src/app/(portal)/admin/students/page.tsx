'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { StudentTable } from '@/components/admin/StudentTable';
import { apiClient } from '@/lib/apiClient';
import { AttendanceRecord, Course, Student } from '@/types';
import { PortalPageSkeleton } from '@/components/shared/PortalPageSkeleton';

export default function AdminStudentsPage() {
  const [students, setStudents] = useState<Student[]>(
    () => apiClient.peek<{ success: boolean; data: Student[] }>('/api/students')?.data || []
  );
  const [courses, setCourses] = useState<Course[]>(
    () => apiClient.peek<{ success: boolean; data: Course[] }>('/api/courses')?.data || []
  );
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>(
    () => apiClient.peek<{ success: boolean; data: AttendanceRecord[] }>('/api/attendance')?.data || []
  );
  const [loading, setLoading] = useState(() => !apiClient.peek('/api/students'));

  const loadData = useCallback(async () => {
    try {
      const [sRes, cRes, aRes] = await Promise.all([
        apiClient.get<{ success: boolean; data: Student[] }>('/api/students'),
        apiClient.get<{ success: boolean; data: Course[] }>('/api/courses'),
        apiClient.get<{ success: boolean; data: AttendanceRecord[] }>('/api/attendance'),
      ]);
      setStudents(sRes.data || []);
      setCourses(cRes.data || []);
      setAttendanceRecords(aRes.data || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return <PortalPageSkeleton variant="table" label="Đang tải danh sách học viên..." />;
  }

  return (
    <StudentTable
      students={students}
      courses={courses}
      attendanceRecords={attendanceRecords}
    />
  );
}

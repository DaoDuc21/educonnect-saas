'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CourseCatalog } from '@/components/student/CourseCatalog';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiClient } from '@/lib/apiClient';
import { Course, CourseRegistration, Student } from '@/types';
import { useToast } from '@/components/shared/ToastNotification';
import { PortalPageSkeleton } from '@/components/shared/PortalPageSkeleton';

export default function StudentCoursesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [courses, setCourses] = useState<Course[]>(
    () => apiClient.peek<{ success: boolean; data: Course[] }>('/api/courses')?.data || []
  );
  const [registrations, setRegistrations] = useState<CourseRegistration[]>(
    () => apiClient.peek<{ success: boolean; data: CourseRegistration[] }>('/api/registrations')?.data || []
  );
  const [student, setStudent] = useState<Student | null>(() => {
    const list = apiClient.peek<{ success: boolean; data: Student[] }>('/api/students')?.data || [];
    return user ? list.find((s) => s.id === user.id) || null : null;
  });
  const [loading, setLoading] = useState(() => !apiClient.peek('/api/courses'));

  const userId = user?.id;

  const loadData = useCallback(async () => {
    if (!userId) return;
    try {
      const [cRes, rRes, sRes] = await Promise.all([
        apiClient.get<{ success: boolean; data: Course[] }>('/api/courses'),
        apiClient.get<{ success: boolean; data: CourseRegistration[] }>('/api/registrations'),
        apiClient.get<{ success: boolean; data: Student[] }>('/api/students'),
      ]);
      setCourses(cRes.data || []);
      setRegistrations(rRes.data || []);
      setStudent((sRes.data || []).find((s) => s.id === userId) || null);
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
    return <PortalPageSkeleton variant="cards" label="Đang tải danh mục khóa học..." />;
  }

  return (
    <CourseCatalog
      courses={courses}
      enrolledCourseTitles={student?.enrolledCourses || []}
      currentStudentName={user.name}
      currentStudentPhone={user.phone || ''}
      currentStudentEmail={user.email}
      currentGrade={student?.grade || 'Lớp 12'}
      registrations={registrations}
      onUpdateRegistration={async (newReg) => {
        try {
          const exists = registrations.some((r) => r.id === newReg.id);
          if (!exists) {
            const res = await apiClient.post<{ success: boolean; data: CourseRegistration }>(
              '/api/registrations',
              newReg
            );
            setRegistrations((prev) => [res.data, ...prev]);
          } else {
            setRegistrations((prev) => prev.map((r) => (r.id === newReg.id ? newReg : r)));
          }
        } catch (err: any) {
          showToast(err.message || 'Không thể lưu đơn đăng ký.', 'warning');
        }
      }}
      onCompleteEnrollment={async (reg) => {
        try {
          const res = await apiClient.patch<{ success: boolean; data: CourseRegistration }>(
            `/api/registrations/${encodeURIComponent(reg.id)}`,
            { action: 'mark_verifying' }
          );
          setRegistrations((prev) => prev.map((r) => (r.id === reg.id ? res.data : r)));
          showToast('Đã gửi xác nhận chuyển khoản! Ban Kế toán sẽ đối soát và mở lớp ngay.', 'success');
        } catch (err: any) {
          showToast(err.message || 'Không thể gửi xác nhận thanh toán.', 'warning');
        }
      }}
    />
  );
}

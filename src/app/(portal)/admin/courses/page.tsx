'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CourseManager } from '@/components/admin/CourseManager';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiClient } from '@/lib/apiClient';
import { Course, CourseRegistration, Tutor } from '@/types';
import { useToast } from '@/components/shared/ToastNotification';
import { PortalPageSkeleton } from '@/components/shared/PortalPageSkeleton';

export default function AdminCoursesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [courses, setCourses] = useState<Course[]>(
    () => apiClient.peek<{ success: boolean; data: Course[] }>('/api/courses')?.data || []
  );
  const [registrations, setRegistrations] = useState<CourseRegistration[]>(
    () => apiClient.peek<{ success: boolean; data: CourseRegistration[] }>('/api/registrations')?.data || []
  );
  const [tutors, setTutors] = useState<Tutor[]>(
    () => apiClient.peek<{ success: boolean; data: Tutor[] }>('/api/tutors')?.data || []
  );
  const [loading, setLoading] = useState(() => !apiClient.peek('/api/courses'));

  const loadData = useCallback(async () => {
    try {
      const [cRes, rRes, tRes] = await Promise.all([
        apiClient.get<{ success: boolean; data: Course[] }>('/api/courses'),
        apiClient.get<{ success: boolean; data: CourseRegistration[] }>('/api/registrations'),
        apiClient.get<{ success: boolean; data: Tutor[] }>('/api/tutors'),
      ]);
      setCourses(cRes.data || []);
      setRegistrations(rRes.data || []);
      setTutors(tRes.data || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!user) return null;
  if (loading) {
    return <PortalPageSkeleton variant="cards" label="Đang tải danh mục khóa học..." />;
  }

  return (
    <CourseManager
      courses={courses}
      registrations={registrations}
      tutors={tutors}
      isSuperAdmin={user.adminRole === 'super_admin'}
      currentUserTitle={user.title}
      onAddCourse={async (newCourse) => {
        try {
          const res = await apiClient.post<{ success: boolean; data: Course }>('/api/courses', newCourse);
          setCourses((prev) => [res.data, ...prev]);
        } catch (err: any) {
          showToast(err.message || 'Không thể thêm khóa học.', 'warning');
        }
      }}
      onUpdateCourse={async (updatedCourse) => {
        try {
          const res = await apiClient.patch<{ success: boolean; data: Course }>(
            `/api/courses/${encodeURIComponent(updatedCourse.id)}`,
            updatedCourse
          );
          setCourses((prev) => prev.map((c) => (c.id === updatedCourse.id ? res.data : c)));
        } catch (err: any) {
          showToast(err.message || 'Không thể cập nhật khóa học.', 'warning');
        }
      }}
      onDeleteCourse={async (courseId) => {
        try {
          await apiClient.del(`/api/courses/${encodeURIComponent(courseId)}`);
          setCourses((prev) => prev.filter((c) => c.id !== courseId));
          showToast('Đã xóa khóa học!', 'info');
        } catch (err: any) {
          showToast(err.message || 'Không thể xóa khóa học.', 'warning');
        }
      }}
      onApproveRegistration={async (regId, assignedRoom) => {
        try {
          const res = await apiClient.patch<{ success: boolean; data: CourseRegistration }>(
            `/api/registrations/${encodeURIComponent(regId)}`,
            { action: 'approve', assignedRoom }
          );
          setRegistrations((prev) => prev.map((r) => (r.id === regId ? res.data : r)));
          showToast('Đã duyệt xếp lớp (Bước 3) thành công!', 'success');
        } catch (err: any) {
          showToast(err.message || 'Không thể duyệt đơn đăng ký.', 'warning');
        }
      }}
      onRejectRegistration={async (regId, reason) => {
        try {
          const res = await apiClient.patch<{ success: boolean; data: CourseRegistration }>(
            `/api/registrations/${encodeURIComponent(regId)}`,
            { action: 'reject', rejectionReason: reason }
          );
          setRegistrations((prev) => prev.map((r) => (r.id === regId ? res.data : r)));
          showToast('Đã từ chối đơn đăng ký và thông báo cho học viên.', 'info');
        } catch (err: any) {
          showToast(err.message || 'Không thể từ chối đơn đăng ký.', 'warning');
        }
      }}
    />
  );
}

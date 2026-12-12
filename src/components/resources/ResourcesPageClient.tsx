'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LearningResourcesHub } from '@/components/tutor/LearningResourcesHub';
import { StudentResourcesView } from '@/components/student/StudentResourcesView';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiClient } from '@/lib/apiClient';
import { Course, CourseResource, Student } from '@/types';
import { useToast } from '@/components/shared/ToastNotification';
import { PortalPageSkeleton } from '@/components/shared/PortalPageSkeleton';

export function ResourcesPageClient() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [resources, setResources] = useState<CourseResource[]>(
    () => apiClient.peek<{ success: boolean; data: CourseResource[] }>('/api/resources')?.data || []
  );
  const [courses, setCourses] = useState<Course[]>(
    () => apiClient.peek<{ success: boolean; data: Course[] }>('/api/courses')?.data || []
  );
  const [students, setStudents] = useState<Student[]>(
    () => apiClient.peek<{ success: boolean; data: Student[] }>('/api/students')?.data || []
  );
  const [loading, setLoading] = useState(() => !apiClient.peek('/api/resources'));

  const loadData = useCallback(async () => {
    try {
      const [resList, coursesList, studentsList] = await Promise.all([
        apiClient.get<{ success: boolean; data: CourseResource[] }>('/api/resources'),
        apiClient.get<{ success: boolean; data: Course[] }>('/api/courses'),
        apiClient.get<{ success: boolean; data: Student[] }>('/api/students'),
      ]);
      setResources(resList.data || []);
      setCourses(coursesList.data || []);
      setStudents(studentsList.data || []);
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
    return <PortalPageSkeleton variant="cards" label="Đang tải thư viện tài liệu..." />;
  }

  if (user.role === 'student' || user.role === 'parent') {
    const allowedIds = Array.from(new Set(resources.map((r) => r.courseId)));
    const studentName =
      user.role === 'parent' ? students[0]?.name || user.name : user.name;
    return (
      <StudentResourcesView
        resources={resources}
        courses={courses}
        enrolledCourseIds={allowedIds}
        viewerRole={user.role}
        studentName={studentName}
      />
    );
  }

  return (
    <LearningResourcesHub
      resources={resources}
      courses={courses}
      currentTutorName={user.name}
      onAddResource={async (newRes) => {
        try {
          const res = await apiClient.post<{ success: boolean; data: CourseResource }>(
            '/api/resources',
            newRes
          );
          setResources((prev) => [res.data, ...prev]);
          showToast(`Đã thêm tài liệu: ${res.data.title}`, 'success');
        } catch (err: any) {
          showToast(err.message || 'Không thể thêm tài liệu.', 'warning');
        }
      }}
      onUpdateResource={async (updatedRes) => {
        try {
          const res = await apiClient.patch<{ success: boolean; data: CourseResource }>(
            `/api/resources/${encodeURIComponent(updatedRes.id)}`,
            updatedRes
          );
          setResources((prev) => prev.map((r) => (r.id === updatedRes.id ? res.data : r)));
          showToast('Đã cập nhật tài liệu!', 'success');
        } catch (err: any) {
          showToast(err.message || 'Không thể cập nhật tài liệu.', 'warning');
        }
      }}
      onDeleteResource={async (id) => {
        try {
          await apiClient.del(`/api/resources/${encodeURIComponent(id)}`);
          setResources((prev) => prev.filter((r) => r.id !== id));
          showToast('Đã xóa tài liệu!', 'info');
        } catch (err: any) {
          showToast(err.message || 'Không thể xóa tài liệu.', 'warning');
        }
      }}
    />
  );
}

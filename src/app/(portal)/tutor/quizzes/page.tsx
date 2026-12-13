'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { QuizManagement } from '@/components/tutor/QuizManagement';
import { apiClient } from '@/lib/apiClient';
import { Course, Quiz } from '@/types';
import { useToast } from '@/components/shared/ToastNotification';
import { PortalPageSkeleton } from '@/components/shared/PortalPageSkeleton';
import { useAuth } from '@/components/providers/AuthProvider';
import { TutorPermissionNotice } from '@/components/tutor/TutorPermissionNotice';

export default function TutorQuizzesPage() {
  const { user, hasTutorPermission } = useAuth();
  const canManageQuizzes = !user || hasTutorPermission('tutor.quizzes.manage');
  const { showToast } = useToast();
  const [quizzes, setQuizzes] = useState<Quiz[]>(
    () => apiClient.peek<{ success: boolean; quizzes: Quiz[] }>('/api/quizzes')?.quizzes || []
  );
  const [courses, setCourses] = useState<Course[]>(
    () => apiClient.peek<{ success: boolean; data: Course[] }>('/api/courses')?.data || []
  );
  const [loading, setLoading] = useState(() => !apiClient.peek('/api/quizzes'));

  const loadData = useCallback(async () => {
    if (!canManageQuizzes) {
      setLoading(false);
      return;
    }
    try {
      const [qRes, cRes] = await Promise.all([
        apiClient.get<{ success: boolean; quizzes: Quiz[] }>('/api/quizzes'),
        apiClient.get<{ success: boolean; data: Course[] }>('/api/courses'),
      ]);
      setQuizzes(qRes.quizzes || []);
      setCourses(cRes.data || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [canManageQuizzes]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (user?.role === 'tutor' && !canManageQuizzes) {
    return <TutorPermissionNotice featureName="Ngân hàng đề thi kiểm tra" />;
  }
  if (loading) {
    return <PortalPageSkeleton variant="cards" label="Đang tải ngân hàng đề thi..." />;
  }

  return (
    <QuizManagement
      quizzes={quizzes}
      courses={courses}
      onSaveQuiz={async (quizData) => {
        try {
          if (quizData.id) {
            const res = await apiClient.patch<{ success: boolean; data: Quiz }>(
              `/api/quizzes/${encodeURIComponent(quizData.id)}`,
              quizData
            );
            setQuizzes((prev) => prev.map((q) => (q.id === quizData.id ? res.data : q)));
            showToast('Đã cập nhật đề thi thành công!', 'success');
          } else {
            const res = await apiClient.post<{ success: boolean; data: Quiz }>('/api/quizzes', quizData);
            setQuizzes((prev) => [res.data, ...prev]);
            showToast('Đã tạo đề thi mới thành công!', 'success');
          }
        } catch (err: any) {
          showToast(err.message || 'Không thể lưu đề thi.', 'warning');
          throw err;
        }
      }}
      onDeleteQuiz={async (quizId) => {
        try {
          await apiClient.del(`/api/quizzes/${encodeURIComponent(quizId)}`);
          setQuizzes((prev) => prev.filter((q) => q.id !== quizId));
          showToast('Đã xóa đề thi!', 'info');
        } catch (err: any) {
          showToast(err.message || 'Không thể xóa đề thi.', 'warning');
        }
      }}
    />
  );
}

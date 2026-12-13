'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { HomeworkManagement } from '@/components/tutor/HomeworkManagement';
import { apiClient } from '@/lib/apiClient';
import { HomeworkAssignment, HomeworkSubmission, ScheduleEvent, Student } from '@/types';
import { useToast } from '@/components/shared/ToastNotification';
import { PortalPageSkeleton } from '@/components/shared/PortalPageSkeleton';
import { useAuth } from '@/components/providers/AuthProvider';
import { TutorPermissionNotice } from '@/components/tutor/TutorPermissionNotice';

export default function TutorHomeworkPage() {
  const { user, hasTutorPermission } = useAuth();
  const canManageHomework = !user || hasTutorPermission('tutor.homework.manage');
  const { showToast } = useToast();
  const [homeworkList, setHomeworkList] = useState<HomeworkAssignment[]>(
    () => apiClient.peek<{ success: boolean; assignments: HomeworkAssignment[]; submissions: HomeworkSubmission[] }>('/api/homework')?.assignments || []
  );
  const [submissionsList, setSubmissionsList] = useState<HomeworkSubmission[]>(
    () => apiClient.peek<{ success: boolean; assignments: HomeworkAssignment[]; submissions: HomeworkSubmission[] }>('/api/homework')?.submissions || []
  );
  const [events, setEvents] = useState<ScheduleEvent[]>(
    () => apiClient.peek<{ success: boolean; data: ScheduleEvent[] }>('/api/schedule')?.data || []
  );
  const [students, setStudents] = useState<Student[]>(
    () => apiClient.peek<{ success: boolean; data: Student[] }>('/api/students')?.data || []
  );
  const [loading, setLoading] = useState(() => !apiClient.peek('/api/homework'));

  const loadData = useCallback(async () => {
    if (!canManageHomework) {
      setLoading(false);
      return;
    }
    try {
      const [hwRes, evRes, stuRes] = await Promise.all([
        apiClient.get<{ success: boolean; assignments: HomeworkAssignment[]; submissions: HomeworkSubmission[] }>('/api/homework'),
        apiClient.get<{ success: boolean; data: ScheduleEvent[] }>('/api/schedule'),
        apiClient.get<{ success: boolean; data: Student[] }>('/api/students'),
      ]);
      setHomeworkList(hwRes.assignments || []);
      setSubmissionsList(hwRes.submissions || []);
      setEvents(evRes.data || []);
      setStudents(stuRes.data || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [canManageHomework]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (user?.role === 'tutor' && !canManageHomework) {
    return <TutorPermissionNotice featureName="Giao & chấm bài tập về nhà" />;
  }
  if (loading) {
    return <PortalPageSkeleton variant="cards" label="Đang tải danh sách bài tập..." />;
  }

  return (
    <HomeworkManagement
      homeworkList={homeworkList}
      submissionsList={submissionsList}
      events={events}
      students={students}
      onCreateHomework={async (hw) => {
        try {
          await apiClient.post('/api/homework', hw);
          await loadData();
          showToast(`Đã giao bài tập "${hw.title}"!`, 'success');
        } catch (err: any) {
          showToast(err.message || 'Không thể giao bài tập.', 'warning');
        }
      }}
      onGradeHomework={async (graded) => {
        try {
          const res = await apiClient.patch<{ success: boolean; data: HomeworkSubmission }>(
            `/api/homework/${encodeURIComponent(graded.homeworkId)}/submissions`,
            {
              submissionId: graded.id,
              score: graded.score,
              tutorFeedback: graded.tutorFeedback,
              comprehensionRating: graded.comprehensionRating,
              rubricScores: graded.rubricScores,
            }
          );
          setSubmissionsList((prev) => prev.map((s) => (s.id === graded.id ? res.data : s)));
          showToast('Đã chấm điểm và gửi thông báo cho học sinh!', 'success');
        } catch (err: any) {
          showToast(err.message || 'Không thể chấm bài.', 'warning');
        }
      }}
    />
  );
}

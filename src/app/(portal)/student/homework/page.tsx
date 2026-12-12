'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { StudentHomeworkView } from '@/components/student/StudentHomeworkView';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiClient } from '@/lib/apiClient';
import { HomeworkAssignment, HomeworkSubmission, Quiz, QuizSubmission } from '@/types';
import { useToast } from '@/components/shared/ToastNotification';
import { PortalPageSkeleton } from '@/components/shared/PortalPageSkeleton';

export default function StudentHomeworkPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [homeworkList, setHomeworkList] = useState<HomeworkAssignment[]>(
    () => apiClient.peek<{ success: boolean; assignments: HomeworkAssignment[]; submissions: HomeworkSubmission[] }>('/api/homework')?.assignments || []
  );
  const [submissionsList, setSubmissionsList] = useState<HomeworkSubmission[]>(
    () => apiClient.peek<{ success: boolean; assignments: HomeworkAssignment[]; submissions: HomeworkSubmission[] }>('/api/homework')?.submissions || []
  );
  const [quizzes, setQuizzes] = useState<Quiz[]>(
    () => apiClient.peek<{ success: boolean; quizzes: Quiz[]; submissions: QuizSubmission[] }>('/api/quizzes')?.quizzes || []
  );
  const [quizSubmissions, setQuizSubmissions] = useState<QuizSubmission[]>(
    () => apiClient.peek<{ success: boolean; quizzes: Quiz[]; submissions: QuizSubmission[] }>('/api/quizzes')?.submissions || []
  );
  const [loading, setLoading] = useState(() => !apiClient.peek('/api/homework'));

  const loadData = useCallback(async () => {
    try {
      const [hwRes, quizRes] = await Promise.all([
        apiClient.get<{ success: boolean; assignments: HomeworkAssignment[]; submissions: HomeworkSubmission[] }>('/api/homework'),
        apiClient.get<{ success: boolean; quizzes: Quiz[]; submissions: QuizSubmission[] }>('/api/quizzes'),
      ]);
      setHomeworkList(hwRes.assignments || []);
      setSubmissionsList(hwRes.submissions || []);
      setQuizzes(quizRes.quizzes || []);
      setQuizSubmissions(quizRes.submissions || []);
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
    return <PortalPageSkeleton variant="cards" label="Đang tải bài tập & đề thi..." />;
  }

  return (
    <StudentHomeworkView
      homeworkList={homeworkList}
      submissionsList={submissionsList}
      quizzes={quizzes}
      quizSubmissions={quizSubmissions}
      studentId={user.id}
      studentName={user.name}
      studentAvatar={user.avatar}
      onSubmitHomework={async (submission) => {
        try {
          const res = await apiClient.post<{ success: boolean; data: HomeworkSubmission }>(
            `/api/homework/${encodeURIComponent(submission.homeworkId)}/submissions`,
            {
              submissionText: submission.submissionText,
              submissionFileUrl: submission.submissionFileUrl,
            }
          );
          setSubmissionsList((prev) => [
            res.data,
            ...prev.filter((s) => !(s.homeworkId === submission.homeworkId && s.studentId === user.id)),
          ]);
          showToast('Đã nộp bài tập thành công!', 'success');
        } catch (err: any) {
          showToast(err.message || 'Không thể nộp bài tập.', 'warning');
        }
      }}
      onCompleteQuiz={(newSubmission) => {
        setQuizSubmissions((prev) => [
          newSubmission,
          ...prev.filter((s) => s.id !== newSubmission.id),
        ]);
      }}
    />
  );
}

'use client';

import React, { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { StudentLearningHub } from '@/components/student/StudentLearningHub';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiClient } from '@/lib/apiClient';
import {
  CourseResource,
  HomeworkAssignment,
  HomeworkSubmission,
  Quiz,
  QuizSubmission,
  ScheduleEvent,
  Student,
} from '@/types';
import { getTabRouteHref } from '@/components/layout/Sidebar';
import { PortalPageSkeleton } from '@/components/shared/PortalPageSkeleton';

const OnlineClassModal = dynamic(
  () => import('@/components/student/OnlineClassModal').then((m) => m.OnlineClassModal),
  { ssr: false }
);

function buildFallbackStudent(user: { id: string; name: string; avatar: string; phone?: string }): Student {
  return {
    id: user.id,
    name: user.name,
    avatar: user.avatar,
    grade: 'Lớp 12',
    parentId: '',
    parentName: 'Phụ huynh',
    parentPhone: user.phone || '',
    enrolledCourses: [],
    overallProgress: 0,
    status: 'active',
    tuitionStatus: 'paid',
  };
}

export default function StudentDashboardPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [student, setStudent] = useState<Student | null>(() => {
    const stus = apiClient.peek<{ success: boolean; data: Student[] }>('/api/students')?.data;
    if (!user || !stus) return null;
    return stus.find((s) => s.id === user.id) || buildFallbackStudent(user);
  });
  const [events, setEvents] = useState<ScheduleEvent[]>(
    () => apiClient.peek<{ success: boolean; data: ScheduleEvent[] }>('/api/schedule')?.data || []
  );
  const [homeworkList, setHomeworkList] = useState<HomeworkAssignment[]>(
    () => apiClient.peek<{ success: boolean; assignments: HomeworkAssignment[]; submissions: HomeworkSubmission[] }>('/api/homework')?.assignments || []
  );
  const [submissionsList, setSubmissionsList] = useState<HomeworkSubmission[]>(
    () => apiClient.peek<{ success: boolean; assignments: HomeworkAssignment[]; submissions: HomeworkSubmission[] }>('/api/homework')?.submissions || []
  );
  const [resources, setResources] = useState<CourseResource[]>(
    () => apiClient.peek<{ success: boolean; data: CourseResource[] }>('/api/resources')?.data || []
  );
  const [quizzes, setQuizzes] = useState<Quiz[]>(
    () => apiClient.peek<{ success: boolean; quizzes: Quiz[]; submissions: QuizSubmission[] }>('/api/quizzes')?.quizzes || []
  );
  const [quizSubmissions, setQuizSubmissions] = useState<QuizSubmission[]>(
    () => apiClient.peek<{ success: boolean; quizzes: Quiz[]; submissions: QuizSubmission[] }>('/api/quizzes')?.submissions || []
  );
  const [onlineEvent, setOnlineEvent] = useState<ScheduleEvent | null>(null);
  const [isOnlineOpen, setIsOnlineOpen] = useState(false);
  const [loading, setLoading] = useState(
    () => !(apiClient.peek('/api/students') && apiClient.peek('/api/schedule'))
  );

  const userId = user?.id;
  const userName = user?.name || '';
  const userAvatar = user?.avatar || '';
  const userPhone = user?.phone;

  const loadData = useCallback(async () => {
    if (!userId) return;
    try {
      const [stuRes, evRes, hwRes, resRes, quizRes] = await Promise.all([
        apiClient.get<{ success: boolean; data: Student[] }>('/api/students'),
        apiClient.get<{ success: boolean; data: ScheduleEvent[] }>('/api/schedule'),
        apiClient.get<{ success: boolean; assignments: HomeworkAssignment[]; submissions: HomeworkSubmission[] }>('/api/homework'),
        apiClient.get<{ success: boolean; data: CourseResource[] }>('/api/resources'),
        apiClient.get<{ success: boolean; quizzes: Quiz[]; submissions: QuizSubmission[] }>('/api/quizzes'),
      ]);
      const matched =
        (stuRes.data || []).find((s) => s.id === userId) ||
        buildFallbackStudent({ id: userId, name: userName, avatar: userAvatar, phone: userPhone });
      setStudent(matched);
      setEvents(evRes.data || []);
      setHomeworkList(hwRes.assignments || []);
      setSubmissionsList(hwRes.submissions || []);
      setResources(resRes.data || []);
      setQuizzes(quizRes.quizzes || []);
      setQuizSubmissions(quizRes.submissions || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [userId, userName, userAvatar, userPhone]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!user || loading || !student) {
    return <PortalPageSkeleton variant="dashboard" label="Đang tải Góc học tập..." />;
  }

  return (
    <>
      <StudentLearningHub
        student={student}
        events={events}
        homeworkList={homeworkList}
        submissionsList={submissionsList}
        resources={resources}
        quizzes={quizzes}
        quizSubmissions={quizSubmissions}
        onOpenQuiz={(quiz) => router.push(`/student/homework?quizId=${encodeURIComponent(quiz.id)}`)}
        onNavigateTab={(tab, entityId) => {
          const base = getTabRouteHref('student', tab);
          router.push(entityId ? `${base}?highlight=${encodeURIComponent(entityId)}` : base);
        }}
        onOpenOnlineClass={(ev) => {
          setOnlineEvent(ev || null);
          setIsOnlineOpen(true);
        }}
      />

      {isOnlineOpen && (
        <OnlineClassModal
          isOpen={isOnlineOpen}
          onClose={() => setIsOnlineOpen(false)}
          classTitle={onlineEvent?.title || 'Phòng Học Trực Tuyến EduConnect'}
          tutorName={onlineEvent?.tutorName || 'Giảng viên EduConnect'}
          meetUrl={onlineEvent?.onlineMeetingUrl}
          event={onlineEvent}
          currentUserName={user.name}
        />
      )}
    </>
  );
}

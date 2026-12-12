'use client';

import React, { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { PublicLandingPage } from './PublicLandingPage';
import { AdmissionsLead, AuthUser, Course, CourseRegistration, Tutor } from '@/types';
import { apiClient } from '@/lib/apiClient';
import { useToast } from '@/components/shared/ToastNotification';
import { useAuth } from '@/components/providers/AuthProvider';

interface PublicLandingClientProps {
  initialCourses: Course[];
  initialTutors: Tutor[];
}

function getDefaultPortalHref(user: AuthUser): string {
  if (user.role === 'admin') {
    return user.adminRole === 'admissions' ? '/admin/admissions' : '/admin/schedule';
  }
  if (user.role === 'tutor') return '/tutor/earnings';
  if (user.role === 'student') return '/student/dashboard';
  if (user.role === 'parent') return '/parent/progress';
  return '/login';
}

export function PublicLandingClient({ initialCourses, initialTutors }: PublicLandingClientProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const { user, loading } = useAuth();

  const handleOpenLogin = useCallback(() => {
    if (!loading && user) {
      router.push(getDefaultPortalHref(user));
    } else {
      router.push('/login?expired=1');
    }
  }, [loading, router, user]);

  const handleRegisterLead = async (
    leadData: Omit<AdmissionsLead, 'id' | 'createdAt' | 'status' | 'requestedAt' | 'provisionedAt'>
  ) => {
    try {
      await apiClient.post('/api/admissions', leadData);
    } catch (err: any) {
      showToast(err.message || 'Không thể gửi đăng ký tư vấn.', 'warning');
    }
  };

  const handleCompleteEnrollment = async (registration: CourseRegistration) => {
    try {
      const created = await apiClient.post<{ success: boolean; data: CourseRegistration }>(
        '/api/registrations',
        registration
      );
      showToast(
        `Đã ghi nhận đăng ký khóa "${created.data.courseTitle}" (${created.data.paymentCode}). Ban Học vụ sẽ xác nhận xếp lớp sớm nhất!`,
        'success'
      );
    } catch (err: any) {
      showToast(err.message || 'Không thể hoàn tất đăng ký khóa học.', 'warning');
    }
  };

  return (
    <PublicLandingPage
      onOpenLogin={handleOpenLogin}
      onRegisterLead={handleRegisterLead}
      courses={initialCourses}
      tutors={initialTutors}
      onCompleteEnrollment={handleCompleteEnrollment}
    />
  );
}

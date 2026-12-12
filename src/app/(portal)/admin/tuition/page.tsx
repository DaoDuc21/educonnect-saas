'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { TuitionTracker } from '@/components/admin/TuitionTracker';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiClient } from '@/lib/apiClient';
import { Course, Student, TuitionInvoice } from '@/types';
import { useToast } from '@/components/shared/ToastNotification';
import { PortalPageSkeleton } from '@/components/shared/PortalPageSkeleton';

export default function AdminTuitionPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [invoices, setInvoices] = useState<TuitionInvoice[]>(
    () => apiClient.peek<{ success: boolean; data: TuitionInvoice[] }>('/api/invoices')?.data || []
  );
  const [students, setStudents] = useState<Student[]>(
    () => apiClient.peek<{ success: boolean; data: Student[] }>('/api/students')?.data || []
  );
  const [courses, setCourses] = useState<Course[]>(
    () => apiClient.peek<{ success: boolean; data: Course[] }>('/api/courses')?.data || []
  );
  const [loading, setLoading] = useState(() => !apiClient.peek('/api/invoices'));

  const loadData = useCallback(async (force = false) => {
    try {
      const [invRes, stuRes, crsRes] = await Promise.all([
        apiClient.get<{ success: boolean; data: TuitionInvoice[] }>('/api/invoices', { force }),
        apiClient.get<{ success: boolean; data: Student[] }>('/api/students', { force }).catch(() => ({ data: [] as Student[] })),
        apiClient.get<{ success: boolean; data: Course[] }>('/api/courses', { force }).catch(() => ({ data: [] as Course[] })),
      ]);
      setInvoices(invRes.data || []);
      setStudents(stuRes.data || []);
      setCourses(crsRes.data || []);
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
    return <PortalPageSkeleton variant="table" label="Đang tải dữ liệu học phí..." />;
  }

  return (
    <TuitionTracker
      invoices={invoices}
      students={students}
      courses={courses}
      onInvoicesUpdate={setInvoices}
      onReload={() => loadData(true)}
      currentAdminRole={user.adminRole || 'academic_coordinator'}
      onSendReminder={(inv) => {
        showToast(`Đã gửi nhắc hạn đóng học phí tới ${inv.studentName}!`, 'success');
      }}
    />
  );
}

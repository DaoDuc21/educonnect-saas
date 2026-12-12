'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { StudentTuitionCard } from '@/components/student/StudentTuitionCard';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiClient } from '@/lib/apiClient';
import { Student, TuitionInvoice } from '@/types';
import { PortalPageSkeleton } from '@/components/shared/PortalPageSkeleton';

export default function StudentTuitionPage() {
  const { user } = useAuth();
  const [invoices, setInvoices] = useState<TuitionInvoice[]>(
    () => apiClient.peek<{ success: boolean; data: TuitionInvoice[] }>('/api/invoices')?.data || []
  );
  const [student, setStudent] = useState<Student | null>(() => {
    const list = apiClient.peek<{ success: boolean; data: Student[] }>('/api/students')?.data || [];
    return user ? list.find((s) => s.id === user.id) || null : null;
  });
  const [loading, setLoading] = useState(() => !apiClient.peek('/api/invoices'));

  const userId = user?.id;

  const loadData = useCallback(async (force = false) => {
    if (!userId) return;
    try {
      const [invRes, stuRes] = await Promise.all([
        apiClient.get<{ success: boolean; data: TuitionInvoice[] }>('/api/invoices', { force }),
        apiClient.get<{ success: boolean; data: Student[] }>('/api/students', { force }).catch(() => ({ data: [] as Student[] })),
      ]);
      setInvoices(invRes.data || []);
      setStudent((stuRes.data || []).find((s) => s.id === userId) || null);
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
    return <PortalPageSkeleton variant="table" label="Đang tải hóa đơn học phí..." />;
  }

  return (
    <StudentTuitionCard
      invoices={invoices}
      studentId={user.id}
      student={student}
      onInvoicesUpdate={setInvoices}
      onReload={() => loadData(true)}
    />
  );
}

'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { TutorSalaryManager } from '@/components/admin/TutorSalaryManager';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiClient } from '@/lib/apiClient';
import { Tutor } from '@/types';
import { useToast } from '@/components/shared/ToastNotification';
import { PortalPageSkeleton } from '@/components/shared/PortalPageSkeleton';

export default function AdminTutorsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [tutors, setTutors] = useState<Tutor[]>(
    () => apiClient.peek<{ success: boolean; data: Tutor[] }>('/api/tutors')?.data || []
  );
  const [loading, setLoading] = useState(() => !apiClient.peek('/api/tutors'));

  const loadData = useCallback(async () => {
    try {
      const res = await apiClient.get<{ success: boolean; data: Tutor[] }>('/api/tutors');
      setTutors(res.data || []);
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
    return <PortalPageSkeleton variant="table" label="Đang tải danh sách giảng viên..." />;
  }

  return (
    <TutorSalaryManager
      tutors={tutors}
      isSuperAdmin={user.adminRole === 'super_admin'}
      onUpdateHourlyRate={async (tutorId, newRate, notes) => {
        try {
          const res = await apiClient.patch<{ success: boolean; data: Tutor }>(
            `/api/tutors/${encodeURIComponent(tutorId)}`,
            { hourlyRate: newRate, hourlyRateNotes: notes }
          );
          setTutors((prev) => prev.map((t) => (t.id === tutorId ? res.data : t)));
          showToast('Đã cập nhật đơn giá giờ dạy thành công!', 'success');
        } catch (err: any) {
          showToast(err.message || 'Không thể cập nhật đơn giá.', 'warning');
        }
      }}
      onApproveSalary={async (tutorId) => {
        try {
          const res = await apiClient.patch<{ success: boolean; data: Tutor }>(
            `/api/tutors/${encodeURIComponent(tutorId)}`,
            { salaryStatus: 'approved' }
          );
          setTutors((prev) => prev.map((t) => (t.id === tutorId ? res.data : t)));
          showToast('Đã phê duyệt bảng lương giảng viên!', 'success');
        } catch (err: any) {
          showToast(err.message || 'Không thể duyệt lương.', 'warning');
        }
      }}
      onBatchApproveSalaries={async () => {
        try {
          const res = await apiClient.post<{ success: boolean; data: Tutor[] }>(
            '/api/tutors/batch-approve'
          );
          setTutors(res.data || []);
          showToast('Đã duyệt toàn bộ bảng lương chờ duyệt!', 'success');
        } catch (err: any) {
          showToast(err.message || 'Không thể duyệt hàng loạt.', 'warning');
        }
      }}
    />
  );
}

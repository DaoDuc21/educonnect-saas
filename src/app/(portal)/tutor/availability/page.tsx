'use client';

import React, { useEffect, useState } from 'react';
import { AvailabilityPicker } from '@/components/tutor/AvailabilityPicker';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiClient } from '@/lib/apiClient';
import { TutorAvailabilitySlot } from '@/types';
import { useToast } from '@/components/shared/ToastNotification';
import { PortalPageSkeleton } from '@/components/shared/PortalPageSkeleton';
import { TutorPermissionNotice } from '@/components/tutor/TutorPermissionNotice';

export default function TutorAvailabilityPage() {
  const { user, hasTutorPermission } = useAuth();
  const canViewSchedule = !user || hasTutorPermission('tutor.schedule.view');
  const { showToast } = useToast();
  const availUrl = user ? `/api/tutors/${encodeURIComponent(user.id)}/availability` : '';
  const [initialSlots, setInitialSlots] = useState<string[] | undefined>(() => {
    const cached = availUrl ? apiClient.peek<{ success: boolean; data: TutorAvailabilitySlot[] }>(availUrl) : undefined;
    return cached ? (cached.data || []).map((s) => `${s.dayOfWeek}-${s.slotCode}`) : undefined;
  });
  const [loading, setLoading] = useState(() => (availUrl ? !apiClient.peek(availUrl) : true));

  useEffect(() => {
    if (!availUrl || !canViewSchedule) {
      setLoading(false);
      return;
    }
    apiClient
      .get<{ success: boolean; data: TutorAvailabilitySlot[] }>(availUrl)
      .then((res) => {
        const mapped = (res.data || []).map((s) => `${s.dayOfWeek}-${s.slotCode}`);
        setInitialSlots(mapped);
      })
      .catch(() => setInitialSlots((prev) => prev ?? []))
      .finally(() => setLoading(false));
  }, [availUrl, canViewSchedule]);

  if (!user) return null;
  if (user.role === 'tutor' && !canViewSchedule) {
    return <TutorPermissionNotice featureName="Lịch & giờ rảnh giảng dạy" />;
  }
  if (loading) {
    return <PortalPageSkeleton variant="schedule" label="Đang tải lịch rảnh..." />;
  }

  return (
    <AvailabilityPicker
      initialSlots={initialSlots}
      onSaveAvailability={async (slotKeys) => {
        try {
          const parsed = slotKeys.map((key) => {
            const firstDash = key.indexOf('-');
            const dayOfWeek = Number(key.slice(0, firstDash));
            const slotCode = key.slice(firstDash + 1);
            const [startTime, endTime] = slotCode.split('-');
            return { dayOfWeek, slotCode, startTime, endTime };
          });
          await apiClient.put(`/api/tutors/${encodeURIComponent(user.id)}/availability`, {
            slots: parsed,
          });
          showToast('Đã lưu lịch rảnh lên máy chủ thành công!', 'success');
        } catch (err: any) {
          showToast(err.message || 'Không thể lưu lịch rảnh.', 'warning');
        }
      }}
    />
  );
}

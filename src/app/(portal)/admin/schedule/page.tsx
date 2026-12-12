'use client';

import React, { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { MasterSchedule, SchedulePrefill } from '@/components/admin/MasterSchedule';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiClient } from '@/lib/apiClient';
import { Classroom, ScheduleEvent, Student, Tutor } from '@/types';
import { useToast } from '@/components/shared/ToastNotification';
import { PortalPageSkeleton } from '@/components/shared/PortalPageSkeleton';

const AddEventModal = dynamic(
  () => import('@/components/admin/AddEventModal').then((m) => m.AddEventModal),
  { ssr: false }
);

export default function AdminSchedulePage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [events, setEvents] = useState<ScheduleEvent[]>(
    () => apiClient.peek<{ success: boolean; data: ScheduleEvent[] }>('/api/schedule')?.data || []
  );
  const [tutors, setTutors] = useState<Tutor[]>(
    () => apiClient.peek<{ success: boolean; data: Tutor[] }>('/api/tutors')?.data || []
  );
  const [classrooms, setClassrooms] = useState<Classroom[]>(
    () => apiClient.peek<{ success: boolean; data: Classroom[] }>('/api/classrooms')?.data || []
  );
  const [students, setStudents] = useState<Student[]>(
    () => apiClient.peek<{ success: boolean; data: Student[] }>('/api/students')?.data || []
  );
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [prefill, setPrefill] = useState<SchedulePrefill | undefined>(undefined);
  const [editingEvent, setEditingEvent] = useState<ScheduleEvent | null>(null);
  const [loading, setLoading] = useState(
    () => !apiClient.peek('/api/schedule')
  );

  const loadData = useCallback(async (force = false) => {
    try {
      const [evRes, tutRes, clsRes, stuRes] = await Promise.all([
        apiClient.get<{ success: boolean; data: ScheduleEvent[] }>('/api/schedule', { force }),
        apiClient.get<{ success: boolean; data: Tutor[] }>('/api/tutors', { force }),
        apiClient.get<{ success: boolean; data: Classroom[] }>('/api/classrooms', { force }),
        apiClient.get<{ success: boolean; data: Student[] }>('/api/students', { force }),
      ]);
      setEvents(evRes.data || []);
      setTutors(tutRes.data || []);
      setClassrooms(clsRes.data || []);
      setStudents(stuRes.data || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const onUpdated = () => loadData(true);
    window.addEventListener('educonnect:schedule-updated', onUpdated);
    return () => window.removeEventListener('educonnect:schedule-updated', onUpdated);
  }, [loadData]);

  const handleUpdateEvent = async (updated: ScheduleEvent) => {
    try {
      const res = await apiClient.patch<{ success: boolean; data: ScheduleEvent }>(
        `/api/schedule/${encodeURIComponent(updated.id)}`,
        updated
      );
      setEvents((prev) => prev.map((e) => (e.id === updated.id ? res.data : e)));
      showToast('Đã cập nhật lịch học!', 'success');
    } catch (err: any) {
      showToast(err.message || 'Không thể cập nhật lịch học.', 'warning');
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    try {
      await apiClient.del(`/api/schedule/${encodeURIComponent(eventId)}`);
      setEvents((prev) => prev.filter((e) => e.id !== eventId));
      showToast('Đã hủy ca học thành công!', 'success');
    } catch (err: any) {
      showToast(err.message || 'Không thể hủy ca học.', 'warning');
    }
  };

  const handleToggleRoomStatus = async (roomId: string) => {
    const target = classrooms.find((c) => c.id === roomId);
    if (!target) return;
    const nextStatus = target.status === 'maintenance' ? 'active' : 'maintenance';
    try {
      const res = await apiClient.patch<{ success: boolean; data: Classroom }>(
        `/api/classrooms/${encodeURIComponent(roomId)}`,
        { status: nextStatus }
      );
      setClassrooms((prev) => prev.map((c) => (c.id === roomId ? res.data : c)));
      showToast('Đã cập nhật trạng thái phòng học!', 'success');
    } catch (err: any) {
      showToast(err.message || 'Không thể đổi trạng thái phòng học.', 'warning');
    }
  };

  if (!user) return null;
  if (loading) {
    return <PortalPageSkeleton variant="schedule" label="Đang tải lịch tổng quan..." />;
  }

  return (
    <>
      <MasterSchedule
        events={events}
        onOpenAddEvent={(slotPrefill) => {
          setEditingEvent(null);
          setPrefill(slotPrefill);
          setIsAddOpen(true);
        }}
        onEditEvent={(ev) => {
          setPrefill(undefined);
          setEditingEvent(ev);
          setIsAddOpen(true);
        }}
        onDeleteEvent={handleDeleteEvent}
        onUpdateEvent={handleUpdateEvent}
        onToggleRoomStatus={handleToggleRoomStatus}
        currentAdminRole={user.adminRole || 'super_admin'}
        tutors={tutors}
        classrooms={classrooms}
      />

      <AddEventModal
        isOpen={isAddOpen}
        onClose={() => {
          setIsAddOpen(false);
          setEditingEvent(null);
          setPrefill(undefined);
        }}
        tutors={tutors}
        existingEvents={events}
        classrooms={classrooms}
        students={students}
        initialRoom={prefill?.room}
        initialDateStr={prefill?.dateStr}
        initialStartTime={prefill?.startTime}
        editEvent={editingEvent}
        onAddEvent={async (newEv) => {
          try {
            const res = await apiClient.post<{ success: boolean; data: ScheduleEvent }>(
              '/api/schedule',
              newEv
            );
            setEvents((prev) => [res.data, ...prev]);
            showToast(`Đã thêm buổi học "${res.data.title}" thành công!`, 'success');
          } catch (err: any) {
            showToast(err.message || 'Không thể xếp ca học.', 'warning');
          }
        }}
        onUpdateEvent={handleUpdateEvent}
      />
    </>
  );
}

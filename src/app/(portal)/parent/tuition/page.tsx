'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ChildSwitcher } from '@/components/parent/ChildSwitcher';
import { ParentTuitionCenter } from '@/components/parent/ParentTuitionCenter';
import { apiClient } from '@/lib/apiClient';
import { AttendanceRecord, Student, TuitionInvoice } from '@/types';
import { PortalPageSkeleton } from '@/components/shared/PortalPageSkeleton';

export default function ParentTuitionPage() {
  const [childrenList, setChildrenList] = useState<Student[]>(
    () => apiClient.peek<{ success: boolean; data: Student[] }>('/api/students')?.data || []
  );
  const [selectedChildId, setSelectedChildId] = useState<string>(
    () => apiClient.peek<{ success: boolean; data: Student[] }>('/api/students')?.data?.[0]?.id || ''
  );
  const [invoices, setInvoices] = useState<TuitionInvoice[]>(
    () => apiClient.peek<{ success: boolean; data: TuitionInvoice[] }>('/api/invoices')?.data || []
  );
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(
    () => apiClient.peek<{ success: boolean; data: AttendanceRecord[] }>('/api/attendance')?.data || []
  );
  const [loading, setLoading] = useState(
    () => !(apiClient.peek('/api/students') && apiClient.peek('/api/invoices'))
  );

  const loadData = useCallback(async (force = false) => {
    try {
      const [sRes, iRes, aRes] = await Promise.all([
        apiClient.get<{ success: boolean; data: Student[] }>('/api/students', { force }),
        apiClient.get<{ success: boolean; data: TuitionInvoice[] }>('/api/invoices', { force }),
        apiClient.get<{ success: boolean; data: AttendanceRecord[] }>('/api/attendance', { force }),
      ]);
      const list = sRes.data || [];
      setChildrenList(list);
      setSelectedChildId((prev) => prev || list[0]?.id || '');
      setInvoices(iRes.data || []);
      setAttendance(aRes.data || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return <PortalPageSkeleton variant="table" label="Đang tải thông tin học phí..." />;
  }

  const currentChild = childrenList.find((c) => c.id === selectedChildId) || childrenList[0];
  if (!currentChild) {
    return (
      <div className="bg-white rounded-3xl p-10 text-center text-xs text-slate-500">
        Chưa có học sinh nào được liên kết.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={currentChild.id}
        onSelectChild={setSelectedChildId}
        attendanceRecords={attendance}
      />
      <ParentTuitionCenter
        child={currentChild}
        invoices={invoices}
        onInvoicesUpdate={setInvoices}
        onReload={() => loadData(true)}
      />
    </div>
  );
}

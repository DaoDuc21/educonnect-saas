'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AccountManagementHub } from '@/components/admin/AccountManagementHub';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiClient } from '@/lib/apiClient';
import { AdminAccount, RolePermission, Student, Tutor } from '@/types';
import { useToast } from '@/components/shared/ToastNotification';
import { PortalPageSkeleton } from '@/components/shared/PortalPageSkeleton';

export default function AdminAccountsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [adminAccounts, setAdminAccounts] = useState<AdminAccount[]>(
    () => apiClient.peek<{ success: boolean; data: AdminAccount[] }>('/api/users')?.data || []
  );
  const [tutors, setTutors] = useState<Tutor[]>(
    () => apiClient.peek<{ success: boolean; data: Tutor[] }>('/api/tutors')?.data || []
  );
  const [students, setStudents] = useState<Student[]>(
    () => apiClient.peek<{ success: boolean; data: Student[] }>('/api/students')?.data || []
  );
  const [permissions, setPermissions] = useState<RolePermission[]>(
    () => apiClient.peek<{ success: boolean; data: RolePermission[] }>('/api/permissions')?.data || []
  );
  const [loading, setLoading] = useState(() => !apiClient.peek('/api/users'));

  const loadData = useCallback(async () => {
    try {
      const [aRes, tRes, sRes, pRes] = await Promise.all([
        apiClient.get<{ success: boolean; data: AdminAccount[] }>('/api/users'),
        apiClient.get<{ success: boolean; data: Tutor[] }>('/api/tutors'),
        apiClient.get<{ success: boolean; data: Student[] }>('/api/students'),
        apiClient.get<{ success: boolean; data: RolePermission[] }>('/api/permissions'),
      ]);
      setAdminAccounts(aRes.data || []);
      setTutors(tRes.data || []);
      setStudents(sRes.data || []);
      setPermissions(pRes.data || []);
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
    return <PortalPageSkeleton variant="table" label="Đang tải danh sách tài khoản..." />;
  }

  return (
    <AccountManagementHub
      currentAdminRole={user.adminRole || 'academic_coordinator'}
      adminAccounts={adminAccounts}
      tutors={tutors}
      students={students}
      permissionsMatrix={permissions}
      onTogglePermission={async (permissionId, role, enabled) => {
        try {
          await apiClient.patch('/api/permissions', { permissionId, role, enabled });
          setPermissions((prev) =>
            prev.map((item) => (item.id === permissionId ? { ...item, [role]: enabled } : item))
          );
          showToast('Đã cập nhật ma trận phân quyền trên hệ thống!', 'success');
        } catch (err: any) {
          showToast(err.message || 'Không thể cập nhật phân quyền.', 'warning');
          loadData();
        }
      }}
      onToggleUserStatus={async (userId, nextStatus) => {
        try {
          const res = await apiClient.patch<{ success: boolean; data?: Partial<AdminAccount> }>(
            `/api/users/${encodeURIComponent(userId)}`,
            { status: nextStatus }
          );
          setAdminAccounts((prev) =>
            prev.map((a) => (a.id === userId ? { ...a, ...(res.data || {}), status: nextStatus } : a))
          );
          showToast(
            nextStatus === 'suspended' ? 'Đã tạm khóa tài khoản quản trị!' : 'Đã kích hoạt lại tài khoản!',
            'success'
          );
        } catch (err: any) {
          showToast(err.message || 'Không thể thay đổi trạng thái tài khoản.', 'warning');
        }
      }}
      onAddAdmin={async (newAdm) => {
        try {
          const res = await apiClient.post<{ success: boolean; data: AdminAccount }>('/api/users', newAdm);
          setAdminAccounts((prev) => [res.data, ...prev]);
          showToast(`Đã tạo tài khoản quản trị ${res.data.name}!`, 'success');
        } catch (err: any) {
          showToast(err.message || 'Không thể tạo tài khoản quản trị.', 'warning');
        }
      }}
      onAddTutor={async (newTut) => {
        try {
          const res = await apiClient.post<{ success: boolean; data: Tutor }>('/api/tutors', newTut);
          setTutors((prev) => [res.data, ...prev]);
          showToast(`Đã thêm giảng viên ${res.data.name}!`, 'success');
        } catch (err: any) {
          showToast(err.message || 'Không thể thêm giảng viên.', 'warning');
        }
      }}
      onAddStudent={async (newStu) => {
        try {
          const res = await apiClient.post<{ success: boolean; data: Student }>('/api/students', newStu);
          setStudents((prev) => [res.data, ...prev]);
          showToast(`Đã thêm học viên ${res.data.name}!`, 'success');
        } catch (err: any) {
          showToast(err.message || 'Không thể thêm học viên.', 'warning');
        }
      }}
    />
  );
}

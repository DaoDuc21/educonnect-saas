'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AccountManagementHub } from '@/components/admin/AccountManagementHub';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiClient } from '@/lib/apiClient';
import type {
  AdminAccount,
  Course,
  ParentAccount,
  PermissionRoleKey,
  RolePermission,
  Student,
  Tutor,
} from '@/types';
import { useToast } from '@/components/shared/ToastNotification';
import { PortalPageSkeleton } from '@/components/shared/PortalPageSkeleton';
import type { AdminFormPayload } from '@/components/admin/AddAdminModal';
import type { TutorFormPayload } from '@/components/admin/AddTutorModal';
import type { StudentFormPayload } from '@/components/admin/AddStudentModal';
import type { ParentFormPayload } from '@/components/admin/AddParentModal';
import type { HandoverAccountItem } from '@/components/admin/CredentialsHandoverModal';

export default function AdminAccountsPage() {
  const { user, refreshUser } = useAuth();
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
  const [parents, setParents] = useState<ParentAccount[]>(
    () => apiClient.peek<{ success: boolean; data: ParentAccount[] }>('/api/parents')?.data || []
  );
  const [courses, setCourses] = useState<Course[]>(
    () => apiClient.peek<{ success: boolean; data: Course[] }>('/api/courses')?.data || []
  );
  const [permissions, setPermissions] = useState<RolePermission[]>(
    () => apiClient.peek<{ success: boolean; data: RolePermission[] }>('/api/permissions')?.data || []
  );
  const [loading, setLoading] = useState(() => !apiClient.peek('/api/users'));

  const loadData = useCallback(async (force = false) => {
    try {
      const [aRes, tRes, sRes, parRes, pRes, cRes] = await Promise.all([
        apiClient.get<{ success: boolean; data: AdminAccount[] }>('/api/users', { force }),
        apiClient.get<{ success: boolean; data: Tutor[] }>('/api/tutors', { force }),
        apiClient.get<{ success: boolean; data: Student[] }>('/api/students', { force }),
        apiClient.get<{ success: boolean; data: ParentAccount[] }>('/api/parents', { force }),
        apiClient.get<{ success: boolean; data: RolePermission[] }>('/api/permissions', { force }),
        apiClient
          .get<{ success: boolean; data: Course[] }>('/api/courses', { force })
          .catch(() => ({ data: [] as Course[] })),
      ]);
      setAdminAccounts(aRes.data || []);
      setTutors(tRes.data || []);
      setStudents(sRes.data || []);
      setParents(parRes.data || []);
      setPermissions(pRes.data || []);
      setCourses(cRes.data || []);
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
    return <PortalPageSkeleton variant="table" label="Đang tải trung tâm quản lý tài khoản..." />;
  }

  return (
    <AccountManagementHub
      currentAdminRole={user.adminRole || 'academic_coordinator'}
      adminAccounts={adminAccounts}
      tutors={tutors}
      students={students}
      parents={parents}
      courses={courses}
      permissionsMatrix={permissions}
      onTogglePermission={async (permissionId: string, role: PermissionRoleKey, enabled: boolean) => {
        try {
          await apiClient.patch('/api/permissions', { permissionId, role, enabled });
          setPermissions((prev) =>
            prev.map((item) => (item.id === permissionId ? { ...item, [role]: enabled } : item))
          );
          showToast('Đã cập nhật ma trận phân quyền trên hệ thống!', 'success');
        } catch (err: any) {
          showToast(err.message || 'Không thể cập nhật phân quyền.', 'warning');
          loadData(true);
        }
      }}
      onToggleUserStatus={async (userId, nextStatus, kind) => {
        try {
          await apiClient.patch(`/api/users/${encodeURIComponent(userId)}`, {
            status: nextStatus,
          });
          if (kind === 'admin') {
            setAdminAccounts((prev) =>
              prev.map((a) => (a.id === userId ? { ...a, status: nextStatus } : a))
            );
          } else if (kind === 'tutor') {
            setTutors((prev) =>
              prev.map((t) => (t.id === userId ? { ...t, status: nextStatus } : t))
            );
          } else if (kind === 'student') {
            setStudents((prev) =>
              prev.map((s) => (s.id === userId ? { ...s, accountStatus: nextStatus } : s))
            );
          } else if (kind === 'parent') {
            setParents((prev) =>
              prev.map((p) => (p.id === userId ? { ...p, status: nextStatus } : p))
            );
          }
          showToast(
            nextStatus === 'suspended'
              ? 'Đã tạm khóa tài khoản và thu hồi toàn bộ phiên đăng nhập!'
              : 'Đã kích hoạt lại tài khoản!',
            'success'
          );
        } catch (err: any) {
          showToast(err.message || 'Không thể thay đổi trạng thái tài khoản.', 'warning');
        }
      }}
      onSaveAdmin={async (payload: AdminFormPayload, isEdit: boolean) => {
        if (isEdit && payload.id) {
          const res = await apiClient.patch<{ success: boolean; data: AdminAccount }>(
            `/api/users/${encodeURIComponent(payload.id)}`,
            payload
          );
          setAdminAccounts((prev) =>
            prev.map((a) => (a.id === payload.id ? { ...a, ...(res.data || payload) } : a))
          );
          if (payload.id === user.id) {
            await refreshUser();
          }
          showToast(`Đã cập nhật tài khoản quản trị ${payload.name}!`, 'success');
          return;
        }

        const res = await apiClient.post<{
          success: boolean;
          data: AdminAccount;
          generatedPassword: string;
        }>('/api/users', payload);
        setAdminAccounts((prev) => [res.data, ...prev]);
        showToast(`Đã tạo tài khoản quản trị ${res.data.name}!`, 'success');
        const handover: HandoverAccountItem[] = [
          {
            roleLabel: res.data.title,
            name: res.data.name,
            email: res.data.email,
            password: res.generatedPassword,
            portalPath: '/admin/schedule',
          },
        ];
        return handover;
      }}
      onSaveTutor={async (payload: TutorFormPayload, isEdit: boolean) => {
        if (isEdit && payload.id) {
          const res = await apiClient.patch<{ success: boolean; data: Tutor }>(
            `/api/tutors/${encodeURIComponent(payload.id)}`,
            payload
          );
          setTutors((prev) => prev.map((t) => (t.id === payload.id ? res.data : t)));
          showToast(`Đã cập nhật hồ sơ ${res.data.name}!`, 'success');
          return;
        }

        const res = await apiClient.post<{
          success: boolean;
          data: Tutor;
          generatedPassword: string;
        }>('/api/tutors', payload);
        setTutors((prev) => [res.data, ...prev]);
        showToast(`Đã tạo tài khoản ${res.data.name}!`, 'success');
        const handover: HandoverAccountItem[] = [
          {
            roleLabel: res.data.tutorType === 'tutor' ? 'Gia sư 1:1' : 'Giảng viên',
            name: res.data.name,
            email: res.data.email,
            password: res.generatedPassword,
            portalPath: '/tutor/earnings',
            note: `Bộ môn: ${res.data.subject}`,
          },
        ];
        return handover;
      }}
      onSaveStudent={async (payload: StudentFormPayload, isEdit: boolean) => {
        if (isEdit && payload.id) {
          const res = await apiClient.patch<{ success: boolean; data: Student }>(
            `/api/students/${encodeURIComponent(payload.id)}`,
            payload
          );
          setStudents((prev) => prev.map((s) => (s.id === payload.id ? res.data : s)));
          await loadData(true);
          showToast(`Đã cập nhật hồ sơ học sinh ${res.data.name}!`, 'success');
          return;
        }

        const res = await apiClient.post<{
          success: boolean;
          data: Student;
          generatedPassword: string;
          createdParent?: ParentAccount;
          parentGeneratedPassword?: string;
        }>('/api/students', payload);
        setStudents((prev) => [res.data, ...prev]);
        if (res.createdParent) {
          setParents((prev) => [res.createdParent!, ...prev]);
        } else {
          await loadData(true);
        }
        showToast(`Đã ghi danh và cấp tài khoản cho ${res.data.name}!`, 'success');

        const handover: HandoverAccountItem[] = [
          {
            roleLabel: `Học sinh (${res.data.grade})`,
            name: res.data.name,
            email: res.data.email || payload.email,
            password: res.generatedPassword,
            portalPath: '/student/dashboard',
            note: res.data.enrolledCourses.length
              ? `Khóa học: ${res.data.enrolledCourses.join(', ')}`
              : undefined,
          },
        ];
        if (res.createdParent && res.parentGeneratedPassword) {
          handover.push({
            roleLabel: 'Phụ huynh liên kết',
            name: res.createdParent.name,
            email: res.createdParent.email,
            password: res.parentGeneratedPassword,
            portalPath: '/parent/progress',
            note: `Liên kết theo dõi học sinh: ${res.data.name}`,
          });
        }
        return handover;
      }}
      onSaveParent={async (payload: ParentFormPayload, isEdit: boolean) => {
        if (isEdit && payload.id) {
          const res = await apiClient.patch<{ success: boolean; data: ParentAccount }>(
            `/api/parents/${encodeURIComponent(payload.id)}`,
            payload
          );
          setParents((prev) => prev.map((p) => (p.id === payload.id ? res.data : p)));
          await loadData(true);
          showToast(`Đã cập nhật tài khoản phụ huynh ${res.data.name}!`, 'success');
          return;
        }

        const res = await apiClient.post<{
          success: boolean;
          data: ParentAccount;
          generatedPassword: string;
        }>('/api/parents', payload);
        setParents((prev) => [res.data, ...prev]);
        await loadData(true);
        showToast(`Đã tạo tài khoản phụ huynh ${res.data.name}!`, 'success');
        const handover: HandoverAccountItem[] = [
          {
            roleLabel: 'Phụ huynh',
            name: res.data.name,
            email: res.data.email,
            password: res.generatedPassword,
            portalPath: '/parent/progress',
            note:
              res.data.childrenNames && res.data.childrenNames.length > 0
                ? `Học sinh liên kết: ${res.data.childrenNames.join(', ')}`
                : undefined,
          },
        ];
        return handover;
      }}
    />
  );
}

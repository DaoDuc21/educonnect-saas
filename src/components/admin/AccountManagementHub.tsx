'use client';

import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  Users,
  GraduationCap,
  UserPlus,
  KeyRound,
  Search,
  Phone,
  Mail,
  Lock,
  Unlock,
  Pencil,
  Award,
  BookOpen,
  UserCheck,
  Sparkles,
  MapPin,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  AdminAccount,
  AdminRole,
  Course,
  ParentAccount,
  PermissionRoleKey,
  RolePermission,
  Student,
  Tutor,
} from '@/types';
import { formatVND } from '@/lib/utils';
import { StatusBadge } from '../shared/Badge';
import { AvatarBadge } from '../shared/AvatarBadge';
import { useToast } from '../shared/ToastNotification';
import { AddAdminModal, type AdminFormPayload } from './AddAdminModal';
import { AddTutorModal, type TutorFormPayload } from './AddTutorModal';
import { AddStudentModal, type StudentFormPayload } from './AddStudentModal';
import { AddParentModal, type ParentFormPayload } from './AddParentModal';
import { ResetPasswordModal, type ResetPasswordTarget } from './ResetPasswordModal';
import {
  CredentialsHandoverModal,
  type HandoverAccountItem,
} from './CredentialsHandoverModal';

type HubSubTab = 'admins' | 'tutors' | 'students' | 'parents' | 'permissions';

interface AccountManagementHubProps {
  currentAdminRole: AdminRole;
  adminAccounts: AdminAccount[];
  tutors: Tutor[];
  students: Student[];
  parents?: ParentAccount[];
  courses?: Course[];
  permissionsMatrix: RolePermission[];
  onSaveAdmin?: (payload: AdminFormPayload, isEdit: boolean) => Promise<HandoverAccountItem[] | void> | void;
  onSaveTutor?: (payload: TutorFormPayload, isEdit: boolean) => Promise<HandoverAccountItem[] | void> | void;
  onSaveStudent?: (payload: StudentFormPayload, isEdit: boolean) => Promise<HandoverAccountItem[] | void> | void;
  onSaveParent?: (payload: ParentFormPayload, isEdit: boolean) => Promise<HandoverAccountItem[] | void> | void;
  onTogglePermission?: (
    permId: string,
    role: PermissionRoleKey,
    enabled: boolean
  ) => Promise<void> | void;
  onToggleUserStatus?: (
    userId: string,
    nextStatus: 'active' | 'suspended',
    targetKind?: 'admin' | 'tutor' | 'student' | 'parent'
  ) => Promise<void> | void;
  // Legacy optional callbacks kept for backward compatibility
  onAddAdmin?: (newAdmin: AdminAccount) => void;
  onAddTutor?: (newTutor: Tutor) => void;
  onAddStudent?: (newStudent: Student) => void;
}

const FIXED_PORTAL_PERMISSIONS = [
  {
    role: 'Học Sinh (/student)',
    tone: 'bg-sky-50 text-sky-700 border-sky-200',
    items: [
      'Xem thời khóa biểu cá nhân & vào phòng học trực tuyến Google Meet',
      'Nộp bài tập về nhà & làm bài kiểm tra trắc nghiệm được giao',
      'Xem tài liệu, video ghi hình thuộc các khóa học đã đăng ký',
      'Xem tiến độ học tập, hóa đơn học phí VietQR & nhắn tin với Giảng viên/Học vụ',
    ],
  },
  {
    role: 'Phụ Huynh (/parent)',
    tone: 'bg-amber-50 text-amber-800 border-amber-200',
    items: [
      'Theo dõi tiến độ học tập, điểm danh & nhận xét từng buổi của toàn bộ con đã liên kết',
      'Xem thời khóa biểu của từng con (chuyển đổi nhiều con trên ChildSwitcher)',
      'Kiểm soát hóa đơn học phí & xác nhận chuyển khoản VietQR cho con',
      'Nhận thông báo từ trung tâm & trao đổi trực tiếp với Học vụ / Giảng viên',
    ],
  },
];

export function AccountManagementHub({
  currentAdminRole,
  adminAccounts,
  tutors,
  students,
  parents = [],
  courses = [],
  permissionsMatrix,
  onSaveAdmin,
  onSaveTutor,
  onSaveStudent,
  onSaveParent,
  onTogglePermission,
  onToggleUserStatus,
  onAddAdmin,
  onAddTutor,
  onAddStudent,
}: AccountManagementHubProps) {
  const { showToast } = useToast();

  const [activeSubTab, setActiveSubTab] = useState<HubSubTab>('admins');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [tutorTypeFilter, setTutorTypeFilter] = useState<'all' | 'instructor' | 'tutor'>('all');

  // Create / Edit Modals
  const [adminModalState, setAdminModalState] = useState<{ open: boolean; editing: AdminAccount | null }>({
    open: false,
    editing: null,
  });
  const [tutorModalState, setTutorModalState] = useState<{ open: boolean; editing: Tutor | null }>({
    open: false,
    editing: null,
  });
  const [studentModalState, setStudentModalState] = useState<{ open: boolean; editing: Student | null }>({
    open: false,
    editing: null,
  });
  const [parentModalState, setParentModalState] = useState<{ open: boolean; editing: ParentAccount | null }>({
    open: false,
    editing: null,
  });

  // Reset Password & Handover Modals
  const [resetTarget, setResetTarget] = useState<ResetPasswordTarget | null>(null);
  const [handoverState, setHandoverState] = useState<{
    open: boolean;
    mode: 'create' | 'reset';
    accounts: HandoverAccountItem[];
  }>({ open: false, mode: 'create', accounts: [] });

  const [confirmToggleUserId, setConfirmToggleUserId] = useState<string | null>(null);
  const [localMatrix, setLocalMatrix] = useState<RolePermission[]>(permissionsMatrix);

  React.useEffect(() => {
    setLocalMatrix(permissionsMatrix);
  }, [permissionsMatrix]);

  const isSuperAdmin = currentAdminRole === 'super_admin';
  const canManageStudentsAndParents =
    currentAdminRole === 'super_admin' || currentAdminRole === 'academic_coordinator';

  const handleTogglePermission = async (permId: string, roleKey: PermissionRoleKey) => {
    if (!isSuperAdmin) {
      showToast('Chỉ Super Admin mới có quyền điều chỉnh ma trận phân quyền!', 'warning');
      return;
    }
    const targetPerm = localMatrix.find((item) => item.id === permId);
    if (!targetPerm) return;
    const nextEnabled = !Boolean(targetPerm[roleKey]);
    setLocalMatrix((prev) =>
      prev.map((item) => (item.id === permId ? { ...item, [roleKey]: nextEnabled } : item))
    );
    if (onTogglePermission) {
      await onTogglePermission(permId, roleKey, nextEnabled);
    }
  };

  const openHandover = (mode: 'create' | 'reset', accounts?: HandoverAccountItem[] | void) => {
    if (Array.isArray(accounts) && accounts.length > 0) {
      setHandoverState({ open: true, mode, accounts });
    }
  };

  const q = searchQuery.trim().toLowerCase();

  const filteredAdmins = useMemo(
    () =>
      adminAccounts.filter((a) => {
        const matchStatus = statusFilter === 'all' || a.status === statusFilter;
        const matchQ =
          !q ||
          a.name.toLowerCase().includes(q) ||
          a.email.toLowerCase().includes(q) ||
          a.department.toLowerCase().includes(q) ||
          (a.phone || '').toLowerCase().includes(q);
        return matchStatus && matchQ;
      }),
    [adminAccounts, q, statusFilter]
  );

  const filteredTutors = useMemo(
    () =>
      tutors.filter((t) => {
        const st = t.status || 'active';
        const matchStatus = statusFilter === 'all' || st === statusFilter;
        const tType = t.tutorType || 'instructor';
        const matchType = tutorTypeFilter === 'all' || tType === tutorTypeFilter;
        const matchQ =
          !q ||
          t.name.toLowerCase().includes(q) ||
          t.email.toLowerCase().includes(q) ||
          t.subject.toLowerCase().includes(q) ||
          (t.phone || '').toLowerCase().includes(q);
        return matchStatus && matchType && matchQ;
      }),
    [tutors, q, statusFilter, tutorTypeFilter]
  );

  const filteredStudents = useMemo(
    () =>
      students.filter((s) => {
        const accStatus = s.accountStatus || (s.status === 'suspended' ? 'suspended' : 'active');
        const matchStatus = statusFilter === 'all' || accStatus === statusFilter;
        const matchQ =
          !q ||
          s.name.toLowerCase().includes(q) ||
          (s.email || '').toLowerCase().includes(q) ||
          s.grade.toLowerCase().includes(q) ||
          s.parentName.toLowerCase().includes(q) ||
          (s.parentPhone || '').toLowerCase().includes(q);
        return matchStatus && matchQ;
      }),
    [students, q, statusFilter]
  );

  const filteredParents = useMemo(
    () =>
      parents.filter((p) => {
        const matchStatus = statusFilter === 'all' || p.status === statusFilter;
        const matchQ =
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.email.toLowerCase().includes(q) ||
          (p.phone || '').toLowerCase().includes(q) ||
          (p.childrenNames || []).some((c) => c.toLowerCase().includes(q));
        return matchStatus && matchQ;
      }),
    [parents, q, statusFilter]
  );

  const adminPermissions = useMemo(
    () => localMatrix.filter((p) => p.scope !== 'tutor' && !p.id.startsWith('perm-tutor-')),
    [localMatrix]
  );
  const tutorPermissions = useMemo(
    () => localMatrix.filter((p) => p.scope === 'tutor' || p.id.startsWith('perm-tutor-')),
    [localMatrix]
  );

  const adminRolesList: { role: AdminRole; label: string; sub: string }[] = [
    { role: 'super_admin', label: 'Chủ Trung Tâm', sub: 'Full Quyền 100%' },
    { role: 'academic_coordinator', label: 'Điều Phối Học Vụ', sub: 'Xếp lịch & Học viên' },
    { role: 'admissions', label: 'Tư Vấn Tuyển Sinh', sub: 'Tuyển sinh & CSKH' },
  ];

  const getRoleBadge = (role: AdminRole) => {
    switch (role) {
      case 'super_admin':
        return 'bg-[#FFF1F2] text-[#DC2626] border-[#FECDD3]';
      case 'academic_coordinator':
        return 'bg-sky-50 text-sky-700 border-sky-200';
      case 'admissions':
        return 'bg-amber-50 text-amber-800 border-amber-200';
    }
  };

  const renderStatusControl = (
    userId: string,
    currentStatus: 'active' | 'suspended',
    kind: 'admin' | 'tutor' | 'student' | 'parent'
  ) => {
    if (!isSuperAdmin || !onToggleUserStatus) {
      return null;
    }
    if (confirmToggleUserId === userId) {
      return (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={async () => {
              const nextStatus = currentStatus === 'suspended' ? 'active' : 'suspended';
              await onToggleUserStatus(userId, nextStatus, kind);
              setConfirmToggleUserId(null);
            }}
            className="px-2.5 py-1 rounded-lg bg-[#DC2626] text-white text-[11px] font-bold hover:bg-[#B91C1C]"
          >
            {currentStatus === 'suspended' ? 'Mở khóa' : 'Xác nhận khóa'}
          </button>
          <button
            type="button"
            onClick={() => setConfirmToggleUserId(null)}
            className="px-2 py-1 rounded-lg bg-[#F1F5F9] text-[#475569] text-[11px] font-semibold"
          >
            Hủy
          </button>
        </div>
      );
    }
    return (
      <button
        type="button"
        onClick={() => setConfirmToggleUserId(userId)}
        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
          currentStatus === 'suspended'
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
            : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
        }`}
        title={currentStatus === 'suspended' ? 'Mở khóa tài khoản' : 'Tạm khóa tài khoản'}
      >
        {currentStatus === 'suspended' ? (
          <>
            <Unlock className="w-3 h-3" />
            <span>Mở khóa</span>
          </>
        ) : (
          <>
            <Lock className="w-3 h-3" />
            <span>Khóa</span>
          </>
        )}
      </button>
    );
  };

  return (
    <div className="space-y-6">
      {/* Banner Header */}
      <div className="bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#0F172A] border border-slate-800 text-white rounded-2xl p-6 shadow-soft relative overflow-hidden">
        <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-gradient-to-br from-[#DC2626]/25 to-[#EA580C]/10 blur-2xl pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-[#FCA5A5] uppercase tracking-wider">
                Hệ Thống Tài Khoản & RBAC Toàn Diện
              </span>
              <span className="px-2 py-0.5 rounded-md bg-white/10 text-amber-300 text-[10px] font-bold border border-white/15">
                Phiên xác thực
              </span>
            </div>
            <h2 className="text-xl lg:text-2xl font-black text-white tracking-tight">
              Trung Tâm Quản Lý Tài Khoản & Phân Quyền Chi Tiết
            </h2>
            <p className="text-xs text-slate-300 max-w-2xl">
              Cấp phát tài khoản, đặt lại mật khẩu tức thì và điều phối quyền truy cập cho Quản trị viên, Giảng viên & Gia sư, Học sinh và Phụ huynh.
            </p>
          </div>

          {/* Current Admin Role Badges */}
          <div className="flex flex-wrap items-center gap-1.5 bg-white/10 p-1.5 rounded-xl border border-white/10 backdrop-blur-md">
            {adminRolesList.map((item) => {
              const isCurrent = currentAdminRole === item.role;
              return (
                <div
                  key={item.role}
                  className={`px-3 py-2 rounded-lg text-xs font-bold text-left ${
                    isCurrent
                      ? 'bg-gradient-to-r from-[#DC2626] to-[#EA580C] text-white shadow-sm'
                      : 'bg-white/5 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    {isCurrent && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                    <span className="block leading-tight">{item.label}</span>
                  </div>
                  <span className={`text-[9px] block mt-0.5 ${isCurrent ? 'text-white/90' : 'text-slate-400'}`}>
                    {isCurrent ? '• Vai trò của bạn' : item.sub}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 4 Summary Stat Pills */}
        <div className="relative z-10 grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5 pt-5 border-t border-white/10">
          {[
            { label: 'Quản trị viên', count: adminAccounts.length, tab: 'admins' as HubSubTab, icon: ShieldCheck },
            { label: 'Giảng viên & Gia sư', count: tutors.length, tab: 'tutors' as HubSubTab, icon: GraduationCap },
            { label: 'Học sinh', count: students.length, tab: 'students' as HubSubTab, icon: BookOpen },
            { label: 'Phụ huynh liên kết', count: parents.length, tab: 'parents' as HubSubTab, icon: Users },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <button
                key={stat.tab}
                type="button"
                onClick={() => setActiveSubTab(stat.tab)}
                className="flex items-center justify-between p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-left transition-colors"
              >
                <div>
                  <span className="text-[11px] text-slate-300 block">{stat.label}</span>
                  <span className="text-lg font-black font-mono tabular text-white">
                    {stat.count}
                  </span>
                </div>
                <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-[#FCA5A5]">
                  <Icon className="w-4 h-4" />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Card */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-soft overflow-hidden">
        {/* Sub-tabs & Primary CTA */}
        <div className="p-5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap bg-[#F8FAFC] p-1 rounded-xl border border-[#E2E8F0] text-xs font-bold gap-1">
            {[
              { id: 'admins' as HubSubTab, label: `Quản Trị Viên (${adminAccounts.length})`, icon: ShieldCheck },
              { id: 'tutors' as HubSubTab, label: `Giảng Viên & Gia Sư (${tutors.length})`, icon: GraduationCap },
              { id: 'students' as HubSubTab, label: `Học Sinh (${students.length})`, icon: BookOpen },
              { id: 'parents' as HubSubTab, label: `Phụ Huynh (${parents.length})`, icon: Users },
              { id: 'permissions' as HubSubTab, label: 'Ma Trận Phân Quyền', icon: SlidersHorizontal },
            ].map((t) => {
              const Icon = t.icon;
              const active = activeSubTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setActiveSubTab(t.id);
                    setConfirmToggleUserId(null);
                  }}
                  className={`px-3.5 py-2 rounded-lg transition-all flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#0F172A] text-white shadow-sm'
                      : 'text-[#475569] hover:text-[#0F172A] hover:bg-white'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#FCA5A5]' : 'text-[#64748B]'}`} />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {activeSubTab === 'admins' && isSuperAdmin && (
              <button
                type="button"
                onClick={() => setAdminModalState({ open: true, editing: null })}
                className="h-9 px-4 rounded-xl btn-accent text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Thêm Quản Trị Viên</span>
              </button>
            )}
            {activeSubTab === 'tutors' && isSuperAdmin && (
              <button
                type="button"
                onClick={() => setTutorModalState({ open: true, editing: null })}
                className="h-9 px-4 rounded-xl btn-accent text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Thêm Giảng Viên / Gia Sư</span>
              </button>
            )}
            {activeSubTab === 'students' && canManageStudentsAndParents && (
              <button
                type="button"
                onClick={() => setStudentModalState({ open: true, editing: null })}
                className="h-9 px-4 rounded-xl btn-accent text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Ghi Danh Học Sinh</span>
              </button>
            )}
            {activeSubTab === 'parents' && canManageStudentsAndParents && (
              <button
                type="button"
                onClick={() => setParentModalState({ open: true, editing: null })}
                className="h-9 px-4 rounded-xl btn-accent text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Thêm Tài Khoản Phụ Huynh</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter Bar for Account Tabs */}
        {activeSubTab !== 'permissions' && (
          <div className="px-5 py-3.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm theo họ tên, email, số điện thoại, môn học hoặc lớp..."
                className="w-full h-9 pl-9 pr-3 bg-white border border-[#E2E8F0] rounded-xl text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {activeSubTab === 'tutors' && (
                <select
                  value={tutorTypeFilter}
                  onChange={(e) => setTutorTypeFilter(e.target.value as any)}
                  className="h-9 px-3 bg-white border border-[#E2E8F0] rounded-xl text-xs font-semibold text-[#334155]"
                >
                  <option value="all">Tất cả vị trí</option>
                  <option value="instructor">Giảng viên cơ hữu</option>
                  <option value="tutor">Gia sư 1:1</option>
                </select>
              )}

              <div className="inline-flex bg-white p-1 rounded-xl border border-[#E2E8F0]">
                {[
                  { id: 'all' as const, label: 'Tất cả' },
                  { id: 'active' as const, label: 'Đang hoạt động' },
                  { id: 'suspended' as const, label: 'Tạm khóa' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStatusFilter(opt.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                      statusFilter === opt.id
                        ? 'bg-[#0F172A] text-white'
                        : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 1: ADMINS */}
        {activeSubTab === 'admins' && (
          <div className="p-5">
            {filteredAdmins.length === 0 ? (
              <div className="text-center py-12 space-y-2">
                <p className="text-sm font-bold text-[#0F172A]">Không tìm thấy tài khoản quản trị phù hợp</p>
                <p className="text-xs text-[#64748B]">Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái.</p>
              </div>
            ) : (
              <div className="overflow-x-auto border border-[#E2E8F0] rounded-2xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B] uppercase font-bold tracking-wider">
                    <tr>
                      <th className="py-3.5 px-4">Nhân sự</th>
                      <th className="py-3.5 px-4">Phòng ban & Liên hệ</th>
                      <th className="py-3.5 px-4">Cấp bậc / Vai trò</th>
                      <th className="py-3.5 px-4">Đăng nhập cuối</th>
                      <th className="py-3.5 px-4">Trạng thái</th>
                      <th className="py-3.5 px-4 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] font-medium text-[#334155]">
                    {filteredAdmins.map((adm) => {
                      const isSuspended = adm.status === 'suspended';
                      return (
                        <tr key={adm.id} className="hover:bg-[#F8FAFC]/80 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <AvatarBadge name={adm.name} avatar={adm.avatar} size="sm" tone="red" />
                              <div>
                                <span className="font-bold text-[#0F172A] block">{adm.name}</span>
                                <span className="text-[11px] text-[#64748B] font-mono">{adm.email}</span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="text-[#0F172A] font-semibold block">{adm.department}</span>
                            {adm.phone && (
                              <span className="text-[11px] text-[#64748B] font-mono">{adm.phone}</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${getRoleBadge(
                                adm.role
                              )}`}
                            >
                              {adm.title.split('(')[0].trim()}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-[#64748B]">{adm.lastLogin}</td>
                          <td className="py-3.5 px-4">
                            <StatusBadge
                              status={isSuspended ? 'suspended' : 'active'}
                              label={isSuspended ? 'Tạm khóa' : 'Đang hoạt động'}
                            />
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {isSuperAdmin && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setAdminModalState({ open: true, editing: adm })}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[11px] font-semibold text-[#334155]"
                                  >
                                    <Pencil className="w-3 h-3" />
                                    <span>Sửa</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setResetTarget({
                                        id: adm.id,
                                        name: adm.name,
                                        email: adm.email,
                                        roleLabel: adm.title,
                                        portalPath: '/admin/schedule',
                                      })
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[11px] font-semibold text-amber-800"
                                  >
                                    <KeyRound className="w-3 h-3" />
                                    <span>Đổi MK</span>
                                  </button>
                                </>
                              )}
                              {renderStatusControl(adm.id, adm.status, 'admin')}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: TUTORS & INSTRUCTORS */}
        {activeSubTab === 'tutors' && (
          <div className="p-5 space-y-4">
            {filteredTutors.length === 0 ? (
              <div className="text-center py-12 bg-[#F8FAFC] rounded-2xl border border-dashed border-[#CBD5E1] space-y-3">
                <GraduationCap className="w-9 h-9 text-[#94A3B8] mx-auto" />
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">Chưa có tài khoản Giảng viên / Gia sư nào</p>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Bấm &quot;Thêm Giảng Viên / Gia Sư&quot; để tạo tài khoản, gán bộ môn và cấp mật khẩu đăng nhập cổng /tutor.
                  </p>
                </div>
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => setTutorModalState({ open: true, editing: null })}
                    className="h-9 px-4 rounded-xl btn-accent text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Tạo Giảng Viên Đầu Tiên</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {filteredTutors.map((tutor) => {
                  const isSuspended = tutor.status === 'suspended';
                  const isTutor1on1 = tutor.tutorType === 'tutor';
                  return (
                    <div
                      key={tutor.id}
                      className="p-5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#CBD5E1] transition-all flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start gap-4">
                        <AvatarBadge
                          name={tutor.name}
                          avatar={tutor.avatar}
                          size="lg"
                          shape="rounded"
                          tone={isTutor1on1 ? 'amber' : 'red'}
                        />
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <h4 className="font-bold text-[#0F172A] text-sm truncate">{tutor.name}</h4>
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                  isTutor1on1
                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                    : 'bg-[#FFF1F2] text-[#DC2626] border-[#FECDD3]'
                                }`}
                              >
                                {isTutor1on1 ? (
                                  <>
                                    <Sparkles className="w-2.5 h-2.5" />
                                    <span>Gia sư 1:1</span>
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="w-2.5 h-2.5" />
                                    <span>Giảng viên</span>
                                  </>
                                )}
                              </span>
                            </div>
                            <StatusBadge
                              status={isSuspended ? 'suspended' : 'active'}
                              label={isSuspended ? 'Tạm khóa' : 'Hoạt động'}
                            />
                          </div>

                          <p className="text-xs font-semibold text-[#334155]">
                            {tutor.subject}
                            {tutor.department ? ` • ${tutor.department}` : ''}
                          </p>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#64748B]">
                            <span className="inline-flex items-center gap-1 font-mono">
                              <Mail className="w-3 h-3" />
                              {tutor.email}
                            </span>
                            {tutor.phone && (
                              <span className="inline-flex items-center gap-1 font-mono">
                                <Phone className="w-3 h-3" />
                                {tutor.phone}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            {tutor.badgeTitle && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-[#E2E8F0] text-[10px] font-semibold text-[#334155]">
                                <Award className="w-3 h-3 text-[#EA580C]" />
                                {tutor.badgeTitle}
                              </span>
                            )}
                            {typeof tutor.experienceYears === 'number' && (
                              <span className="px-2 py-0.5 rounded-md bg-white border border-[#E2E8F0] text-[10px] font-mono text-[#475569]">
                                {tutor.experienceYears} năm KN
                              </span>
                            )}
                            <span className="px-2 py-0.5 rounded-md bg-white border border-[#E2E8F0] text-[10px] font-mono text-[#0F172A] font-bold">
                              {formatVND(tutor.hourlyRate)}/h
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Action Footer */}
                      <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="text-[#64748B]">
                          Đăng nhập cuối: <strong className="text-[#334155]">{tutor.lastLogin || 'Chưa đăng nhập'}</strong>
                        </span>
                        {isSuperAdmin && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setTutorModalState({ open: true, editing: tutor })}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] font-semibold text-[#334155]"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Sửa hồ sơ</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setResetTarget({
                                  id: tutor.id,
                                  name: tutor.name,
                                  email: tutor.email,
                                  roleLabel:
                                    tutor.tutorType === 'tutor' ? 'Gia sư 1:1' : 'Giảng viên',
                                  portalPath: '/tutor/earnings',
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 font-semibold text-amber-800"
                            >
                              <KeyRound className="w-3 h-3" />
                              <span>Đặt lại MK</span>
                            </button>
                            {renderStatusControl(
                              tutor.id,
                              isSuspended ? 'suspended' : 'active',
                              'tutor'
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: STUDENTS */}
        {activeSubTab === 'students' && (
          <div className="p-5">
            {filteredStudents.length === 0 ? (
              <div className="text-center py-12 bg-[#F8FAFC] rounded-2xl border border-dashed border-[#CBD5E1] space-y-3">
                <BookOpen className="w-9 h-9 text-[#94A3B8] mx-auto" />
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">Chưa có tài khoản Học sinh nào</p>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Bấm &quot;Ghi Danh Học Sinh&quot; để cấp cùng lúc tài khoản Học sinh (/student) và tài khoản Phụ huynh liên kết (/parent).
                  </p>
                </div>
                {canManageStudentsAndParents && (
                  <button
                    type="button"
                    onClick={() => setStudentModalState({ open: true, editing: null })}
                    className="h-9 px-4 rounded-xl btn-accent text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Ghi Danh Học Sinh Đầu Tiên</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto border border-[#E2E8F0] rounded-2xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B] uppercase font-bold tracking-wider">
                    <tr>
                      <th className="py-3.5 px-4">Học sinh & Email đăng nhập</th>
                      <th className="py-3.5 px-4">Khối lớp / Trường</th>
                      <th className="py-3.5 px-4">Phụ huynh liên kết</th>
                      <th className="py-3.5 px-4">Khóa học & Tiến độ</th>
                      <th className="py-3.5 px-4">Tài khoản</th>
                      <th className="py-3.5 px-4 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] font-medium text-[#334155]">
                    {filteredStudents.map((student) => {
                      const accSuspended =
                        student.accountStatus === 'suspended' || student.status === 'suspended';
                      return (
                        <tr key={student.id} className="hover:bg-[#F8FAFC]/80">
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <AvatarBadge name={student.name} avatar={student.avatar} size="sm" tone="sky" />
                              <div>
                                <span className="font-bold text-[#0F172A] block">{student.name}</span>
                                <span className="text-[11px] text-[#64748B] font-mono block">
                                  {student.email || `${student.id}@student.taskeduca.id.vn`}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="font-semibold text-[#0F172A] block">{student.grade}</span>
                            {student.school && (
                              <span className="text-[11px] text-[#64748B] block">{student.school}</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="font-bold text-[#0F172A] block">
                              {student.parentName || 'Chưa liên kết'}
                            </span>
                            {student.parentPhone && (
                              <span className="text-[11px] text-[#64748B] flex items-center gap-1 font-mono">
                                <Phone className="w-3 h-3" />
                                {student.parentPhone}
                              </span>
                            )}
                            {student.parentId ? (
                              <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                                Đã gắn acc /parent
                              </span>
                            ) : (
                              <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px]">
                                Chỉ lưu SĐT
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="px-2 py-0.5 rounded-md bg-white border border-[#E2E8F0] text-[#0F172A] text-[11px] font-semibold inline-block mb-1">
                              {student.enrolledCourses[0] || 'Chưa xếp lớp'}
                            </span>
                            <div className="flex items-center gap-2">
                              <div className="w-20 bg-[#E2E8F0] rounded-full h-1.5 overflow-hidden">
                                <div
                                  className="bg-gradient-to-r from-[#DC2626] to-[#EA580C] h-full rounded-full"
                                  style={{ width: `${student.overallProgress}%` }}
                                />
                              </div>
                              <span className="text-[10px] font-mono text-[#64748B]">
                                {student.overallProgress}%
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <StatusBadge
                              status={accSuspended ? 'suspended' : 'active'}
                              label={accSuspended ? 'Tạm khóa' : 'Hoạt động'}
                            />
                            <span className="text-[10px] text-[#64748B] block mt-0.5">
                              {student.lastLogin || 'Chưa đăng nhập'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {canManageStudentsAndParents && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setStudentModalState({ open: true, editing: student })
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[11px] font-semibold text-[#334155]"
                                  >
                                    <Pencil className="w-3 h-3" />
                                    <span>Sửa</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setResetTarget({
                                        id: student.id,
                                        name: student.name,
                                        email: student.email || student.id,
                                        roleLabel: `Học sinh (${student.grade})`,
                                        portalPath: '/student/dashboard',
                                      })
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[11px] font-semibold text-amber-800"
                                  >
                                    <KeyRound className="w-3 h-3" />
                                    <span>Đặt lại MK</span>
                                  </button>
                                </>
                              )}
                              {renderStatusControl(
                                student.id,
                                accSuspended ? 'suspended' : 'active',
                                'student'
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: PARENTS */}
        {activeSubTab === 'parents' && (
          <div className="p-5">
            {filteredParents.length === 0 ? (
              <div className="text-center py-12 bg-[#F8FAFC] rounded-2xl border border-dashed border-[#CBD5E1] space-y-3">
                <Users className="w-9 h-9 text-[#94A3B8] mx-auto" />
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">Chưa có tài khoản Phụ huynh nào</p>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Tạo tài khoản Phụ huynh để phụ huynh theo dõi lịch học, điểm danh và học phí của một hoặc nhiều con trên cổng /parent.
                  </p>
                </div>
                {canManageStudentsAndParents && (
                  <button
                    type="button"
                    onClick={() => setParentModalState({ open: true, editing: null })}
                    className="h-9 px-4 rounded-xl btn-accent text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Tạo Tài Khoản Phụ Huynh</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {filteredParents.map((parent) => {
                  const isSuspended = parent.status === 'suspended';
                  return (
                    <div
                      key={parent.id}
                      className="p-5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#CBD5E1] transition-all flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start gap-4">
                        <AvatarBadge name={parent.name} avatar={parent.avatar} size="lg" tone="amber" />
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="font-bold text-[#0F172A] text-sm truncate">{parent.name}</h4>
                            <StatusBadge
                              status={isSuspended ? 'suspended' : 'active'}
                              label={isSuspended ? 'Tạm khóa' : 'Hoạt động'}
                            />
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#64748B]">
                            <span className="inline-flex items-center gap-1 font-mono">
                              <Mail className="w-3 h-3" />
                              {parent.email}
                            </span>
                            {parent.phone && (
                              <span className="inline-flex items-center gap-1 font-mono">
                                <Phone className="w-3 h-3" />
                                {parent.phone}
                              </span>
                            )}
                            {parent.address && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3 h-3" />
                                {parent.address}
                              </span>
                            )}
                          </div>

                          <div className="pt-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] block mb-1">
                              Học sinh (con) đang liên kết ({parent.childrenIds.length})
                            </span>
                            {parent.childrenNames && parent.childrenNames.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {parent.childrenNames.map((childName, i) => (
                                  <span
                                    key={`${parent.id}-child-${i}`}
                                    className="px-2 py-0.5 rounded-md bg-white border border-[#E2E8F0] text-[11px] font-semibold text-[#0F172A]"
                                  >
                                    {childName}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-[11px] text-[#94A3B8] italic">
                                Chưa liên kết học sinh nào
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="text-[#64748B]">
                          Đăng nhập cuối: <strong className="text-[#334155]">{parent.lastLogin}</strong>
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {canManageStudentsAndParents && (
                            <>
                              <button
                                type="button"
                                onClick={() => setParentModalState({ open: true, editing: parent })}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] font-semibold text-[#334155]"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>Sửa & Gắn con</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setResetTarget({
                                    id: parent.id,
                                    name: parent.name,
                                    email: parent.email,
                                    roleLabel: 'Phụ huynh',
                                    portalPath: '/parent/progress',
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 font-semibold text-amber-800"
                              >
                                <KeyRound className="w-3 h-3" />
                                <span>Đặt lại MK</span>
                              </button>
                            </>
                          )}
                          {renderStatusControl(parent.id, parent.status, 'parent')}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: PERMISSIONS MATRIX */}
        {activeSubTab === 'permissions' && (
          <div className="p-6 space-y-8">
            {/* Table 1: Admin RBAC */}
            <div>
              <div className="mb-3">
                <h3 className="font-bold text-base text-[#0F172A]">
                  1. Ma Trận Phân Quyền Quản Trị (Admin RBAC)
                </h3>
                <p className="text-xs text-[#64748B]">
                  Điều chỉnh trực tiếp quyền hạn của các cấp quản trị trên từng phân hệ trung tâm
                </p>
              </div>
              <div className="overflow-x-auto border border-[#E2E8F0] rounded-2xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0F172A] text-white font-bold uppercase tracking-wider">
                    <tr>
                      <th className="py-3.5 px-4">Phân Hệ & Quyền Hạn</th>
                      <th className="py-3.5 px-4 text-center">Super Admin</th>
                      <th className="py-3.5 px-4 text-center">Điều Phối Học Vụ</th>
                      <th className="py-3.5 px-4 text-center">Tuyển Sinh</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] font-medium text-[#334155]">
                    {adminPermissions.map((perm) => (
                      <tr key={perm.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-3 px-4">
                          <span className="font-bold text-[#0F172A] block">{perm.label}</span>
                          <span className="text-[11px] text-[#64748B]">
                            {perm.module} • {perm.description}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => handleTogglePermission(perm.id, 'super_admin')}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                              perm.super_admin ? 'bg-emerald-500' : 'bg-slate-300'
                            }`}
                          >
                            <span
                              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                                perm.super_admin ? 'translate-x-4' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => handleTogglePermission(perm.id, 'academic_coordinator')}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                              perm.academic_coordinator ? 'bg-sky-500' : 'bg-slate-300'
                            }`}
                          >
                            <span
                              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                                perm.academic_coordinator ? 'translate-x-4' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => handleTogglePermission(perm.id, 'admissions')}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                              perm.admissions ? 'bg-amber-500' : 'bg-slate-300'
                            }`}
                          >
                            <span
                              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                                perm.admissions ? 'translate-x-4' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Table 2: Tutor & Instructor Live RBAC */}
            <div className="pt-4 border-t border-[#E2E8F0]">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-base text-[#0F172A]">
                    2. Phân Quyền Thực Thi Cho Giảng Viên & Gia Sư (/tutor)
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Bật/tắt quyền ở đây sẽ áp dụng trực tiếp lên cả menu Portal và API bảo mật của tài khoản Giảng viên / Gia sư
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-[#FFF1F2] text-[#DC2626] border border-[#FECDD3] text-[11px] font-bold">
                  Áp dụng thời gian thực
                </span>
              </div>

              <div className="overflow-x-auto border border-[#E2E8F0] rounded-2xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gradient-to-r from-[#DC2626] to-[#EA580C] text-white font-bold uppercase tracking-wider">
                    <tr>
                      <th className="py-3.5 px-4">Chức Năng Giảng Dạy</th>
                      <th className="py-3.5 px-4">Mã Quyền API</th>
                      <th className="py-3.5 px-4 text-center">Giảng Viên / Gia Sư</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] font-medium text-[#334155]">
                    {tutorPermissions.map((perm) => {
                      const enabled = Boolean(perm.tutor);
                      return (
                        <tr key={perm.id} className="hover:bg-[#F8FAFC]">
                          <td className="py-3 px-4">
                            <span className="font-bold text-[#0F172A] block">{perm.label}</span>
                            <span className="text-[11px] text-[#64748B]">
                              {perm.module} • {perm.description}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <code className="px-2 py-0.5 rounded bg-[#F1F5F9] text-[#0F172A] font-mono text-[11px]">
                              {perm.key || perm.action}
                            </code>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <button
                              type="button"
                              onClick={() => handleTogglePermission(perm.id, 'tutor')}
                              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                                enabled ? 'bg-[#DC2626]' : 'bg-slate-300'
                              }`}
                              title={`Bật/tắt quyền ${perm.label}`}
                            >
                              <span
                                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                                  enabled ? 'translate-x-4' : 'translate-x-0'
                                }`}
                              />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Table 3: Student & Parent Scope Overview */}
            <div className="pt-4 border-t border-[#E2E8F0]">
              <div className="mb-3">
                <h3 className="font-bold text-base text-[#0F172A]">
                  3. Phạm Vi Quyền Hạn Mặc Định Của Học Sinh & Phụ Huynh
                </h3>
                <p className="text-xs text-[#64748B]">
                  Các tài khoản Học sinh và Phụ huynh được cô lập dữ liệu tự động theo từng hồ sơ cá nhân / gia đình
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {FIXED_PORTAL_PERMISSIONS.map((grp) => (
                  <div
                    key={grp.role}
                    className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5"
                  >
                    <span
                      className={`inline-block px-2.5 py-1 rounded-lg border text-xs font-bold ${grp.tone}`}
                    >
                      {grp.role}
                    </span>
                    <ul className="space-y-1.5 text-xs text-[#334155]">
                      {grp.items.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626] mt-1.5 shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      <AddAdminModal
        isOpen={adminModalState.open}
        initialData={adminModalState.editing}
        onClose={() => setAdminModalState({ open: false, editing: null })}
        onSubmit={
          onSaveAdmin
            ? async (payload, isEdit) => {
                const handover = await onSaveAdmin(payload, isEdit);
                openHandover('create', handover);
              }
            : undefined
        }
        onAddAdmin={onAddAdmin}
      />

      <AddTutorModal
        isOpen={tutorModalState.open}
        initialData={tutorModalState.editing}
        onClose={() => setTutorModalState({ open: false, editing: null })}
        onSubmit={
          onSaveTutor
            ? async (payload, isEdit) => {
                const handover = await onSaveTutor(payload, isEdit);
                openHandover('create', handover);
              }
            : undefined
        }
        onAddTutor={onAddTutor}
      />

      <AddStudentModal
        isOpen={studentModalState.open}
        initialData={studentModalState.editing}
        parents={parents}
        courses={courses}
        onClose={() => setStudentModalState({ open: false, editing: null })}
        onSubmit={
          onSaveStudent
            ? async (payload, isEdit) => {
                const handover = await onSaveStudent(payload, isEdit);
                openHandover('create', handover);
              }
            : undefined
        }
        onAddStudent={onAddStudent}
      />

      <AddParentModal
        isOpen={parentModalState.open}
        initialData={parentModalState.editing}
        students={students}
        onClose={() => setParentModalState({ open: false, editing: null })}
        onSubmit={async (payload, isEdit) => {
          if (onSaveParent) {
            const handover = await onSaveParent(payload, isEdit);
            openHandover('create', handover);
          }
        }}
      />

      <ResetPasswordModal
        isOpen={Boolean(resetTarget)}
        target={resetTarget}
        onClose={() => setResetTarget(null)}
        onResetSuccess={({ target, generatedPassword }) => {
          showToast(`Đã đặt lại mật khẩu cho ${target.name}!`, 'success');
          openHandover('reset', [
            {
              roleLabel: target.roleLabel,
              name: target.name,
              email: target.email,
              password: generatedPassword,
              portalPath: target.portalPath,
              note: 'Toàn bộ phiên đăng nhập cũ đã được đăng xuất để đảm bảo an toàn.',
            },
          ]);
        }}
      />

      <CredentialsHandoverModal
        isOpen={handoverState.open}
        mode={handoverState.mode}
        accounts={handoverState.accounts}
        onClose={() => setHandoverState({ open: false, mode: 'create', accounts: [] })}
      />
    </div>
  );
}

'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  ShieldCheck,
  Check,
  KeyRound,
  RefreshCw,
  Eye,
  EyeOff,
  Upload,
  Trash2,
} from 'lucide-react';
import type { AdminAccount, AdminRole } from '@/types';
import { useToast } from '../shared/ToastNotification';
import { compressAvatarFile } from '@/lib/imageUtils';
import { AvatarBadge } from '../shared/AvatarBadge';

export interface AdminFormPayload {
  id?: string;
  name: string;
  email: string;
  phone: string;
  role: AdminRole;
  adminRole: AdminRole;
  title: string;
  department: string;
  avatar: string;
  password?: string;
}

interface AddAdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: AdminAccount | null;
  onSubmit?: (payload: AdminFormPayload, isEdit: boolean) => Promise<void> | void;
  onAddAdmin?: (newAdmin: AdminAccount & { password?: string }) => void;
}

const ROLE_DETAILS: Record<AdminRole, { title: string; desc: string; dept: string; perms: string[] }> = {
  super_admin: {
    title: 'Giám Đốc Trung Tâm (Super Admin)',
    dept: 'Ban Giám Đốc',
    desc: 'Toàn quyền 100% quản lý, tài chính, nhân sự và phân quyền hệ thống',
    perms: [
      'Toàn quyền Master Schedule',
      'Toàn quyền Doanh thu & Học phí',
      'Duyệt bảng lương giảng viên',
      'Quản lý tài khoản & phân quyền',
    ],
  },
  academic_coordinator: {
    title: 'Trưởng Ban Học Vụ & Điều Phối',
    dept: 'Phòng Đào Tạo & Học Vụ',
    desc: 'Toàn quyền xếp lịch học, quản lý học sinh, điều phối ca dạy của giảng viên',
    perms: [
      'Thêm/Sửa/Xóa lịch học',
      'Ghi danh & xếp lớp học sinh',
      'Xem danh sách giảng viên & phụ huynh',
      'Đặt lại mật khẩu học viên/phụ huynh',
    ],
  },
  admissions: {
    title: 'Chuyên Viên Tư Vấn & Tuyển Sinh',
    dept: 'Phòng Tuyển Sinh & CSKH',
    desc: 'Tiếp nhận học sinh mới, tư vấn lộ trình và gửi yêu cầu cấp tài khoản cho Admin',
    perms: [
      'Tiếp nhận & Quản lý tuyển sinh',
      'Gửi yêu cầu Admin cấp tài khoản',
      'Tra cứu lịch học & phòng trống',
      'Xem danh sách giảng viên',
    ],
  },
};

export function AddAdminModal({
  isOpen,
  onClose,
  initialData,
  onSubmit,
  onAddAdmin,
}: AddAdminModalProps) {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isEdit = Boolean(initialData);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<AdminRole>('academic_coordinator');
  const [department, setDepartment] = useState(ROLE_DETAILS.academic_coordinator.dept);
  const [avatar, setAvatar] = useState('');
  const [pwMode, setPwMode] = useState<'auto' | 'manual'>('auto');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialData) {
      setName(initialData.name || '');
      setEmail(initialData.email || '');
      setPhone(initialData.phone || '');
      setRole(initialData.role || 'academic_coordinator');
      setDepartment(initialData.department || ROLE_DETAILS[initialData.role]?.dept || '');
      setAvatar(initialData.avatar || '');
    } else {
      setName('');
      setEmail('');
      setPhone('');
      setRole('academic_coordinator');
      setDepartment(ROLE_DETAILS.academic_coordinator.dept);
      setAvatar('');
      setPwMode('auto');
      setPassword('');
      setShowPw(false);
    }
    setSubmitting(false);
  }, [isOpen, initialData]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleRoleSelect = (selectedRole: AdminRole) => {
    setRole(selectedRole);
    if (!isEdit) {
      setDepartment(ROLE_DETAILS[selectedRole].dept);
    }
  };

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const compressed = await compressAvatarFile(file);
      setAvatar(compressed);
    } catch (err: any) {
      showToast(err?.message || 'Không thể xử lý ảnh vừa chọn.', 'warning');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      showToast('Vui lòng điền đầy đủ họ tên và email!', 'warning');
      return;
    }
    if (!isEdit && pwMode === 'manual' && password.trim().length < 6) {
      showToast('Mật khẩu phải có tối thiểu 6 ký tự!', 'warning');
      return;
    }

    const payload: AdminFormPayload = {
      id: initialData?.id,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      role,
      adminRole: role,
      title: ROLE_DETAILS[role].title,
      department: department.trim() || ROLE_DETAILS[role].dept,
      avatar: avatar.trim(),
      password: !isEdit && pwMode === 'manual' ? password.trim() : undefined,
    };

    setSubmitting(true);
    try {
      if (onSubmit) {
        await onSubmit(payload, isEdit);
      } else if (onAddAdmin) {
        onAddAdmin({
          id: initialData?.id || `adm-${Date.now()}`,
          name: payload.name,
          email: payload.email,
          phone: payload.phone,
          avatar: payload.avatar,
          role: payload.role,
          title: payload.title,
          department: payload.department,
          status: initialData?.status || 'active',
          lastLogin: initialData?.lastLogin || 'Chưa đăng nhập',
          password: payload.password,
        });
      }
      onClose();
    } catch (err: any) {
      showToast(err?.message || 'Không thể lưu tài khoản quản trị viên.', 'warning');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/50 backdrop-blur-sm animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-xl rounded-2xl shadow-float overflow-hidden border border-[#E2E8F0] flex flex-col max-h-[90vh] animate-in zoom-in-95"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-[#0F172A] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#DC2626] to-[#EA580C] text-white flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base">
                {isEdit ? 'Cập Nhật Hồ Sơ Quản Trị Viên' : 'Thêm Tài Khoản Quản Trị Viên'}
              </h3>
              <p className="text-[11px] text-slate-300">
                Phân quyền chi tiết theo vị trí công tác và cấp mật khẩu đăng nhập
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs overflow-y-auto">
          {/* Avatar Upload */}
          <div className="flex items-center gap-4 p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <AvatarBadge name={name || 'Admin'} avatar={avatar} size="lg" shape="rounded" tone="red" />
            <div className="flex-1 space-y-1.5">
              <span className="font-bold text-[#0F172A] block">Ảnh đại diện nhân sự</span>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={handleUploadAvatar}
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] font-semibold text-[#0F172A]"
                >
                  <Upload className="w-3.5 h-3.5 text-[#DC2626]" />
                  <span>{uploading ? 'Đang nén...' : 'Tải ảnh từ máy'}</span>
                </button>
                {avatar && (
                  <button
                    type="button"
                    onClick={() => setAvatar('')}
                    className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-rose-600 hover:bg-rose-50 font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Gỡ ảnh</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-[#334155] block mb-1.5">Họ và tên nhân sự *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Trần Thảo Linh"
                className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 text-[#0F172A] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626] font-medium"
              />
            </div>

            <div>
              <label className="font-bold text-[#334155] block mb-1.5">Email đăng nhập *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="VD: linh.tran@taskeduca.id.vn"
                className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 text-[#0F172A] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626] font-medium"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-[#334155] block mb-1.5">Số điện thoại</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="VD: 0987 654 321"
                className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 text-[#0F172A] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626] font-medium"
              />
            </div>

            <div>
              <label className="font-bold text-[#334155] block mb-1.5">Phòng ban</label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 text-[#0F172A] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626] font-medium"
              />
            </div>
          </div>

          {/* Admin Role Selection */}
          <div>
            <label className="font-bold text-[#334155] block mb-2">
              Chọn vai trò & Cấp bậc quản trị *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(Object.keys(ROLE_DETAILS) as AdminRole[]).map((r) => {
                const info = ROLE_DETAILS[r];
                const isSelected = role === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => handleRoleSelect(r)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      isSelected
                        ? 'bg-[#0F172A] text-white border-[#0F172A] shadow-sm ring-2 ring-[#DC2626]/40'
                        : 'bg-[#F8FAFC] hover:bg-white border-[#E2E8F0] text-[#334155]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-bold text-[11px]">{info.title.split('(')[0].trim()}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                    </div>
                    <p
                      className={`text-[10px] mt-1 line-clamp-2 ${
                        isSelected ? 'text-slate-300' : 'text-[#64748B]'
                      }`}
                    >
                      {info.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Password provisioning (Create only) */}
          {!isEdit && (
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
              <span className="font-bold text-[#0F172A] flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[#DC2626]" />
                Cấp mật khẩu đăng nhập
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPwMode('auto')}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    pwMode === 'auto'
                      ? 'border-[#DC2626] bg-[#FFF1F2] text-[#0F172A]'
                      : 'border-[#E2E8F0] bg-white text-[#64748B]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold text-[11px]">
                    <RefreshCw className="w-3 h-3 text-[#DC2626]" />
                    <span>Tự sinh mật khẩu mạnh</span>
                  </div>
                  <span className="text-[10px] text-[#64748B] block mt-0.5">
                    Hiện thẻ bàn giao sau khi lưu
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setPwMode('manual')}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    pwMode === 'manual'
                      ? 'border-[#DC2626] bg-[#FFF1F2] text-[#0F172A]'
                      : 'border-[#E2E8F0] bg-white text-[#64748B]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold text-[11px]">
                    <KeyRound className="w-3 h-3 text-[#DC2626]" />
                    <span>Tự nhập mật khẩu</span>
                  </div>
                  <span className="text-[10px] text-[#64748B] block mt-0.5">
                    Tối thiểu 6 ký tự
                  </span>
                </button>
              </div>
              {pwMode === 'manual' && (
                <div className="relative">
                  <input
                    type={showPw ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu ban đầu (>= 6 ký tự)..."
                    className="w-full h-9 bg-white border border-[#E2E8F0] rounded-xl pl-3 pr-9 text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B]"
                  >
                    {showPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Permission preview */}
          <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200/80 space-y-1.5">
            <span className="font-bold text-amber-900 block text-[11px] uppercase tracking-wider">
              Quyền hạn áp dụng cho {ROLE_DETAILS[role].title}:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[#334155]">
              {ROLE_DETAILS[role].perms.map((p, idx) => (
                <div key={idx} className="flex items-center gap-1.5 text-[11px]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626] shrink-0" />
                  <span>{p}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="h-9 px-4 rounded-xl text-[#475569] font-semibold hover:bg-[#F1F5F9] transition-colors"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-9 px-5 rounded-xl btn-accent font-semibold disabled:opacity-60"
            >
              {submitting
                ? 'Đang lưu...'
                : isEdit
                  ? 'Lưu thay đổi'
                  : 'Khởi tạo tài khoản'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

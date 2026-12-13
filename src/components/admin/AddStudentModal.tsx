'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  UserPlus,
  KeyRound,
  RefreshCw,
  Eye,
  EyeOff,
  Upload,
  Trash2,
  Users,
  Link2,
  UserCheck,
} from 'lucide-react';
import type { Course, ParentAccount, Student } from '@/types';
import { removeVietnameseTones } from '@/lib/utils';
import { useToast } from '../shared/ToastNotification';
import { compressAvatarFile } from '@/lib/imageUtils';
import { AvatarBadge } from '../shared/AvatarBadge';

export interface StudentFormPayload {
  id?: string;
  name: string;
  email: string;
  phone: string;
  grade: string;
  school: string;
  targetGoal: string;
  enrolledCourses: string[];
  status: 'active' | 'suspended' | 'completed';
  tuitionStatus: 'paid' | 'pending' | 'overdue';
  avatar: string;
  password?: string;
  parentMode: 'create' | 'existing' | 'none';
  parentId?: string;
  parentName?: string;
  parentPhone?: string;
  newParent?: {
    name: string;
    email: string;
    phone: string;
    password?: string;
  };
}

interface AddStudentModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: Student | null;
  parents?: ParentAccount[];
  courses?: Course[];
  onSubmit?: (payload: StudentFormPayload, isEdit: boolean) => Promise<void> | void;
  onAddStudent?: (newStudent: Student & { email?: string; password?: string }) => void;
}

export function AddStudentModal({
  isOpen,
  onClose,
  initialData,
  parents = [],
  courses = [],
  onSubmit,
  onAddStudent,
}: AddStudentModalProps) {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isEdit = Boolean(initialData);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [emailEditedManually, setEmailEditedManually] = useState(false);
  const [phone, setPhone] = useState('');
  const [grade, setGrade] = useState('Lớp 10');
  const [school, setSchool] = useState('');
  const [targetGoal, setTargetGoal] = useState('');
  const [selectedCourses, setSelectedCourses] = useState<string[]>([]);
  const [customCourse, setCustomCourse] = useState('');
  const [status, setStatus] = useState<'active' | 'suspended' | 'completed'>('active');
  const [tuitionStatus, setTuitionStatus] = useState<'paid' | 'pending' | 'overdue'>('pending');
  const [avatar, setAvatar] = useState('');

  // Student Password
  const [pwMode, setPwMode] = useState<'auto' | 'manual'>('auto');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  // Parent linkage
  const [parentMode, setParentMode] = useState<'create' | 'existing' | 'none'>('create');
  const [existingParentId, setExistingParentId] = useState('');
  const [parentName, setParentName] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [parentPwMode, setParentPwMode] = useState<'auto' | 'manual'>('auto');
  const [parentPassword, setParentPassword] = useState('');
  const [showParentPw, setShowParentPw] = useState(false);

  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialData) {
      setName(initialData.name || '');
      setEmail(initialData.email || '');
      setEmailEditedManually(true);
      setPhone(initialData.phone || '');
      setGrade(initialData.grade || 'Lớp 10');
      setSchool(initialData.school || '');
      setTargetGoal(initialData.targetGoal || '');
      setSelectedCourses(initialData.enrolledCourses || []);
      setCustomCourse('');
      setStatus(initialData.status || 'active');
      setTuitionStatus(initialData.tuitionStatus || 'pending');
      setAvatar(initialData.avatar || '');
      if (initialData.parentId) {
        setParentMode('existing');
        setExistingParentId(initialData.parentId);
      } else {
        setParentMode('none');
        setExistingParentId('');
      }
      setParentName(initialData.parentName || '');
      setParentPhone(initialData.parentPhone || '');
      setParentEmail('');
    } else {
      setName('');
      setEmail('');
      setEmailEditedManually(false);
      setPhone('');
      setGrade('Lớp 10');
      setSchool('');
      setTargetGoal('');
      setSelectedCourses([]);
      setCustomCourse('');
      setStatus('active');
      setTuitionStatus('pending');
      setAvatar('');
      setPwMode('auto');
      setPassword('');
      setShowPw(false);
      setParentMode('create');
      setExistingParentId(parents[0]?.id || '');
      setParentName('');
      setParentEmail('');
      setParentPhone('');
      setParentPwMode('auto');
      setParentPassword('');
      setShowParentPw(false);
    }
    setSubmitting(false);
  }, [isOpen, initialData, parents]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleNameChange = (val: string) => {
    setName(val);
    if (!isEdit && !emailEditedManually) {
      const slug = removeVietnameseTones(val)
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, '')
        .trim()
        .replace(/\s+/g, '.');
      setEmail(slug ? `${slug}@student.taskeduca.id.vn` : '');
    }
  };

  const toggleCourse = (courseTitle: string) => {
    setSelectedCourses((prev) =>
      prev.includes(courseTitle) ? prev.filter((c) => c !== courseTitle) : [...prev, courseTitle]
    );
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
    if (!name.trim()) {
      showToast('Vui lòng nhập họ tên học sinh!', 'warning');
      return;
    }
    if (!email.trim()) {
      showToast('Vui lòng nhập Email đăng nhập của học sinh!', 'warning');
      return;
    }
    if (!isEdit && pwMode === 'manual' && password.trim().length < 6) {
      showToast('Mật khẩu học sinh phải có tối thiểu 6 ký tự!', 'warning');
      return;
    }

    if (parentMode === 'create') {
      if (!parentName.trim() || !parentEmail.trim()) {
        showToast('Vui lòng nhập đầy đủ Họ tên và Email Phụ huynh để tạo tài khoản liên kết!', 'warning');
        return;
      }
      if (parentEmail.trim().toLowerCase() === email.trim().toLowerCase()) {
        showToast('Email Phụ huynh và Email Học sinh phải khác nhau!', 'warning');
        return;
      }
      if (parentPwMode === 'manual' && parentPassword.trim().length < 6) {
        showToast('Mật khẩu phụ huynh phải có tối thiểu 6 ký tự!', 'warning');
        return;
      }
    } else if (parentMode === 'existing' && !existingParentId) {
      showToast('Vui lòng chọn tài khoản Phụ huynh đã có để liên kết!', 'warning');
      return;
    }

    const mergedCourses = Array.from(
      new Set([...selectedCourses, ...(customCourse.trim() ? [customCourse.trim()] : [])])
    );

    const payload: StudentFormPayload = {
      id: initialData?.id,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      grade: grade.trim() || 'Lớp 10',
      school: school.trim(),
      targetGoal: targetGoal.trim(),
      enrolledCourses: mergedCourses,
      status,
      tuitionStatus,
      avatar: avatar.trim(),
      password: !isEdit && pwMode === 'manual' ? password.trim() : undefined,
      parentMode,
      parentId: parentMode === 'existing' ? existingParentId : undefined,
      parentName: parentMode === 'none' ? parentName.trim() : undefined,
      parentPhone: parentMode === 'none' ? parentPhone.trim() : undefined,
      newParent:
        parentMode === 'create'
          ? {
              name: parentName.trim(),
              email: parentEmail.trim().toLowerCase(),
              phone: parentPhone.trim(),
              password: parentPwMode === 'manual' ? parentPassword.trim() : undefined,
            }
          : undefined,
    };

    setSubmitting(true);
    try {
      if (onSubmit) {
        await onSubmit(payload, isEdit);
      } else if (onAddStudent) {
        onAddStudent({
          id: initialData?.id || `stu-${Date.now()}`,
          name: payload.name,
          email: payload.email,
          phone: payload.phone,
          avatar: payload.avatar,
          grade: payload.grade,
          school: payload.school,
          targetGoal: payload.targetGoal,
          parentId: payload.parentId || '',
          parentName: payload.newParent?.name || payload.parentName || 'Phụ huynh',
          parentPhone: payload.newParent?.phone || payload.parentPhone || '',
          enrolledCourses: payload.enrolledCourses,
          overallProgress: initialData?.overallProgress || 0,
          status: payload.status,
          tuitionStatus: payload.tuitionStatus,
          password: payload.password,
        });
      }
      onClose();
    } catch (err: any) {
      showToast(err?.message || 'Không thể lưu hồ sơ học sinh.', 'warning');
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
        className="bg-white w-full max-w-2xl rounded-2xl shadow-float overflow-hidden border border-[#E2E8F0] flex flex-col max-h-[92vh] animate-in zoom-in-95"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-[#0F172A] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#DC2626] to-[#EA580C] text-white flex items-center justify-center">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base">
                {isEdit ? 'Cập Nhật Hồ Sơ Học Sinh' : 'Ghi Danh Học Sinh & Cấp Tài Khoản'}
              </h3>
              <p className="text-[11px] text-slate-300">
                Cấp tài khoản đăng nhập /student và liên kết tài khoản Phụ huynh /parent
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
          {/* Avatar + Basic Identity */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <AvatarBadge name={name || 'HS'} avatar={avatar} size="lg" shape="circle" tone="red" />
            <div className="flex-1 space-y-1.5">
              <span className="font-bold text-[#0F172A] block">Ảnh đại diện học sinh</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleUploadAvatar}
              />
              <div className="flex flex-wrap gap-2">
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
              <label className="font-bold text-[#334155] block mb-1.5">Họ và tên học sinh *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="VD: Nguyễn Gia Hưng"
                className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 text-[#0F172A] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626] font-medium"
              />
            </div>

            <div>
              <label className="font-bold text-[#334155] block mb-1.5">Email đăng nhập học sinh *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmailEditedManually(true);
                  setEmail(e.target.value);
                }}
                placeholder="giahung@student.taskeduca.id.vn"
                className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 text-[#0F172A] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626] font-medium"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="font-bold text-[#334155] block mb-1.5">Khối lớp *</label>
              <input
                type="text"
                required
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                placeholder="VD: Lớp 10"
                className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 text-[#0F172A] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626]"
              />
            </div>
            <div>
              <label className="font-bold text-[#334155] block mb-1.5">Trường đang theo học</label>
              <input
                type="text"
                value={school}
                onChange={(e) => setSchool(e.target.value)}
                placeholder="VD: THPT Kim Liên"
                className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 text-[#0F172A] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626]"
              />
            </div>
            <div>
              <label className="font-bold text-[#334155] block mb-1.5">SĐT học sinh (nếu có)</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="09xx xxx xxx"
                className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 text-[#0F172A] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-[#334155] block mb-1.5">Mục tiêu học tập</label>
              <input
                type="text"
                value={targetGoal}
                onChange={(e) => setTargetGoal(e.target.value)}
                placeholder="VD: Đạt 9+ Toán THPT QG / IELTS 7.5"
                className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 text-[#0F172A] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="font-bold text-[#334155] block mb-1.5">Tình trạng học</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                  className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 text-[#0F172A]"
                >
                  <option value="active">Đang học</option>
                  <option value="suspended">Bảo lưu</option>
                  <option value="completed">Hoàn thành</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-[#334155] block mb-1.5">Học phí</label>
                <select
                  value={tuitionStatus}
                  onChange={(e) => setTuitionStatus(e.target.value as any)}
                  className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 text-[#0F172A]"
                >
                  <option value="pending">Chờ đóng</option>
                  <option value="paid">Đã hoàn tất</option>
                  <option value="overdue">Quá hạn</option>
                </select>
              </div>
            </div>
          </div>

          {/* Courses selection */}
          <div className="space-y-2">
            <label className="font-bold text-[#334155] block">Khóa học tham gia</label>
            {courses.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {courses.map((c) => {
                  const active = selectedCourses.includes(c.title);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleCourse(c.title)}
                      className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-all ${
                        active
                          ? 'bg-[#FFF1F2] border-[#DC2626] text-[#DC2626]'
                          : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569] hover:bg-white'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}
                      {c.title}
                    </button>
                  );
                })}
              </div>
            )}
            <input
              type="text"
              value={customCourse}
              onChange={(e) => setCustomCourse(e.target.value)}
              placeholder="Hoặc nhập tên lớp / lộ trình riêng (nếu chưa có trong danh mục)..."
              className="w-full h-9 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 text-[#0F172A] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626]"
            />
          </div>

          {/* Student Password */}
          {!isEdit && (
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
              <span className="font-bold text-[#0F172A] flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[#DC2626]" />
                Mật khẩu tài khoản Học sinh
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPwMode('auto')}
                  className={`p-2 rounded-xl border text-left ${
                    pwMode === 'auto'
                      ? 'border-[#DC2626] bg-[#FFF1F2] text-[#0F172A]'
                      : 'border-[#E2E8F0] bg-white text-[#64748B]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold text-[11px]">
                    <RefreshCw className="w-3 h-3 text-[#DC2626]" />
                    <span>Tự sinh mạnh</span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setPwMode('manual')}
                  className={`p-2 rounded-xl border text-left ${
                    pwMode === 'manual'
                      ? 'border-[#DC2626] bg-[#FFF1F2] text-[#0F172A]'
                      : 'border-[#E2E8F0] bg-white text-[#64748B]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold text-[11px]">
                    <KeyRound className="w-3 h-3 text-[#DC2626]" />
                    <span>Tự nhập tay</span>
                  </div>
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
                    placeholder="Mật khẩu học sinh (>= 6 ký tự)..."
                    className="w-full h-9 bg-white border border-[#E2E8F0] rounded-xl pl-3 pr-9 text-[#0F172A]"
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

          {/* Parent Linkage Section */}
          <div className="p-4 rounded-xl bg-amber-50/50 border border-amber-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#0F172A] flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#EA580C]" />
                Liên kết Tài khoản Phụ huynh (cổng /parent)
              </span>
            </div>

            <div className={`grid ${isEdit ? 'grid-cols-2' : 'grid-cols-3'} gap-2`}>
              {!isEdit && (
                <button
                  type="button"
                  onClick={() => setParentMode('create')}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    parentMode === 'create'
                      ? 'border-[#DC2626] bg-white text-[#0F172A] shadow-sm'
                      : 'border-amber-200/70 bg-white/50 text-[#64748B]'
                  }`}
                >
                  <div className="flex items-center gap-1 font-bold text-[11px]">
                    <UserPlus className="w-3.5 h-3.5 text-[#DC2626]" />
                    <span>Tạo mới đi kèm</span>
                  </div>
                  <span className="text-[10px] text-[#64748B] block mt-0.5">
                    Cấp luôn acc Phụ huynh
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setParentMode('existing')}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  parentMode === 'existing'
                    ? 'border-[#DC2626] bg-white text-[#0F172A] shadow-sm'
                    : 'border-amber-200/70 bg-white/50 text-[#64748B]'
                }`}
              >
                <div className="flex items-center gap-1 font-bold text-[11px]">
                  <Link2 className="w-3.5 h-3.5 text-[#EA580C]" />
                  <span>Gắn phụ huynh có sẵn</span>
                </div>
                <span className="text-[10px] text-[#64748B] block mt-0.5">
                  1 phụ huynh nhiều con
                </span>
              </button>

              <button
                type="button"
                onClick={() => setParentMode('none')}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  parentMode === 'none'
                    ? 'border-[#DC2626] bg-white text-[#0F172A] shadow-sm'
                    : 'border-amber-200/70 bg-white/50 text-[#64748B]'
                }`}
              >
                <div className="flex items-center gap-1 font-bold text-[11px]">
                  <UserCheck className="w-3.5 h-3.5 text-slate-600" />
                  <span>Chỉ lưu liên hệ</span>
                </div>
                <span className="text-[10px] text-[#64748B] block mt-0.5">
                  Chưa cấp acc Phụ huynh
                </span>
              </button>
            </div>

            {parentMode === 'create' && !isEdit && (
              <div className="space-y-2.5 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="font-bold text-[#334155] block mb-1">Tên Phụ huynh *</label>
                    <input
                      type="text"
                      required
                      value={parentName}
                      onChange={(e) => setParentName(e.target.value)}
                      placeholder="VD: Nguyễn Văn Tuấn"
                      className="w-full h-9 bg-white border border-[#E2E8F0] rounded-xl px-3 text-[#0F172A]"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-[#334155] block mb-1">Email Phụ huynh *</label>
                    <input
                      type="email"
                      required
                      value={parentEmail}
                      onChange={(e) => setParentEmail(e.target.value)}
                      placeholder="phuhuynh@taskeduca.id.vn"
                      className="w-full h-9 bg-white border border-[#E2E8F0] rounded-xl px-3 text-[#0F172A]"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-[#334155] block mb-1">SĐT / Zalo Phụ huynh</label>
                    <input
                      type="tel"
                      value={parentPhone}
                      onChange={(e) => setParentPhone(e.target.value)}
                      placeholder="0918 222 333"
                      className="w-full h-9 bg-white border border-[#E2E8F0] rounded-xl px-3 text-[#0F172A]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setParentPwMode('auto')}
                    className={`px-3 py-1.5 rounded-lg border text-[11px] font-semibold ${
                      parentPwMode === 'auto'
                        ? 'border-[#DC2626] bg-[#FFF1F2] text-[#0F172A]'
                        : 'border-[#E2E8F0] bg-white text-[#64748B]'
                    }`}
                  >
                    Tự sinh mật khẩu Phụ huynh
                  </button>
                  <button
                    type="button"
                    onClick={() => setParentPwMode('manual')}
                    className={`px-3 py-1.5 rounded-lg border text-[11px] font-semibold ${
                      parentPwMode === 'manual'
                        ? 'border-[#DC2626] bg-[#FFF1F2] text-[#0F172A]'
                        : 'border-[#E2E8F0] bg-white text-[#64748B]'
                    }`}
                  >
                    Tự nhập mật khẩu Phụ huynh
                  </button>
                </div>

                {parentPwMode === 'manual' && (
                  <div className="relative">
                    <input
                      type={showParentPw ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={parentPassword}
                      onChange={(e) => setParentPassword(e.target.value)}
                      placeholder="Mật khẩu phụ huynh (>= 6 ký tự)..."
                      className="w-full h-9 bg-white border border-[#E2E8F0] rounded-xl pl-3 pr-9 text-[#0F172A]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowParentPw((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B]"
                    >
                      {showParentPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                )}
              </div>
            )}

            {parentMode === 'existing' && (
              <div className="space-y-1.5">
                {parents.length === 0 ? (
                  <p className="text-[11px] text-amber-800 bg-white/80 p-2.5 rounded-xl border border-amber-200">
                    Chưa có tài khoản Phụ huynh nào trong hệ thống. Hãy chọn <strong>Tạo mới đi kèm</strong> hoặc tạo ở tab <strong>Phụ Huynh</strong> trước.
                  </p>
                ) : (
                  <select
                    value={existingParentId}
                    onChange={(e) => setExistingParentId(e.target.value)}
                    className="w-full h-10 bg-white border border-[#E2E8F0] rounded-xl px-3 text-[#0F172A] font-medium"
                  >
                    <option value="">-- Chọn tài khoản Phụ huynh --</option>
                    {parents.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.email}) {p.phone ? `• ${p.phone}` : ''} — {p.childrenIds.length} con
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {parentMode === 'none' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="font-bold text-[#334155] block mb-1">Tên người liên hệ</label>
                  <input
                    type="text"
                    value={parentName}
                    onChange={(e) => setParentName(e.target.value)}
                    placeholder="VD: Nguyễn Văn Tuấn"
                    className="w-full h-9 bg-white border border-[#E2E8F0] rounded-xl px-3 text-[#0F172A]"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#334155] block mb-1">SĐT liên hệ</label>
                  <input
                    type="tel"
                    value={parentPhone}
                    onChange={(e) => setParentPhone(e.target.value)}
                    placeholder="0918 222 333"
                    className="w-full h-9 bg-white border border-[#E2E8F0] rounded-xl px-3 text-[#0F172A]"
                  />
                </div>
              </div>
            )}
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
                  : 'Ghi danh & Cấp tài khoản'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

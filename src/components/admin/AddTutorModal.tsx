'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  GraduationCap,
  KeyRound,
  RefreshCw,
  Eye,
  EyeOff,
  Upload,
  Trash2,
  UserCheck,
  Sparkles,
} from 'lucide-react';
import type { Tutor, TutorType } from '@/types';
import { useToast } from '../shared/ToastNotification';
import { compressAvatarFile } from '@/lib/imageUtils';
import { AvatarBadge } from '../shared/AvatarBadge';

export interface TutorFormPayload {
  id?: string;
  name: string;
  email: string;
  phone: string;
  tutorType: TutorType;
  subject: string;
  department: string;
  hourlyRate: number;
  experienceYears: number;
  degrees: string[];
  achievements: string[];
  badgeTitle: string;
  quote: string;
  avatar: string;
  password?: string;
}

interface AddTutorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: Tutor | null;
  onSubmit?: (payload: TutorFormPayload, isEdit: boolean) => Promise<void> | void;
  onAddTutor?: (newTutor: Tutor & { password?: string }) => void;
}

export function AddTutorModal({
  isOpen,
  onClose,
  initialData,
  onSubmit,
  onAddTutor,
}: AddTutorModalProps) {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isEdit = Boolean(initialData);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [tutorType, setTutorType] = useState<TutorType>('instructor');
  const [subject, setSubject] = useState('Toán học & Luyện thi THPT Quốc Gia');
  const [department, setDepartment] = useState('Tổ Chuyên Môn');
  const [hourlyRate, setHourlyRate] = useState<number>(350000);
  const [experienceYears, setExperienceYears] = useState<number>(2);
  const [degreesText, setDegreesText] = useState('Cử nhân Sư Phạm');
  const [achievementsText, setAchievementsText] = useState('');
  const [badgeTitle, setBadgeTitle] = useState('');
  const [quote, setQuote] = useState('');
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
      setTutorType(initialData.tutorType || 'instructor');
      setSubject(initialData.subject || '');
      setDepartment(initialData.department || 'Đội ngũ Giảng viên');
      setHourlyRate(Number(initialData.hourlyRate ?? 350000));
      setExperienceYears(Number(initialData.experienceYears ?? 1));
      setDegreesText((initialData.degrees || []).join(', '));
      setAchievementsText((initialData.achievements || []).join(', '));
      setBadgeTitle(initialData.badgeTitle || '');
      setQuote(initialData.quote || '');
      setAvatar(initialData.avatar || '');
    } else {
      setName('');
      setEmail('');
      setPhone('');
      setTutorType('instructor');
      setSubject('Toán học & Luyện thi THPT Quốc Gia');
      setDepartment('Đội ngũ Giảng viên');
      setHourlyRate(350000);
      setExperienceYears(2);
      setDegreesText('Cử nhân Sư Phạm');
      setAchievementsText('');
      setBadgeTitle('');
      setQuote('');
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
      showToast('Vui lòng nhập đầy đủ họ tên và email đăng nhập!', 'warning');
      return;
    }
    if (!Number.isFinite(hourlyRate) || hourlyRate < 0) {
      showToast('Đơn giá thù lao không được âm!', 'warning');
      return;
    }
    if (!isEdit && pwMode === 'manual' && password.trim().length < 6) {
      showToast('Mật khẩu phải có tối thiểu 6 ký tự!', 'warning');
      return;
    }

    const degrees = degreesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const achievements = achievementsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload: TutorFormPayload = {
      id: initialData?.id,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      tutorType,
      subject: subject.trim() || 'Giảng dạy chuyên đề',
      department: department.trim() || (tutorType === 'tutor' ? 'Đội ngũ Gia sư 1:1' : 'Đội ngũ Giảng viên'),
      hourlyRate: Number(hourlyRate),
      experienceYears: Math.max(0, Number(experienceYears) || 0),
      degrees,
      achievements,
      badgeTitle: badgeTitle.trim(),
      quote: quote.trim(),
      avatar: avatar.trim(),
      password: !isEdit && pwMode === 'manual' ? password.trim() : undefined,
    };

    setSubmitting(true);
    try {
      if (onSubmit) {
        await onSubmit(payload, isEdit);
      } else if (onAddTutor) {
        onAddTutor({
          id: initialData?.id || `tut-${Date.now()}`,
          name: payload.name,
          email: payload.email,
          phone: payload.phone,
          avatar: payload.avatar,
          subject: payload.subject,
          tutorType: payload.tutorType,
          department: payload.department,
          hourlyRate: payload.hourlyRate,
          completedHoursThisMonth: initialData?.completedHoursThisMonth || 0,
          totalEarningsThisMonth: initialData?.totalEarningsThisMonth || 0,
          rating: initialData?.rating || 5.0,
          activeClassesCount: initialData?.activeClassesCount || 0,
          degrees: payload.degrees,
          experienceYears: payload.experienceYears,
          achievements: payload.achievements,
          badgeTitle: payload.badgeTitle,
          quote: payload.quote,
          status: initialData?.status || 'active',
          password: payload.password,
        });
      }
      onClose();
    } catch (err: any) {
      showToast(err?.message || 'Không thể lưu hồ sơ giảng viên/gia sư.', 'warning');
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
              <GraduationCap className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base">
                {isEdit ? 'Chỉnh Sửa Hồ Sơ Giảng Viên / Gia Sư' : 'Thêm Tài Khoản Giảng Viên / Gia Sư'}
              </h3>
              <p className="text-[11px] text-slate-300">
                Thiết lập chuyên môn, đơn giá thù lao và tài khoản truy cập cổng /tutor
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
          {/* Avatar + TutorType */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="flex items-center gap-3.5 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <AvatarBadge name={name || 'GV'} avatar={avatar} size="lg" shape="rounded" tone="red" />
              <div className="space-y-1.5">
                <span className="font-bold text-[#0F172A] block">Ảnh đại diện</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={handleUploadAvatar}
                />
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] font-semibold text-[#0F172A]"
                  >
                    <Upload className="w-3 h-3 text-[#DC2626]" />
                    <span>{uploading ? 'Đang nén...' : 'Tải ảnh'}</span>
                  </button>
                  {avatar && (
                    <button
                      type="button"
                      onClick={() => setAvatar('')}
                      className="inline-flex items-center gap-1 h-7 px-2 rounded-lg text-rose-600 hover:bg-rose-50 font-semibold"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Xóa</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
              <span className="font-bold text-[#0F172A] block">Phân loại vị trí *</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTutorType('instructor')}
                  className={`p-2 rounded-lg border text-left transition-all ${
                    tutorType === 'instructor'
                      ? 'border-[#DC2626] bg-[#FFF1F2] text-[#0F172A]'
                      : 'border-[#E2E8F0] bg-white text-[#64748B]'
                  }`}
                >
                  <div className="flex items-center gap-1 font-bold text-[11px]">
                    <UserCheck className="w-3.5 h-3.5 text-[#DC2626]" />
                    <span>Giảng viên</span>
                  </div>
                  <span className="text-[10px] text-[#64748B] block">Đứng lớp chính</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTutorType('tutor')}
                  className={`p-2 rounded-lg border text-left transition-all ${
                    tutorType === 'tutor'
                      ? 'border-[#DC2626] bg-[#FFF1F2] text-[#0F172A]'
                      : 'border-[#E2E8F0] bg-white text-[#64748B]'
                  }`}
                >
                  <div className="flex items-center gap-1 font-bold text-[11px]">
                    <Sparkles className="w-3.5 h-3.5 text-[#EA580C]" />
                    <span>Gia sư 1:1</span>
                  </div>
                  <span className="text-[10px] text-[#64748B] block">Kèm cặp chuyên sâu</span>
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-[#334155] block mb-1.5">Họ và tên *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Thầy Đặng Văn Nam"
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
                placeholder="nam.dang@taskeduca.id.vn"
                className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 text-[#0F172A] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626] font-medium"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-[#334155] block mb-1.5">Bộ môn & Khối lớp phụ trách *</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="VD: Toán học Chuyên & THPT Quốc Gia"
                className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 text-[#0F172A] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626] font-medium"
              />
            </div>
            <div>
              <label className="font-bold text-[#334155] block mb-1.5">Số điện thoại / Zalo</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0912 345 678"
                className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 text-[#0F172A] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626] font-medium"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="font-bold text-[#334155] block mb-1.5">Đơn giá thù lao (VNĐ/giờ)</label>
              <input
                type="number"
                min={0}
                step={10000}
                value={hourlyRate}
                onChange={(e) => setHourlyRate(Number(e.target.value))}
                className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 text-[#0F172A] font-mono tabular focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626]"
              />
            </div>
            <div>
              <label className="font-bold text-[#334155] block mb-1.5">Kinh nghiệm (năm)</label>
              <input
                type="number"
                min={0}
                max={60}
                value={experienceYears}
                onChange={(e) => setExperienceYears(Number(e.target.value))}
                className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 text-[#0F172A] font-mono tabular focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626]"
              />
            </div>
            <div>
              <label className="font-bold text-[#334155] block mb-1.5">Tổ bộ môn</label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Tổ Toán Học"
                className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 text-[#0F172A] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-[#334155] block mb-1.5">
                Bằng cấp & Chứng chỉ (cách nhau dấu phẩy)
              </label>
              <input
                type="text"
                value={degreesText}
                onChange={(e) => setDegreesText(e.target.value)}
                placeholder="VD: Thạc sĩ Toán, IELTS 8.0"
                className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 text-[#0F172A] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626]"
              />
            </div>
            <div>
              <label className="font-bold text-[#334155] block mb-1.5">Danh hiệu nổi bật</label>
              <input
                type="text"
                value={badgeTitle}
                onChange={(e) => setBadgeTitle(e.target.value)}
                placeholder="VD: Thủ khoa ĐH Sư Phạm Hà Nội"
                className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 text-[#0F172A] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-[#334155] block mb-1.5">
                Thành tích nổi bật (cách nhau dấu phẩy)
              </label>
              <input
                type="text"
                value={achievementsText}
                onChange={(e) => setAchievementsText(e.target.value)}
                placeholder="VD: 500+ học viên đỗ Chuyên, Tác giả tài liệu..."
                className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 text-[#0F172A] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626]"
              />
            </div>
            <div>
              <label className="font-bold text-[#334155] block mb-1.5">Châm ngôn giảng dạy</label>
              <input
                type="text"
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
                placeholder="Đồng hành cùng học viên bứt phá..."
                className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 text-[#0F172A] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626]"
              />
            </div>
          </div>

          {!isEdit && (
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
              <span className="font-bold text-[#0F172A] flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[#DC2626]" />
                Cấp mật khẩu tài khoản Giảng viên / Gia sư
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
                  ? 'Lưu cập nhật hồ sơ'
                  : 'Tạo tài khoản giảng viên'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

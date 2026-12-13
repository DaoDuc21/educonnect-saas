'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Users,
  KeyRound,
  RefreshCw,
  Eye,
  EyeOff,
  Upload,
  Trash2,
  Search,
  Check,
} from 'lucide-react';
import type { ParentAccount, Student } from '@/types';
import { useToast } from '../shared/ToastNotification';
import { compressAvatarFile } from '@/lib/imageUtils';
import { AvatarBadge } from '../shared/AvatarBadge';

export interface ParentFormPayload {
  id?: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  notes: string;
  avatar: string;
  childrenIds: string[];
  password?: string;
}

interface AddParentModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: ParentAccount | null;
  students: Student[];
  onSubmit: (payload: ParentFormPayload, isEdit: boolean) => Promise<void> | void;
}

export function AddParentModal({
  isOpen,
  onClose,
  initialData,
  students,
  onSubmit,
}: AddParentModalProps) {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isEdit = Boolean(initialData);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [avatar, setAvatar] = useState('');
  const [selectedChildrenIds, setSelectedChildrenIds] = useState<string[]>([]);
  const [studentSearch, setStudentSearch] = useState('');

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
      setAddress(initialData.address || '');
      setNotes(initialData.notes || '');
      setAvatar(initialData.avatar || '');
      setSelectedChildrenIds(initialData.childrenIds || []);
    } else {
      setName('');
      setEmail('');
      setPhone('');
      setAddress('');
      setNotes('');
      setAvatar('');
      setSelectedChildrenIds([]);
      setPwMode('auto');
      setPassword('');
      setShowPw(false);
    }
    setStudentSearch('');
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

  const filteredStudents = students.filter((s) => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.grade.toLowerCase().includes(q) ||
      (s.email || '').toLowerCase().includes(q)
    );
  });

  const toggleChild = (studentId: string) => {
    setSelectedChildrenIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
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
    if (!name.trim() || !email.trim()) {
      showToast('Vui lòng nhập đầy đủ Họ tên và Email Phụ huynh!', 'warning');
      return;
    }
    if (!isEdit && pwMode === 'manual' && password.trim().length < 6) {
      showToast('Mật khẩu phải có tối thiểu 6 ký tự!', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(
        {
          id: initialData?.id,
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          address: address.trim(),
          notes: notes.trim(),
          avatar: avatar.trim(),
          childrenIds: selectedChildrenIds,
          password: !isEdit && pwMode === 'manual' ? password.trim() : undefined,
        },
        isEdit
      );
      onClose();
    } catch (err: any) {
      showToast(err?.message || 'Không thể lưu tài khoản phụ huynh.', 'warning');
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
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base">
                {isEdit ? 'Cập Nhật Tài Khoản Phụ Huynh' : 'Thêm Tài Khoản Phụ Huynh Mới'}
              </h3>
              <p className="text-[11px] text-slate-300">
                Cấp tài khoản cổng /parent và liên kết 1 hoặc nhiều học sinh (con)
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
          <div className="flex items-center gap-4 p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <AvatarBadge name={name || 'PH'} avatar={avatar} size="lg" shape="circle" tone="amber" />
            <div className="flex-1 space-y-1.5">
              <span className="font-bold text-[#0F172A] block">Ảnh đại diện phụ huynh</span>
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
              <label className="font-bold text-[#334155] block mb-1.5">Họ và tên Phụ huynh *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Chị Hoàng Thảo My"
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
                placeholder="phuhuynh@taskeduca.id.vn"
                className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 text-[#0F172A] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626] font-medium"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-[#334155] block mb-1.5">Số điện thoại / Zalo</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0918 889 900"
                className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 text-[#0F172A]"
              />
            </div>
            <div>
              <label className="font-bold text-[#334155] block mb-1.5">Địa chỉ gia đình</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="VD: Cầu Giấy, Hà Nội"
                className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 text-[#0F172A]"
              />
            </div>
          </div>

          <div>
            <label className="font-bold text-[#334155] block mb-1.5">Ghi chú chăm sóc phụ huynh</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="VD: Phụ huynh ưu tiên nhận báo cáo cuối tuần qua Zalo"
              className="w-full h-9 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 text-[#0F172A]"
            />
          </div>

          {/* Link Children */}
          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-[#0F172A]">
                Học sinh (con) liên kết ({selectedChildrenIds.length})
              </span>
              <div className="relative w-48">
                <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Tìm học sinh..."
                  className="w-full h-8 pl-8 pr-2.5 bg-white border border-[#E2E8F0] rounded-lg text-[11px]"
                />
              </div>
            </div>

            {students.length === 0 ? (
              <p className="text-[11px] text-[#64748B] py-2">
                Chưa có học sinh nào trong hệ thống. Bạn có thể tạo tài khoản Phụ huynh trước rồi liên kết con sau.
              </p>
            ) : (
              <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                {filteredStudents.map((stu) => {
                  const checked = selectedChildrenIds.includes(stu.id);
                  const linkedToOther = Boolean(stu.parentId && stu.parentId !== initialData?.id);
                  return (
                    <button
                      key={stu.id}
                      type="button"
                      onClick={() => toggleChild(stu.id)}
                      className={`w-full flex items-center justify-between gap-2 p-2 rounded-xl border text-left transition-all ${
                        checked
                          ? 'bg-[#FFF1F2] border-[#DC2626] text-[#0F172A]'
                          : 'bg-white border-[#E2E8F0] text-[#334155] hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <AvatarBadge name={stu.name} avatar={stu.avatar} size="xs" />
                        <div className="min-w-0">
                          <span className="font-bold text-[11px] block truncate">{stu.name}</span>
                          <span className="text-[10px] text-[#64748B] block truncate">
                            {stu.grade}
                            {linkedToOther && !checked
                              ? ` • Đang gắn: ${stu.parentName}`
                              : ''}
                          </span>
                        </div>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                          checked
                            ? 'bg-[#DC2626] border-[#DC2626] text-white'
                            : 'bg-white border-[#CBD5E1]'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {!isEdit && (
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
              <span className="font-bold text-[#0F172A] flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[#DC2626]" />
                Cấp mật khẩu tài khoản Phụ huynh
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
                    placeholder="Mật khẩu phụ huynh (>= 6 ký tự)..."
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

          <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="h-9 px-4 rounded-xl text-[#475569] font-semibold hover:bg-[#F1F5F9]"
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
                  : 'Tạo tài khoản phụ huynh'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

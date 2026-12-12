'use client';

import React, { useState } from 'react';
import { UserCog, Lock, Phone, Image as ImageIcon, ShieldCheck, Save, KeyRound } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiClient } from '@/lib/apiClient';
import { useToast } from '@/components/shared/ToastNotification';
import { sanitizeExternalUrl } from '@/lib/utils';

export function UserProfileSettings() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [quote, setQuote] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  if (!user) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Họ và tên không được để trống.', 'warning');
      return;
    }
    if (avatar.trim() && !sanitizeExternalUrl(avatar)) {
      showToast('URL ảnh đại diện phải bắt đầu bằng https:// hoặc http://.', 'warning');
      return;
    }

    setSavingProfile(true);
    try {
      await apiClient.patch(`/api/users/${encodeURIComponent(user.id)}`, {
        name: name.trim(),
        phone: phone.trim(),
        avatar: avatar.trim() || undefined,
        quote: user.role === 'tutor' && quote.trim() ? quote.trim() : undefined,
      });
      await refreshUser();
      showToast('Đã cập nhật thông tin hồ sơ thành công!', 'success');
    } catch (err: any) {
      showToast(err.message || 'Không thể cập nhật hồ sơ.', 'warning');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      showToast('Mật khẩu mới phải có tối thiểu 6 ký tự.', 'warning');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('Xác nhận mật khẩu mới không khớp.', 'warning');
      return;
    }

    setSavingPassword(true);
    try {
      await apiClient.post('/api/auth/change-password', {
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Đổi mật khẩu thành công! Các phiên cũ đã được thu hồi.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Đổi mật khẩu thất bại.', 'warning');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={sanitizeExternalUrl(avatar) || user.avatar}
            alt={user.name}
            className="w-16 h-16 rounded-2xl object-cover border-2 border-slate-200 shadow-sm"
          />
          <div>
            <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
              <UserCog className="w-5 h-5 text-slate-700" />
              <span>Hồ Sơ Cá Nhân & Bảo Mật</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {user.email} • <strong className="text-slate-700">{user.title}</strong>
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold self-start sm:self-auto">
          <ShieldCheck className="w-4 h-4" />
          Tài khoản đang hoạt động
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Profile Form */}
        <form
          onSubmit={handleSaveProfile}
          className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-soft space-y-4 text-xs"
        >
          <h3 className="font-bold text-base text-slate-900 pb-3 border-b border-slate-100">
            Thông Tin Liên Hệ
          </h3>

          <div>
            <label className="font-bold text-slate-700 block mb-1.5">Họ và tên *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-[#F5F3EF] border border-slate-200 rounded-2xl px-4 py-2.5 font-semibold text-slate-900"
            />
          </div>

          <div>
            <label className="font-bold text-slate-700 block mb-1.5 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-slate-400" />
              <span>Số điện thoại</span>
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="09xx xxx xxx"
              className="w-full bg-[#F5F3EF] border border-slate-200 rounded-2xl px-4 py-2.5 font-semibold text-slate-900"
            />
          </div>

          <div>
            <label className="font-bold text-slate-700 block mb-1.5 flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-slate-400" />
              <span>Ảnh đại diện (URL https://)</span>
            </label>
            <input
              type="url"
              value={avatar}
              onChange={(e) => setAvatar(e.target.value)}
              placeholder="https://images.unsplash.com/..."
              className="w-full bg-[#F5F3EF] border border-slate-200 rounded-2xl px-4 py-2.5 font-medium text-slate-900"
            />
          </div>

          {user.role === 'tutor' && (
            <div>
              <label className="font-bold text-slate-700 block mb-1.5">Triết lý giảng dạy</label>
              <textarea
                rows={2}
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
                placeholder="Chia sẻ châm ngôn giảng dạy của bạn..."
                className="w-full bg-[#F5F3EF] border border-slate-200 rounded-2xl px-4 py-2.5 font-medium text-slate-900"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={savingProfile}
            className="w-full py-3 rounded-full bg-slate-900 hover:bg-black disabled:opacity-60 text-white font-bold flex items-center justify-center gap-2 transition-all"
          >
            <Save className="w-4 h-4" />
            <span>{savingProfile ? 'Đang lưu...' : 'Lưu Thông Tin Hồ Sơ'}</span>
          </button>
        </form>

        {/* Change Password Form */}
        <form
          onSubmit={handleChangePassword}
          className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-soft space-y-4 text-xs"
        >
          <h3 className="font-bold text-base text-slate-900 pb-3 border-b border-slate-100 flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-amber-600" />
            <span>Đổi Mật Khẩu Đăng Nhập</span>
          </h3>

          <div>
            <label className="font-bold text-slate-700 block mb-1.5">Mật khẩu hiện tại *</label>
            <div className="relative">
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full bg-[#F5F3EF] border border-slate-200 rounded-2xl pl-9 pr-4 py-2.5 font-semibold text-slate-900"
              />
              <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div>
            <label className="font-bold text-slate-700 block mb-1.5">Mật khẩu mới (tối thiểu 6 ký tự) *</label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full bg-[#F5F3EF] border border-slate-200 rounded-2xl px-4 py-2.5 font-semibold text-slate-900"
            />
          </div>

          <div>
            <label className="font-bold text-slate-700 block mb-1.5">Xác nhận mật khẩu mới *</label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full bg-[#F5F3EF] border border-slate-200 rounded-2xl px-4 py-2.5 font-semibold text-slate-900"
            />
          </div>

          <button
            type="submit"
            disabled={savingPassword}
            className="w-full py-3 rounded-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold flex items-center justify-center gap-2 transition-all"
          >
            <Lock className="w-4 h-4" />
            <span>{savingPassword ? 'Đang cập nhật...' : 'Cập Nhật Mật Khẩu Mới'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

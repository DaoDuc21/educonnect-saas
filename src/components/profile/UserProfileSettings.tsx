'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  UserCog,
  Lock,
  Phone,
  Image as ImageIcon,
  ShieldCheck,
  Save,
  KeyRound,
  Upload,
  Trash2,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiClient } from '@/lib/apiClient';
import { useToast } from '@/components/shared/ToastNotification';
import { sanitizeAvatarUrl } from '@/lib/utils';

const MAX_SOURCE_IMAGE_BYTES = 5 * 1024 * 1024;
const AVATAR_OUTPUT_SIZE = 256;
const MAX_DATA_URL_CHARS = 220_000;

async function compressAvatarFile(file: File): Promise<string> {
  if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
    throw new Error('Chỉ hỗ trợ ảnh định dạng PNG, JPG hoặc WEBP.');
  }
  if (file.size > MAX_SOURCE_IMAGE_BYTES) {
    throw new Error('Kích thước tệp ảnh tối đa 5 MB.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Không thể đọc tệp ảnh đã chọn.'));
      el.src = objectUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = AVATAR_OUTPUT_SIZE;
    canvas.height = AVATAR_OUTPUT_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.');
    }

    const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const sx = Math.max(0, Math.floor(((img.naturalWidth || img.width) - side) / 2));
    const sy = Math.max(0, Math.floor(((img.naturalHeight || img.height) - side) / 2));

    ctx.drawImage(img, sx, sy, side, side, 0, 0, AVATAR_OUTPUT_SIZE, AVATAR_OUTPUT_SIZE);

    let dataUrl = canvas.toDataURL('image/webp', 0.85);
    if (!dataUrl.startsWith('data:image/webp')) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    }
    if (dataUrl.length > MAX_DATA_URL_CHARS) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    }
    if (dataUrl.length > MAX_DATA_URL_CHARS) {
      throw new Error('Ảnh sau khi nén vẫn vượt quá kích thước cho phép.');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function UserProfileSettings() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [quote, setQuote] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setPhone(user.phone || '');
      setAvatar(user.avatar || '');
    }
  }, [user]);

  if (!user) return null;

  const previewAvatar = sanitizeAvatarUrl(avatar);
  const isUploadedDataUrl = avatar.trim().toLowerCase().startsWith('data:image/');
  const initialLetter = (name || user.name || 'E').trim().charAt(0).toUpperCase() || 'E';

  const handleSelectImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingImage(true);
    try {
      const compressed = await compressAvatarFile(file);
      setAvatar(compressed);
      showToast('Đã nạp ảnh đại diện. Bấm "Lưu Thông Tin Hồ Sơ" để cập nhật.', 'info');
    } catch (err: any) {
      showToast(err?.message || 'Không thể xử lý ảnh vừa chọn.', 'warning');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Họ và tên không được để trống.', 'warning');
      return;
    }
    if (avatar.trim() && !sanitizeAvatarUrl(avatar)) {
      showToast('Ảnh đại diện phải là tệp tải lên hợp lệ hoặc URL https://.', 'warning');
      return;
    }

    setSavingProfile(true);
    try {
      await apiClient.patch(`/api/users/${encodeURIComponent(user.id)}`, {
        name: name.trim(),
        phone: phone.trim(),
        avatar: avatar.trim(),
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
      <div className="bg-white rounded-2xl p-6 sm:p-7 border border-[#E2E8F0] shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {previewAvatar ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={previewAvatar}
              alt={user.name}
              className="w-16 h-16 rounded-2xl object-cover border border-[#E2E8F0] shadow-sm shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-[#FFF1F2] text-[#DC2626] border border-[#FECDD3] flex items-center justify-center font-bold text-xl shrink-0">
              {initialLetter}
            </div>
          )}
          <div>
            <h2 className="text-xl font-extrabold text-[#0F172A] flex items-center gap-2">
              <UserCog className="w-5 h-5 text-[#DC2626]" />
              <span>Hồ Sơ Cá Nhân &amp; Bảo Mật</span>
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              {user.email} • <strong className="text-[#0F172A]">{user.title}</strong>
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold self-start sm:self-auto">
          <ShieldCheck className="w-4 h-4" />
          Tài khoản đang hoạt động
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Profile Form */}
        <form
          onSubmit={handleSaveProfile}
          className="bg-white rounded-2xl p-6 border border-[#E2E8F0] shadow-soft space-y-4 text-xs"
        >
          <h3 className="font-bold text-base text-[#0F172A] pb-3 border-b border-[#E2E8F0]">
            Thông Tin Liên Hệ &amp; Ảnh Đại Diện
          </h3>

          <div>
            <label className="font-semibold text-[#0F172A] block mb-1.5">Họ và tên *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-4 py-2.5 font-semibold text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626]"
            />
          </div>

          <div>
            <label className="font-semibold text-[#0F172A] block mb-1.5 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-[#64748B]" />
              <span>Số điện thoại</span>
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="09xx xxx xxx"
              className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-4 py-2.5 font-semibold text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626]"
            />
          </div>

          <div className="space-y-2.5">
            <label className="font-semibold text-[#0F172A] block flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-[#64748B]" />
              <span>Ảnh đại diện</span>
            </label>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleSelectImage}
              className="hidden"
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={uploadingImage}
                onClick={() => fileInputRef.current?.click()}
                className="px-3.5 py-2 rounded-xl bg-[#FFF1F2] hover:bg-[#FFE4E6] text-[#DC2626] border border-[#FECDD3] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingImage ? 'Đang nén ảnh...' : 'Tải ảnh từ thiết bị'}</span>
              </button>

              {avatar.trim() !== '' && (
                <button
                  type="button"
                  onClick={() => setAvatar('')}
                  className="px-3 py-2 rounded-xl bg-white hover:bg-[#F8FAFC] text-[#64748B] hover:text-[#DC2626] border border-[#E2E8F0] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Xóa ảnh</span>
                </button>
              )}

              <span className="text-[11px] text-[#64748B]">PNG, JPG, WEBP · Tự nén gọn 256×256</span>
            </div>

            {isUploadedDataUrl ? (
              <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-medium">
                Đã chọn ảnh tải lên từ thiết bị — bấm <strong>Lưu Thông Tin Hồ Sơ</strong> để lưu vào hệ thống.
              </div>
            ) : (
              <input
                type="url"
                value={avatar}
                onChange={(e) => setAvatar(e.target.value)}
                placeholder="Hoặc dán đường dẫn ảnh https://..."
                className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-4 py-2.5 font-medium text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626]"
              />
            )}
          </div>

          {user.role === 'tutor' && (
            <div>
              <label className="font-semibold text-[#0F172A] block mb-1.5">Triết lý giảng dạy</label>
              <textarea
                rows={2}
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
                placeholder="Chia sẻ châm ngôn giảng dạy của bạn..."
                className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-4 py-2.5 font-medium text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626]"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={savingProfile}
            className="w-full py-3 rounded-xl bg-[#0F172A] hover:bg-slate-800 disabled:opacity-60 text-white font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{savingProfile ? 'Đang lưu...' : 'Lưu Thông Tin Hồ Sơ'}</span>
          </button>
        </form>

        {/* Change Password Form */}
        <form
          onSubmit={handleChangePassword}
          className="bg-white rounded-2xl p-6 border border-[#E2E8F0] shadow-soft space-y-4 text-xs"
        >
          <h3 className="font-bold text-base text-[#0F172A] pb-3 border-b border-[#E2E8F0] flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#EA580C]" />
            <span>Đổi Mật Khẩu Đăng Nhập</span>
          </h3>

          <div>
            <label className="font-semibold text-[#0F172A] block mb-1.5">Mật khẩu hiện tại *</label>
            <div className="relative">
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl pl-9 pr-4 py-2.5 font-semibold text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626]"
              />
              <Lock className="w-3.5 h-3.5 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div>
            <label className="font-semibold text-[#0F172A] block mb-1.5">
              Mật khẩu mới (tối thiểu 6 ký tự) *
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-4 py-2.5 font-semibold text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626]"
            />
          </div>

          <div>
            <label className="font-semibold text-[#0F172A] block mb-1.5">
              Xác nhận mật khẩu mới *
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-4 py-2.5 font-semibold text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626]"
            />
          </div>

          <button
            type="submit"
            disabled={savingPassword}
            className="w-full py-3 rounded-xl btn-accent disabled:opacity-60 text-white font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Lock className="w-4 h-4" />
            <span>{savingPassword ? 'Đang cập nhật...' : 'Cập Nhật Mật Khẩu Mới'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

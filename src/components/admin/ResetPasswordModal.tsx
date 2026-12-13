'use client';

import React, { useEffect, useState } from 'react';
import { X, KeyRound, Eye, EyeOff, RefreshCw, ShieldAlert } from 'lucide-react';
import { apiClient } from '@/lib/apiClient';
import { useToast } from '../shared/ToastNotification';

export interface ResetPasswordTarget {
  id: string;
  name: string;
  email: string;
  roleLabel: string;
  portalPath: string;
}

interface ResetPasswordModalProps {
  isOpen: boolean;
  target: ResetPasswordTarget | null;
  onClose: () => void;
  onResetSuccess: (payload: {
    target: ResetPasswordTarget;
    generatedPassword: string;
  }) => void;
}

export function ResetPasswordModal({
  isOpen,
  target,
  onClose,
  onResetSuccess,
}: ResetPasswordModalProps) {
  const { showToast } = useToast();
  const [mode, setMode] = useState<'auto' | 'manual'>('auto');
  const [newPassword, setNewPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setMode('auto');
    setNewPassword('');
    setShowPw(false);
    setSubmitting(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !target) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'manual' && newPassword.trim().length < 6) {
      showToast('Mật khẩu mới phải có tối thiểu 6 ký tự!', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiClient.post<{
        success: boolean;
        generatedPassword: string;
      }>(`/api/users/${encodeURIComponent(target.id)}/reset-password`, {
        autoGenerate: mode === 'auto',
        newPassword: mode === 'manual' ? newPassword.trim() : undefined,
      });

      onClose();
      onResetSuccess({
        target,
        generatedPassword: res.generatedPassword,
      });
    } catch (err: any) {
      showToast(err?.message || 'Không thể đặt lại mật khẩu.', 'warning');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center p-4 bg-[#0F172A]/50 backdrop-blur-sm animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-md rounded-2xl shadow-float border border-[#E2E8F0] overflow-hidden animate-in zoom-in-95"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-[#0F172A] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#DC2626] to-[#EA580C] text-white flex items-center justify-center">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm">Đặt Lại Mật Khẩu Tài Khoản</h3>
              <p className="text-[11px] text-slate-300 truncate max-w-[260px]">
                {target.name} • {target.email}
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          <div className="p-3 rounded-xl bg-[#FFF1F2] border border-[#FECDD3] text-[#9F1239] flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
            <p className="text-[11px] leading-relaxed">
              Thao tác này sẽ <strong>đăng xuất ngay lập tức</strong> tất cả phiên đăng nhập hiện có của tài khoản <strong>{target.name}</strong> trên mọi thiết bị.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setMode('auto')}
              className={`p-3 rounded-xl border text-left transition-all ${
                mode === 'auto'
                  ? 'border-[#DC2626] bg-[#FFF1F2] text-[#0F172A] ring-1 ring-[#DC2626]/30'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:bg-white'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold">
                <RefreshCw className="w-3.5 h-3.5 text-[#DC2626]" />
                <span>Tự sinh mạnh</span>
              </div>
              <p className="text-[10px] text-[#64748B] mt-1">
                Khuyên dùng • 10 ký tự ngẫu nhiên an toàn
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMode('manual')}
              className={`p-3 rounded-xl border text-left transition-all ${
                mode === 'manual'
                  ? 'border-[#DC2626] bg-[#FFF1F2] text-[#0F172A] ring-1 ring-[#DC2626]/30'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:bg-white'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold">
                <KeyRound className="w-3.5 h-3.5 text-[#DC2626]" />
                <span>Tự nhập tay</span>
              </div>
              <p className="text-[10px] text-[#64748B] mt-1">
                Tối thiểu 6 ký tự theo yêu cầu riêng
              </p>
            </button>
          </div>

          {mode === 'manual' && (
            <div>
              <label className="font-bold text-[#334155] block mb-1.5">Mật khẩu mới *</label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Nhập ít nhất 6 ký tự..."
                  className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl pl-3.5 pr-10 text-[#0F172A] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626] font-medium"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] p-1"
                  aria-label="Hiện/ẩn mật khẩu"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[#E2E8F0]">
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
              {submitting ? 'Đang cập nhật...' : 'Xác nhận đặt lại'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

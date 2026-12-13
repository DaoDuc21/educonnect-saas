'use client';

import React, { useEffect, useState } from 'react';
import { X, KeyRound, Copy, Check, Eye, EyeOff, ShieldAlert, ExternalLink } from 'lucide-react';
import { useToast } from '../shared/ToastNotification';

export interface HandoverAccountItem {
  roleLabel: string;
  name: string;
  email: string;
  password: string;
  portalPath: string;
  note?: string;
}

interface CredentialsHandoverModalProps {
  isOpen: boolean;
  mode: 'create' | 'reset';
  accounts: HandoverAccountItem[];
  onClose: () => void;
}

export function CredentialsHandoverModal({
  isOpen,
  mode,
  accounts,
  onClose,
}: CredentialsHandoverModalProps) {
  const { showToast } = useToast();
  const [revealed, setRevealed] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setRevealed(true);
    setCopiedKey(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || accounts.length === 0) return null;

  const loginOrigin =
    typeof window !== 'undefined' ? `${window.location.origin}/login` : 'https://punedu.taskeduca.id.vn/login';

  const copyText = async (value: string, key: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      showToast(`Đã sao chép ${label}!`, 'success');
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2200);
    } catch {
      showToast('Trình duyệt không cho phép sao chép tự động, hãy bôi đen sao chép thủ công.', 'warning');
    }
  };

  const buildFullHandoverText = () => {
    const blocks = accounts.map(
      (acc, i) =>
        `${accounts.length > 1 ? `[${i + 1}] ` : ''}${acc.roleLabel}: ${acc.name}\n` +
        `• Email đăng nhập: ${acc.email}\n` +
        `• Mật khẩu: ${acc.password}\n` +
        `• Cổng truy cập: ${loginOrigin} (tự điều hướng tới ${acc.portalPath})` +
        (acc.note ? `\n• Ghi chú: ${acc.note}` : '')
    );
    return (
      `THÔNG TIN TÀI KHOẢN EDUCONNECT\n` +
      `==============================\n` +
      blocks.join('\n\n') +
      `\n\nVui lòng đổi mật khẩu tại mục "Hồ sơ cá nhân" sau khi đăng nhập lần đầu.`
    );
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#0F172A]/60 backdrop-blur-sm animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-xl rounded-2xl shadow-float border border-[#E2E8F0] overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#0F172A] via-[#1E293B] to-[#0F172A] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#DC2626] to-[#EA580C] text-white flex items-center justify-center shadow-sm">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base">
                {mode === 'reset'
                  ? 'Đặt Lại Mật Khẩu Thành Công'
                  : 'Bàn Giao Thông Tin Tài Khoản Mới'}
              </h3>
              <p className="text-[11px] text-slate-300">
                Sao chép ngay thông tin đăng nhập để gửi cho người dùng
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 overflow-y-auto text-xs">
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-bold">Mật khẩu chỉ hiển thị một lần duy nhất</p>
              <p className="text-[11px] text-amber-800 leading-relaxed">
                Vì lý do bảo mật, hệ thống chỉ lưu mã băm một chiều (<code className="font-mono">scrypt</code>). Nếu đóng hộp thoại mà quên mật khẩu, bạn có thể bấm nút <strong>Đặt lại mật khẩu</strong> bất kỳ lúc nào.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Danh sách tài khoản vừa {mode === 'reset' ? 'cập nhật' : 'khởi tạo'} ({accounts.length})
            </span>
            <button
              type="button"
              onClick={() => setRevealed((v) => !v)}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#475569] hover:text-[#0F172A] px-2.5 py-1 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]"
            >
              {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{revealed ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}</span>
            </button>
          </div>

          <div className="space-y-3">
            {accounts.map((acc, idx) => (
              <div
                key={`${acc.email}-${idx}`}
                className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="inline-block px-2 py-0.5 rounded-md bg-[#FFF1F2] text-[#DC2626] border border-[#FECDD3] text-[10px] font-bold uppercase tracking-wider mb-1">
                      {acc.roleLabel}
                    </span>
                    <h4 className="font-bold text-sm text-[#0F172A]">{acc.name}</h4>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#64748B] bg-white px-2.5 py-1 rounded-lg border border-[#E2E8F0]">
                    <ExternalLink className="w-3 h-3" />
                    {acc.portalPath}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="bg-white rounded-xl border border-[#E2E8F0] px-3 py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold text-[#64748B] uppercase block">
                        Email đăng nhập
                      </span>
                      <span className="font-mono text-xs font-semibold text-[#0F172A] truncate block">
                        {acc.email}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(acc.email, `email-${idx}`, 'Email')}
                      className="p-1.5 rounded-lg hover:bg-[#F1F5F9] text-[#475569] shrink-0"
                      title="Sao chép Email"
                    >
                      {copiedKey === `email-${idx}` ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <div className="bg-white rounded-xl border border-[#E2E8F0] px-3 py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold text-[#64748B] uppercase block">
                        Mật khẩu
                      </span>
                      <span className="font-mono text-xs font-bold text-[#DC2626] tracking-wide block">
                        {revealed ? acc.password : '••••••••••••'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(acc.password, `pw-${idx}`, 'Mật khẩu')}
                      className="p-1.5 rounded-lg hover:bg-[#F1F5F9] text-[#475569] shrink-0"
                      title="Sao chép Mật khẩu"
                    >
                      {copiedKey === `pw-${idx}` ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {acc.note && (
                  <p className="text-[11px] text-[#64748B]">{acc.note}</p>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => copyText(buildFullHandoverText(), 'all', 'mẫu bàn giao đầy đủ')}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] transition-colors"
          >
            {copiedKey === 'all' ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[#DC2626]" />
            )}
            <span>Sao chép mẫu bàn giao (Zalo / Email)</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="h-9 px-5 rounded-xl btn-accent text-xs font-semibold"
          >
            Đã lưu, đóng cửa sổ
          </button>
        </div>
      </div>
    </div>
  );
}

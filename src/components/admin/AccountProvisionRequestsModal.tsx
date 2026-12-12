'use client';

import React, { useState } from 'react';
import { AdmissionsLead } from '@/types';
import {
  ShieldCheck,
  X,
  Check,
  UserCheck,
  Mail,
  Phone,
  BookOpen,
  Sparkles,
  Key,
  Clock,
  Copy,
  XCircle,
} from 'lucide-react';

interface AccountProvisionRequestsModalProps {
  isOpen: boolean;
  onClose: () => void;
  pendingLeads: AdmissionsLead[];
  onApproveProvision: (lead: AdmissionsLead) => Promise<string | void> | string | void;
  onRejectProvision?: (lead: AdmissionsLead, reason: string) => Promise<void> | void;
}

export const AccountProvisionRequestsModal: React.FC<AccountProvisionRequestsModalProps> = ({
  isOpen,
  onClose,
  pendingLeads,
  onApproveProvision,
  onRejectProvision,
}) => {
  const [provisionResult, setProvisionResult] = useState<{
    name: string;
    email: string;
    password?: string;
  } | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleApprove = async (lead: AdmissionsLead) => {
    const generatedPassword = await onApproveProvision(lead);
    setProvisionResult({
      name: lead.studentName,
      email: lead.studentEmail,
      password: typeof generatedPassword === 'string' && generatedPassword ? generatedPassword : undefined,
    });
    setCopied(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-7 shadow-2xl border border-slate-100 max-h-[90vh] flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <span className="p-2.5 bg-amber-100 text-amber-700 rounded-2xl">
              <ShieldCheck className="w-6 h-6" />
            </span>
            <div>
              <h3 className="font-bold text-slate-900 text-lg sm:text-xl">
                Yêu Cầu Cấp Tài Khoản Học Sinh Tuyển Sinh
              </h3>
              <p className="text-xs text-slate-500">
                Hàng đợi phê duyệt từ Phòng Tuyển Sinh • Tạo tài khoản chính thức với mật khẩu ngẫu nhiên an toàn
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* One-time Password Result Alert */}
        {provisionResult && (
          <div className="mt-4 p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-xs space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold">
                <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  Đã duyệt & kích hoạt tài khoản cho &ldquo;{provisionResult.name}&rdquo; ({provisionResult.email})!
                </span>
              </div>
              <button
                type="button"
                onClick={() => setProvisionResult(null)}
                className="text-emerald-700 hover:text-emerald-950 font-bold"
              >
                ✕
              </button>
            </div>
            {provisionResult.password && (
              <div className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-lg border border-emerald-200">
                <span>
                  Mật khẩu tạm thời (chỉ hiển thị 1 lần):{' '}
                  <code className="font-mono font-bold text-slate-900">{provisionResult.password}</code>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(provisionResult.password || '');
                    setCopied(true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white font-bold hover:bg-emerald-700"
                >
                  <Copy className="w-3 h-3" />
                  <span>{copied ? 'Đã chép' : 'Sao chép'}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Content list */}
        <div className="flex-1 overflow-y-auto py-4 space-y-3.5 pr-1">
          {pendingLeads.map((lead) => (
            <div
              key={lead.id}
              className="p-4 rounded-2xl border border-amber-200/80 bg-amber-50/20 hover:border-amber-300 transition-all space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 text-base">{lead.studentName}</span>
                    <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md text-xs font-semibold">
                      {lead.grade}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
                      <Clock className="w-3 h-3 text-amber-600" />
                      Chờ duyệt
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Người gửi yêu cầu: <strong className="text-slate-700">{lead.consultantName}</strong> ({lead.requestedAt || lead.createdAt})
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {onRejectProvision && (
                    <button
                      type="button"
                      onClick={() => {
                        setRejectingId(rejectingId === lead.id ? null : lead.id);
                        setRejectReason('');
                      }}
                      className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold rounded-xl text-xs flex items-center gap-1 transition-all"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Từ chối</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleApprove(lead)}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-xs flex items-center gap-1.5 shadow-md shadow-emerald-600/20 active:scale-95 transition-all whitespace-nowrap"
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>Phê duyệt & Cấp tài khoản</span>
                  </button>
                </div>
              </div>

              {rejectingId === lead.id && onRejectProvision && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl space-y-2">
                  <textarea
                    rows={2}
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Nhập lý do từ chối yêu cầu cấp tài khoản..."
                    className="w-full px-3 py-2 text-xs bg-white border border-rose-200 rounded-lg focus:outline-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setRejectingId(null)}
                      className="px-3 py-1 text-xs font-semibold text-slate-600 bg-white rounded-lg border border-slate-200"
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      disabled={!rejectReason.trim()}
                      onClick={async () => {
                        await onRejectProvision(lead, rejectReason.trim());
                        setRejectingId(null);
                      }}
                      className="px-3 py-1 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-lg"
                    >
                      Xác nhận từ chối
                    </button>
                  </div>
                </div>
              )}

              {/* Lead metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 bg-white/80 p-3 rounded-xl border border-amber-100">
                <div className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  <span>Email: <strong className="text-slate-900">{lead.studentEmail}</strong></span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <span>Phụ huynh: {lead.parentName} ({lead.parentPhone})</span>
                </div>
                <div className="flex items-center gap-1.5 sm:col-span-2">
                  <BookOpen className="w-3.5 h-3.5 text-slate-400" />
                  <span>Khóa học đăng ký: <strong className="text-primary">{lead.desiredCourse}</strong></span>
                </div>
                <div className="flex items-center gap-1.5 sm:col-span-2 text-slate-500">
                  <Key className="w-3.5 h-3.5 text-slate-400" />
                  <span>Mật khẩu tạm thời sẽ được máy chủ sinh ngẫu nhiên và hiển thị 1 lần sau khi duyệt.</span>
                </div>
              </div>

              {lead.notes && (
                <div className="text-xs text-slate-500 italic pl-1">
                  &ldquo;{lead.notes}&rdquo;
                </div>
              )}
            </div>
          ))}

          {pendingLeads.length === 0 && (
            <div className="text-center py-12">
              <Check className="w-12 h-12 text-emerald-400 bg-emerald-50 p-2.5 rounded-full mx-auto mb-3" />
              <h4 className="font-semibold text-slate-800 text-sm">Hàng đợi đã trống!</h4>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                Hiện không có yêu cầu cấp tài khoản nào đang chờ duyệt từ Phòng Tuyển Sinh.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
          <span>Tổng số yêu cầu đang chờ: <strong className="text-slate-700">{pendingLeads.length}</strong></span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-medium transition-all"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};

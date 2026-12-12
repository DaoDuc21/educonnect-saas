'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Cloud,
  Database,
  Download,
  HardDrive,
  Lock,
  RefreshCw,
  RotateCcw,
  Server,
  Settings,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { apiClient } from '@/lib/apiClient';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/shared/ToastNotification';

interface PersistenceSnapshot {
  mode: 'local_and_gdrive' | 'local_only';
  hydrated: boolean;
  hydratedSource: 'seed' | 'local' | 'gdrive';
  revision: number;
  updatedAt: string;
  isDirty: boolean;
  lastMutationReason: string;
  localFile: string;
  localExists: boolean;
  localSizeBytes: number;
  driveSync: {
    configured: boolean;
    status: 'disabled' | 'idle' | 'syncing' | 'synced' | 'error';
    lastSyncedRevision: number;
    lastSyncedAt: string | null;
    lastPullAt: string | null;
    consecutiveFailures: number;
    lastError: string | null;
  };
  stats: {
    users: number;
    students: number;
    tutors: number;
    courses: number;
    registrations: number;
    events: number;
    invoices: number;
    homework: number;
    quizzes: number;
    leads: number;
    resources: number;
    conversations: number;
    chatMessages: number;
  };
}

interface HealthPayload {
  status: string;
  timestamp: string;
  database: { engine: string; connected: boolean; latencyMs: number };
  cache: { engine: string; connected: boolean; cachedKeys: number };
  persistence?: PersistenceSnapshot;
}

interface BackupEntry {
  id: string;
  name: string;
  sizeBytes: number;
  updatedAt: string;
  createdAt?: string;
}

interface AdminDatabasePayload {
  success: boolean;
  mode: 'postgres' | 'memory';
  persistence: PersistenceSnapshot;
  backups: BackupEntry[];
  backupsError?: string;
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatTimeVi(iso?: string | null): string {
  if (!iso) return 'Chưa có';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
}

export default function AdminSettingsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isSuperAdmin = user?.role === 'admin' && user?.adminRole === 'super_admin';

  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [dbAdmin, setDbAdmin] = useState<AdminDatabasePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const h = await apiClient.get<HealthPayload>('/api/health', { force: true });
      setHealth(h);

      if (isSuperAdmin) {
        const dbRes = await apiClient.get<AdminDatabasePayload>('/api/admin/database', {
          force: true,
        });
        setDbAdmin(dbRes);
      }
    } catch {
      showToast('Không thể kiểm tra trạng thái máy chủ.', 'warning');
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, showToast]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const runDbAction = async (
    action: 'test_connection' | 'sync_now' | 'pull_from_drive' | 'create_backup' | 'restore_backup',
    extra?: { backupFileId?: string; force?: boolean }
  ) => {
    setBusyAction(action);
    try {
      const res = await apiClient.post<{
        success: boolean;
        result?: any;
        error?: string;
      }>('/api/admin/database', { action, ...extra });

      if (action === 'test_connection') {
        showToast(
          `Kết nối Google Drive thành công (${res.result?.latencyMs ?? 0} ms) · Thư mục ${res.result?.folderName || 'PunEdu_Database'}.`,
          'success'
        );
      } else if (action === 'sync_now') {
        showToast(
          `Đã đồng bộ revision #${res.result?.revision ?? 0} lên Google Drive thành công.`,
          'success'
        );
      } else if (action === 'pull_from_drive') {
        showToast(
          `Đã tải CSDL revision #${res.result?.revision ?? 0} từ Google Drive về máy chủ.`,
          'success'
        );
      } else if (action === 'create_backup') {
        showToast(
          `Đã tạo bản sao lưu ${res.result?.backup?.name || 'mới'} trên Google Drive.`,
          'success'
        );
      } else if (action === 'restore_backup') {
        setConfirmRestoreId(null);
        showToast(
          `Đã khôi phục thành công từ bản ${res.result?.backupName || 'backup'}.`,
          'success'
        );
      }
      await loadStatus();
    } catch (err: any) {
      showToast(err?.message || 'Thao tác cơ sở dữ liệu thất bại.', 'warning');
    } finally {
      setBusyAction(null);
    }
  };

  const persistence = dbAdmin?.persistence || health?.persistence;
  const driveConfigured = Boolean(persistence?.driveSync?.configured);
  const driveStatus = persistence?.driveSync?.status || 'disabled';

  const statusBadge = (() => {
    if (!driveConfigured) {
      return {
        label: 'Chưa gắn URL Apps Script',
        cls: 'bg-[#FFF7ED] text-[#EA580C] border border-[#FED7AA]',
      };
    }
    if (driveStatus === 'error') {
      return {
        label: 'Lỗi đồng bộ Drive',
        cls: 'bg-[#FFF1F2] text-[#DC2626] border border-[#FECDD3]',
      };
    }
    if (persistence?.isDirty || driveStatus === 'syncing') {
      return {
        label: driveStatus === 'syncing' ? 'Đang đẩy lên Drive...' : 'Có thay đổi chờ đồng bộ',
        cls: 'bg-[#FFF7ED] text-[#EA580C] border border-[#FED7AA]',
      };
    }
    return {
      label: 'Đã đồng bộ Google Drive',
      cls: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    };
  })();

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="text-2xl font-extrabold text-[#0F172A] tracking-tight flex items-center gap-2.5">
          <Settings className="w-6 h-6 text-[#DC2626]" strokeWidth={2} />
          <span>Cài Đặt Hệ Thống &amp; Cơ Sở Dữ Liệu</span>
        </h2>
        <p className="text-xs text-[#64748B] mt-1">
          Giám sát máy chủ standalone, lưu trữ cục bộ chống mất dữ liệu và đồng bộ trực tiếp lên Google Drive miễn phí.
        </p>
      </div>

      {/* Card 1: Server & Engine Status */}
      <div className="bg-white rounded-2xl p-6 sm:p-7 border border-[#E2E8F0] shadow-soft space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[#E2E8F0] gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FFF1F2] text-[#DC2626] flex items-center justify-center">
              <Server className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="font-bold text-[#0F172A] text-base">
                Trạng Thái Máy Chủ &amp; Hạ Tầng Lưu Trữ
              </h3>
              <p className="text-xs text-[#64748B]">
                Kiến trúc Full-Stack Standalone • Cookie HttpOnly + Scrypt + Local Atomic Snapshot
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadStatus}
            disabled={loading}
            className="px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-2 self-start sm:self-auto cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Kiểm tra lại</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#475569] flex items-center gap-1.5">
                <Database className="w-4 h-4 text-[#DC2626]" />
                Database Engine
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                  health?.database.connected || driveConfigured
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-[#FFF7ED] text-[#EA580C] border border-[#FED7AA]'
                }`}
              >
                {health?.database.connected
                  ? 'PostgreSQL Online'
                  : driveConfigured
                    ? 'Local + Google Drive'
                    : 'Local Disk Snapshot'}
              </span>
            </div>
            <p className="font-bold text-sm text-[#0F172A]">
              {health?.database.engine || 'Đang kiểm tra...'}
            </p>
            <p className="text-[#64748B] font-mono tabular">
              Độ trễ kiểm tra: {health?.database.latencyMs ?? 0} ms
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#475569] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#EA580C]" />
                Cache &amp; Session Layer
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                  health?.cache.connected
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-slate-100 text-[#475569] border border-[#E2E8F0]'
                }`}
              >
                {health?.cache.connected ? 'Redis 7 Connected' : 'In-Memory Cache'}
              </span>
            </div>
            <p className="font-bold text-sm text-[#0F172A]">
              {health?.cache.engine || 'Đang kiểm tra...'}
            </p>
            <p className="text-[#64748B] font-mono tabular">
              Số khóa đang lưu đệm: {health?.cache.cachedKeys ?? 0}
            </p>
          </div>
        </div>
      </div>

      {/* Card 2: Local Persistence & Google Drive Free Sync */}
      <div className="bg-white rounded-2xl p-6 sm:p-7 border border-[#E2E8F0] shadow-soft space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[#E2E8F0] gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#DC2626] to-[#EA580C] text-white flex items-center justify-center shadow-sm">
              <Cloud className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="font-bold text-[#0F172A] text-base">
                Cơ Sở Dữ Liệu Cục Bộ &amp; Đồng Bộ Google Drive (0đ)
              </h3>
              <p className="text-xs text-[#64748B]">
                Lưu tức thời vào ổ đĩa máy chủ kèm đồng bộ nền &amp; sao lưu 14 ngày trên Google Drive cá nhân
              </p>
            </div>
          </div>
          <span className={`px-3 py-1 rounded-full text-xs font-semibold self-start sm:self-auto ${statusBadge.cls}`}>
            {statusBadge.label}
          </span>
        </div>

        {/* 3 Metric Boxes */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
            <span className="font-semibold text-[#475569] flex items-center gap-1.5">
              <HardDrive className="w-4 h-4 text-[#DC2626]" />
              Snapshot Cục Bộ
            </span>
            <p className="font-bold text-sm text-[#0F172A] font-mono tabular">
              {persistence?.localFile || 'educonnect-db.json'}
            </p>
            <p className="text-[#64748B] font-mono tabular">
              {persistence?.localExists
                ? `${formatBytes(persistence.localSizeBytes)} · Nạp từ: ${persistence.hydratedSource}`
                : 'Chưa ghi tệp snapshot'}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
            <span className="font-semibold text-[#475569] flex items-center gap-1.5">
              <RefreshCw className="w-4 h-4 text-[#EA580C]" />
              Phiên Bản Đồng Bộ
            </span>
            <p className="font-bold text-sm text-[#0F172A] font-mono tabular">
              Revision #{persistence?.revision ?? 0}
              {driveConfigured ? ` (Drive #${persistence?.driveSync?.lastSyncedRevision ?? 0})` : ''}
            </p>
            <p className="text-[#64748B]">
              Sync gần nhất: {formatTimeVi(persistence?.driveSync?.lastSyncedAt)}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
            <span className="font-semibold text-[#475569] flex items-center gap-1.5">
              <Database className="w-4 h-4 text-[#0F172A]" />
              Quy Mô Dữ Liệu Hiện Tại
            </span>
            <p className="font-bold text-sm text-[#0F172A] font-mono tabular">
              {persistence?.stats.students ?? 0} HV · {persistence?.stats.tutors ?? 0} GV · {persistence?.stats.courses ?? 0} khóa
            </p>
            <p className="text-[#64748B] font-mono tabular">
              {persistence?.stats.events ?? 0} buổi học · {persistence?.stats.invoices ?? 0} hóa đơn · {persistence?.stats.chatMessages ?? 0} tin nhắn
            </p>
          </div>
        </div>

        {persistence?.driveSync?.lastError && (
          <div className="p-3.5 rounded-xl bg-[#FFF1F2] border border-[#FECDD3] text-xs text-[#B91C1C] flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold block">Cảnh báo đồng bộ gần nhất:</span>
              <span className="break-all">{persistence.driveSync.lastError}</span>
            </div>
          </div>
        )}

        {!isSuperAdmin ? (
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#475569] flex items-center gap-2.5">
            <Lock className="w-4 h-4 text-[#DC2626] shrink-0" />
            <span>
              Chỉ tài khoản <strong>Giám Đốc Trung Tâm (Super Admin)</strong> mới có quyền kích hoạt đồng bộ thủ công và khôi phục bản sao lưu Google Drive.
            </span>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={busyAction !== null || !driveConfigured}
                onClick={() => runDbAction('sync_now')}
                className="px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>
                  {busyAction === 'sync_now' ? 'Đang đẩy lên Drive...' : 'Đồng bộ lên Drive ngay'}
                </span>
              </button>

              <button
                type="button"
                disabled={busyAction !== null || !driveConfigured}
                onClick={() => runDbAction('test_connection')}
                className="px-3.5 py-2.5 rounded-xl bg-white border border-[#E2E8F0] hover:bg-[#F1F5F9] text-[#0F172A] text-xs font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>
                  {busyAction === 'test_connection' ? 'Đang kiểm tra...' : 'Kiểm tra kết nối'}
                </span>
              </button>

              <button
                type="button"
                disabled={busyAction !== null || !driveConfigured}
                onClick={() => runDbAction('pull_from_drive')}
                className="px-3.5 py-2.5 rounded-xl bg-white border border-[#E2E8F0] hover:bg-[#F1F5F9] text-[#0F172A] text-xs font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5 text-[#EA580C]" />
                <span>
                  {busyAction === 'pull_from_drive' ? 'Đang tải về...' : 'Tải từ Drive'}
                </span>
              </button>

              <button
                type="button"
                disabled={busyAction !== null || !driveConfigured}
                onClick={() => runDbAction('create_backup')}
                className="px-3.5 py-2.5 rounded-xl bg-white border border-[#E2E8F0] hover:bg-[#F1F5F9] text-[#0F172A] text-xs font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Archive className="w-3.5 h-3.5 text-[#0F172A]" />
                <span>
                  {busyAction === 'create_backup' ? 'Đang tạo backup...' : 'Tạo bản sao lưu ngay'}
                </span>
              </button>
            </div>

            {!driveConfigured && (
              <div className="p-4 rounded-xl bg-[#FFFBF8] border border-[#FED7AA] text-xs text-[#475569] space-y-1.5">
                <p className="font-bold text-[#0F172A]">
                  Chưa kết nối Google Apps Script Bridge (hiện vẫn lưu bền vững vào ổ đĩa máy chủ)
                </p>
                <p>
                  Để bật đồng bộ trực tiếp lên Google Drive cá nhân, hãy dán tệp{' '}
                  <code className="px-1.5 py-0.5 rounded bg-white border border-[#E2E8F0] font-mono text-[#0F172A]">
                    scripts/google-apps-script/Code.gs
                  </code>{' '}
                  vào <strong>script.google.com</strong>, cài Script Property{' '}
                  <code className="px-1.5 py-0.5 rounded bg-white border border-[#E2E8F0] font-mono text-[#0F172A]">
                    BRIDGE_SECRET
                  </code>{' '}
                  trùng với <code className="font-mono">GDRIVE_SYNC_SECRET</code>, rồi điền Web App URL vào{' '}
                  <code className="font-mono">GDRIVE_APPS_SCRIPT_URL</code> trong <code className="font-mono">.env</code>.
                </p>
              </div>
            )}

            {driveConfigured && (
              <div className="space-y-2.5 pt-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                    Bản Sao Lưu Trên Google Drive (PunEdu_Database / backups)
                  </h4>
                  <span className="text-[11px] font-mono tabular text-[#64748B]">
                    {dbAdmin?.backups?.length ?? 0} bản lưu
                  </span>
                </div>

                {dbAdmin?.backupsError ? (
                  <p className="text-xs text-[#DC2626] bg-[#FFF1F2] border border-[#FECDD3] rounded-xl p-3">
                    {dbAdmin.backupsError}
                  </p>
                ) : !dbAdmin?.backups || dbAdmin.backups.length === 0 ? (
                  <div className="text-xs text-[#64748B] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4">
                    Chưa có tệp backup nào trong thư mục <code className="font-mono">backups</code> trên Google Drive. Bấm <strong>Đồng bộ lên Drive ngay</strong> hoặc <strong>Tạo bản sao lưu ngay</strong> để khởi tạo bản đầu tiên.
                  </div>
                ) : (
                  <div className="rounded-xl border border-[#E2E8F0] divide-y divide-[#E2E8F0] overflow-hidden">
                    {dbAdmin.backups.slice(0, 10).map((bk) => (
                      <div
                        key={bk.id}
                        className="px-4 py-3 bg-white hover:bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[#0F172A] font-mono truncate">{bk.name}</p>
                          <p className="text-[11px] text-[#64748B] font-mono tabular">
                            {formatTimeVi(bk.updatedAt)} · {formatBytes(bk.sizeBytes)}
                          </p>
                        </div>

                        {confirmRestoreId === bk.id ? (
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[11px] font-semibold text-[#DC2626]">
                              Ghi đè dữ liệu hiện tại?
                            </span>
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={() => runDbAction('restore_backup', { backupFileId: bk.id })}
                              className="px-3 py-1.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Xác nhận
                            </button>
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={() => setConfirmRestoreId(null)}
                              className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[#475569] text-[11px] font-semibold cursor-pointer"
                            >
                              Hủy
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => setConfirmRestoreId(bk.id)}
                            className="px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] hover:bg-[#FFF1F2] hover:border-[#FECDD3] hover:text-[#DC2626] text-[#0F172A] text-[11px] font-semibold flex items-center gap-1.5 self-start sm:self-auto cursor-pointer shrink-0"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Khôi phục</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Card 3: Payment & Operational Config */}
      <div className="bg-white rounded-2xl p-6 sm:p-7 border border-[#E2E8F0] shadow-soft space-y-4">
        <h3 className="font-bold text-[#0F172A] text-base">Cấu Hình Cổng Thanh Toán &amp; Vận Hành</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
            <span className="font-bold text-[#0F172A] block">Cổng VietQR NAPAS 247</span>
            <p className="text-[#64748B]">MBBank • Đối soát Super Admin</p>
            <code className="text-[11px] font-mono text-[#0F172A] block">STK: 88880912345678</code>
          </div>
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
            <span className="font-bold text-[#0F172A] block">Thông báo Realtime</span>
            <p className="text-[#64748B]">Notification Center &amp; Deep-Link</p>
            <span className="text-[11px] text-emerald-700 font-semibold block">● Đang đồng bộ</span>
          </div>
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
            <span className="font-bold text-[#0F172A] block">Khung Giờ Trung Tâm</span>
            <p className="text-[#64748B]">07:00 - 21:30 hàng ngày</p>
            <span className="text-[11px] text-[#EA580C] font-semibold block">● Thứ 2 đến Chủ Nhật</span>
          </div>
        </div>
      </div>
    </div>
  );
}

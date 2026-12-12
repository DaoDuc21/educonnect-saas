'use client';

import React, { useEffect, useState } from 'react';
import { Settings, Database, Server, RefreshCw, ShieldCheck } from 'lucide-react';
import { apiClient } from '@/lib/apiClient';
import { useToast } from '@/components/shared/ToastNotification';

interface HealthPayload {
  status: string;
  timestamp: string;
  database: { engine: string; connected: boolean; latencyMs: number };
  cache: { engine: string; connected: boolean; cachedKeys: number };
}

export default function AdminSettingsPage() {
  const { showToast } = useToast();
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const checkHealth = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get<HealthPayload>('/api/health');
      setHealth(res);
    } catch {
      showToast('Không thể kiểm tra trạng thái máy chủ.', 'warning');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkHealth();
  }, []);

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
          <Settings className="w-6 h-6 text-slate-700" />
          <span>Cài Đặt Hệ Thống & Hạ Tầng Server</span>
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Giám sát kết nối PostgreSQL 16, Redis 7 Cache và cấu hình cổng tích hợp EduConnect SaaS.
        </p>
      </div>

      <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-soft space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">Trạng Thái Máy Chủ & Cơ Sở Dữ Liệu</h3>
              <p className="text-xs text-slate-500">
                Kiến trúc Full-Stack Standalone • Xác thực Cookie HttpOnly + Scrypt
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={checkHealth}
            className="px-4 py-2 rounded-full bg-slate-900 hover:bg-black text-white text-xs font-bold flex items-center gap-2 self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Kiểm tra lại</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-[#F5F3EF] border border-slate-200/60 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-700 flex items-center gap-1.5">
                <Database className="w-4 h-4 text-slate-600" />
                Database Engine
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  health?.database.connected
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {health?.database.connected ? 'PostgreSQL Online' : 'Memory Fallback'}
              </span>
            </div>
            <p className="font-black text-sm text-slate-900">{health?.database.engine || 'Đang kiểm tra...'}</p>
            <p className="text-slate-500">Độ trễ phản hồi: {health?.database.latencyMs ?? 0} ms</p>
          </div>

          <div className="p-4 rounded-2xl bg-[#F5F3EF] border border-slate-200/60 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-700 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-slate-600" />
                Cache & Session Layer
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  health?.cache.connected
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {health?.cache.connected ? 'Redis 7 Connected' : 'In-Memory Cache'}
              </span>
            </div>
            <p className="font-black text-sm text-slate-900">{health?.cache.engine || 'Đang kiểm tra...'}</p>
            <p className="text-slate-500">Số khóa đang lưu đệm: {health?.cache.cachedKeys ?? 0}</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-soft space-y-4">
        <h3 className="font-bold text-slate-900 text-base">Cấu Hình Cổng Thanh Toán & Vận Hành</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-[#F5F3EF] border border-slate-200/60 space-y-1">
            <span className="font-bold text-slate-800 block">Cổng VietQR NAPAS 247</span>
            <p className="text-slate-600">MBBank • Đối soát Super Admin</p>
            <code className="text-[11px] font-mono text-slate-700 block">STK: 88880912345678</code>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#F5F3EF] border border-slate-200/60 space-y-1">
            <span className="font-bold text-slate-800 block">Thông báo Realtime</span>
            <p className="text-slate-600">Notification Center & Deep-Link</p>
            <span className="text-[11px] text-emerald-700 font-semibold block">● Đang đồng bộ</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#F5F3EF] border border-slate-200/60 space-y-1">
            <span className="font-bold text-slate-800 block">Khung Giờ Trung Tâm</span>
            <p className="text-slate-600">07:00 - 21:30 hàng ngày</p>
            <span className="text-[11px] text-sky-700 font-semibold block">● Thứ 2 đến Chủ Nhật</span>
          </div>
        </div>
      </div>
    </div>
  );
}

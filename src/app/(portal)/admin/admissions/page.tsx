'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AdmissionsLeadManager } from '@/components/admin/AdmissionsLeadManager';
import { AccountProvisionRequestsModal } from '@/components/admin/AccountProvisionRequestsModal';
import { useAuth } from '@/components/providers/AuthProvider';
import { apiClient } from '@/lib/apiClient';
import { AdmissionsLead, LeadStatus } from '@/types';
import { useToast } from '@/components/shared/ToastNotification';
import { PortalPageSkeleton } from '@/components/shared/PortalPageSkeleton';
import { Sparkles } from 'lucide-react';

export default function AdminAdmissionsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [leads, setLeads] = useState<AdmissionsLead[]>(
    () => apiClient.peek<{ success: boolean; data: AdmissionsLead[] }>('/api/admissions')?.data || []
  );
  const [isProvisionOpen, setIsProvisionOpen] = useState(false);
  const [loading, setLoading] = useState(() => !apiClient.peek('/api/admissions'));

  const loadData = useCallback(async () => {
    try {
      const res = await apiClient.get<{ success: boolean; data: AdmissionsLead[] }>('/api/admissions');
      setLeads(res.data || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!user) return null;
  if (loading) {
    return <PortalPageSkeleton variant="table" label="Đang tải phễu tuyển sinh..." />;
  }

  const pendingProvision = leads.filter((l) => l.status === 'pending_provision');

  return (
    <div className="space-y-6">
      {user.adminRole === 'super_admin' && pendingProvision.length > 0 && (
        <div className="bg-gradient-to-r from-amber-500 via-amber-600 to-orange-600 text-white p-4 sm:p-5 rounded-2xl shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/20 rounded-xl shrink-0">
              <Sparkles className="w-5 h-5 text-amber-100" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base">
                Có {pendingProvision.length} yêu cầu cấp tài khoản học sinh mới!
              </h3>
              <p className="text-xs text-amber-100 mt-0.5">
                Phòng Tuyển sinh đã hoàn tất ghi danh. Nhấn để phê duyệt và cấp tài khoản chính thức.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsProvisionOpen(true)}
            className="px-4 py-2 bg-white hover:bg-amber-50 text-amber-900 font-bold text-xs rounded-xl transition-all shadow-sm whitespace-nowrap self-start sm:self-auto"
          >
            Xem & Phê duyệt ({pendingProvision.length})
          </button>
        </div>
      )}

      <AdmissionsLeadManager
        leads={leads}
        currentUserName={user.name}
        onAddLead={async (leadData) => {
          try {
            const res = await apiClient.post<{ success: boolean; data: AdmissionsLead }>(
              '/api/admissions',
              leadData
            );
            setLeads((prev) => [res.data, ...prev]);
            showToast('Đã thêm hồ sơ tuyển sinh mới!', 'success');
          } catch (err: any) {
            showToast(err.message || 'Không thể thêm hồ sơ.', 'warning');
          }
        }}
        onUpdateLeadStatus={async (leadId, status: LeadStatus) => {
          try {
            const res = await apiClient.patch<{ success: boolean; data: AdmissionsLead }>(
              `/api/admissions/${encodeURIComponent(leadId)}`,
              { status }
            );
            setLeads((prev) => prev.map((l) => (l.id === leadId ? res.data : l)));
            showToast('Đã cập nhật trạng thái tuyển sinh!', 'info');
          } catch (err: any) {
            showToast(err.message || 'Không thể cập nhật trạng thái.', 'warning');
          }
        }}
        onRequestAccountProvision={async (leadId) => {
          try {
            const res = await apiClient.patch<{ success: boolean; data: AdmissionsLead }>(
              `/api/admissions/${encodeURIComponent(leadId)}`,
              { status: 'pending_provision' }
            );
            setLeads((prev) => prev.map((l) => (l.id === leadId ? res.data : l)));
            showToast('Đã gửi yêu cầu cấp tài khoản cho Super Admin!', 'success');
          } catch (err: any) {
            showToast(err.message || 'Không thể gửi yêu cầu.', 'warning');
          }
        }}
        onRejectLead={async (leadId, rejectionReason) => {
          try {
            const res = await apiClient.patch<{ success: boolean; data: AdmissionsLead }>(
              `/api/admissions/${encodeURIComponent(leadId)}`,
              { status: 'rejected', rejectionReason }
            );
            setLeads((prev) => prev.map((l) => (l.id === leadId ? res.data : l)));
            showToast('Đã từ chối hồ sơ tuyển sinh.', 'info');
          } catch (err: any) {
            showToast(err.message || 'Không thể từ chối hồ sơ.', 'warning');
          }
        }}
      />

      <AccountProvisionRequestsModal
        isOpen={isProvisionOpen}
        onClose={() => setIsProvisionOpen(false)}
        pendingLeads={pendingProvision}
        onApproveProvision={async (lead) => {
          try {
            const res = await apiClient.patch<{
              success: boolean;
              lead: AdmissionsLead;
              generatedPassword: string;
            }>(`/api/admissions/${encodeURIComponent(lead.id)}`, { action: 'approve_provision' });
            setLeads((prev) => prev.map((l) => (l.id === lead.id ? res.lead : l)));
            showToast(`Đã cấp tài khoản chính thức cho ${lead.studentName}!`, 'success');
            return res.generatedPassword;
          } catch (err: any) {
            showToast(err.message || 'Không thể duyệt cấp tài khoản.', 'warning');
          }
        }}
        onRejectProvision={async (lead, rejectionReason) => {
          try {
            const res = await apiClient.patch<{ success: boolean; data: AdmissionsLead }>(
              `/api/admissions/${encodeURIComponent(lead.id)}`,
              { status: 'rejected', rejectionReason }
            );
            setLeads((prev) => prev.map((l) => (l.id === lead.id ? res.data : l)));
            showToast(`Đã từ chối yêu cầu của ${lead.studentName}.`, 'info');
          } catch (err: any) {
            showToast(err.message || 'Không thể từ chối yêu cầu.', 'warning');
          }
        }}
      />
    </div>
  );
}

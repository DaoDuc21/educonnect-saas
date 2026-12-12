import { NextRequest, NextResponse } from 'next/server';
import { OperationsRepository } from '@/lib/db/repositories/operations.repository';
import { requireAdminRoles } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAdminRoles(req, ['super_admin', 'admissions']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();

    if (body.action === 'approve_provision') {
      if (auth.user.adminRole !== 'super_admin') {
        return NextResponse.json(
          { success: false, error: 'Chỉ Super Admin mới có quyền phê duyệt cấp tài khoản chính thức.' },
          { status: 403 }
        );
      }
      const res = await OperationsRepository.approveLeadProvision(params.id);
      await OperationsRepository.addNotification({
        title: `Đã cấp tài khoản cho ${res.lead.studentName}`,
        message: `Hồ sơ của ${res.lead.studentName} đã được Super Admin kích hoạt tài khoản thành công.`,
        type: 'success',
        targetRole: 'admin',
        targetTab: 'admissions-leads',
        entityId: res.lead.id,
      });
      return NextResponse.json({ success: true, ...res });
    }

    const updated = await OperationsRepository.updateLeadStatus(params.id, body.status, body.rejectionReason);
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy hồ sơ tuyển sinh.' }, { status: 404 });
    }

    if (body.status === 'pending_provision') {
      await OperationsRepository.addNotification({
        title: `Yêu cầu cấp tài khoản: ${updated.studentName}`,
        message: `${auth.user.name} yêu cầu cấp tài khoản học viên cho ${updated.studentName}.`,
        type: 'registration',
        targetRole: 'admin',
        targetTab: 'admissions-leads',
        entityId: updated.id,
      });
    }

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

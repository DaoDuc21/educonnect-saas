import { NextRequest, NextResponse } from 'next/server';
import { OperationsRepository } from '@/lib/db/repositories/operations.repository';
import { requireAuth } from '@/lib/auth/rbac';
import { formatVND } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const updated = await OperationsRepository.updateInvoiceStatus(params.id, body.status, auth.user);
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy hóa đơn.' }, { status: 404 });
    }

    if (body.status === 'verifying') {
      await OperationsRepository.addNotification({
        title: `Chờ đối soát VietQR: ${updated.paymentCode}`,
        message: `${updated.studentName} đã xác nhận chuyển khoản ${formatVND(updated.amount)}. Cần Super Admin đối soát.`,
        type: 'tuition',
        targetRole: 'admin',
        targetTab: 'tuition',
        entityId: updated.id,
      });
    } else if (body.status === 'paid') {
      await OperationsRepository.addNotification({
        title: `Đã xác nhận thanh toán: ${updated.paymentCode}`,
        message: `Hóa đơn khóa ${updated.courseName} (${formatVND(updated.amount)}) của ${updated.studentName} đã hoàn tất.`,
        type: 'success',
        targetRole: 'student',
        targetUserId: updated.studentId,
        targetTab: 'student-tuition',
        entityId: updated.id,
      });
    }

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 403 });
  }
}

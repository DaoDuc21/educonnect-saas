import { NextRequest, NextResponse } from 'next/server';
import { OperationsRepository } from '@/lib/db/repositories/operations.repository';
import { requireAdminRoles, requireAuth } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  if (auth.user.role === 'admin' && auth.user.adminRole === 'admissions') {
    return NextResponse.json(
      { success: false, error: 'Tài khoản Tuyển sinh không có quyền truy cập dữ liệu học phí.' },
      { status: 403 }
    );
  }

  const data = await OperationsRepository.listInvoices(auth.user);
  return NextResponse.json({ success: true, data });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminRoles(req, ['super_admin']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const created = await OperationsRepository.createInvoice(body);
    await OperationsRepository.addNotification({
      title: `Thông báo học phí mới: ${created.courseName}`,
      message: `Hóa đơn ${created.paymentCode} cho ${created.studentName} đã được phát hành. Hạn đóng: ${created.dueDate}.`,
      type: 'tuition',
      targetRole: 'student',
      targetUserId: created.studentId,
      targetTab: 'student-tuition',
      entityId: created.id,
    });
    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

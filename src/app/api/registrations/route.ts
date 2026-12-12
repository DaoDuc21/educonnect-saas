import { NextRequest, NextResponse } from 'next/server';
import { OperationsRepository } from '@/lib/db/repositories/operations.repository';
import { requireAuth } from '@/lib/auth/rbac';
import { getCurrentUserFromRequest } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const data = await OperationsRepository.listRegistrations(auth.user);
  return NextResponse.json({ success: true, data });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body.studentName?.trim() || !body.studentPhone?.trim()) {
      return NextResponse.json(
        { success: false, error: 'Vui lòng nhập họ tên và số điện thoại học viên.' },
        { status: 400 }
      );
    }

    const currentUser = await getCurrentUserFromRequest(req);
    const created = await OperationsRepository.createRegistration({
      ...body,
      studentId: currentUser?.role === 'student' ? currentUser.id : body.studentId,
    });

    await OperationsRepository.addNotification({
      title: `Đơn đăng ký khóa học mới: ${created.studentName}`,
      message: `Học viên ${created.studentName} vừa đăng ký khóa "${created.courseTitle}" (${created.selectedSchedule}). Cần duyệt xếp lớp Bước 3.`,
      type: 'registration',
      targetRole: 'admin',
      targetTab: 'courses-manager',
      entityId: created.id,
    });

    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

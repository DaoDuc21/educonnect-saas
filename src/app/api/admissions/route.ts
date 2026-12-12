import { NextRequest, NextResponse } from 'next/server';
import { OperationsRepository } from '@/lib/db/repositories/operations.repository';
import { requireAdminRoles } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAdminRoles(req, ['super_admin', 'admissions', 'academic_coordinator']);
  if (!auth.ok) return auth.response;

  const data = await OperationsRepository.listLeads();
  return NextResponse.json({ success: true, data });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body.studentName?.trim() || !body.parentPhone?.trim()) {
      return NextResponse.json(
        { success: false, error: 'Vui lòng nhập tên học sinh và số điện thoại liên hệ.' },
        { status: 400 }
      );
    }

    const created = await OperationsRepository.createLead(body);
    await OperationsRepository.addNotification({
      title: `Hồ sơ tuyển sinh mới: ${created.studentName}`,
      message: `${created.studentName} (${created.grade}) đăng ký tư vấn khóa ${created.desiredCourse}. SĐT: ${created.parentPhone}.`,
      type: 'registration',
      targetRole: 'admin',
      targetTab: 'admissions-leads',
      entityId: created.id,
    });

    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

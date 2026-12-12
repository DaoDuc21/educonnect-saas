import { NextRequest, NextResponse } from 'next/server';
import { CourseRepository } from '@/lib/db/repositories/courses.repository';
import { requireAdminRoles } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const course = await CourseRepository.getById(params.id);
  if (!course) {
    return NextResponse.json({ success: false, error: 'Không tìm thấy khóa học.' }, { status: 404 });
  }
  return NextResponse.json({ success: true, data: course });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAdminRoles(req, ['super_admin', 'academic_coordinator']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const updated = await CourseRepository.update(params.id, body);
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy khóa học.' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAdminRoles(req, ['super_admin', 'academic_coordinator']);
  if (!auth.ok) return auth.response;

  const removed = await CourseRepository.remove(params.id);
  if (!removed) {
    return NextResponse.json({ success: false, error: 'Không tìm thấy khóa học.' }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}

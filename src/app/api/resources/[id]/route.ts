import { NextRequest, NextResponse } from 'next/server';
import { AcademicRepository } from '@/lib/db/repositories/academic.repository';
import { requireTutorPermission } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireTutorPermission(req, 'tutor.resources.manage');
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const updated = await AcademicRepository.updateResource(params.id, body, {
      id: auth.user.id,
      role: auth.user.role,
    });
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy tài liệu.' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 403 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireTutorPermission(req, 'tutor.resources.manage');
  if (!auth.ok) return auth.response;

  try {
    const deleted = await AcademicRepository.deleteResource(params.id, {
      id: auth.user.id,
      role: auth.user.role,
    });
    if (!deleted) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy tài liệu.' }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 403 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { UsersRepository } from '@/lib/db/repositories/users.repository';
import { requireAdminRoles, requireAuth } from '@/lib/auth/rbac';
import { invalidateUserSessionCache } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const isAllowedAdmin =
    auth.user.role === 'admin' &&
    ['super_admin', 'academic_coordinator', 'admissions'].includes(auth.user.adminRole || '');
  const isSelfParent = auth.user.role === 'parent' && auth.user.id === params.id;

  if (!isAllowedAdmin && !isSelfParent) {
    return NextResponse.json(
      { success: false, error: 'Không có quyền xem thông tin tài khoản phụ huynh này.' },
      { status: 403 }
    );
  }

  const parent = await UsersRepository.getParentById(params.id);
  if (!parent) {
    return NextResponse.json({ success: false, error: 'Không tìm thấy phụ huynh.' }, { status: 404 });
  }

  const children = await UsersRepository.listStudents(parent.id);
  return NextResponse.json({ success: true, data: { ...parent, children } });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAdminRoles(req, ['super_admin', 'academic_coordinator']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    if (body.status !== undefined && auth.user.adminRole !== 'super_admin') {
      return NextResponse.json(
        { success: false, error: 'Chỉ Super Admin mới có quyền khóa hoặc mở khóa tài khoản phụ huynh.' },
        { status: 403 }
      );
    }

    const updated = await UsersRepository.updateParent(params.id, body);
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy phụ huynh.' }, { status: 404 });
    }
    await invalidateUserSessionCache(params.id);
    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    const status = Number(error?.statusCode) || 400;
    return NextResponse.json({ success: false, error: error.message }, { status });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { UsersRepository } from '@/lib/db/repositories/users.repository';
import { requireAdminRoles } from '@/lib/auth/rbac';
import { AdminRole } from '@/types';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAdminRoles(req, ['super_admin', 'academic_coordinator']);
  if (!auth.ok) return auth.response;

  const data = await UsersRepository.listPermissions();
  return NextResponse.json({ success: true, data });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminRoles(req, ['super_admin']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const { permissionId, role, enabled } = body as {
      permissionId: string;
      role: AdminRole;
      enabled: boolean;
    };
    const updated = await UsersRepository.togglePermission(permissionId, role, Boolean(enabled));
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy quyền.' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

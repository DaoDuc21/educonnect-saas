import { NextRequest, NextResponse } from 'next/server';
import { UsersRepository } from '@/lib/db/repositories/users.repository';
import { invalidatePermissionsCache, requireAdminRoles } from '@/lib/auth/rbac';
import type { PermissionRoleKey } from '@/types';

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
      role: PermissionRoleKey;
      enabled: boolean;
    };
    const updated = await UsersRepository.togglePermission(permissionId, role, Boolean(enabled));
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy quyền.' }, { status: 404 });
    }
    invalidatePermissionsCache();
    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    const status = Number(error?.statusCode) || 400;
    return NextResponse.json({ success: false, error: error.message }, { status });
  }
}

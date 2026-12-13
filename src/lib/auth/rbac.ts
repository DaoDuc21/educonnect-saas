import { NextRequest, NextResponse } from 'next/server';
import type { AdminRole, AuthUser, TutorPermissionKey, UserRole } from '@/types';
import { UsersRepository } from '@/lib/db/repositories/users.repository';
import {
  extractEnabledTutorPermissions,
  getCachedPermissionsMatrix,
  invalidatePermissionsCache,
  resolveTutorPermissionFromList,
  setCachedPermissionsMatrix,
} from './permissions';
import { getCurrentUserFromRequest } from './session';

export { invalidatePermissionsCache };

async function getCachedPermissions() {
  const cached = getCachedPermissionsMatrix();
  if (cached) return cached;
  const items = await UsersRepository.listPermissions();
  setCachedPermissionsMatrix(items);
  return items;
}

export async function hasTutorPermission(permissionKey: string): Promise<boolean> {
  const matrix = await getCachedPermissions();
  return resolveTutorPermissionFromList(matrix, permissionKey);
}

export async function getEnabledTutorPermissions(): Promise<string[]> {
  const matrix = await getCachedPermissions();
  return extractEnabledTutorPermissions(matrix);
}

export interface AuthGuardSuccess {
  ok: true;
  user: AuthUser;
}

export interface AuthGuardFailure {
  ok: false;
  response: NextResponse;
}

export type AuthGuardResult = AuthGuardSuccess | AuthGuardFailure;

export async function requireAuth(
  req: NextRequest,
  allowedRoles?: UserRole[]
): Promise<AuthGuardResult> {
  const user = await getCurrentUserFromRequest(req);
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: 'Chưa đăng nhập hoặc phiên đã hết hạn.' },
        { status: 401 }
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: 'Bạn không có quyền truy cập chức năng này.' },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user };
}

export async function requireAdminRoles(
  req: NextRequest,
  allowedAdminRoles: AdminRole[]
): Promise<AuthGuardResult> {
  const auth = await requireAuth(req, ['admin']);
  if (!auth.ok) return auth;

  const adminRole = auth.user.adminRole || 'admissions';
  if (!allowedAdminRoles.includes(adminRole)) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: 'Cấp bậc quản trị của bạn không có quyền thực hiện thao tác này.' },
        { status: 403 }
      ),
    };
  }

  return auth;
}

export async function requireTutorPermission(
  req: NextRequest,
  permissionKey: TutorPermissionKey
): Promise<AuthGuardResult> {
  const auth = await requireAuth(req, ['tutor', 'admin']);
  if (!auth.ok) return auth;

  if (auth.user.role === 'admin') {
    return auth;
  }

  const allowed = await hasTutorPermission(permissionKey);
  if (!allowed) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          success: false,
          error: 'Giảng viên/Gia sư chưa được cấp quyền thực hiện chức năng này.',
          code: 'TUTOR_PERMISSION_DENIED',
          requiredPermission: permissionKey,
        },
        { status: 403 }
      ),
    };
  }

  return auth;
}

export function getRoleDefaultPath(user: AuthUser): string {
  switch (user.role) {
    case 'admin':
      return user.adminRole === 'admissions' ? '/admin/admissions' : '/admin/schedule';
    case 'tutor':
      return '/tutor/earnings';
    case 'student':
      return '/student/dashboard';
    case 'parent':
      return '/parent/progress';
  }
}

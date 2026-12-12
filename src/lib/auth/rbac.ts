import { NextRequest, NextResponse } from 'next/server';
import { AdminRole, AuthUser, UserRole } from '@/types';
import { getCurrentUserFromRequest } from './session';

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

import { NextRequest, NextResponse } from 'next/server';
import { UsersRepository } from '@/lib/db/repositories/users.repository';
import { requireAdminRoles } from '@/lib/auth/rbac';
import {
  attachSessionCookie,
  createSession,
  findUserById,
  invalidateUserSessionCache,
} from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAdminRoles(req, ['super_admin', 'academic_coordinator']);
  if (!auth.ok) return auth.response;

  try {
    const targetUser = await findUserById(params.id);
    if (!targetUser) {
      return NextResponse.json(
        { success: false, error: 'Không tìm thấy tài khoản cần đặt lại mật khẩu.' },
        { status: 404 }
      );
    }

    if (
      auth.user.adminRole !== 'super_admin' &&
      targetUser.role !== 'student' &&
      targetUser.role !== 'parent'
    ) {
      return NextResponse.json(
        {
          success: false,
          error: 'Điều phối Học vụ chỉ có quyền đặt lại mật khẩu cho Học sinh và Phụ huynh.',
        },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const rawPassword = body?.autoGenerate ? undefined : body?.newPassword;

    if (!body?.autoGenerate && typeof rawPassword === 'string' && rawPassword.trim() !== '' && rawPassword.trim().length < 6) {
      return NextResponse.json(
        { success: false, error: 'Mật khẩu mới phải có tối thiểu 6 ký tự.' },
        { status: 400 }
      );
    }

    const result = await UsersRepository.resetUserPassword(params.id, rawPassword);
    if (!result) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy người dùng.' }, { status: 404 });
    }

    await invalidateUserSessionCache(params.id);

    const res = NextResponse.json(
      {
        success: true,
        data: {
          userId: result.user.id,
          email: result.user.email,
          name: result.user.name,
          role: result.user.role,
          sessionsRevoked: true,
        },
        generatedPassword: result.generatedPassword,
      },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store' },
      }
    );

    // If super_admin reset their own password, immediately issue a fresh session cookie so they don't get locked out.
    if (params.id === auth.user.id) {
      const freshUser = await findUserById(auth.user.id);
      if (freshUser) {
        const session = await createSession(freshUser, req);
        attachSessionCookie(res, session.token);
      }
    }

    return res;
  } catch (error: any) {
    const status = Number(error?.statusCode) || 400;
    return NextResponse.json({ success: false, error: error.message }, { status });
  }
}

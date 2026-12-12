import { NextRequest, NextResponse } from 'next/server';
import { verifyPassword } from '@/lib/auth/password';
import {
  attachSessionCookie,
  createSession,
  findUserByEmail,
} from '@/lib/auth/session';
import { getRoleDefaultPath } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !password) {
      return NextResponse.json(
        { success: false, error: 'Vui lòng nhập đầy đủ Email và Mật khẩu.' },
        { status: 400 }
      );
    }

    const user = await findUserByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { success: false, error: 'Email hoặc mật khẩu không chính xác.' },
        { status: 401 }
      );
    }

    if (user.status !== 'active') {
      return NextResponse.json(
        { success: false, error: 'Tài khoản của bạn đang bị tạm khóa. Vui lòng liên hệ Quản trị viên.' },
        { status: 403 }
      );
    }

    const { token } = await createSession(user, req);
    const authUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      avatar: user.avatar,
      role: user.role,
      adminRole: user.adminRole,
      title: user.title,
      phone: user.phone,
    };

    const res = NextResponse.json({
      success: true,
      user: authUser,
      redirectPath: getRoleDefaultPath(authUser),
    });
    attachSessionCookie(res, token);
    return res;
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Lỗi xác thực hệ thống.' },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/rbac';
import { hashPassword, verifyPassword } from '@/lib/auth/password';
import {
  attachSessionCookie,
  createSession,
  findUserById,
  revokeUserSessions,
} from '@/lib/auth/session';
import { isDbReachable, query } from '@/lib/db/client';
import { getMemoryStore } from '@/lib/db/memoryStore';
import { markMemoryStoreDirty } from '@/lib/db/persistence';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    if (!currentPassword || newPassword.length < 6) {
      return NextResponse.json(
        { success: false, error: 'Mật khẩu mới phải có tối thiểu 6 ký tự.' },
        { status: 400 }
      );
    }

    const userRecord = await findUserById(auth.user.id);
    if (!userRecord || !verifyPassword(currentPassword, userRecord.passwordHash)) {
      return NextResponse.json(
        { success: false, error: 'Mật khẩu hiện tại không chính xác.' },
        { status: 400 }
      );
    }

    const newHash = hashPassword(newPassword);

    if (await isDbReachable()) {
      await query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [newHash, userRecord.id]);
    } else {
      const memUser = getMemoryStore().users.find((u) => u.id === userRecord.id);
      if (memUser) {
        memUser.passwordHash = newHash;
        markMemoryStoreDirty('auth.changePassword');
      }
    }

    // Revoke older sessions and issue a fresh cookie for this session
    await revokeUserSessions(userRecord.id);
    const { token } = await createSession(userRecord, req);

    const res = NextResponse.json({
      success: true,
      message: 'Đã cập nhật mật khẩu thành công!',
    });
    attachSessionCookie(res, token);
    return res;
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Không thể đổi mật khẩu.' },
      { status: 500 }
    );
  }
}

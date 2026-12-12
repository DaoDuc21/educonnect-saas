import { NextRequest, NextResponse } from 'next/server';
import { UsersRepository } from '@/lib/db/repositories/users.repository';
import { requireAdminRoles, requireAuth } from '@/lib/auth/rbac';
import { invalidateUserSessionCache } from '@/lib/auth/session';
import { sanitizeAvatarUrl } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const body = await req.json();

  // Status suspension/activation requires super_admin and cannot self-suspend
  if (body.status === 'active' || body.status === 'suspended') {
    const adminCheck = await requireAdminRoles(req, ['super_admin']);
    if (!adminCheck.ok) return adminCheck.response;
    if (params.id === auth.user.id && body.status === 'suspended') {
      return NextResponse.json(
        { success: false, error: 'Không thể tự tạm khóa tài khoản của chính mình.' },
        { status: 400 }
      );
    }
    const ok = await UsersRepository.updateUserStatus(params.id, body.status);
    if (!ok) return NextResponse.json({ success: false, error: 'Không tìm thấy người dùng.' }, { status: 404 });
    await invalidateUserSessionCache(params.id);
    return NextResponse.json({ success: true });
  }

  // Profile self-update (or super_admin updating user)
  if (auth.user.id !== params.id && !(auth.user.role === 'admin' && auth.user.adminRole === 'super_admin')) {
    return NextResponse.json({ success: false, error: 'Không có quyền cập nhật hồ sơ này.' }, { status: 403 });
  }

  if (typeof body.avatar === 'string' && body.avatar.trim() !== '' && !sanitizeAvatarUrl(body.avatar)) {
    return NextResponse.json(
      { success: false, error: 'Định dạng ảnh đại diện không hợp lệ hoặc vượt quá dung lượng cho phép.' },
      { status: 400 }
    );
  }

  const ok = await UsersRepository.updateProfile(params.id, body);
  if (!ok) return NextResponse.json({ success: false, error: 'Không tìm thấy người dùng.' }, { status: 404 });
  await invalidateUserSessionCache(params.id);
  return NextResponse.json({ success: true });
}

import { NextRequest, NextResponse } from 'next/server';
import { OperationsRepository } from '@/lib/db/repositories/operations.repository';
import { hasTutorPermission, requireAuth } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  if (auth.user.role === 'tutor' && !(await hasTutorPermission('tutor.messages.use'))) {
    return NextResponse.json(
      { success: false, error: 'Giảng viên/Gia sư chưa được cấp quyền sử dụng hộp thư trao đổi.', code: 'TUTOR_PERMISSION_DENIED' },
      { status: 403 }
    );
  }

  const body = await req.json();
  const updated = await OperationsRepository.updateConversation(params.id, body);
  if (!updated) {
    return NextResponse.json({ success: false, error: 'Không tìm thấy kênh trao đổi.' }, { status: 404 });
  }
  return NextResponse.json({ success: true, data: updated });
}

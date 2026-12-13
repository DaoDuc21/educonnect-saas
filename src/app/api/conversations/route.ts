import { NextRequest, NextResponse } from 'next/server';
import { OperationsRepository } from '@/lib/db/repositories/operations.repository';
import { hasTutorPermission, requireAuth } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  if (auth.user.role === 'tutor' && !(await hasTutorPermission('tutor.messages.use'))) {
    return NextResponse.json(
      { success: false, error: 'Giảng viên/Gia sư chưa được cấp quyền sử dụng hộp thư trao đổi.', code: 'TUTOR_PERMISSION_DENIED' },
      { status: 403 }
    );
  }

  const data = await OperationsRepository.listConversations(auth.user);
  return NextResponse.json({ success: true, ...data });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  if (auth.user.role === 'tutor' && !(await hasTutorPermission('tutor.messages.use'))) {
    return NextResponse.json(
      { success: false, error: 'Giảng viên/Gia sư chưa được cấp quyền sử dụng hộp thư trao đổi.', code: 'TUTOR_PERMISSION_DENIED' },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const created = await OperationsRepository.createConversation(
      body.title || 'Kênh trao đổi mới',
      body.type || 'group',
      Array.isArray(body.participantIds) ? body.participantIds : [],
      auth.user
    );
    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

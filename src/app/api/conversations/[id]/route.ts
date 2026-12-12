import { NextRequest, NextResponse } from 'next/server';
import { OperationsRepository } from '@/lib/db/repositories/operations.repository';
import { requireAuth } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const updated = await OperationsRepository.updateConversation(params.id, body);
  if (!updated) {
    return NextResponse.json({ success: false, error: 'Không tìm thấy kênh trao đổi.' }, { status: 404 });
  }
  return NextResponse.json({ success: true, data: updated });
}

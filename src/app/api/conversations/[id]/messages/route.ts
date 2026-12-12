import { NextRequest, NextResponse } from 'next/server';
import { OperationsRepository } from '@/lib/db/repositories/operations.repository';
import { requireAuth } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    if (!body.content?.trim() && !body.attachmentUrl?.trim()) {
      return NextResponse.json({ success: false, error: 'Nội dung tin nhắn không được trống.' }, { status: 400 });
    }
    const msg = await OperationsRepository.sendMessage(
      params.id,
      auth.user,
      body.content || '',
      body.attachmentUrl,
      body.attachmentName
    );
    return NextResponse.json({ success: true, data: msg }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

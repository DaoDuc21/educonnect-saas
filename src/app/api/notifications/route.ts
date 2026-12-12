import { NextRequest, NextResponse } from 'next/server';
import { OperationsRepository } from '@/lib/db/repositories/operations.repository';
import { requireAuth } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const data = await OperationsRepository.listNotifications(auth.user);
  return NextResponse.json({ success: true, data });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const body = await req.json();
  if (body.markAll) {
    await OperationsRepository.markAllNotificationsRead(auth.user);
  } else if (body.id) {
    await OperationsRepository.markNotificationRead(body.id);
  }
  const data = await OperationsRepository.listNotifications(auth.user);
  return NextResponse.json({ success: true, data });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const id = req.nextUrl.searchParams.get('id');
  if (id) {
    await OperationsRepository.deleteNotification(id);
  } else if (req.nextUrl.searchParams.get('clearAll') === '1') {
    const visible = await OperationsRepository.listNotifications(auth.user);
    for (const n of visible) {
      await OperationsRepository.deleteNotification(n.id);
    }
  }
  const data = await OperationsRepository.listNotifications(auth.user);
  return NextResponse.json({ success: true, data });
}

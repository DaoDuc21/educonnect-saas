import { NextRequest, NextResponse } from 'next/server';
import { OperationsRepository } from '@/lib/db/repositories/operations.repository';
import { requireAuth } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const q = req.nextUrl.searchParams.get('q') || '';
  const data = await OperationsRepository.globalSearch(q, auth.user);
  return NextResponse.json({ success: true, data });
}

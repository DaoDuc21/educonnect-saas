import { NextRequest, NextResponse } from 'next/server';
import { UsersRepository } from '@/lib/db/repositories/users.repository';
import { requireAdminRoles } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAdminRoles(req, ['super_admin', 'academic_coordinator']);
  if (!auth.ok) return auth.response;

  const data = await UsersRepository.listAdminAccounts();
  return NextResponse.json({ success: true, data });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminRoles(req, ['super_admin']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    if (!body.name?.trim() || !body.email?.trim()) {
      return NextResponse.json({ success: false, error: 'Họ tên và Email là bắt buộc.' }, { status: 400 });
    }
    const created = await UsersRepository.createAdminAccount(body);
    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

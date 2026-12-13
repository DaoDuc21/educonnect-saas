import { NextRequest, NextResponse } from 'next/server';
import { UsersRepository } from '@/lib/db/repositories/users.repository';
import { requireAdminRoles } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAdminRoles(req, ['super_admin', 'academic_coordinator', 'admissions']);
  if (!auth.ok) return auth.response;

  const data = await UsersRepository.listParents();
  return NextResponse.json({ success: true, data });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminRoles(req, ['super_admin', 'academic_coordinator']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    if (!body.name?.trim() || !body.email?.trim()) {
      return NextResponse.json(
        { success: false, error: 'Họ tên và Email phụ huynh là bắt buộc.' },
        { status: 400 }
      );
    }
    const result = await UsersRepository.createParent(body);
    return NextResponse.json(
      {
        success: true,
        data: result.parent,
        generatedPassword: result.generatedPassword,
      },
      {
        status: 201,
        headers: { 'Cache-Control': 'no-store' },
      }
    );
  } catch (error: any) {
    const status = Number(error?.statusCode) || 400;
    return NextResponse.json({ success: false, error: error.message }, { status });
  }
}

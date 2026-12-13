import { NextRequest, NextResponse } from 'next/server';
import { UsersRepository } from '@/lib/db/repositories/users.repository';
import { requireAdminRoles, requireAuth } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  let students = await UsersRepository.listStudents(
    auth.user.role === 'parent' ? auth.user.id : undefined
  );
  if (auth.user.role === 'student') {
    students = students.filter((s) => s.id === auth.user.id);
  }
  return NextResponse.json({ success: true, data: students });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminRoles(req, ['super_admin', 'academic_coordinator']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    if (!body.name?.trim()) {
      return NextResponse.json(
        { success: false, error: 'Tên học sinh là bắt buộc.' },
        { status: 400 }
      );
    }
    const result = await UsersRepository.createStudent(body);
    return NextResponse.json(
      {
        success: true,
        data: result.student,
        generatedPassword: result.generatedPassword,
        createdParent: result.createdParent,
        parentGeneratedPassword: result.parentGeneratedPassword,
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

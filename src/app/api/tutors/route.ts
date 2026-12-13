import { NextRequest, NextResponse } from 'next/server';
import { UsersRepository } from '@/lib/db/repositories/users.repository';
import { hasTutorPermission, requireAuth } from '@/lib/auth/rbac';
import { requireAdminRoles } from '@/lib/auth/rbac';
import type { Tutor } from '@/types';

export const dynamic = 'force-dynamic';

function maskSensitiveTutorFields(tutor: Tutor, canViewOwnSalary: boolean, currentUserId: string): Tutor {
  if (canViewOwnSalary && tutor.id === currentUserId) {
    return tutor;
  }
  return {
    ...tutor,
    hourlyRate: 0,
    completedHoursThisMonth: 0,
    totalEarningsThisMonth: 0,
    salaryStatus: undefined,
    hourlyRateNotes: undefined,
    approvedAt: undefined,
    approvedBy: undefined,
  };
}

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const data = await UsersRepository.listTutors();
  if (auth.user.role === 'admin') {
    return NextResponse.json({ success: true, data });
  }

  const canViewOwnSalary =
    auth.user.role === 'tutor' ? await hasTutorPermission('tutor.earnings.view') : false;

  const safeData = data.map((t) => maskSensitiveTutorFields(t, canViewOwnSalary, auth.user.id));
  return NextResponse.json({ success: true, data: safeData });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminRoles(req, ['super_admin']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    if (!body.name?.trim() || !body.email?.trim()) {
      return NextResponse.json(
        { success: false, error: 'Tên và email giảng viên/gia sư là bắt buộc.' },
        { status: 400 }
      );
    }
    const result = await UsersRepository.createTutor(body);
    return NextResponse.json(
      {
        success: true,
        data: result.tutor,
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

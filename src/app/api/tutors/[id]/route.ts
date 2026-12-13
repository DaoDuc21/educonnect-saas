import { NextRequest, NextResponse } from 'next/server';
import { UsersRepository } from '@/lib/db/repositories/users.repository';
import { OperationsRepository } from '@/lib/db/repositories/operations.repository';
import { hasTutorPermission, requireAdminRoles, requireAuth } from '@/lib/auth/rbac';
import { invalidateUserSessionCache } from '@/lib/auth/session';
import { formatVND } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const tutors = await UsersRepository.listTutors();
  const tutor = tutors.find((t) => t.id === params.id);
  if (!tutor) {
    return NextResponse.json({ success: false, error: 'Không tìm thấy giảng viên/gia sư.' }, { status: 404 });
  }

  if (auth.user.role === 'admin') {
    return NextResponse.json({ success: true, data: tutor });
  }

  const canViewSalary =
    auth.user.role === 'tutor' &&
    auth.user.id === tutor.id &&
    (await hasTutorPermission('tutor.earnings.view'));

  if (!canViewSalary) {
    return NextResponse.json({
      success: true,
      data: {
        ...tutor,
        hourlyRate: 0,
        completedHoursThisMonth: 0,
        totalEarningsThisMonth: 0,
        salaryStatus: undefined,
        hourlyRateNotes: undefined,
        approvedAt: undefined,
        approvedBy: undefined,
      },
    });
  }

  return NextResponse.json({ success: true, data: tutor });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAdminRoles(req, ['super_admin']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const updated = await UsersRepository.updateTutorProfile(params.id, {
      ...body,
      approvedBy:
        body.salaryStatus === 'approved'
          ? `${auth.user.name} (${auth.user.title})`
          : undefined,
    });
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy giảng viên/gia sư.' }, { status: 404 });
    }

    await invalidateUserSessionCache(params.id);

    if (body.salaryStatus === 'approved') {
      await OperationsRepository.addNotification({
        title: 'Thù lao giảng dạy đã được duyệt',
        message: `Thù lao giảng dạy (${formatVND(updated.totalEarningsThisMonth)}) của ${updated.name} đã được Ban Giám Đốc phê duyệt.`,
        type: 'success',
        targetRole: 'tutor',
        targetUserId: updated.id,
        targetTab: 'earnings',
        entityId: updated.id,
      });
    }

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    const status = Number(error?.statusCode) || 400;
    return NextResponse.json({ success: false, error: error.message }, { status });
  }
}

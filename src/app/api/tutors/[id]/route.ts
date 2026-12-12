import { NextRequest, NextResponse } from 'next/server';
import { UsersRepository } from '@/lib/db/repositories/users.repository';
import { OperationsRepository } from '@/lib/db/repositories/operations.repository';
import { requireAdminRoles } from '@/lib/auth/rbac';
import { formatVND } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAdminRoles(req, ['super_admin']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const updated = await UsersRepository.updateTutorSalary(params.id, {
      hourlyRate: body.hourlyRate,
      hourlyRateNotes: body.hourlyRateNotes,
      salaryStatus: body.salaryStatus,
      approvedBy: `${auth.user.name} (${auth.user.title})`,
    });
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy giảng viên.' }, { status: 404 });
    }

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
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

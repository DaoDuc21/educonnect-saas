import { NextRequest, NextResponse } from 'next/server';
import { ScheduleRepository } from '@/lib/db/repositories/schedule.repository';
import { requireAdminRoles } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAdminRoles(req, ['super_admin', 'academic_coordinator']);
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const status = body.status === 'maintenance' ? 'maintenance' : 'active';
  const updated = await ScheduleRepository.updateClassroomStatus(params.id, status);
  if (!updated) {
    return NextResponse.json({ success: false, error: 'Không tìm thấy phòng học.' }, { status: 404 });
  }
  return NextResponse.json({ success: true, data: updated });
}

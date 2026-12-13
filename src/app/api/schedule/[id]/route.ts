import { NextRequest, NextResponse } from 'next/server';
import { ScheduleRepository } from '@/lib/db/repositories/schedule.repository';
import { hasTutorPermission, requireAdminRoles, requireAuth } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const isWhiteboardOrSlidesOnly =
      Object.keys(body).every((k) => k === 'whiteboardData' || k === 'slidesData' || k === 'onlineMeetingUrl');

    if (!isWhiteboardOrSlidesOnly) {
      const adminCheck = await requireAdminRoles(req, ['super_admin', 'academic_coordinator']);
      if (!adminCheck.ok) return adminCheck.response;
    } else if (auth.user.role === 'tutor') {
      if (!(await hasTutorPermission('tutor.schedule.view'))) {
        return NextResponse.json(
          { success: false, error: 'Giảng viên/Gia sư chưa được cấp quyền thao tác lớp học.', code: 'TUTOR_PERMISSION_DENIED' },
          { status: 403 }
        );
      }
      const all = await ScheduleRepository.listAll();
      const targetEv = all.find((e) => e.id === params.id);
      if (targetEv && targetEv.tutorId !== auth.user.id) {
        return NextResponse.json({ success: false, error: 'Bạn không phụ trách buổi học này.' }, { status: 403 });
      }
    } else if (auth.user.role !== 'admin') {
      return NextResponse.json({ success: false, error: 'Không có quyền cập nhật nội dung buổi học.' }, { status: 403 });
    }

    // If changing time/date/room/tutor, validate conflicts
    if (body.startTime || body.endTime || body.dateStr || body.room || body.tutorId || body.dayOfWeek) {
      const all = await ScheduleRepository.listAll();
      const current = all.find((e) => e.id === params.id);
      if (!current) {
        return NextResponse.json({ success: false, error: 'Không tìm thấy buổi học.' }, { status: 404 });
      }
      const conflict = await ScheduleRepository.checkConflict(
        body.tutorId ?? current.tutorId,
        body.room ?? current.room,
        body.dateStr ?? current.dateStr,
        body.startTime ?? current.startTime,
        body.endTime ?? current.endTime,
        params.id,
        body.dayOfWeek ?? current.dayOfWeek,
        body.studentIds ?? current.studentIds
      );
      if (conflict.hasConflict) {
        return NextResponse.json({ success: false, error: conflict.message, conflict }, { status: 409 });
      }
    }

    const updated = await ScheduleRepository.update(params.id, body);
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy buổi học.' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAdminRoles(req, ['super_admin', 'academic_coordinator']);
  if (!auth.ok) return auth.response;

  const cancelled = await ScheduleRepository.cancel(params.id);
  if (!cancelled) {
    return NextResponse.json({ success: false, error: 'Không tìm thấy buổi học.' }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}

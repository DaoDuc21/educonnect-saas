import { NextRequest, NextResponse } from 'next/server';
import { ScheduleRepository } from '@/lib/db/repositories/schedule.repository';
import { OperationsRepository } from '@/lib/db/repositories/operations.repository';
import { UsersRepository } from '@/lib/db/repositories/users.repository';
import { hasTutorPermission, requireAdminRoles, requireAuth } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  try {
    const startDate = req.nextUrl.searchParams.get('startDate');
    const endDate = req.nextUrl.searchParams.get('endDate');

    let events =
      startDate && endDate
        ? await ScheduleRepository.listByDateRange(startDate, endDate)
        : await ScheduleRepository.listAll();

    if (auth.user.role === 'student') {
      events = events.filter((e) => e.studentIds.includes(auth.user.id));
    } else if (auth.user.role === 'parent') {
      const children = await UsersRepository.listStudents(auth.user.id);
      const childIds = new Set(children.map((c) => c.id));
      events = events.filter((e) => e.studentIds.some((sid) => childIds.has(sid)));
    } else if (auth.user.role === 'tutor') {
      if (!(await hasTutorPermission('tutor.schedule.view'))) {
        return NextResponse.json(
          {
            success: false,
            error: 'Giảng viên/Gia sư chưa được cấp quyền xem lịch dạy.',
            code: 'TUTOR_PERMISSION_DENIED',
            requiredPermission: 'tutor.schedule.view',
          },
          { status: 403 }
        );
      }
      events = events.filter((e) => e.tutorId === auth.user.id);
    }

    return NextResponse.json({ success: true, count: events.length, data: events });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();

    // Conflict check mode (can be called by admin/academic)
    if (body.checkOnly) {
      const conflictResult = await ScheduleRepository.checkConflict(
        body.tutorId,
        body.room || '',
        body.dateStr || '',
        body.startTime,
        body.endTime,
        body.excludeEventId,
        body.dayOfWeek,
        body.studentIds
      );
      return NextResponse.json({ success: true, ...conflictResult });
    }

    // Creating a new schedule event requires admin / academic_coordinator
    const adminCheck = await requireAdminRoles(req, ['super_admin', 'academic_coordinator']);
    if (!adminCheck.ok) return adminCheck.response;

    const conflict = await ScheduleRepository.checkConflict(
      body.tutorId,
      body.room || '',
      body.dateStr || '',
      body.startTime,
      body.endTime,
      undefined,
      body.dayOfWeek,
      body.studentIds
    );
    if (conflict.hasConflict) {
      return NextResponse.json({ success: false, error: conflict.message, conflict }, { status: 409 });
    }

    const created = await ScheduleRepository.create(body);

    await OperationsRepository.addNotification({
      title: `Ca dạy mới: ${created.title}`,
      message: `Ca dạy ${created.title} (${created.startTime} - ${created.endTime}) ngày ${created.dateStr} tại ${created.room}.`,
      type: 'schedule',
      targetRole: 'tutor',
      targetUserId: created.tutorId,
      targetTab: 'classes',
      entityId: created.id,
    });

    for (const stuId of created.studentIds) {
      await OperationsRepository.addNotification({
        title: `Lịch học mới: ${created.title}`,
        message: `Buổi học ${created.title} (${created.startTime} - ${created.endTime}) ngày ${created.dateStr} tại ${created.room}.`,
        type: 'schedule',
        targetRole: 'student',
        targetUserId: stuId,
        targetTab: 'student-schedule',
        entityId: created.id,
      });
    }

    return NextResponse.json({ success: true, data: created, warning: conflict.warning }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

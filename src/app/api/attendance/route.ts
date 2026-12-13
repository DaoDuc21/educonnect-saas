import { NextRequest, NextResponse } from 'next/server';
import { AcademicRepository } from '@/lib/db/repositories/academic.repository';
import { ScheduleRepository } from '@/lib/db/repositories/schedule.repository';
import { UsersRepository } from '@/lib/db/repositories/users.repository';
import { hasTutorPermission, requireAuth, requireTutorPermission } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  if (auth.user.role === 'tutor' && !(await hasTutorPermission('tutor.attendance.manage'))) {
    return NextResponse.json(
      {
        success: false,
        error: 'Giảng viên/Gia sư chưa được cấp quyền xem/điểm danh buổi học.',
        code: 'TUTOR_PERMISSION_DENIED',
        requiredPermission: 'tutor.attendance.manage',
      },
      { status: 403 }
    );
  }

  const sessionId = req.nextUrl.searchParams.get('sessionId') || undefined;
  const studentId =
    auth.user.role === 'student'
      ? auth.user.id
      : req.nextUrl.searchParams.get('studentId') || undefined;

  let data = await AcademicRepository.listAttendance(sessionId, studentId);

  if (auth.user.role === 'tutor') {
    const events = await ScheduleRepository.listAll();
    const mySessionIds = new Set(events.filter((e) => e.tutorId === auth.user.id).map((e) => e.id));
    data = data.filter((r) => mySessionIds.has(r.sessionId));
  } else if (auth.user.role === 'parent') {
    const children = await UsersRepository.listStudents(auth.user.id);
    const childIds = new Set(children.map((c) => c.id));
    data = data.filter((r) => childIds.has(r.studentId));
  }

  return NextResponse.json({ success: true, data });
}

export async function POST(req: NextRequest) {
  const auth = await requireTutorPermission(req, 'tutor.attendance.manage');
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const sessionId = body.sessionId;
    const records = Array.isArray(body.records) ? body.records : [];
    if (!sessionId) {
      return NextResponse.json({ success: false, error: 'Thiếu sessionId.' }, { status: 400 });
    }
    if (auth.user.role === 'tutor') {
      const events = await ScheduleRepository.listAll();
      const targetEvent = events.find((e) => e.id === sessionId);
      if (targetEvent && targetEvent.tutorId !== auth.user.id) {
        return NextResponse.json(
          { success: false, error: 'Bạn chỉ có thể điểm danh lớp học do mình phụ trách.' },
          { status: 403 }
        );
      }
    }
    const saved = await AcademicRepository.saveSessionAttendance(sessionId, records);
    return NextResponse.json({ success: true, data: saved });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

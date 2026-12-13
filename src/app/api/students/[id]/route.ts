import { NextRequest, NextResponse } from 'next/server';
import { UsersRepository } from '@/lib/db/repositories/users.repository';
import { AcademicRepository } from '@/lib/db/repositories/academic.repository';
import { OperationsRepository } from '@/lib/db/repositories/operations.repository';
import { ScheduleRepository } from '@/lib/db/repositories/schedule.repository';
import { requireAdminRoles, requireAuth } from '@/lib/auth/rbac';
import { invalidateUserSessionCache } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const allStudents = await UsersRepository.listStudents();
  const student = allStudents.find((s) => s.id === params.id);
  if (!student) {
    return NextResponse.json({ success: false, error: 'Không tìm thấy học sinh.' }, { status: 404 });
  }

  // Scope enforcement
  if (auth.user.role === 'student' && auth.user.id !== student.id) {
    return NextResponse.json({ success: false, error: 'Không có quyền xem hồ sơ học sinh khác.' }, { status: 403 });
  }
  if (auth.user.role === 'parent' && student.parentId !== auth.user.id) {
    return NextResponse.json({ success: false, error: 'Không có quyền xem hồ sơ học sinh này.' }, { status: 403 });
  }

  const [attendance, hwData, quizSubmissions, allInvoices, events] = await Promise.all([
    AcademicRepository.listAttendance(undefined, student.id),
    AcademicRepository.listHomework(student.id),
    AcademicRepository.listQuizSubmissions(undefined, student.id),
    OperationsRepository.listInvoices({ ...auth.user, role: 'admin', adminRole: 'super_admin' }),
    ScheduleRepository.listAll(),
  ]);

  const studentInvoices =
    auth.user.role === 'admin' && auth.user.adminRole === 'admissions'
      ? []
      : allInvoices.filter((i) => i.studentId === student.id);

  const studentEvents = events.filter((e) => e.studentIds.includes(student.id));

  const totalAtt = attendance.length;
  const presentCount = attendance.filter((a) => a.status === 'present' || a.status === 'late').length;
  const attendanceRate = totalAtt > 0 ? Math.round((presentCount / totalAtt) * 100) : null;

  const gradedSubs = hwData.submissions.filter((s) => s.status === 'graded' && typeof s.score === 'number');
  const avgHomeworkScore =
    gradedSubs.length > 0
      ? Math.round(
          (gradedSubs.reduce((acc, s) => {
            const hw = hwData.assignments.find((h) => h.id === s.homeworkId);
            const scale = hw?.totalScore || 10;
            return acc + ((s.score ?? 0) / scale) * 10;
          }, 0) /
            gradedSubs.length) *
            10
        ) / 10
      : null;

  return NextResponse.json({
    success: true,
    data: {
      student,
      attendance,
      attendanceRate,
      homeworkAssignments: hwData.assignments,
      homeworkSubmissions: hwData.submissions,
      avgHomeworkScore,
      quizSubmissions,
      invoices: studentInvoices,
      events: studentEvents,
    },
  });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAdminRoles(req, ['super_admin', 'academic_coordinator']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const updated = await UsersRepository.updateStudent(params.id, body);
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy học sinh.' }, { status: 404 });
    }
    await invalidateUserSessionCache(params.id);
    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    const status = Number(error?.statusCode) || 400;
    return NextResponse.json({ success: false, error: error.message }, { status });
  }
}

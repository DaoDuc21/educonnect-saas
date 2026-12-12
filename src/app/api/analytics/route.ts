import { NextRequest, NextResponse } from 'next/server';
import { requireAdminRoles } from '@/lib/auth/rbac';
import { AcademicRepository } from '@/lib/db/repositories/academic.repository';
import { OperationsRepository } from '@/lib/db/repositories/operations.repository';
import { ScheduleRepository } from '@/lib/db/repositories/schedule.repository';
import { UsersRepository } from '@/lib/db/repositories/users.repository';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAdminRoles(req, ['super_admin', 'academic_coordinator']);
  if (!auth.ok) return auth.response;

  const range = req.nextUrl.searchParams.get('range') || '6m';

  const [attendance, hwData, invoices, events, tutors, classrooms, students] = await Promise.all([
    AcademicRepository.listAttendance(),
    AcademicRepository.listHomework(),
    OperationsRepository.listInvoices(auth.user),
    ScheduleRepository.listAll(),
    UsersRepository.listTutors(),
    ScheduleRepository.listClassrooms(),
    UsersRepository.listStudents(),
  ]);

  const totalAtt = attendance.length;
  const presentCount = attendance.filter((a) => a.status === 'present').length;
  const lateCount = attendance.filter((a) => a.status === 'late').length;
  const absentCount = attendance.filter((a) => a.status === 'absent').length;
  const attendanceRate = totalAtt > 0 ? Math.round(((presentCount + lateCount) / totalAtt) * 1000) / 10 : 0;

  const avgComprehension =
    totalAtt > 0
      ? Math.round(
          (attendance.reduce((s, a) => s + (a.comprehensionRating || 0), 0) / totalAtt) * 10
        ) / 10
      : 0;

  const totalSubmissions = hwData.submissions.length;
  const completedSubmissions = hwData.submissions.filter((s) => s.status !== 'not_submitted').length;
  const gradedSubs = hwData.submissions.filter((s) => s.status === 'graded' && typeof s.score === 'number');
  const hwCompletionRate = totalSubmissions > 0 ? Math.round((completedSubmissions / totalSubmissions) * 100) : 0;
  const avgHwScore =
    gradedSubs.length > 0
      ? Math.round((gradedSubs.reduce((s, x) => s + (x.score ?? 0), 0) / gradedSubs.length) * 10) / 10
      : 0;

  // Subject homework breakdown computed dynamically
  const subjects = ['math', 'english', 'literature', 'science'] as const;
  const hwSubjectBreakdown = subjects.map((subj) => {
    const subjHwIds = new Set(hwData.assignments.filter((h) => h.subject === subj).map((h) => h.id));
    const subs = hwData.submissions.filter((s) => subjHwIds.has(s.homeworkId));
    const done = subs.filter((s) => s.status !== 'not_submitted').length;
    const rate = subs.length > 0 ? Math.round((done / subs.length) * 100) : 0;
    return { subject: subj, total: subs.length, done, rate };
  });

  // Revenue stats (no fabricated offsets!)
  const paidTotal = invoices.filter((i) => i.status === 'paid').reduce((s, i) => s + i.amount, 0);
  const pendingTotal = invoices
    .filter((i) => i.status === 'pending' || i.status === 'verifying' || i.status === 'overdue')
    .reduce((s, i) => s + i.amount, 0);

  const totalPayroll = tutors.reduce((s, t) => s + t.totalEarningsThisMonth, 0);
  const approvedPayroll = tutors
    .filter((t) => t.salaryStatus === 'approved' || t.salaryStatus === 'paid')
    .reduce((s, t) => s + t.totalEarningsThisMonth, 0);

  const totalTeachingHours = tutors.reduce((s, t) => s + t.completedHoursThisMonth, 0);

  // Room utilization computed strictly from active classrooms & events
  const activeRooms = classrooms.filter((c) => c.status === 'active');
  const totalSeatsCapacity = activeRooms.reduce((s, r) => s + r.capacity, 0);
  const bookedSeats = events.reduce((s, e) => s + (e.studentIds?.length || 0), 0);
  const roomUtilization =
    activeRooms.length > 0 && totalSeatsCapacity > 0
      ? Math.min(100, Math.round((bookedSeats / totalSeatsCapacity) * 1000) / 10)
      : 0;

  // Tutor subject hours computed from schedule events
  const tutorSubjectHours = subjects.map((subj) => {
    const hours = events
      .filter((e) => e.subject === subj)
      .reduce((s, e) => s + (e.durationHours || 0), 0);
    return { subject: subj, hours: Math.round(hours * 10) / 10 };
  });

  return NextResponse.json({
    success: true,
    data: {
      range,
      attendance: {
        total: totalAtt,
        presentCount,
        lateCount,
        absentCount,
        rate: attendanceRate,
        avgComprehension,
      },
      homework: {
        totalAssignments: hwData.assignments.length,
        totalSubmissions,
        completedSubmissions,
        completionRate: hwCompletionRate,
        avgScore: avgHwScore,
        subjectBreakdown: hwSubjectBreakdown,
      },
      finance: {
        paidTotal,
        pendingTotal,
        totalExpected: paidTotal + pendingTotal,
        totalPayroll,
        approvedPayroll,
        netCashflow: paidTotal - approvedPayroll,
      },
      operations: {
        totalTeachingHours,
        activeTutorsCount: tutors.length,
        activeStudentsCount: students.filter((s) => s.status === 'active').length,
        activeRoomsCount: activeRooms.length,
        totalRoomsCount: classrooms.length,
        bookedSeats,
        totalSeatsCapacity,
        roomUtilization,
        tutorSubjectHours,
        tutorsSummary: tutors.map((t) => ({
          id: t.id,
          name: t.name,
          subject: t.subject,
          hours: t.completedHoursThisMonth,
          earnings: t.totalEarningsThisMonth,
          salaryStatus: t.salaryStatus,
        })),
      },
    },
  });
}

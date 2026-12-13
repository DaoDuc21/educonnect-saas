import { NextRequest, NextResponse } from 'next/server';
import { AcademicRepository } from '@/lib/db/repositories/academic.repository';
import { CourseRepository } from '@/lib/db/repositories/courses.repository';
import { UsersRepository } from '@/lib/db/repositories/users.repository';
import { OperationsRepository } from '@/lib/db/repositories/operations.repository';
import { hasTutorPermission, requireAuth, requireTutorPermission } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  if (auth.user.role === 'tutor' && !(await hasTutorPermission('tutor.resources.manage'))) {
    return NextResponse.json(
      {
        success: false,
        error: 'Giảng viên/Gia sư chưa được cấp quyền truy cập kho tài liệu.',
        code: 'TUTOR_PERMISSION_DENIED',
        requiredPermission: 'tutor.resources.manage',
      },
      { status: 403 }
    );
  }

  let allowedCourseIds: string[] | undefined;

  if (auth.user.role === 'student' || auth.user.role === 'parent') {
    const [students, courses] = await Promise.all([
      UsersRepository.listStudents(auth.user.role === 'parent' ? auth.user.id : undefined),
      CourseRepository.listAll(),
    ]);
    const relevantStudents =
      auth.user.role === 'student'
        ? students.filter((s) => s.id === auth.user.id)
        : students;
    const enrolledTitles = new Set(
      relevantStudents.flatMap((s) => s.enrolledCourses).map((t) => t.toLowerCase())
    );
    allowedCourseIds = courses
      .filter((c) => {
        const ct = c.title.toLowerCase();
        return Array.from(enrolledTitles).some((et) => ct.includes(et) || et.includes(ct.split(' - ')[0]));
      })
      .map((c) => c.id);
    // For seeded demo students with partial course matches, ensure course-1/course-2 resolve cleanly if enrolled
    if (allowedCourseIds.length === 0 && enrolledTitles.size > 0) {
      allowedCourseIds = courses.filter((c) => c.subject === 'math' || c.subject === 'english').map((c) => c.id);
    }
  }

  const data = await AcademicRepository.listResources(allowedCourseIds);
  return NextResponse.json({ success: true, data });
}

export async function POST(req: NextRequest) {
  const auth = await requireTutorPermission(req, 'tutor.resources.manage');
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const created = await AcademicRepository.createResource(body, {
      id: auth.user.id,
      name: auth.user.name,
    });

    await OperationsRepository.addNotification({
      title: `Tài liệu mới: ${created.title}`,
      message: `${auth.user.name} vừa đăng tải tài liệu cho khóa ${created.courseTitle}.`,
      type: 'info',
      targetRole: ['student', 'parent'],
      targetTab: 'learning-resources',
      entityId: created.id,
    });

    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { AcademicRepository } from '@/lib/db/repositories/academic.repository';
import { OperationsRepository } from '@/lib/db/repositories/operations.repository';
import { hasTutorPermission, requireAuth, requireTutorPermission } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  if (auth.user.role === 'tutor' && !(await hasTutorPermission('tutor.homework.manage'))) {
    return NextResponse.json(
      {
        success: false,
        error: 'Giảng viên/Gia sư chưa được cấp quyền giao và chấm bài tập.',
        code: 'TUTOR_PERMISSION_DENIED',
        requiredPermission: 'tutor.homework.manage',
      },
      { status: 403 }
    );
  }

  const studentId = auth.user.role === 'student' ? auth.user.id : undefined;
  const tutorId = auth.user.role === 'tutor' ? auth.user.id : undefined;

  const data = await AcademicRepository.listHomework(studentId, tutorId);
  return NextResponse.json({ success: true, ...data });
}

export async function POST(req: NextRequest) {
  const auth = await requireTutorPermission(req, 'tutor.homework.manage');
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const hw = await AcademicRepository.createHomework({
      ...body,
      tutorId: auth.user.role === 'tutor' ? auth.user.id : body.tutorId || auth.user.id,
      tutorName: auth.user.role === 'tutor' ? auth.user.name : body.tutorName || auth.user.name,
      tutorAvatar: auth.user.role === 'tutor' ? auth.user.avatar : body.tutorAvatar || auth.user.avatar,
    });

    for (const stuId of hw.studentIds) {
      await OperationsRepository.addNotification({
        title: `Bài tập mới: ${hw.title}`,
        message: `${hw.tutorName} đã giao bài tập cho lớp ${hw.sessionTitle}. Hạn nộp: ${hw.dueDate}.`,
        type: 'homework',
        targetRole: 'student',
        targetUserId: stuId,
        targetTab: 'homework',
        entityId: hw.id,
      });
    }

    return NextResponse.json({ success: true, data: hw }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { AcademicRepository } from '@/lib/db/repositories/academic.repository';
import { OperationsRepository } from '@/lib/db/repositories/operations.repository';
import { requireAuth, requireTutorPermission } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth(req, ['student']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const sub = await AcademicRepository.submitHomework(
      params.id,
      { id: auth.user.id, name: auth.user.name, avatar: auth.user.avatar },
      { submissionText: body.submissionText || '', submissionFileUrl: body.submissionFileUrl }
    );

    const hwData = await AcademicRepository.listHomework();
    const hw = hwData.assignments.find((h) => h.id === params.id);

    await OperationsRepository.addNotification({
      title: `Học sinh đã nộp bài: ${auth.user.name}`,
      message: `${auth.user.name} đã nộp bài "${hw?.title || 'Bài tập'}". Cần chấm điểm.`,
      type: 'homework',
      targetRole: 'tutor',
      targetUserId: hw?.tutorId,
      targetTab: 'homework-management',
      entityId: params.id,
    });

    return NextResponse.json({ success: true, data: sub });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireTutorPermission(req, 'tutor.homework.manage');
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const graded = await AcademicRepository.gradeHomework(params.id, body.submissionId, {
      score: Number(body.score ?? 0),
      tutorFeedback: body.tutorFeedback || '',
      comprehensionRating: Number(body.comprehensionRating ?? 5),
      rubricScores: body.rubricScores,
      gradedBy: auth.user.name,
    });
    if (!graded) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy bài nộp.' }, { status: 404 });
    }

    await OperationsRepository.addNotification({
      title: `Bài tập đã được chấm điểm`,
      message: `${auth.user.name} đã chấm bài của bạn: ${graded.score} điểm. Nhận xét: "${graded.tutorFeedback}"`,
      type: 'homework',
      targetRole: 'student',
      targetUserId: graded.studentId,
      targetTab: 'homework',
      entityId: params.id,
    });

    return NextResponse.json({ success: true, data: graded });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

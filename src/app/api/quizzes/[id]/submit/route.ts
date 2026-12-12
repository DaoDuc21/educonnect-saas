import { NextRequest, NextResponse } from 'next/server';
import { AcademicRepository } from '@/lib/db/repositories/academic.repository';
import { OperationsRepository } from '@/lib/db/repositories/operations.repository';
import { requireAuth } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth(req, ['student']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const rawAnswers = Array.isArray(body.answers) ? body.answers : [];
    const startedAt = typeof body.startedAt === 'string' ? body.startedAt : new Date().toISOString();
    const timeSpentSeconds = Number(body.timeSpentSeconds ?? 0);

    const { submission, quizWithSolutions } = await AcademicRepository.submitQuizAttempt(
      params.id,
      { id: auth.user.id, name: auth.user.name, avatar: auth.user.avatar },
      rawAnswers,
      startedAt,
      timeSpentSeconds
    );

    await OperationsRepository.addNotification({
      title: `Học sinh hoàn thành khảo sát: ${auth.user.name}`,
      message: `${auth.user.name} đã nộp đề "${submission.quizTitle}": Đạt ${submission.score}/10 điểm.`,
      type: 'homework',
      targetRole: 'tutor',
      targetUserId: quizWithSolutions.tutorId,
      targetTab: 'homework-management',
      entityId: params.id,
    });

    return NextResponse.json({
      success: true,
      submission,
      quizWithSolutions,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

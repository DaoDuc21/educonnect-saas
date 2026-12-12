import { NextRequest, NextResponse } from 'next/server';
import { AcademicRepository } from '@/lib/db/repositories/academic.repository';
import { requireAuth } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const isStaff = auth.user.role === 'tutor' || auth.user.role === 'admin';
  const quizzes = await AcademicRepository.listQuizzes(isStaff);
  const submissions = await AcademicRepository.listQuizSubmissions(
    undefined,
    auth.user.role === 'student' ? auth.user.id : undefined
  );

  return NextResponse.json({ success: true, quizzes, submissions });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, ['tutor', 'admin']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    if (!body.title?.trim() || !Array.isArray(body.questions) || body.questions.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Đề thi cần có tiêu đề và ít nhất 1 câu hỏi.' },
        { status: 400 }
      );
    }
    const saved = await AcademicRepository.saveQuiz(body, auth.user.id);
    return NextResponse.json({ success: true, data: saved }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

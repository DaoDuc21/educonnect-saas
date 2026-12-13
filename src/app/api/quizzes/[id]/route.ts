import { NextRequest, NextResponse } from 'next/server';
import { AcademicRepository } from '@/lib/db/repositories/academic.repository';
import { hasTutorPermission, requireAuth, requireTutorPermission } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  if (auth.user.role === 'tutor' && !(await hasTutorPermission('tutor.quizzes.manage'))) {
    return NextResponse.json(
      { success: false, error: 'Giảng viên/Gia sư chưa được cấp quyền quản lý đề thi.', code: 'TUTOR_PERMISSION_DENIED' },
      { status: 403 }
    );
  }

  const isStaff = auth.user.role === 'tutor' || auth.user.role === 'admin';
  let revealAnswers = isStaff;
  if (auth.user.role === 'student' && req.nextUrl.searchParams.get('review') === '1') {
    const subs = await AcademicRepository.listQuizSubmissions(params.id, auth.user.id);
    if (subs.length > 0) revealAnswers = true;
  }

  const quiz = await AcademicRepository.getQuizById(params.id, revealAnswers);
  if (!quiz) {
    return NextResponse.json({ success: false, error: 'Không tìm thấy đề thi.' }, { status: 404 });
  }
  return NextResponse.json({ success: true, data: quiz });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireTutorPermission(req, 'tutor.quizzes.manage');
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const existing = await AcademicRepository.getQuizById(params.id, true);
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy đề thi.' }, { status: 404 });
    }
    const saved = await AcademicRepository.saveQuiz({ ...existing, ...body, id: params.id }, auth.user.id);
    return NextResponse.json({ success: true, data: saved });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireTutorPermission(req, 'tutor.quizzes.manage');
  if (!auth.ok) return auth.response;

  const deleted = await AcademicRepository.deleteQuiz(params.id);
  if (!deleted) {
    return NextResponse.json({ success: false, error: 'Không tìm thấy đề thi.' }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}

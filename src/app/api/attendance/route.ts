import { NextRequest, NextResponse } from 'next/server';
import { AcademicRepository } from '@/lib/db/repositories/academic.repository';
import { requireAuth } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const sessionId = req.nextUrl.searchParams.get('sessionId') || undefined;
  const studentId =
    auth.user.role === 'student'
      ? auth.user.id
      : req.nextUrl.searchParams.get('studentId') || undefined;

  const data = await AcademicRepository.listAttendance(sessionId, studentId);
  return NextResponse.json({ success: true, data });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, ['tutor', 'admin']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const sessionId = body.sessionId;
    const records = Array.isArray(body.records) ? body.records : [];
    if (!sessionId) {
      return NextResponse.json({ success: false, error: 'Thiếu sessionId.' }, { status: 400 });
    }
    const saved = await AcademicRepository.saveSessionAttendance(sessionId, records);
    return NextResponse.json({ success: true, data: saved });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { ScheduleRepository } from '@/lib/db/repositories/schedule.repository';
import { requireAuth } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const slots = await ScheduleRepository.listTutorAvailability(params.id);
  return NextResponse.json({ success: true, data: slots });
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth(req, ['tutor', 'admin']);
  if (!auth.ok) return auth.response;

  if (auth.user.role === 'tutor' && auth.user.id !== params.id) {
    return NextResponse.json({ success: false, error: 'Bạn chỉ có thể cập nhật lịch rảnh của chính mình.' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const slots = Array.isArray(body.slots) ? body.slots : [];
    const saved = await ScheduleRepository.saveTutorAvailability(params.id, slots);
    return NextResponse.json({ success: true, data: saved });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

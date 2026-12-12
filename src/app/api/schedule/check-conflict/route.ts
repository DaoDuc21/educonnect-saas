import { NextRequest, NextResponse } from 'next/server';
import { ScheduleRepository } from '@/lib/db/repositories/schedule.repository';
import { requireAuth } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const { tutorId, room, dateStr, startTime, endTime, excludeEventId, dayOfWeek, studentIds } = body;

    if (!tutorId || !startTime || !endTime) {
      return NextResponse.json(
        { success: false, error: 'Thiếu thông tin bắt buộc (tutorId, startTime, endTime).' },
        { status: 400 }
      );
    }

    const result = await ScheduleRepository.checkConflict(
      tutorId,
      room || '',
      dateStr || '',
      startTime,
      endTime,
      excludeEventId,
      dayOfWeek,
      studentIds
    );

    return NextResponse.json({ success: true, ...result });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

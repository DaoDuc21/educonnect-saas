import { NextRequest, NextResponse } from 'next/server';
import {
  clearSessionCookie,
  getCurrentUserFromRequest,
  SESSION_COOKIE_NAME,
} from '@/lib/auth/session';
import { getEnabledTutorPermissions } from '@/lib/auth/rbac';
import { UsersRepository } from '@/lib/db/repositories/users.repository';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await getCurrentUserFromRequest(req);
  if (!user) {
    const res = NextResponse.json({ success: false, user: null }, { status: 401 });
    if (req.cookies.get(SESSION_COOKIE_NAME)?.value) {
      clearSessionCookie(res);
    }
    return res;
  }

  if (user.role === 'tutor') {
    const [tutorPermissions, tutors] = await Promise.all([
      getEnabledTutorPermissions(),
      UsersRepository.listTutors(),
    ]);
    const matchedTutor = tutors.find((t) => t.id === user.id);
    const enrichedUser = {
      ...user,
      tutorType: matchedTutor?.tutorType || 'instructor',
      tutorPermissions,
    };
    return NextResponse.json({ success: true, user: enrichedUser, tutorPermissions });
  }

  return NextResponse.json({ success: true, user });
}

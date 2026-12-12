import { NextRequest, NextResponse } from 'next/server';
import {
  clearSessionCookie,
  getCurrentUserFromRequest,
  SESSION_COOKIE_NAME,
} from '@/lib/auth/session';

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
  return NextResponse.json({ success: true, user });
}

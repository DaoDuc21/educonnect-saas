import { NextRequest, NextResponse } from 'next/server';
import { verifySessionPayload } from '@/lib/auth/edge-token';
import {
  clearSessionCookie,
  revokeSession,
  SESSION_COOKIE_NAME,
} from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    const payload = await verifySessionPayload(token);
    if (payload?.sid) {
      await revokeSession(payload.sid);
    }
    const res = NextResponse.json({ success: true });
    clearSessionCookie(res);
    return res;
  } catch {
    const res = NextResponse.json({ success: true });
    clearSessionCookie(res);
    return res;
  }
}

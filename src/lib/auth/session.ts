import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import type { AdminRole, AuthUser, UserRole } from '@/types';
import { isDbReachable, query } from '@/lib/db/client';
import { cache } from '@/lib/db/redis';
import { getMemoryStore } from '@/lib/db/memoryStore';
import type { StoredUserRecord } from '@/lib/db/memoryStore';
import { markMemoryStoreDirty } from '@/lib/db/persistence';
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  signSessionPayload,
  verifySessionPayload,
} from './edge-token';

export { SESSION_COOKIE_NAME, SESSION_TTL_SECONDS };

function mapUserToAuthUser(u: StoredUserRecord): AuthUser {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    avatar: u.avatar,
    role: u.role,
    adminRole: u.adminRole,
    title: u.title,
    phone: u.phone,
  };
}

export async function findUserByEmail(emailInput: string): Promise<StoredUserRecord | null> {
  const email = emailInput.trim().toLowerCase();
  if (!email) return null;

  if (await isDbReachable()) {
    const res = await query(
      `SELECT id, email, password_hash, full_name, avatar_url, role, admin_role, title, phone, department, status, last_login
       FROM users
       WHERE LOWER(email) = $1 AND deleted_at IS NULL
       LIMIT 1`,
      [email]
    );
    if (res.rowCount && res.rows[0]) {
      const r = res.rows[0];
      return {
        id: r.id,
        email: r.email,
        passwordHash: r.password_hash,
        name: r.full_name,
        avatar: r.avatar_url || '',
        role: r.role,
        adminRole: r.admin_role || undefined,
        title: r.title || '',
        phone: r.phone || '',
        department: r.department || '',
        status: r.status || 'active',
        lastLogin: r.last_login ? new Date(r.last_login).toLocaleString('vi-VN') : 'Vừa xong',
      };
    }
    return null;
  }

  const mem = getMemoryStore();
  return mem.users.find((u) => u.email.toLowerCase() === email) || null;
}

export async function findUserById(userId: string): Promise<StoredUserRecord | null> {
  if (!userId) return null;

  if (await isDbReachable()) {
    const res = await query(
      `SELECT id, email, password_hash, full_name, avatar_url, role, admin_role, title, phone, department, status, last_login
       FROM users
       WHERE id = $1 AND deleted_at IS NULL
       LIMIT 1`,
      [userId]
    );
    if (res.rowCount && res.rows[0]) {
      const r = res.rows[0];
      return {
        id: r.id,
        email: r.email,
        passwordHash: r.password_hash,
        name: r.full_name,
        avatar: r.avatar_url || '',
        role: r.role,
        adminRole: r.admin_role || undefined,
        title: r.title || '',
        phone: r.phone || '',
        department: r.department || '',
        status: r.status || 'active',
        lastLogin: r.last_login ? new Date(r.last_login).toLocaleString('vi-VN') : 'Vừa xong',
      };
    }
    return null;
  }

  const mem = getMemoryStore();
  return mem.users.find((u) => u.id === userId) || null;
}

export async function createSession(
  user: StoredUserRecord,
  req?: NextRequest
): Promise<{ token: string; sessionId: string; expiresAt: number }> {
  const sessionId = randomBytes(24).toString('hex');
  const expiresAt = Date.now() + SESSION_TTL_SECONDS * 1000;

  if (await isDbReachable()) {
    await query(
      `INSERT INTO user_sessions (id, user_id, expires_at, ip_address, user_agent)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        sessionId,
        user.id,
        new Date(expiresAt),
        req?.headers.get('x-forwarded-for') || '127.0.0.1',
        req?.headers.get('user-agent') || 'unknown',
      ]
    );
    await query(`UPDATE users SET last_login = NOW() WHERE id = $1`, [user.id]);
  } else {
    const mem = getMemoryStore();
    const revokedBefore = mem.revokedUsersBefore.get(user.id) || 0;
    const createdAt = Math.max(Date.now(), revokedBefore + 1);
    mem.sessions.set(sessionId, {
      id: sessionId,
      userId: user.id,
      expiresAt,
      createdAt,
    });
    const memUser = mem.users.find((u) => u.id === user.id);
    if (memUser) {
      memUser.lastLogin = new Date().toLocaleString('vi-VN');
    }
  }

  const token = await signSessionPayload({
    sid: sessionId,
    uid: user.id,
    role: user.role,
    adminRole: user.adminRole,
    exp: expiresAt,
  });

  return { token, sessionId, expiresAt };
}

export async function invalidateUserSessionCache(_userId?: string): Promise<void> {
  await cache.invalidatePattern('auth:sess:*');
}

export async function revokeSession(sessionId: string): Promise<void> {
  if (!sessionId) return;
  await cache.del(`auth:sess:${sessionId}`);
  if (await isDbReachable()) {
    await query(`DELETE FROM user_sessions WHERE id = $1`, [sessionId]);
  } else {
    const mem = getMemoryStore();
    mem.sessions.delete(sessionId);
    mem.revokedSessions.add(sessionId);
    markMemoryStoreDirty('session.revoke');
  }
}

export async function revokeUserSessions(userId: string): Promise<void> {
  if (!userId) return;
  await invalidateUserSessionCache(userId);
  if (await isDbReachable()) {
    await query(`DELETE FROM user_sessions WHERE user_id = $1`, [userId]);
  } else {
    const mem = getMemoryStore();
    mem.revokedUsersBefore.set(userId, Date.now());
    for (const [sid, sess] of Array.from(mem.sessions.entries())) {
      if (sess.userId === userId) {
        mem.sessions.delete(sid);
        mem.revokedSessions.add(sid);
      }
    }
    markMemoryStoreDirty('session.revokeUser');
  }
}

export async function getCurrentUserFromToken(token?: string | null): Promise<AuthUser | null> {
  const payload = await verifySessionPayload(token);
  if (!payload) return null;

  const sessionCacheKey = `auth:sess:${payload.sid}`;
  const cachedUser = await cache.get<AuthUser>(sessionCacheKey);
  if (cachedUser) {
    return cachedUser;
  }

  let authUser: AuthUser | null = null;

  if (await isDbReachable()) {
    const res = await query(
      `SELECT u.id, u.email, u.password_hash, u.full_name, u.avatar_url, u.role, u.admin_role, u.title, u.phone, u.department, u.status, u.last_login
       FROM user_sessions s
       INNER JOIN users u ON u.id = s.user_id
       WHERE s.id = $1 AND s.user_id = $2 AND s.expires_at > NOW() AND u.deleted_at IS NULL
       LIMIT 1`,
      [payload.sid, payload.uid]
    );
    const r = res.rows[0];
    if (!r || r.status !== 'active') {
      return null;
    }
    authUser = {
      id: r.id,
      email: r.email,
      name: r.full_name,
      avatar: r.avatar_url || '',
      role: r.role,
      adminRole: r.admin_role || undefined,
      title: r.title || '',
      phone: r.phone || '',
    };
  } else {
    const mem = getMemoryStore();
    if (mem.revokedSessions.has(payload.sid) || Date.now() > payload.exp) {
      return null;
    }
    const revokedBefore = mem.revokedUsersBefore.get(payload.uid);
    const issuedAt = payload.exp - SESSION_TTL_SECONDS * 1000;
    if (revokedBefore && issuedAt <= revokedBefore) {
      return null;
    }

    const user = mem.users.find((u) => u.id === payload.uid);
    if (!user || user.status !== 'active') {
      return null;
    }

    // Re-hydrate memory session seamlessly across hot-reloads / server restarts
    // when the HMAC-signed cookie is still valid and not explicitly revoked.
    const existingSess = mem.sessions.get(payload.sid);
    if (!existingSess) {
      mem.sessions.set(payload.sid, {
        id: payload.sid,
        userId: payload.uid,
        expiresAt: payload.exp,
        createdAt: Date.now(),
      });
    } else if (existingSess.userId !== payload.uid || Date.now() > existingSess.expiresAt) {
      return null;
    }

    authUser = mapUserToAuthUser(user);
  }

  await cache.set(sessionCacheKey, authUser, 15);
  return authUser;
}

export async function getCurrentUserFromRequest(req: NextRequest): Promise<AuthUser | null> {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  return getCurrentUserFromToken(token);
}

export async function getCurrentUserFromCookies(): Promise<AuthUser | null> {
  const cookieStore = cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return getCurrentUserFromToken(token);
}

export function attachSessionCookie(res: NextResponse, token: string): void {
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && process.env.ALLOW_INSECURE_HTTP !== 'true',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

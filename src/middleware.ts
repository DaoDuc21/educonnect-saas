import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionPayload } from '@/lib/auth/edge-token';

const PUBLIC_PAGE_PREFIXES = ['/login'];

const PUBLIC_API_RULES: { path: string; methods?: string[] }[] = [
  { path: '/api/health', methods: ['GET'] },
  { path: '/api/auth/login', methods: ['POST'] },
  { path: '/api/auth/logout', methods: ['POST'] },
  { path: '/api/auth/me', methods: ['GET'] },
  { path: '/api/public/landing', methods: ['GET'] },
  { path: '/api/courses', methods: ['GET'] },
  { path: '/api/admissions', methods: ['POST'] },
  { path: '/api/registrations', methods: ['POST'] },
];

function isPublicApi(pathname: string, method: string): boolean {
  return PUBLIC_API_RULES.some(
    (rule) =>
      pathname === rule.path &&
      (!rule.methods || rule.methods.includes(method.toUpperCase()))
  );
}

function getDefaultPortalPath(role: string, adminRole?: string): string {
  if (role === 'admin') {
    return adminRole === 'admissions' ? '/admin/admissions' : '/admin/schedule';
  }
  if (role === 'tutor') return '/tutor/earnings';
  if (role === 'student') return '/student/dashboard';
  if (role === 'parent') return '/parent/progress';
  return '/';
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Skip Next.js internals & static assets
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname === '/'
  ) {
    return NextResponse.next();
  }

  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionPayload(token);

  // 1. API Protection
  if (pathname.startsWith('/api/')) {
    if (isPublicApi(pathname, req.method)) {
      return NextResponse.next();
    }
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Yêu cầu đăng nhập để sử dụng API này.' },
        { status: 401 }
      );
    }
    return NextResponse.next();
  }

  // 2. Public Auth Pages (/login)
  if (PUBLIC_PAGE_PREFIXES.some((p) => pathname.startsWith(p))) {
    const forceRelogin =
      req.nextUrl.searchParams.get('expired') === '1' ||
      req.nextUrl.searchParams.get('relogin') === '1';

    if (forceRelogin) {
      const res = NextResponse.next();
      if (token) {
        res.cookies.set(SESSION_COOKIE_NAME, '', {
          httpOnly: true,
          sameSite: 'lax',
          path: '/',
          maxAge: 0,
        });
      }
      return res;
    }

    if (session) {
      const target = getDefaultPortalPath(session.role, session.adminRole);
      return NextResponse.redirect(new URL(target, req.url));
    }
    return NextResponse.next();
  }

  // 3. Protected Role Portals
  const protectedRolePrefixes: { prefix: string; role?: string }[] = [
    { prefix: '/admin', role: 'admin' },
    { prefix: '/tutor', role: 'tutor' },
    { prefix: '/student', role: 'student' },
    { prefix: '/parent', role: 'parent' },
    { prefix: '/profile' },
  ];

  const matched = protectedRolePrefixes.find((r) => pathname.startsWith(r.prefix));
  if (matched) {
    if (!session) {
      const loginUrl = new URL('/login', req.url);
      loginUrl.searchParams.set('next', pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (matched.role && session.role !== matched.role) {
      const ownHome = getDefaultPortalPath(session.role, session.adminRole);
      return NextResponse.redirect(new URL(ownHome, req.url));
    }

    // Admissions cannot open financial admin pages directly
    if (
      session.role === 'admin' &&
      session.adminRole === 'admissions' &&
      (pathname.startsWith('/admin/tuition') ||
        pathname.startsWith('/admin/analytics') ||
        pathname.startsWith('/admin/accounts') ||
        pathname.startsWith('/admin/settings'))
    ) {
      return NextResponse.redirect(new URL('/admin/admissions', req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};

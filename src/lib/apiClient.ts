export class ApiError extends Error {
  status: number;
  data?: any;
  constructor(message: string, status: number, data?: any) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export interface GetRequestOptions {
  ttlMs?: number;
  force?: boolean;
}

const DEFAULT_GET_TTL_MS = 15_000;
const MAX_CACHE_ENTRIES = 120;

const responseCache = new Map<string, { data: any; timestamp: number }>();
const inFlightGets = new Map<string, Promise<any>>();

const INVALIDATION_MAP: Record<string, string[]> = {
  '/api/schedule': ['/api/schedule', '/api/analytics', '/api/notifications', '/api/classrooms'],
  '/api/classrooms': ['/api/classrooms', '/api/schedule', '/api/analytics'],
  '/api/invoices': ['/api/invoices', '/api/analytics', '/api/students', '/api/notifications'],
  '/api/courses': ['/api/courses', '/api/registrations', '/api/public/landing', '/api/analytics'],
  '/api/registrations': ['/api/registrations', '/api/courses', '/api/students', '/api/notifications'],
  '/api/homework': ['/api/homework', '/api/analytics', '/api/students', '/api/notifications'],
  '/api/quizzes': ['/api/quizzes', '/api/analytics', '/api/students'],
  '/api/attendance': ['/api/attendance', '/api/analytics', '/api/students'],
  '/api/admissions': ['/api/admissions', '/api/users', '/api/students', '/api/parents', '/api/notifications'],
  '/api/tutors': ['/api/tutors', '/api/analytics', '/api/users', '/api/auth/me'],
  '/api/users': ['/api/users', '/api/permissions', '/api/tutors', '/api/students', '/api/parents', '/api/auth/me'],
  '/api/parents': ['/api/parents', '/api/students', '/api/users'],
  '/api/permissions': ['/api/permissions', '/api/users', '/api/auth/me'],
  '/api/students': ['/api/students', '/api/parents', '/api/analytics'],
  '/api/resources': ['/api/resources'],
  '/api/conversations': ['/api/conversations', '/api/notifications'],
  '/api/notifications': ['/api/notifications'],
};

function isUncachedEndpoint(url: string): boolean {
  return url.startsWith('/api/auth/me') || url.startsWith('/api/health');
}

function getBaseApiPrefix(url: string): string {
  const clean = url.split('?')[0];
  const segments = clean.split('/').filter(Boolean);
  if (segments.length >= 2) {
    return `/${segments[0]}/${segments[1]}`;
  }
  return clean;
}

function invalidateByMutationUrl(url: string): void {
  const clean = url.split('?')[0];
  if (clean.startsWith('/api/auth/')) {
    clearClientCache();
    return;
  }
  const basePrefix = getBaseApiPrefix(clean);
  const targets = INVALIDATION_MAP[basePrefix] || [basePrefix];
  invalidateClientCache(targets);
}

function setCachedResponse(url: string, data: any): void {
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  responseCache.set(url, { data, timestamp: Date.now() });
}

export function peekClientCache<T>(url: string, maxAgeMs = 300_000): T | undefined {
  if (typeof window === 'undefined') return undefined;
  const entry = responseCache.get(url);
  if (!entry) return undefined;
  if (Date.now() - entry.timestamp > maxAgeMs) {
    return undefined;
  }
  return entry.data as T;
}

export function invalidateClientCache(prefixes?: string | string[]): void {
  if (!prefixes) {
    responseCache.clear();
    return;
  }
  const list = Array.isArray(prefixes) ? prefixes : [prefixes];
  for (const key of Array.from(responseCache.keys())) {
    if (list.some((p) => key.startsWith(p))) {
      responseCache.delete(key);
    }
  }
}

export function clearClientCache(): void {
  responseCache.clear();
  inFlightGets.clear();
}

async function rawRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  let payload: any = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  if (!res.ok) {
    if (res.status === 401 && typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
      // Allow callers like /api/auth/me to handle 401 gracefully
      if (!url.includes('/api/auth/me')) {
        clearClientCache();
        window.location.href = '/login?expired=1';
      }
    }
    throw new ApiError(
      payload?.error || `Lỗi máy chủ (${res.status})`,
      res.status,
      payload
    );
  }

  return payload as T;
}

async function cachedGet<T>(url: string, options?: GetRequestOptions): Promise<T> {
  const bypass = isUncachedEndpoint(url) && options?.ttlMs === undefined;
  const ttlMs = options?.ttlMs ?? DEFAULT_GET_TTL_MS;

  if (!bypass && !options?.force && ttlMs > 0 && typeof window !== 'undefined') {
    const cached = responseCache.get(url);
    if (cached && Date.now() - cached.timestamp < ttlMs) {
      return cached.data as T;
    }
  }

  const existingInFlight = inFlightGets.get(url);
  if (existingInFlight && !options?.force) {
    return existingInFlight as Promise<T>;
  }

  const reqPromise = rawRequest<T>(url, { method: 'GET' })
    .then((data) => {
      if (!bypass && typeof window !== 'undefined') {
        setCachedResponse(url, data);
      }
      return data;
    })
    .finally(() => {
      if (inFlightGets.get(url) === reqPromise) {
        inFlightGets.delete(url);
      }
    });

  inFlightGets.set(url, reqPromise);
  return reqPromise;
}

function prefetchGet(url: string, ttlMs = 20_000): void {
  if (typeof window === 'undefined') return;
  const cached = responseCache.get(url);
  if (cached && Date.now() - cached.timestamp < ttlMs) {
    return;
  }
  if (inFlightGets.has(url)) {
    return;
  }
  void cachedGet(url, { ttlMs }).catch(() => {});
}

async function mutateRequest<T>(url: string, method: string, body?: any): Promise<T> {
  const res = await rawRequest<T>(url, {
    method,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  invalidateByMutationUrl(url);
  return res;
}

export const apiClient = {
  get: <T>(url: string, options?: GetRequestOptions) => cachedGet<T>(url, options),
  post: <T>(url: string, body?: any) => mutateRequest<T>(url, 'POST', body),
  patch: <T>(url: string, body?: any) => mutateRequest<T>(url, 'PATCH', body),
  put: <T>(url: string, body?: any) => mutateRequest<T>(url, 'PUT', body),
  del: <T>(url: string) => mutateRequest<T>(url, 'DELETE'),
  peek: peekClientCache,
  prefetch: prefetchGet,
  invalidate: invalidateClientCache,
  clearCache: clearClientCache,
};

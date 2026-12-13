import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3099';

function extractSessionCookie(res) {
  const setCookies =
    typeof res.headers.getSetCookie === 'function'
      ? res.headers.getSetCookie()
      : [res.headers.get('set-cookie')].filter(Boolean);

  for (const cookieStr of setCookies) {
    const firstPart = cookieStr.split(';')[0];
    if (firstPart.startsWith('educonnect_session=')) {
      return firstPart;
    }
  }
  return '';
}

async function apiFetch(path, { method = 'GET', cookie = '', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = cookie;

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { res, status: res.status, json };
}

async function loginAndGetCookie(email, password) {
  const result = await apiFetch('/api/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  return { ...result, cookie: extractSessionCookie(result.res) };
}

describe('EduConnect Full-Stack HTTP API Integration', () => {
  let adminCookie = '';
  let student1Cookie = '';
  let student2Cookie = '';
  let createdEventId = '';

  it('GET /api/health returns 200 healthy or fallback_memory with persistence status', async () => {
    const { status, json } = await apiFetch('/api/health');
    assert.equal(status, 200);
    assert.ok(json.status === 'healthy' || json.status === 'fallback_memory');
    assert.ok(json.persistence);
    assert.equal(json.persistence.hydrated, true);
    assert.ok(json.persistence.stats.courses > 0);
  });

  it('GET /api/students without auth returns 401', async () => {
    const { status } = await apiFetch('/api/students');
    assert.equal(status, 401);
  });

  it('POST /api/auth/login rejects invalid credentials (401) and authenticates super_admin (200)', async () => {
    const bad = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { email: 'dang.pham@educonnect.vn', password: 'wrongpassword' },
    });
    assert.equal(bad.status, 401);

    const login = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { email: 'dang.pham@educonnect.vn', password: 'admin123' },
    });
    assert.equal(login.status, 200);
    assert.equal(login.json.success, true);
    assert.equal(login.json.user.email, 'dang.pham@educonnect.vn');
    assert.equal(login.json.user.adminRole, 'super_admin');

    adminCookie = extractSessionCookie(login.res);
    assert.ok(adminCookie.startsWith('educonnect_session='));

    const me = await apiFetch('/api/auth/me', { cookie: adminCookie });
    assert.equal(me.status, 200);
    assert.equal(me.json.user.id, 'adm-1');
  });

  it('enforces Student RBAC on analytics, quiz stripping/grading, and invoice payment status', async () => {
    const loginStu1 = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { email: 'quan.nguyen@educonnect.vn', password: 'hocsinh123' },
    });
    assert.equal(loginStu1.status, 200);
    student1Cookie = extractSessionCookie(loginStu1.res);
    assert.ok(student1Cookie);

    // Student cannot access admin analytics
    const analyticsRes = await apiFetch('/api/analytics', { cookie: student1Cookie });
    assert.equal(analyticsRes.status, 403);

    // Quiz GET strips correctOptionId & explanation
    const quizRes = await apiFetch('/api/quizzes/quiz-math-12', { cookie: student1Cookie });
    assert.equal(quizRes.status, 200);
    assert.ok(Array.isArray(quizRes.json.data.questions));
    assert.ok(quizRes.json.data.questions.length > 0);
    for (const q of quizRes.json.data.questions) {
      assert.equal(q.correctOptionId, '');
      assert.equal(q.explanation, '');
    }

    // Quiz POST /submit grades server-side and returns submission + quizWithSolutions
    const submitRes = await apiFetch('/api/quizzes/quiz-math-12/submit', {
      method: 'POST',
      cookie: student1Cookie,
      body: {
        answers: [{ questionId: 'q-math-1', selectedOptionId: 'opt-1a', timeSpentSeconds: 15 }],
        startedAt: new Date().toISOString(),
        timeSpentSeconds: 15,
      },
    });
    assert.equal(submitRes.status, 200);
    assert.equal(submitRes.json.success, true);
    assert.equal(typeof submitRes.json.submission.score, 'number');
    assert.ok(submitRes.json.quizWithSolutions);

    // Student 2 owns pending invoice inv-002: cannot mark paid directly (403), can mark verifying (200)
    const loginStu2 = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { email: 'an.nguyen@educonnect.vn', password: 'hocsinh123' },
    });
    assert.equal(loginStu2.status, 200);
    student2Cookie = extractSessionCookie(loginStu2.res);

    const directPaid = await apiFetch('/api/invoices/inv-002', {
      method: 'PATCH',
      cookie: student2Cookie,
      body: { status: 'paid' },
    });
    assert.equal(directPaid.status, 403);

    const markVerifying = await apiFetch('/api/invoices/inv-002', {
      method: 'PATCH',
      cookie: student2Cookie,
      body: { status: 'verifying' },
    });
    assert.equal(markVerifying.status, 200);
    assert.equal(markVerifying.json.data.status, 'verifying');
  });

  it('enforces Schedule Conflict 409 on overlap, allows create/delete cleanup, and supports global search', async () => {
    const newEventPayload = {
      courseId: 'c-math-12',
      title: 'Ca kiểm thử tích hợp API',
      subject: 'Toán',
      dayOfWeek: 7,
      dateStr: '2026-12-27',
      startTime: '15:00',
      endTime: '16:30',
      tutorId: 'tut-1',
      tutorName: 'Thầy Nguyễn Đức Minh',
      studentIds: ['stu-1'],
      studentNames: ['Nguyễn Minh Quân'],
      room: 'Phòng VIP 909',
      status: 'scheduled',
    };

    const createRes = await apiFetch('/api/schedule', {
      method: 'POST',
      cookie: adminCookie,
      body: newEventPayload,
    });
    assert.equal(createRes.status, 201);
    createdEventId = createRes.json.data.id;
    assert.ok(createdEventId);

    // Overlapping event triggers 409 Conflict
    const overlapRes = await apiFetch('/api/schedule', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        ...newEventPayload,
        startTime: '15:30',
        endTime: '17:00',
      },
    });
    assert.equal(overlapRes.status, 409);

    // Cleanup created test event
    const delRes = await apiFetch(`/api/schedule/${createdEventId}`, {
      method: 'DELETE',
      cookie: adminCookie,
    });
    assert.equal(delRes.status, 200);

    // Global search
    const searchRes = await apiFetch('/api/search?q=To%C3%A1n', { cookie: adminCookie });
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.json.success, true);
  });

  it('supports Chat conversations list, sending message (201), and marking read (200)', async () => {
    const convsRes = await apiFetch('/api/conversations', { cookie: adminCookie });
    assert.equal(convsRes.status, 200);
    assert.equal(convsRes.json.success, true);
    assert.ok(Array.isArray(convsRes.json.conversations));
    assert.ok(convsRes.json.conversations.length > 0);

    const targetConvId = convsRes.json.conversations[0].id;
    const msgRes = await apiFetch(`/api/conversations/${encodeURIComponent(targetConvId)}/messages`, {
      method: 'POST',
      cookie: adminCookie,
      body: { content: 'Kiểm thử tin nhắn ổn định không bị treo loop' },
    });
    assert.equal(msgRes.status, 201);
    assert.equal(msgRes.json.success, true);
    assert.equal(msgRes.json.data.conversationId, targetConvId);

    const readRes = await apiFetch(`/api/conversations/${encodeURIComponent(targetConvId)}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { unreadCount: 0 },
    });
    assert.equal(readRes.status, 200);
    assert.equal(readRes.json.data.unreadCount, 0);
  });

  it('enforces super_admin RBAC on /api/admin/database and exposes persistence stats', async () => {
    const stuDbRes = await apiFetch('/api/admin/database', { cookie: student1Cookie });
    assert.equal(stuDbRes.status, 403);

    const admDbRes = await apiFetch('/api/admin/database', { cookie: adminCookie });
    assert.equal(admDbRes.status, 200);
    assert.equal(admDbRes.json.success, true);
    assert.ok(admDbRes.json.persistence);
    assert.ok(admDbRes.json.persistence.revision >= 0);
    assert.ok(admDbRes.json.persistence.stats.students > 0);
  });

  it('provisions Tutor/Student/Parent credentials, enforces live Tutor RBAC, and revokes sessions on reset/suspend', async () => {
    const suffix = Date.now();
    const tutorEmail = `gv.test.${suffix}@taskeduca.id.vn`;

    // 1. Create a Tutor with auto-generated strong password
    const createTutorRes = await apiFetch('/api/tutors', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        name: 'Cô Test Giảng Viên',
        email: tutorEmail,
        tutorType: 'tutor',
        subject: 'Tiếng Anh IELTS',
        hourlyRate: 400000,
        experienceYears: 4,
      },
    });
    assert.equal(createTutorRes.status, 201);
    assert.ok(createTutorRes.json.generatedPassword);
    const createdTutorId = createTutorRes.json.data.id;
    assert.equal(createTutorRes.json.data.tutorType, 'tutor');

    // Duplicate email rejected with 409
    const dupTutorRes = await apiFetch('/api/tutors', {
      method: 'POST',
      cookie: adminCookie,
      body: { name: 'Trùng Email', email: tutorEmail, subject: 'Toán' },
    });
    assert.equal(dupTutorRes.status, 409);

    // 2. Log in with the provisioned Tutor password
    const tutorLogin = await loginAndGetCookie(tutorEmail, createTutorRes.json.generatedPassword);
    assert.equal(tutorLogin.res.status, 200);
    const tutorMe = await apiFetch('/api/auth/me', { cookie: tutorLogin.cookie });
    assert.equal(tutorMe.status, 200);
    assert.ok(Array.isArray(tutorMe.json.tutorPermissions));
    assert.ok(tutorMe.json.tutorPermissions.includes('tutor.homework.manage'));

    // 3. Turn off tutor.homework.manage -> Tutor API must return 403
    const disablePerm = await apiFetch('/api/permissions', {
      method: 'PATCH',
      cookie: adminCookie,
      body: { permissionId: 'perm-tutor-3', role: 'tutor', enabled: false },
    });
    assert.equal(disablePerm.status, 200);

    const blockedHwRes = await apiFetch('/api/homework', {
      method: 'POST',
      cookie: tutorLogin.cookie,
      body: { title: 'Blocked HW', sessionTitle: 'Test', dueDate: '2026-12-30', studentIds: [] },
    });
    assert.equal(blockedHwRes.status, 403);
    assert.equal(blockedHwRes.json.code, 'TUTOR_PERMISSION_DENIED');

    // Restore permission -> Tutor API succeeds (201)
    const enablePerm = await apiFetch('/api/permissions', {
      method: 'PATCH',
      cookie: adminCookie,
      body: { permissionId: 'perm-tutor-3', role: 'tutor', enabled: true },
    });
    assert.equal(enablePerm.status, 200);
    const allowedHwRes = await apiFetch('/api/homework', {
      method: 'POST',
      cookie: tutorLogin.cookie,
      body: { title: 'Allowed HW', sessionTitle: 'Test', dueDate: '2026-12-30', studentIds: [] },
    });
    assert.equal(allowedHwRes.status, 201);

    // 4. Create Student #1 with new linked Parent, then Student #2 linked to same Parent
    const stu1Email = `hs1.${suffix}@taskeduca.id.vn`;
    const parentEmail = `ph.${suffix}@taskeduca.id.vn`;
    const createStu1 = await apiFetch('/api/students', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        name: 'Học Sinh Một',
        email: stu1Email,
        grade: 'Lớp 10',
        parentMode: 'create',
        newParent: {
          name: 'Phụ Huynh Hai Con',
          email: parentEmail,
          phone: '0901234567',
        },
      },
    });
    assert.equal(createStu1.status, 201);
    assert.ok(createStu1.json.generatedPassword);
    assert.ok(createStu1.json.createdParent);
    assert.ok(createStu1.json.parentGeneratedPassword);
    const createdParentId = createStu1.json.createdParent.id;

    const stu2Email = `hs2.${suffix}@taskeduca.id.vn`;
    const createStu2 = await apiFetch('/api/students', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        name: 'Học Sinh Hai',
        email: stu2Email,
        grade: 'Lớp 7',
        parentMode: 'existing',
        parentId: createdParentId,
      },
    });
    assert.equal(createStu2.status, 201);

    const parentLogin = await loginAndGetCookie(parentEmail, createStu1.json.parentGeneratedPassword);
    assert.equal(parentLogin.res.status, 200);
    const parentChildrenRes = await apiFetch('/api/students', { cookie: parentLogin.cookie });
    assert.equal(parentChildrenRes.status, 200);
    assert.equal(parentChildrenRes.json.data.length, 2);

    // 5. Reset Tutor password -> old session invalidated (401), new password works (200)
    const resetRes = await apiFetch(`/api/users/${encodeURIComponent(createdTutorId)}/reset-password`, {
      method: 'POST',
      cookie: adminCookie,
      body: { autoGenerate: true },
    });
    assert.equal(resetRes.status, 200);
    assert.ok(resetRes.json.generatedPassword);

    const oldTutorSession = await apiFetch('/api/auth/me', { cookie: tutorLogin.cookie });
    assert.equal(oldTutorSession.status, 401);

    const reloginTutor = await loginAndGetCookie(tutorEmail, resetRes.json.generatedPassword);
    assert.equal(reloginTutor.res.status, 200);

    // 6. Suspend Tutor -> active session revoked (401) and login rejected (403)
    const suspendRes = await apiFetch(`/api/users/${encodeURIComponent(createdTutorId)}`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { status: 'suspended' },
    });
    assert.equal(suspendRes.status, 200);

    const suspendedMe = await apiFetch('/api/auth/me', { cookie: reloginTutor.cookie });
    assert.equal(suspendedMe.status, 401);

    const suspendedLogin = await loginAndGetCookie(tutorEmail, resetRes.json.generatedPassword);
    assert.equal(suspendedLogin.res.status, 403);
  });

  it('POST /api/auth/logout clears session (200) and /login?expired=1 breaks stale cookie loops', async () => {
    const logoutRes = await apiFetch('/api/auth/logout', {
      method: 'POST',
      cookie: adminCookie,
    });
    assert.equal(logoutRes.status, 200);
    assert.equal(logoutRes.json.success, true);

    // Using the revoked cookie against /api/auth/me returns 401 and sends a cookie-clearing header
    const staleMe = await apiFetch('/api/auth/me', { cookie: adminCookie });
    assert.equal(staleMe.status, 401);
    const setCookiesMe =
      typeof staleMe.res.headers.getSetCookie === 'function'
        ? staleMe.res.headers.getSetCookie().join('; ')
        : staleMe.res.headers.get('set-cookie') || '';
    assert.ok(setCookiesMe.includes('educonnect_session='));

    // /login?expired=1 must return 200 (not redirect) and clear any held session cookie
    const loginExpired = await fetch(`${BASE_URL}/login?expired=1`, {
      method: 'GET',
      headers: { Cookie: student1Cookie },
      redirect: 'manual',
    });
    assert.equal(loginExpired.status, 200);
    const setCookiesLogin =
      typeof loginExpired.headers.getSetCookie === 'function'
        ? loginExpired.headers.getSetCookie().join('; ')
        : loginExpired.headers.get('set-cookie') || '';
    assert.ok(setCookiesLogin.includes('educonnect_session=;'));
  });
});

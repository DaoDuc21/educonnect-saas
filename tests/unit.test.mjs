import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  generateStrongPassword,
  hashPassword,
  resolveInitialPassword,
  verifyPassword,
} from '../src/lib/auth/password.ts';
import {
  extractEnabledTutorPermissions,
  normalizePermissionsMatrix,
  resolveTutorPermissionFromList,
} from '../src/lib/auth/permissions.ts';
import {
  signSessionPayload,
  verifySessionPayload,
} from '../src/lib/auth/edge-token.ts';
import {
  getVietnameseDayLabel,
  sanitizeAvatarUrl,
  sanitizeExternalUrl,
} from '../src/lib/utils.ts';
import { validateSmartScheduleConflict } from '../src/lib/scheduleValidator.ts';
import {
  evaluateQuizSubmission,
  stripQuizAnswersForStudent,
} from '../src/lib/quizEvaluator.ts';
import { filterSafeColumns } from '../src/lib/db/sync.ts';
import {
  callAppsScriptBridge,
  signBridgeRequest,
  verifyBridgeSignature,
} from '../src/lib/db/gdriveBridge.ts';
import {
  deserializeMemoryState,
  ensureMemoryStoreHydrated,
  flushLocalSnapshotNow,
  markMemoryStoreDirty,
  pickNewerSnapshot,
  pullFromDrive,
  resetPersistenceControllerForTest,
  restoreDriveBackup,
  serializeMemoryState,
  syncNowToDrive,
} from '../src/lib/db/persistence.ts';
import {
  getMemoryStore,
  resetMemoryStore,
  toParentAccounts,
} from '../src/lib/db/memoryStore.ts';

describe('Auth Password Hashing (scrypt)', () => {
  it('hashes and verifies matching password with random salt', () => {
    const hashA = hashPassword('Admin@123456');
    const hashB = hashPassword('Admin@123456');

    assert.match(hashA, /^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/);
    assert.notEqual(hashA, hashB, 'Salted hashes must be unique');
    assert.equal(verifyPassword('Admin@123456', hashA), true);
    assert.equal(verifyPassword('WrongPassword', hashA), false);
    assert.equal(verifyPassword('', hashA), false);
    assert.equal(verifyPassword('Admin@123456', 'invalid_format'), false);
  });
});

describe('Edge Session Token Signing & Verification (HMAC-SHA256)', () => {
  it('signs valid token, rejects tampered token, and rejects expired token', async () => {
    const validToken = await signSessionPayload({
      sid: 'sess-123',
      uid: 'adm-1',
      role: 'admin',
      adminRole: 'super_admin',
      exp: Date.now() + 60_000,
    });

    const verified = await verifySessionPayload(validToken);
    assert.ok(verified);
    assert.equal(verified.sid, 'sess-123');
    assert.equal(verified.uid, 'adm-1');
    assert.equal(verified.role, 'admin');
    assert.equal(verified.adminRole, 'super_admin');

    // Tamper payload character
    const [body, sig] = validToken.split('.');
    const mutatedChar = body[0] === 'A' ? 'B' : 'A';
    const tampered = `${mutatedChar}${body.slice(1)}.${sig}`;
    assert.equal(await verifySessionPayload(tampered), null);

    // Expired token
    const expiredToken = await signSessionPayload({
      sid: 'sess-expired',
      uid: 'stu-1',
      role: 'student',
      exp: Date.now() - 1000,
    });
    assert.equal(await verifySessionPayload(expiredToken), null);
  });
});

describe('Utils Security & Localization', () => {
  it('sanitizeExternalUrl blocks dangerous protocols and permits http/https', () => {
    assert.equal(sanitizeExternalUrl('javascript:alert(1)'), undefined);
    assert.equal(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>'), undefined);
    assert.equal(sanitizeExternalUrl('vbscript:msgbox(1)'), undefined);
    assert.equal(sanitizeExternalUrl('not-a-valid-url'), undefined);
    assert.equal(sanitizeExternalUrl(''), undefined);
    assert.equal(
      sanitizeExternalUrl('https://meet.google.com/abc-defg-hij'),
      'https://meet.google.com/abc-defg-hij'
    );
    assert.equal(
      sanitizeExternalUrl('  http://localhost:3000/docs  '),
      'http://localhost:3000/docs'
    );
  });

  it('getVietnameseDayLabel maps dayOfWeek 1..7 accurately', () => {
    assert.equal(getVietnameseDayLabel(1), 'Thứ 2');
    assert.equal(getVietnameseDayLabel(6), 'Thứ 7');
    assert.equal(getVietnameseDayLabel(7), 'Chủ Nhật');
    assert.equal(getVietnameseDayLabel(99), 'Không xác định');
  });

  it('sanitizeAvatarUrl permits https and compact PNG/JPEG/WEBP data URLs while blocking SVG/XSS/oversized payloads', () => {
    const validPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const validWebp = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';
    assert.equal(sanitizeAvatarUrl(validPng), validPng);
    assert.equal(sanitizeAvatarUrl(validWebp), validWebp);
    assert.equal(sanitizeAvatarUrl('https://example.com/avatar.png'), 'https://example.com/avatar.png');

    assert.equal(sanitizeAvatarUrl('data:image/svg+xml;base64,PHN2Zy8+'), undefined);
    assert.equal(sanitizeAvatarUrl('data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg=='), undefined);
    assert.equal(sanitizeAvatarUrl('javascript:alert(1)'), undefined);
    assert.equal(sanitizeAvatarUrl(`data:image/jpeg;base64,${'A'.repeat(250_005)}`), undefined);
  });
});

describe('Smart Schedule Conflict Validator', () => {
  const existingEvents = [
    {
      id: 'ev-1',
      courseId: 'c-1',
      title: 'Toán 12',
      subject: 'Toán',
      dayOfWeek: 2,
      dateStr: '2026-05-05',
      startTime: '18:00',
      endTime: '19:30',
      tutorId: 'tut-1',
      tutorName: 'Thầy Minh',
      studentIds: ['stu-1'],
      studentNames: ['Quân'],
      room: 'Phòng 101',
      status: 'scheduled',
    },
    {
      id: 'ev-cancelled',
      courseId: 'c-2',
      title: 'Lý 12 (Đã hủy)',
      subject: 'Lý',
      dayOfWeek: 2,
      dateStr: '2026-05-05',
      startTime: '14:00',
      endTime: '15:30',
      tutorId: 'tut-1',
      tutorName: 'Thầy Minh',
      studentIds: ['stu-1'],
      studentNames: ['Quân'],
      room: 'Phòng 101',
      status: 'cancelled',
    },
  ];

  it('detects tutor double-booking and room collision, ignores cancelled, and flags outside availability warning', () => {
    const tutorConflict = validateSmartScheduleConflict(
      {
        dayOfWeek: 2,
        dateStr: '2026-05-05',
        startTime: '18:30',
        endTime: '20:00',
        tutorId: 'tut-1',
        room: 'Phòng 202',
      },
      existingEvents
    );
    assert.equal(tutorConflict.hasConflict, true);
    assert.equal(tutorConflict.type, 'tutor');

    const roomConflict = validateSmartScheduleConflict(
      {
        dayOfWeek: 2,
        dateStr: '2026-05-05',
        startTime: '19:00',
        endTime: '20:30',
        tutorId: 'tut-2',
        room: 'Phòng 101',
      },
      existingEvents
    );
    assert.equal(roomConflict.hasConflict, true);
    assert.equal(roomConflict.type, 'room');

    // Cancelled event slot should not conflict
    const cancelledSlotOk = validateSmartScheduleConflict(
      {
        dayOfWeek: 2,
        dateStr: '2026-05-05',
        startTime: '14:00',
        endTime: '15:30',
        tutorId: 'tut-1',
        room: 'Phòng 101',
      },
      existingEvents
    );
    assert.equal(cancelledSlotOk.hasConflict, false);

    // Outside tutor registered availability produces soft warning
    const availability = [
      { id: 1, tutorId: 'tut-1', dayOfWeek: 2, slotCode: 'EVENING', startTime: '17:00', endTime: '21:00' },
    ];
    const outsideAvail = validateSmartScheduleConflict(
      {
        dayOfWeek: 2,
        dateStr: '2026-05-05',
        startTime: '08:00',
        endTime: '09:30',
        tutorId: 'tut-1',
        room: 'Phòng 303',
      },
      existingEvents,
      undefined,
      availability
    );
    assert.equal(outsideAvail.hasConflict, false);
    assert.ok(outsideAvail.warning && outsideAvail.warning.includes('ngoài lịch rảnh'));
  });
});

describe('Quiz Evaluator & Answer Stripping', () => {
  const sampleQuiz = {
    id: 'q-test-1',
    courseId: 'c-1',
    courseTitle: 'Toán 12',
    subject: 'Toán',
    tutorId: 'tut-1',
    status: 'published',
    title: 'Đề kiểm tra thử',
    description: 'Kiểm tra nhận biết và vận dụng',
    durationMinutes: 30,
    totalQuestions: 2,
    passingScore: 5.0,
    assignedDate: '2026-05-01',
    dueDate: '2026-05-10',
    difficultyBreakdown: {
      recognition: 1,
      comprehension: 0,
      application: 1,
      advanced_application: 0,
    },
    questions: [
      {
        id: 'q1',
        text: '1 + 1 = ?',
        topic: 'Số học',
        difficultyLevel: 'recognition',
        options: [
          { id: 'a', text: '2' },
          { id: 'b', text: '3' },
        ],
        correctOptionId: 'a',
        explanation: '1 + 1 = 2',
        points: 5,
      },
      {
        id: 'q2',
        text: 'Đạo hàm của x^2 là?',
        topic: 'Giải tích',
        difficultyLevel: 'application',
        options: [
          { id: 'a', text: '2x' },
          { id: 'b', text: 'x' },
        ],
        correctOptionId: 'a',
        explanation: '(x^2)\' = 2x',
        points: 5,
      },
    ],
  };

  it('strips correctOptionId and explanation before returning to student', () => {
    const stripped = stripQuizAnswersForStudent(sampleQuiz);
    assert.equal(stripped.questions.length, 2);
    for (const q of stripped.questions) {
      assert.equal(q.correctOptionId, '');
      assert.equal(q.explanation, '');
    }
    // Original object remains intact
    assert.equal(sampleQuiz.questions[0].correctOptionId, 'a');
  });

  it('evaluates submission and returns null for 0-question Bloom levels', () => {
    const submission = evaluateQuizSubmission(
      sampleQuiz,
      { id: 'stu-1', name: 'Quân', avatar: 'Q' },
      [
        { questionId: 'q1', selectedOptionId: 'a', timeSpentSeconds: 10 },
        { questionId: 'q2', selectedOptionId: 'b', timeSpentSeconds: 20 },
      ],
      '2026-05-02T10:00:00.000Z',
      30
    );

    assert.equal(submission.score, 5);
    assert.equal(submission.gapReport.accuracyRate, 50);
    assert.equal(submission.gapReport.levelAccuracy.recognition, 100);
    assert.equal(submission.gapReport.levelAccuracy.application, 0);
    assert.equal(submission.gapReport.levelAccuracy.comprehension, null);
    assert.equal(submission.gapReport.levelAccuracy.advancedApplication, null);
  });
});

describe('Sync SQL Column Allowlist', () => {
  it('permits valid columns and throws on disallowed or SQL-injection keys', () => {
    const ok = filterSafeColumns('tuition_invoices', {
      id: 'inv-99',
      student_id: 'stu-1',
      amount: 1500000,
    });
    assert.deepEqual(ok.keys, ['id', 'student_id', 'amount']);
    assert.deepEqual(ok.values, ['inv-99', 'stu-1', 1500000]);

    assert.throws(
      () =>
        filterSafeColumns('tuition_invoices', {
          amount: 1000,
          'amount; DROP TABLE users;--': 'hacked',
        }),
      /Invalid or disallowed column/
    );

    assert.throws(
      () => filterSafeColumns('unknown_table', { id: '1' }),
      /Unsupported sync table/
    );
  });
});

describe('Google Drive Apps Script Bridge & Local Persistence', () => {
  it('signs and verifies HMAC-SHA256 requests and rejects tampering or stale timestamps', () => {
    const secret = 'test-bridge-secret-32-chars-minimum-length';
    const signed = signBridgeRequest('write', '{"revision":5}', secret, {
      ts: 1_700_000_000,
      nonce: 'abc123def456',
    });

    assert.equal(
      verifyBridgeSignature(signed, secret, 1_700_000_010).ok,
      true
    );
    assert.equal(
      verifyBridgeSignature({ ...signed, payloadText: '{"revision":6}' }, secret, 1_700_000_010).errorCode,
      'UNAUTHORIZED'
    );
    assert.equal(
      verifyBridgeSignature(signed, 'wrong-secret', 1_700_000_010).errorCode,
      'UNAUTHORIZED'
    );
    assert.equal(
      verifyBridgeSignature(signed, secret, 1_700_001_000).errorCode,
      'TIMESTAMP_EXPIRED'
    );
  });

  it('handles Google Apps Script HTTP 302 redirect (POST -> GET) and rejects login redirects', async () => {
    const secret = 'mock-bridge-secret-for-redirect-test-1234';
    const echoPayloads = new Map();

    const server = http.createServer((req, res) => {
      if (req.method === 'POST' && req.url === '/exec') {
        let raw = '';
        req.on('data', (chunk) => (raw += chunk));
        req.on('end', () => {
          const body = JSON.parse(raw);
          const check = verifyBridgeSignature(body, secret);
          if (!check.ok) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, errorCode: check.errorCode }));
            return;
          }
          if (body.action === 'ping' && body.payloadText === 'FORCE_LOGIN_REDIRECT') {
            res.writeHead(302, {
              Location: 'https://accounts.google.com/ServiceLogin?continue=https://script.google.com',
            });
            res.end();
            return;
          }
          const token = `echo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          echoPayloads.set(token, {
            ok: true,
            action: body.action,
            folderName: 'PunEdu_Database',
            serverTime: new Date().toISOString(),
          });
          res.writeHead(302, { Location: `/echo?tok=${token}` });
          res.end();
        });
        return;
      }

      if (req.method === 'GET' && req.url?.startsWith('/echo?')) {
        const u = new URL(req.url, 'http://127.0.0.1');
        const tok = u.searchParams.get('tok') || '';
        const data = echoPayloads.get(tok);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(data || { ok: false, errorCode: 'NOT_FOUND' }));
        return;
      }

      res.writeHead(405);
      res.end();
    });

    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    const baseUrl = `http://127.0.0.1:${addr.port}/exec`;

    try {
      const pingRes = await callAppsScriptBridge({
        action: 'ping',
        config: { url: baseUrl, secret },
      });
      assert.equal(pingRes.ok, true);
      assert.equal(pingRes.folderName, 'PunEdu_Database');

      await assert.rejects(
        () =>
          callAppsScriptBridge({
            action: 'ping',
            payloadText: 'FORCE_LOGIN_REDIRECT',
            config: { url: baseUrl, secret },
          }),
        /APPS_SCRIPT_AUTH_REQUIRED/
      );
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('persists local atomic snapshots, preserves Map/Set, syncs with Mock Drive, and prevents stale overwrites', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'punedu-persist-'));
    const localDbFile = path.join(tmpDir, 'educonnect-db.json');
    const secret = 'test-persist-secret-key-at-least-32-chars';

    const prevLocalPath = process.env.LOCAL_DB_PATH;
    const prevBridgeUrl = process.env.GDRIVE_APPS_SCRIPT_URL;
    const prevBridgeSecret = process.env.GDRIVE_SYNC_SECRET;
    const prevDisableDrive = process.env.DISABLE_DRIVE_SYNC;

    let remotePrimaryText = '';
    let remoteRevision = 0;
    const remoteBackups = new Map();

    const server = http.createServer((req, res) => {
      if (req.method === 'POST' && req.url === '/exec') {
        let raw = '';
        req.on('data', (c) => (raw += c));
        req.on('end', () => {
          const body = JSON.parse(raw);
          const check = verifyBridgeSignature(body, secret);
          if (!check.ok) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, errorCode: check.errorCode }));
            return;
          }

          let out = { ok: false, errorCode: 'UNKNOWN' };
          if (body.action === 'read') {
            out = remotePrimaryText
              ? { ok: true, action: 'read', exists: true, payloadText: remotePrimaryText, revision: remoteRevision }
              : { ok: true, action: 'read', exists: false, payloadText: '', revision: 0 };
          } else if (body.action === 'write') {
            const env = JSON.parse(body.payloadText);
            if (!body.force && env.revision < remoteRevision) {
              out = { ok: false, errorCode: 'STALE_REVISION', serverRevision: remoteRevision };
            } else if (!body.force && remotePrimaryText && env.revision === remoteRevision) {
              const cur = JSON.parse(remotePrimaryText);
              out =
                cur.checksumSha256 === env.checksumSha256
                  ? { ok: true, action: 'write', idempotent: true, revision: env.revision }
                  : { ok: false, errorCode: 'STALE_REVISION', serverRevision: remoteRevision };
            } else {
              remotePrimaryText = body.payloadText;
              remoteRevision = env.revision;
              remoteBackups.set('bk-daily-1', {
                id: 'bk-daily-1',
                name: 'educonnect-2026-12-12.json',
                sizeBytes: Buffer.byteLength(body.payloadText),
                updatedAt: new Date().toISOString(),
                payloadText: body.payloadText,
              });
              out = { ok: true, action: 'write', idempotent: false, revision: env.revision };
            }
          } else if (body.action === 'list_backups') {
            out = {
              ok: true,
              action: 'list_backups',
              backups: Array.from(remoteBackups.values()).map(({ payloadText: _, ...meta }) => meta),
            };
          } else if (body.action === 'restore_backup') {
            const bk = remoteBackups.get(body.backupFileId);
            out = bk
              ? { ok: true, action: 'restore_backup', backupName: bk.name, payloadText: bk.payloadText }
              : { ok: false, errorCode: 'NOT_FOUND' };
          }

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(out));
        });
        return;
      }
      res.writeHead(404);
      res.end();
    });

    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    const mockUrl = `http://127.0.0.1:${addr.port}/exec`;

    const prevSeedDemo = process.env.SEED_DEMO_DATA;
    try {
      process.env.SEED_DEMO_DATA = 'true';
      process.env.LOCAL_DB_PATH = localDbFile;
      process.env.GDRIVE_APPS_SCRIPT_URL = mockUrl;
      process.env.GDRIVE_SYNC_SECRET = secret;
      process.env.DISABLE_DRIVE_SYNC = 'false';

      resetMemoryStore();
      resetPersistenceControllerForTest({ localFilePath: localDbFile });

      // Hydrate fresh seed & mutate Map/Set + courses
      await ensureMemoryStoreHydrated();
      const mem = getMemoryStore();
      mem.sessions.set('sess-active-1', {
        id: 'sess-active-1',
        userId: 'adm-1',
        expiresAt: Date.now() + 60_000,
        createdAt: Date.now(),
      });
      mem.revokedSessions.add('sess-revoked-old');
      mem.revokedUsersBefore.set('stu-2', 1_700_000_000_000);
      mem.courses.unshift({
        ...mem.courses[0],
        id: 'course-gdrive-test',
        title: 'Khóa học Đồng bộ Google Drive',
      });
      markMemoryStoreDirty('unit.test.createCourse');
      await flushLocalSnapshotNow();

      const sync1 = await syncNowToDrive();
      assert.equal(sync1.ok, true);
      assert.equal(sync1.revision, 1);

      // Idempotent retry of same revision succeeds
      const syncIdem = await syncNowToDrive();
      assert.equal(syncIdem.ok, true);
      assert.equal(syncIdem.idempotent, true);

      // Verify Map/Set roundtrip
      const ser = serializeMemoryState(mem);
      const deser = deserializeMemoryState(ser);
      assert.equal(deser.sessions.get('sess-active-1')?.userId, 'adm-1');
      assert.equal(deser.revokedSessions.has('sess-revoked-old'), true);
      assert.equal(deser.revokedUsersBefore.get('stu-2'), 1_700_000_000_000);

      // Simulate cold boot when local disk is wiped -> hydrates from Mock Drive
      fs.unlinkSync(localDbFile);
      resetMemoryStore();
      resetPersistenceControllerForTest({ localFilePath: localDbFile });
      await ensureMemoryStoreHydrated();
      assert.ok(getMemoryStore().courses.some((c) => c.id === 'course-gdrive-test'));
      assert.equal(getMemoryStore().revokedSessions.has('sess-revoked-old'), true);

      // Simulate stale write rejected (remote rev > incoming rev)
      assert.equal(
        pickNewerSnapshot(
          { schemaVersion: 1, revision: 1, updatedAt: '2026-12-12T10:00:00Z', sourceInstanceId: 'a', checksumSha256: 'x', state: ser },
          { schemaVersion: 1, revision: 2, updatedAt: '2026-12-12T09:00:00Z', sourceInstanceId: 'b', checksumSha256: 'y', state: ser }
        ),
        'gdrive'
      );

      // Pull & Restore backup preserve admin active session
      const pullRes = await pullFromDrive({ preserveSessionId: 'sess-active-1' });
      assert.equal(pullRes.ok, true);
      assert.equal(getMemoryStore().sessions.get('sess-active-1')?.userId, 'adm-1');

      const restoreRes = await restoreDriveBackup('bk-daily-1', {
        preserveSessionId: 'sess-active-1',
      });
      assert.equal(restoreRes.ok, true);
      assert.equal(getMemoryStore().sessions.get('sess-active-1')?.userId, 'adm-1');
    } finally {
      resetPersistenceControllerForTest();
      resetMemoryStore();
      if (prevLocalPath === undefined) delete process.env.LOCAL_DB_PATH;
      else process.env.LOCAL_DB_PATH = prevLocalPath;
      if (prevBridgeUrl === undefined) delete process.env.GDRIVE_APPS_SCRIPT_URL;
      else process.env.GDRIVE_APPS_SCRIPT_URL = prevBridgeUrl;
      if (prevBridgeSecret === undefined) delete process.env.GDRIVE_SYNC_SECRET;
      else process.env.GDRIVE_SYNC_SECRET = prevBridgeSecret;
      if (prevDisableDrive === undefined) delete process.env.DISABLE_DRIVE_SYNC;
      else process.env.DISABLE_DRIVE_SYNC = prevDisableDrive;
      if (prevSeedDemo === undefined) delete process.env.SEED_DEMO_DATA;
      else process.env.SEED_DEMO_DATA = prevSeedDemo;
      await new Promise((resolve) => server.close(resolve));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('Production Clean Mode Initialization', () => {
  it('initializes with 1 super_admin, RBAC permissions, 1 online room, and 0 demo records when SEED_DEMO_DATA is unset', () => {
    const prevSeed = process.env.SEED_DEMO_DATA;
    const prevEmail = process.env.ADMIN_EMAIL;
    const prevHash = process.env.ADMIN_PASSWORD_HASH;
    const prevPass = process.env.ADMIN_PASSWORD;

    try {
      delete process.env.SEED_DEMO_DATA;
      delete process.env.ADMIN_EMAIL;
      delete process.env.ADMIN_PASSWORD_HASH;
      delete process.env.ADMIN_PASSWORD;

      const mem = resetMemoryStore();
      assert.equal(mem.users.length, 1);
      assert.equal(mem.users[0].id, 'adm-1');
      assert.equal(mem.users[0].email, 'admin@taskeduca.id.vn');
      assert.equal(mem.users[0].adminRole, 'super_admin');
      assert.equal(mem.users[0].passwordHash, '');
      assert.equal(verifyPassword('admin123', mem.users[0].passwordHash), false);
      assert.equal(mem.users.some((u) => u.email.endsWith('@educonnect.vn')), false);

      assert.equal(mem.students.length, 0);
      assert.equal(mem.tutors.length, 0);
      assert.equal(mem.courses.length, 0);
      assert.equal(mem.registrations.length, 0);
      assert.equal(mem.events.length, 0);
      assert.equal(mem.attendance.length, 0);
      assert.equal(mem.invoices.length, 0);
      assert.equal(mem.homework.length, 0);
      assert.equal(mem.homeworkSubmissions.length, 0);
      assert.equal(mem.quizzes.length, 0);
      assert.equal(mem.quizSubmissions.length, 0);
      assert.equal(mem.leads.length, 0);
      assert.equal(mem.notifications.length, 0);
      assert.equal(mem.resources.length, 0);
      assert.equal(mem.conversations.length, 0);
      assert.equal(mem.chatMessages.length, 0);

      assert.ok(mem.permissions.length > 0);
      assert.equal(mem.classrooms.length, 1);
      assert.equal(mem.classrooms[0].id, 'room-online-1');
    } finally {
      if (prevSeed === undefined) delete process.env.SEED_DEMO_DATA;
      else process.env.SEED_DEMO_DATA = prevSeed;
      if (prevEmail === undefined) delete process.env.ADMIN_EMAIL;
      else process.env.ADMIN_EMAIL = prevEmail;
      if (prevHash === undefined) delete process.env.ADMIN_PASSWORD_HASH;
      else process.env.ADMIN_PASSWORD_HASH = prevHash;
      if (prevPass === undefined) delete process.env.ADMIN_PASSWORD;
      else process.env.ADMIN_PASSWORD = prevPass;
      resetMemoryStore();
    }
  });

  it('accepts ADMIN_PASSWORD_HASH in Production Clean Mode and rejects default demo password', () => {
    const prevSeed = process.env.SEED_DEMO_DATA;
    const prevEmail = process.env.ADMIN_EMAIL;
    const prevHash = process.env.ADMIN_PASSWORD_HASH;

    try {
      delete process.env.SEED_DEMO_DATA;
      process.env.ADMIN_EMAIL = 'admin@taskeduca.id.vn';
      process.env.ADMIN_PASSWORD_HASH = hashPassword('StrongProd#2026!');

      const mem = resetMemoryStore();
      assert.equal(mem.users.length, 1);
      assert.equal(verifyPassword('StrongProd#2026!', mem.users[0].passwordHash), true);
      assert.equal(verifyPassword('admin123', mem.users[0].passwordHash), false);
    } finally {
      if (prevSeed === undefined) delete process.env.SEED_DEMO_DATA;
      else process.env.SEED_DEMO_DATA = prevSeed;
      if (prevEmail === undefined) delete process.env.ADMIN_EMAIL;
      else process.env.ADMIN_EMAIL = prevEmail;
      if (prevHash === undefined) delete process.env.ADMIN_PASSWORD_HASH;
      else process.env.ADMIN_PASSWORD_HASH = prevHash;
      resetMemoryStore();
    }
  });
});

describe('Password Provisioning, Legacy Snapshot Backfill & Parent Mapping', () => {
  it('generates strong readable passwords and rejects short manual passwords', () => {
    const pw = generateStrongPassword(12);
    assert.equal(pw.length, 12);
    assert.match(pw, /[A-Z]/);
    assert.match(pw, /[a-z]/);
    assert.match(pw, /[2-9]/);
    assert.match(pw, /[@#$%&*!]/);
    assert.equal(/[0O1lI]/.test(pw), false);

    const autoRes = resolveInitialPassword('');
    assert.equal(autoRes.autoGenerated, true);
    assert.equal(verifyPassword(autoRes.plainPassword, autoRes.passwordHash), true);

    assert.throws(() => resolveInitialPassword('12345'), /tối thiểu 6 ký tự/);
    const manualRes = resolveInitialPassword('Gv@2026');
    assert.equal(manualRes.autoGenerated, false);
    assert.equal(verifyPassword('Gv@2026', manualRes.passwordHash), true);
  });

  it('backfills legacy 8-row permissions matrix cleanly without losing customized admin flags', () => {
    const legacyPermissions = [
      {
        id: 'perm-1',
        module: 'Master Schedule',
        action: 'Xem lịch tuần',
        label: 'Khung nhìn lịch tổng quan',
        description: 'Custom desc',
        super_admin: true,
        academic_coordinator: false, // customized off by admin!
        admissions: false,
      },
    ];

    const normalized = normalizePermissionsMatrix(legacyPermissions);
    const perm1 = normalized.find((p) => p.id === 'perm-1');
    assert.ok(perm1);
    assert.equal(perm1.academic_coordinator, false, 'Must preserve existing admin toggle');
    assert.equal(perm1.tutor, false);
    assert.equal(perm1.key, 'admin.schedule.view');

    const tutorHw = normalized.find((p) => p.id === 'perm-tutor-3');
    assert.ok(tutorHw);
    assert.equal(tutorHw.key, 'tutor.homework.manage');
    assert.equal(tutorHw.tutor, true);

    assert.equal(resolveTutorPermissionFromList(normalized, 'tutor.homework.manage'), true);
    assert.equal(resolveTutorPermissionFromList(normalized, 'tutor.nonexistent'), false);
    assert.ok(extractEnabledTutorPermissions(normalized).includes('tutor.homework.manage'));

    // Also verify deserializeMemoryState runs normalizer safely
    const state = deserializeMemoryState({ permissions: legacyPermissions });
    assert.equal(state.permissions.find((p) => p.id === 'perm-1')?.academic_coordinator, false);
    assert.equal(state.permissions.some((p) => p.id === 'perm-tutor-1'), true);
  });

  it('derives multiple linked children for a parent account dynamically', () => {
    const users = [
      {
        id: 'par-x',
        email: 'parent@taskeduca.id.vn',
        passwordHash: 'hash',
        name: 'Phụ huynh A',
        avatar: '',
        role: 'parent',
        title: 'Phụ huynh',
        phone: '0909123456',
        department: 'Hội Phụ Huynh',
        status: 'active',
        lastLogin: 'Hôm nay',
      },
    ];
    const students = [
      {
        id: 'stu-a',
        name: 'Con A',
        avatar: '',
        grade: 'Lớp 9',
        parentId: 'par-x',
        parentName: 'Phụ huynh A',
        parentPhone: '0909123456',
        enrolledCourses: [],
        overallProgress: 50,
        status: 'active',
        tuitionStatus: 'paid',
      },
      {
        id: 'stu-b',
        name: 'Con B',
        avatar: '',
        grade: 'Lớp 12',
        parentId: 'par-x',
        parentName: 'Phụ huynh A',
        parentPhone: '0909123456',
        enrolledCourses: [],
        overallProgress: 80,
        status: 'active',
        tuitionStatus: 'pending',
      },
    ];
    const parents = toParentAccounts(users, students);
    assert.equal(parents.length, 1);
    assert.deepEqual(parents[0].childrenIds, ['stu-a', 'stu-b']);
    assert.deepEqual(parents[0].childrenNames, ['Con A', 'Con B']);
  });
});

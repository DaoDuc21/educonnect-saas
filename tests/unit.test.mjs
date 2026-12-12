import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { hashPassword, verifyPassword } from '../src/lib/auth/password.ts';
import {
  signSessionPayload,
  verifySessionPayload,
} from '../src/lib/auth/edge-token.ts';
import {
  getVietnameseDayLabel,
  sanitizeExternalUrl,
} from '../src/lib/utils.ts';
import { validateSmartScheduleConflict } from '../src/lib/scheduleValidator.ts';
import {
  evaluateQuizSubmission,
  stripQuizAnswersForStudent,
} from '../src/lib/quizEvaluator.ts';
import { filterSafeColumns } from '../src/lib/db/sync.ts';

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

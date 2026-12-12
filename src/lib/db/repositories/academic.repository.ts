import { isDbReachable, query } from '../client';
import { getMemoryStore } from '../memoryStore';
import { markMemoryStoreDirty } from '../persistence';
import {
  AttendanceRecord,
  CourseResource,
  HomeworkAssignment,
  HomeworkSubmission,
  Quiz,
  QuizQuestion,
  QuizSubmission,
} from '@/types';
import { evaluateQuizSubmission, RawAnswerInput, stripQuizAnswersForStudent } from '@/lib/quizEvaluator';
import { formatVietnamDateTime, getVietnamDateISO, sanitizeExternalUrl } from '@/lib/utils';

export class AcademicRepository {
  // =========================================================================
  // ATTENDANCE
  // =========================================================================
  public static async listAttendance(sessionId?: string, studentId?: string): Promise<AttendanceRecord[]> {
    let list: AttendanceRecord[];
    if (await isDbReachable()) {
      const res = await query(
        `SELECT id, session_id as "sessionId", student_id as "studentId",
                student_name as "studentName", student_avatar as "studentAvatar",
                date, status, remarks, comprehension_rating as "comprehensionRating",
                homework_score::float as "homeworkScore"
         FROM attendance_records ORDER BY date DESC`
      );
      list = res.rows;
    } else {
      list = [...getMemoryStore().attendance];
    }

    if (sessionId) list = list.filter((a) => a.sessionId === sessionId);
    if (studentId) list = list.filter((a) => a.studentId === studentId);
    return list;
  }

  public static async saveSessionAttendance(
    sessionId: string,
    records: AttendanceRecord[]
  ): Promise<AttendanceRecord[]> {
    const normalized = records.map((r) => ({
      ...r,
      sessionId,
      comprehensionRating: r.status === 'absent' ? 0 : Math.min(5, Math.max(1, r.comprehensionRating || 5)),
      date: r.date || getVietnamDateISO(),
    }));

    if (await isDbReachable()) {
      for (const rec of normalized) {
        await query(
          `INSERT INTO attendance_records (id, session_id, student_id, student_name, student_avatar, date, status, remarks, comprehension_rating, homework_score)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
           ON CONFLICT (session_id, student_id) DO UPDATE SET
             status = EXCLUDED.status,
             remarks = EXCLUDED.remarks,
             comprehension_rating = EXCLUDED.comprehension_rating,
             homework_score = EXCLUDED.homework_score`,
          [
            rec.id || `att-${sessionId}-${rec.studentId}`,
            sessionId,
            rec.studentId,
            rec.studentName,
            rec.studentAvatar || '',
            rec.date,
            rec.status,
            rec.remarks || '',
            rec.comprehensionRating,
            rec.homeworkScore ?? null,
          ]
        );
      }
      return this.listAttendance(sessionId);
    }

    const mem = getMemoryStore();
    for (const rec of normalized) {
      const idx = mem.attendance.findIndex(
        (a) => a.sessionId === sessionId && a.studentId === rec.studentId
      );
      if (idx >= 0) {
        mem.attendance[idx] = { ...mem.attendance[idx], ...rec };
      } else {
        mem.attendance.unshift({
          ...rec,
          id: rec.id || `att-${Date.now()}-${rec.studentId}`,
        });
      }
    }
    markMemoryStoreDirty('academic.saveSessionAttendance');
    return this.listAttendance(sessionId);
  }

  // =========================================================================
  // HOMEWORK & SUBMISSIONS
  // =========================================================================
  public static async listHomework(studentId?: string, tutorId?: string): Promise<{
    assignments: HomeworkAssignment[];
    submissions: HomeworkSubmission[];
  }> {
    let assignments: HomeworkAssignment[];
    let submissions: HomeworkSubmission[];

    if (await isDbReachable()) {
      const aRes = await query(
        `SELECT id, session_id as "sessionId", session_title as "sessionTitle", subject,
                tutor_id as "tutorId", tutor_name as "tutorName", tutor_avatar as "tutorAvatar",
                title, description, attachment_url as "attachmentUrl", assigned_date as "assignedDate",
                due_date as "dueDate", total_score::float as "totalScore", student_ids as "studentIds"
         FROM homework_assignments ORDER BY assigned_date DESC`
      );
      const sRes = await query(
        `SELECT id, homework_id as "homeworkId", student_id as "studentId",
                student_name as "studentName", student_avatar as "studentAvatar",
                status, submitted_at as "submittedAt", submission_text as "submissionText",
                submission_file_url as "submissionFileUrl", score::float as score,
                tutor_feedback as "tutorFeedback", comprehension_rating as "comprehensionRating",
                rubric_scores as "rubricScores", graded_at as "gradedAt"
         FROM homework_submissions ORDER BY created_at DESC`
      );
      assignments = aRes.rows;
      submissions = sRes.rows;
    } else {
      const mem = getMemoryStore();
      assignments = [...mem.homework];
      submissions = [...mem.homeworkSubmissions];
    }

    if (studentId) {
      assignments = assignments.filter((h) => h.studentIds.includes(studentId));
      const allowedIds = new Set(assignments.map((h) => h.id));
      submissions = submissions.filter(
        (s) => s.studentId === studentId && allowedIds.has(s.homeworkId)
      );
    } else if (tutorId) {
      assignments = assignments.filter((h) => h.tutorId === tutorId);
      const allowedIds = new Set(assignments.map((h) => h.id));
      submissions = submissions.filter((s) => allowedIds.has(s.homeworkId));
    }

    return { assignments, submissions };
  }

  public static async createHomework(input: Partial<HomeworkAssignment>): Promise<HomeworkAssignment> {
    const id = input.id || `hw-${Date.now()}`;
    const hw: HomeworkAssignment = {
      id,
      sessionId: input.sessionId || '',
      sessionTitle: input.sessionTitle || 'Buổi học',
      subject: input.subject || 'math',
      tutorId: input.tutorId || 'tut-1',
      tutorName: input.tutorName || 'Giảng viên',
      tutorAvatar: sanitizeExternalUrl(input.tutorAvatar) || '',
      title: (input.title || 'Bài tập về nhà').trim(),
      description: input.description || '',
      attachmentUrl: sanitizeExternalUrl(input.attachmentUrl),
      assignedDate: input.assignedDate || getVietnamDateISO(),
      dueDate: input.dueDate || `${getVietnamDateISO()} 23:59`,
      totalScore: Math.max(1, Number(input.totalScore ?? 10)),
      studentIds: Array.isArray(input.studentIds) ? input.studentIds : [],
    };

    const mem = getMemoryStore();
    if (await isDbReachable()) {
      await query(
        `INSERT INTO homework_assignments (id, session_id, session_title, subject, tutor_id, tutor_name, tutor_avatar, title, description, attachment_url, assigned_date, due_date, total_score, student_ids)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
        [
          hw.id, hw.sessionId || null, hw.sessionTitle, hw.subject, hw.tutorId,
          hw.tutorName, hw.tutorAvatar, hw.title, hw.description,
          hw.attachmentUrl || null, hw.assignedDate, hw.dueDate, hw.totalScore, hw.studentIds,
        ]
      );
    } else {
      mem.homework.unshift(hw);
      for (const stuId of hw.studentIds) {
        const stu = mem.students.find((s) => s.id === stuId);
        mem.homeworkSubmissions.unshift({
          id: `sub-${Date.now()}-${stuId}`,
          homeworkId: hw.id,
          studentId: stuId,
          studentName: stu?.name || 'Học sinh',
          studentAvatar: stu?.avatar || '',
          status: 'not_submitted',
        });
      }
      markMemoryStoreDirty('academic.createHomework');
    }
    return hw;
  }

  public static async submitHomework(
    homeworkId: string,
    student: { id: string; name: string; avatar: string },
    payload: { submissionText: string; submissionFileUrl?: string }
  ): Promise<HomeworkSubmission> {
    const safeUrl = sanitizeExternalUrl(payload.submissionFileUrl);
    const nowStr = formatVietnamDateTime(new Date());

    if (await isDbReachable()) {
      const existingRes = await query(
        `SELECT id, status FROM homework_submissions WHERE homework_id = $1 AND student_id = $2`,
        [homeworkId, student.id]
      );
      if (existingRes.rowCount && existingRes.rows[0].status === 'graded') {
        throw new Error('Bài tập này đã được giáo viên chấm điểm, không thể nộp lại.');
      }

      const subId = existingRes.rows[0]?.id || `sub-${Date.now()}-${student.id}`;
      await query(
        `INSERT INTO homework_submissions (id, homework_id, student_id, student_name, student_avatar, status, submitted_at, submission_text, submission_file_url)
         VALUES ($1,$2,$3,$4,$5,'submitted',NOW(),$6,$7)
         ON CONFLICT (homework_id, student_id) DO UPDATE SET
           status = 'submitted',
           submitted_at = NOW(),
           submission_text = EXCLUDED.submission_text,
           submission_file_url = EXCLUDED.submission_file_url`,
        [subId, homeworkId, student.id, student.name, student.avatar, payload.submissionText, safeUrl || null]
      );

      return {
        id: subId,
        homeworkId,
        studentId: student.id,
        studentName: student.name,
        studentAvatar: student.avatar,
        status: 'submitted',
        submittedAt: nowStr,
        submissionText: payload.submissionText,
        submissionFileUrl: safeUrl,
      };
    }

    const mem = getMemoryStore();
    const idx = mem.homeworkSubmissions.findIndex(
      (s) => s.homeworkId === homeworkId && s.studentId === student.id
    );
    if (idx >= 0 && mem.homeworkSubmissions[idx].status === 'graded') {
      throw new Error('Bài tập này đã được giáo viên chấm điểm, không thể nộp lại.');
    }

    const record: HomeworkSubmission = {
      id: idx >= 0 ? mem.homeworkSubmissions[idx].id : `sub-${Date.now()}-${student.id}`,
      homeworkId,
      studentId: student.id,
      studentName: student.name,
      studentAvatar: student.avatar,
      status: 'submitted',
      submittedAt: nowStr,
      submissionText: payload.submissionText,
      submissionFileUrl: safeUrl,
    };

    if (idx >= 0) mem.homeworkSubmissions[idx] = record;
    else mem.homeworkSubmissions.unshift(record);
    markMemoryStoreDirty('academic.submitHomework');
    return record;
  }

  public static async gradeHomework(
    homeworkId: string,
    submissionId: string,
    payload: {
      score: number;
      tutorFeedback: string;
      comprehensionRating: number;
      rubricScores?: HomeworkSubmission['rubricScores'];
      gradedBy: string;
    }
  ): Promise<HomeworkSubmission | null> {
    const nowStr = formatVietnamDateTime(new Date());
    if (await isDbReachable()) {
      const res = await query(
        `UPDATE homework_submissions SET
          status = 'graded',
          score = $2,
          tutor_feedback = $3,
          comprehension_rating = $4,
          rubric_scores = $5,
          graded_at = NOW(),
          graded_by = $6
         WHERE id = $1 AND homework_id = $7
         RETURNING id, homework_id as "homeworkId", student_id as "studentId",
                   student_name as "studentName", student_avatar as "studentAvatar",
                   status, submitted_at as "submittedAt", submission_text as "submissionText",
                   submission_file_url as "submissionFileUrl", score::float as score,
                   tutor_feedback as "tutorFeedback", comprehension_rating as "comprehensionRating",
                   rubric_scores as "rubricScores", graded_at as "gradedAt"`,
        [
          submissionId,
          payload.score,
          payload.tutorFeedback,
          payload.comprehensionRating,
          JSON.stringify(payload.rubricScores || []),
          payload.gradedBy,
          homeworkId,
        ]
      );
      return res.rows[0] || null;
    }

    const mem = getMemoryStore();
    const idx = mem.homeworkSubmissions.findIndex(
      (s) => s.id === submissionId && s.homeworkId === homeworkId
    );
    if (idx < 0) return null;
    mem.homeworkSubmissions[idx] = {
      ...mem.homeworkSubmissions[idx],
      status: 'graded',
      score: payload.score,
      tutorFeedback: payload.tutorFeedback,
      comprehensionRating: payload.comprehensionRating,
      rubricScores: payload.rubricScores,
      gradedAt: nowStr,
    };
    markMemoryStoreDirty('academic.gradeHomework');
    return mem.homeworkSubmissions[idx];
  }

  // =========================================================================
  // QUIZZES (Server-side grading + Bloom Builder + Analytics)
  // =========================================================================
  public static async listQuizzes(includeDrafts: boolean): Promise<Quiz[]> {
    let quizzes: Quiz[];
    if (await isDbReachable()) {
      const qRes = await query(
        `SELECT id, course_id as "courseId", course_title as "courseTitle", subject,
                tutor_id as "tutorId", status, max_attempts as "maxAttempts", title,
                description, duration_minutes as "durationMinutes",
                total_questions as "totalQuestions", passing_score::float as "passingScore",
                assigned_date as "assignedDate", due_date as "dueDate",
                difficulty_breakdown as "difficultyBreakdown"
         FROM quizzes ORDER BY created_at DESC`
      );
      const quesRes = await query(
        `SELECT id, quiz_id as "quizId", order_number as "orderNumber", content,
                difficulty_level as "difficultyLevel", topic, options,
                correct_option_id as "correctOptionId", explanation, points::float as points
         FROM quiz_questions ORDER BY order_number ASC`
      );
      const byQuiz = new Map<string, QuizQuestion[]>();
      for (const row of quesRes.rows) {
        const arr = byQuiz.get(row.quizId) || [];
        arr.push(row);
        byQuiz.set(row.quizId, arr);
      }
      quizzes = qRes.rows.map((q) => ({
        ...q,
        questions: byQuiz.get(q.id) || [],
      }));
    } else {
      quizzes = JSON.parse(JSON.stringify(getMemoryStore().quizzes));
    }

    if (!includeDrafts) {
      quizzes = quizzes
        .filter((q) => (q.status || 'published') === 'published')
        .map(stripQuizAnswersForStudent);
    }
    return quizzes;
  }

  public static async getQuizById(id: string, revealAnswers: boolean): Promise<Quiz | null> {
    const all = await this.listQuizzes(true);
    const found = all.find((q) => q.id === id);
    if (!found) return null;
    return revealAnswers ? found : stripQuizAnswersForStudent(found);
  }

  public static async saveQuiz(input: Partial<Quiz>, tutorId: string): Promise<Quiz> {
    const questions = (input.questions || []).map((q, idx) => ({
      ...q,
      id: q.id || `q-${Date.now()}-${idx + 1}`,
      quizId: input.id || '',
      orderNumber: idx + 1,
      points: Math.max(0.5, Number(q.points ?? 1)),
    }));

    const id = input.id || `quiz-${Date.now()}`;
    const finalizedQuestions = questions.map((q) => ({ ...q, quizId: id }));

    const breakdown = {
      recognitionCount: finalizedQuestions.filter((q) => q.difficultyLevel === 'recognition').length,
      comprehensionCount: finalizedQuestions.filter((q) => q.difficultyLevel === 'comprehension').length,
      applicationCount: finalizedQuestions.filter((q) => q.difficultyLevel === 'application').length,
      advancedCount: finalizedQuestions.filter((q) => q.difficultyLevel === 'advanced_application').length,
    };

    const quiz: Quiz = {
      id,
      courseId: input.courseId || 'course-1',
      courseTitle: input.courseTitle || 'Khóa học EduConnect',
      subject: input.subject || 'math',
      tutorId: input.tutorId || tutorId,
      status: input.status || 'published',
      maxAttempts: Math.max(1, Number(input.maxAttempts ?? 2)),
      title: (input.title || 'Đề kiểm tra mới').trim(),
      description: input.description || '',
      durationMinutes: Math.max(5, Number(input.durationMinutes ?? 30)),
      totalQuestions: finalizedQuestions.length,
      passingScore: Math.min(10, Math.max(0, Number(input.passingScore ?? 5.0))),
      assignedDate: input.assignedDate || getVietnamDateISO(),
      dueDate: input.dueDate || `${getVietnamDateISO()} 23:59`,
      difficultyBreakdown: breakdown,
      questions: finalizedQuestions,
    };

    if (await isDbReachable()) {
      await query(
        `INSERT INTO quizzes (id, course_id, course_title, subject, tutor_id, status, max_attempts, title, description, duration_minutes, total_questions, passing_score, assigned_date, due_date, difficulty_breakdown)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
         ON CONFLICT (id) DO UPDATE SET
           course_id = EXCLUDED.course_id,
           course_title = EXCLUDED.course_title,
           subject = EXCLUDED.subject,
           status = EXCLUDED.status,
           max_attempts = EXCLUDED.max_attempts,
           title = EXCLUDED.title,
           description = EXCLUDED.description,
           duration_minutes = EXCLUDED.duration_minutes,
           total_questions = EXCLUDED.total_questions,
           passing_score = EXCLUDED.passing_score,
           due_date = EXCLUDED.due_date,
           difficulty_breakdown = EXCLUDED.difficulty_breakdown`,
        [
          quiz.id, quiz.courseId, quiz.courseTitle, quiz.subject, quiz.tutorId,
          quiz.status, quiz.maxAttempts, quiz.title, quiz.description,
          quiz.durationMinutes, quiz.totalQuestions, quiz.passingScore,
          quiz.assignedDate, quiz.dueDate, JSON.stringify(quiz.difficultyBreakdown),
        ]
      );
      await query(`DELETE FROM quiz_questions WHERE quiz_id = $1`, [quiz.id]);
      for (const q of quiz.questions) {
        await query(
          `INSERT INTO quiz_questions (id, quiz_id, order_number, content, difficulty_level, topic, options, correct_option_id, explanation, points)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [
            q.id, quiz.id, q.orderNumber, q.content, q.difficultyLevel, q.topic,
            JSON.stringify(q.options), q.correctOptionId, q.explanation, q.points,
          ]
        );
      }
    } else {
      const mem = getMemoryStore();
      const idx = mem.quizzes.findIndex((q) => q.id === quiz.id);
      if (idx >= 0) mem.quizzes[idx] = quiz;
      else mem.quizzes.unshift(quiz);
      markMemoryStoreDirty('academic.saveQuiz');
    }

    return quiz;
  }

  public static async deleteQuiz(id: string): Promise<boolean> {
    if (await isDbReachable()) {
      const res = await query(`DELETE FROM quizzes WHERE id = $1`, [id]);
      return (res.rowCount || 0) > 0;
    }
    const mem = getMemoryStore();
    const before = mem.quizzes.length;
    mem.quizzes = mem.quizzes.filter((q) => q.id !== id);
    const deleted = mem.quizzes.length < before;
    if (deleted) markMemoryStoreDirty('academic.deleteQuiz');
    return deleted;
  }

  public static async listQuizSubmissions(quizId?: string, studentId?: string): Promise<QuizSubmission[]> {
    let subs: QuizSubmission[];
    if (await isDbReachable()) {
      const res = await query(
        `SELECT id, quiz_id as "quizId", quiz_title as "quizTitle",
                student_id as "studentId", student_name as "studentName",
                student_avatar as "studentAvatar", started_at as "startedAt",
                submitted_at as "submittedAt", score::float as score,
                status, answers, gap_report as "gapReport"
         FROM quiz_submissions ORDER BY created_at DESC`
      );
      subs = res.rows;
    } else {
      subs = [...getMemoryStore().quizSubmissions];
    }
    if (quizId) subs = subs.filter((s) => s.quizId === quizId);
    if (studentId) subs = subs.filter((s) => s.studentId === studentId);
    return subs;
  }

  public static async submitQuizAttempt(
    quizId: string,
    student: { id: string; name: string; avatar: string },
    rawAnswers: RawAnswerInput[],
    startedAt: string,
    timeSpentSeconds: number
  ): Promise<{ submission: QuizSubmission; quizWithSolutions: Quiz }> {
    const fullQuiz = await this.getQuizById(quizId, true);
    if (!fullQuiz) {
      throw new Error('Không tìm thấy đề thi.');
    }

    const existingAttempts = await this.listQuizSubmissions(quizId, student.id);
    const maxAttempts = fullQuiz.maxAttempts ?? 3;
    if (existingAttempts.length >= maxAttempts) {
      throw new Error(`Bạn đã sử dụng hết ${maxAttempts} lượt làm bài cho đề thi này.`);
    }

    const submission = evaluateQuizSubmission(
      fullQuiz,
      student,
      rawAnswers,
      startedAt,
      timeSpentSeconds
    );

    if (await isDbReachable()) {
      await query(
        `INSERT INTO quiz_submissions (id, quiz_id, quiz_title, student_id, student_name, student_avatar, started_at, submitted_at, score, status, answers, gap_report)
         VALUES ($1,$2,$3,$4,$5,$6,$7,NOW(),$8,'submitted',$9,$10)`,
        [
          submission.id, submission.quizId, submission.quizTitle, submission.studentId,
          submission.studentName, submission.studentAvatar,
          submission.startedAt ? new Date(submission.startedAt) : new Date(),
          submission.score, JSON.stringify(submission.answers), JSON.stringify(submission.gapReport),
        ]
      );
      await query(
        `UPDATE student_profiles SET study_streak_days = study_streak_days + 1 WHERE user_id = $1`,
        [student.id]
      );
    } else {
      const mem = getMemoryStore();
      mem.quizSubmissions.unshift(submission);
      const stu = mem.students.find((s) => s.id === student.id);
      if (stu) stu.studyStreakDays = (stu.studyStreakDays || 0) + 1;
      markMemoryStoreDirty('academic.submitQuizAttempt');
    }

    return { submission, quizWithSolutions: fullQuiz };
  }

  // =========================================================================
  // RESOURCES (Fail-Closed Access Control)
  // =========================================================================
  public static async listResources(allowedCourseIds?: string[]): Promise<CourseResource[]> {
    let list: CourseResource[];
    if (await isDbReachable()) {
      const res = await query(
        `SELECT id, course_id as "courseId", course_title as "courseTitle", title, type,
                file_url as "fileUrl", file_size as "fileSize", recording_date as "recordingDate",
                duration, description, uploaded_by as "uploadedBy", uploaded_by_id as "uploadedById",
                created_at as "uploadedAt", grade_level as "gradeLevel", subject
         FROM course_resources ORDER BY created_at DESC`
      );
      list = res.rows;
    } else {
      list = [...getMemoryStore().resources];
    }

    if (allowedCourseIds !== undefined) {
      if (allowedCourseIds.length === 0) {
        return []; // Fail-closed! Never expose all courses when student has 0 enrollments
      }
      const set = new Set(allowedCourseIds);
      list = list.filter((r) => set.has(r.courseId));
    }
    return list;
  }

  public static async createResource(
    input: Partial<CourseResource>,
    uploader: { id: string; name: string }
  ): Promise<CourseResource> {
    const safeUrl = sanitizeExternalUrl(input.fileUrl);
    if (!safeUrl) {
      throw new Error('URL tài liệu không hợp lệ (chỉ hỗ trợ http:// hoặc https://).');
    }

    const resItem: CourseResource = {
      id: input.id || `res-${Date.now()}`,
      courseId: input.courseId || 'course-1',
      courseTitle: input.courseTitle || 'Khóa học',
      title: (input.title || 'Tài liệu mới').trim(),
      type: input.type || 'pdf',
      fileUrl: safeUrl,
      fileSize: input.fileSize || '',
      recordingDate: input.recordingDate,
      duration: input.duration,
      description: input.description || '',
      uploadedBy: uploader.name,
      uploadedById: uploader.id,
      uploadedAt: new Date().toISOString(),
      gradeLevel: input.gradeLevel,
      subject: input.subject || 'math',
    };

    if (await isDbReachable()) {
      await query(
        `INSERT INTO course_resources (id, course_id, course_title, title, type, file_url, file_size, recording_date, duration, description, uploaded_by, uploaded_by_id, grade_level, subject)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
        [
          resItem.id, resItem.courseId, resItem.courseTitle, resItem.title, resItem.type,
          resItem.fileUrl, resItem.fileSize || null, resItem.recordingDate || null,
          resItem.duration || null, resItem.description, resItem.uploadedBy,
          resItem.uploadedById, resItem.gradeLevel || null, resItem.subject || 'math',
        ]
      );
    } else {
      getMemoryStore().resources.unshift(resItem);
      markMemoryStoreDirty('academic.createResource');
    }
    return resItem;
  }

  public static async updateResource(
    id: string,
    patch: Partial<CourseResource>,
    actor: { id: string; role: string }
  ): Promise<CourseResource | null> {
    const all = await this.listResources();
    const existing = all.find((r) => r.id === id);
    if (!existing) return null;

    if (actor.role !== 'admin' && existing.uploadedById && existing.uploadedById !== actor.id) {
      throw new Error('Bạn chỉ có quyền chỉnh sửa tài liệu do chính mình đăng tải.');
    }

    const safeUrl = patch.fileUrl ? sanitizeExternalUrl(patch.fileUrl) : existing.fileUrl;
    if (!safeUrl) {
      throw new Error('URL tài liệu không hợp lệ.');
    }

    const updated: CourseResource = {
      ...existing,
      ...patch,
      id,
      fileUrl: safeUrl,
    };

    if (await isDbReachable()) {
      await query(
        `UPDATE course_resources SET course_id=$2, course_title=$3, title=$4, type=$5, file_url=$6, file_size=$7, recording_date=$8, duration=$9, description=$10, subject=$11, updated_at=NOW() WHERE id=$1`,
        [
          id, updated.courseId, updated.courseTitle, updated.title, updated.type,
          updated.fileUrl, updated.fileSize || null, updated.recordingDate || null,
          updated.duration || null, updated.description || '', updated.subject || 'math',
        ]
      );
    } else {
      const mem = getMemoryStore();
      mem.resources = mem.resources.map((r) => (r.id === id ? updated : r));
      markMemoryStoreDirty('academic.updateResource');
    }
    return updated;
  }

  public static async deleteResource(
    id: string,
    actor: { id: string; role: string }
  ): Promise<boolean> {
    const all = await this.listResources();
    const existing = all.find((r) => r.id === id);
    if (!existing) return false;

    if (actor.role !== 'admin' && existing.uploadedById && existing.uploadedById !== actor.id) {
      throw new Error('Bạn chỉ có quyền xóa tài liệu do chính mình đăng tải.');
    }

    if (await isDbReachable()) {
      const res = await query(`DELETE FROM course_resources WHERE id = $1`, [id]);
      return (res.rowCount || 0) > 0;
    }
    const mem = getMemoryStore();
    const before = mem.resources.length;
    mem.resources = mem.resources.filter((r) => r.id !== id);
    const deleted = mem.resources.length < before;
    if (deleted) markMemoryStoreDirty('academic.deleteResource');
    return deleted;
  }
}

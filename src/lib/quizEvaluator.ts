import type {
  KnowledgeGapReport,
  Quiz,
  QuizDifficultyLevel,
  QuizSubmission,
  StudentQuizAnswer,
  TopicGapItem,
} from '@/types';
import { formatVietnamDateTime } from './utils';

export function stripQuizAnswersForStudent(quiz: Quiz): Quiz {
  return {
    ...quiz,
    questions: quiz.questions.map((q) => ({
      ...q,
      correctOptionId: '',
      explanation: '',
    })),
  };
}

export interface RawAnswerInput {
  questionId: string;
  selectedOptionId: string | null;
  timeSpentSeconds?: number;
}

/**
 * Server-side Quiz grading & Bloom Knowledge Gap computation.
 * Untested Bloom levels (0 questions) yield `null` instead of a misleading `100%`.
 */
export function evaluateQuizSubmission(
  quiz: Quiz,
  student: { id: string; name: string; avatar: string },
  rawAnswers: RawAnswerInput[],
  startedAt: string,
  totalTimeSpentSeconds: number
): QuizSubmission {
  const answerMap = new Map<string, RawAnswerInput>();
  for (const a of rawAnswers) {
    answerMap.set(a.questionId, a);
  }

  let totalPoints = 0;
  let earnedPoints = 0;
  let totalCorrect = 0;

  const levelStats: Record<QuizDifficultyLevel, { total: number; correct: number }> = {
    recognition: { total: 0, correct: 0 },
    comprehension: { total: 0, correct: 0 },
    application: { total: 0, correct: 0 },
    advanced_application: { total: 0, correct: 0 },
  };

  const topicStats = new Map<string, { total: number; correct: number }>();

  const evaluatedAnswers: StudentQuizAnswer[] = quiz.questions.map((q) => {
    const provided = answerMap.get(q.id);
    const selectedOptionId = provided?.selectedOptionId ?? null;
    const isCorrect = Boolean(selectedOptionId && selectedOptionId === q.correctOptionId);
    const pts = Number(q.points) || 1;

    totalPoints += pts;
    if (isCorrect) {
      earnedPoints += pts;
      totalCorrect += 1;
    }

    const lvl = q.difficultyLevel in levelStats ? q.difficultyLevel : 'recognition';
    levelStats[lvl].total += 1;
    if (isCorrect) levelStats[lvl].correct += 1;

    const topicName = q.topic || 'Tổng hợp';
    const existingTopic = topicStats.get(topicName) || { total: 0, correct: 0 };
    existingTopic.total += 1;
    if (isCorrect) existingTopic.correct += 1;
    topicStats.set(topicName, existingTopic);

    return {
      questionId: q.id,
      selectedOptionId,
      isCorrect,
      timeSpentSeconds: provided?.timeSpentSeconds,
    };
  });

  const totalQuestions = quiz.questions.length;
  const overallScore =
    totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 10 * 10) / 10 : 0;
  const accuracyRate =
    totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;

  const calcLevelPct = (lvl: QuizDifficultyLevel): number | null => {
    const s = levelStats[lvl];
    if (s.total === 0) return null;
    return Math.round((s.correct / s.total) * 100);
  };

  const topicGaps: TopicGapItem[] = Array.from(topicStats.entries()).map(([topic, stat]) => {
    const pct = stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : 0;
    const masteryLevel: TopicGapItem['masteryLevel'] =
      pct >= 80 ? 'mastered' : pct >= 60 ? 'proficient' : 'needs_improvement';
    const recommendationNote =
      masteryLevel === 'mastered'
        ? `Nắm vững chuyên đề "${topic}" (${stat.correct}/${stat.total} câu đúng). Tiếp tục phát huy!`
        : masteryLevel === 'proficient'
        ? `Đạt mức khá ở chuyên đề "${topic}" (${stat.correct}/${stat.total} câu). Nên ôn thêm dạng bài vận dụng.`
        : `Cần củng cố gấp chuyên đề "${topic}" (mới đúng ${stat.correct}/${stat.total} câu). Xem lại lý thuyết và bài giảng liên quan.`;

    return {
      topic,
      totalQuestions: stat.total,
      correctQuestions: stat.correct,
      accuracyPercentage: pct,
      masteryLevel,
      recommendationNote,
    };
  });

  const masteredTopics = topicGaps.filter((t) => t.masteryLevel === 'mastered').map((t) => t.topic);
  const weakTopics = topicGaps.filter((t) => t.masteryLevel === 'needs_improvement').map((t) => t.topic);

  const gapReport: KnowledgeGapReport = {
    overallScore,
    totalCorrect,
    totalQuestions,
    accuracyRate,
    timeSpentSeconds: Math.max(0, Math.round(totalTimeSpentSeconds)),
    completionDate: formatVietnamDateTime(new Date()),
    levelAccuracy: {
      recognition: calcLevelPct('recognition'),
      comprehension: calcLevelPct('comprehension'),
      application: calcLevelPct('application'),
      advancedApplication: calcLevelPct('advanced_application'),
    },
    topicGaps,
    strengthsSummary:
      masteredTopics.length > 0
        ? `Làm tốt các chuyên đề: ${masteredTopics.join(', ')}.`
        : 'Cần tiếp tục rèn luyện độ chắc chắn ở các câu hỏi nền tảng.',
    weaknessesSummary:
      weakTopics.length > 0
        ? `Lỗ hổng kiến thức cần ôn lại ngay: ${weakTopics.join(', ')}.`
        : 'Không phát hiện lỗ hổng kiến thức nghiêm trọng!',
  };

  return {
    id: `qsub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    quizId: quiz.id,
    quizTitle: quiz.title,
    studentId: student.id,
    studentName: student.name,
    studentAvatar: student.avatar,
    startedAt: startedAt || new Date().toISOString(),
    submittedAt: formatVietnamDateTime(new Date()),
    score: overallScore,
    status: 'submitted',
    answers: evaluatedAnswers,
    gapReport,
  };
}

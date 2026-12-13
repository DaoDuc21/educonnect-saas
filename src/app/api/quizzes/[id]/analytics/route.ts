import { NextRequest, NextResponse } from 'next/server';
import { AcademicRepository } from '@/lib/db/repositories/academic.repository';
import { requireTutorPermission } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireTutorPermission(req, 'tutor.quizzes.manage');
  if (!auth.ok) return auth.response;

  const quiz = await AcademicRepository.getQuizById(params.id, true);
  if (!quiz) {
    return NextResponse.json({ success: false, error: 'Không tìm thấy đề thi.' }, { status: 404 });
  }

  const submissions = await AcademicRepository.listQuizSubmissions(params.id);
  const totalAttempts = submissions.length;
  const avgScore =
    totalAttempts > 0
      ? Math.round((submissions.reduce((a, s) => a + s.score, 0) / totalAttempts) * 10) / 10
      : 0;
  const passCount = submissions.filter((s) => s.score >= quiz.passingScore).length;
  const passRate = totalAttempts > 0 ? Math.round((passCount / totalAttempts) * 100) : 0;

  // Aggregate Bloom accuracy across all submissions
  const sumBloom = {
    recognition: [] as number[],
    comprehension: [] as number[],
    application: [] as number[],
    advancedApplication: [] as number[],
  };
  const topicAgg = new Map<string, { totalPct: number; count: number }>();

  for (const sub of submissions) {
    const la = sub.gapReport.levelAccuracy;
    if (la.recognition !== null) sumBloom.recognition.push(la.recognition);
    if (la.comprehension !== null) sumBloom.comprehension.push(la.comprehension);
    if (la.application !== null) sumBloom.application.push(la.application);
    if (la.advancedApplication !== null) sumBloom.advancedApplication.push(la.advancedApplication);

    for (const tg of sub.gapReport.topicGaps) {
      const prev = topicAgg.get(tg.topic) || { totalPct: 0, count: 0 };
      prev.totalPct += tg.accuracyPercentage;
      prev.count += 1;
      topicAgg.set(tg.topic, prev);
    }
  }

  const avgArr = (arr: number[]) =>
    arr.length > 0 ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null;

  const topicStats = Array.from(topicAgg.entries())
    .map(([topic, v]) => ({
      topic,
      avgAccuracy: Math.round(v.totalPct / v.count),
      attempts: v.count,
    }))
    .sort((a, b) => a.avgAccuracy - b.avgAccuracy);

  return NextResponse.json({
    success: true,
    data: {
      quizId: quiz.id,
      quizTitle: quiz.title,
      totalAttempts,
      avgScore,
      passRate,
      bloomAccuracy: {
        recognition: avgArr(sumBloom.recognition),
        comprehension: avgArr(sumBloom.comprehension),
        application: avgArr(sumBloom.application),
        advancedApplication: avgArr(sumBloom.advancedApplication),
      },
      topicStats,
      submissions,
    },
  });
}

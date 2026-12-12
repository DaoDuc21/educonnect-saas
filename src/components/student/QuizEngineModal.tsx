'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Clock,
  CheckCircle2,
  Flag,
  ChevronLeft,
  ChevronRight,
  Award,
  BookOpen,
  Sparkles,
  Brain,
  Layers,
  RefreshCw,
  Check,
  Target,
  AlertCircle,
} from 'lucide-react';
import { Quiz, QuizQuestion, QuizSubmission } from '@/types';
import { cn } from '@/lib/utils';
import { apiClient } from '@/lib/apiClient';
import { useToast } from '../shared/ToastNotification';

interface QuizEngineModalProps {
  isOpen: boolean;
  onClose: () => void;
  quiz: Quiz;
  studentId?: string;
  studentName?: string;
  studentAvatar?: string;
  existingSubmission?: QuizSubmission | null;
  onCompleteQuiz: (submission: QuizSubmission) => void;
}

export function QuizEngineModal({
  isOpen,
  onClose,
  quiz,
  existingSubmission = null,
  onCompleteQuiz,
}: QuizEngineModalProps) {
  const { showToast } = useToast();

  const [activeQuiz, setActiveQuiz] = useState<Quiz>(quiz);
  const [loadingQuiz, setLoadingQuiz] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [mode, setMode] = useState<'taking' | 'review'>('taking');
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [flaggedQuestionIds, setFlaggedQuestionIds] = useState<Set<string>>(new Set());
  const [timeLeftSeconds, setTimeLeftSeconds] = useState<number>((quiz.durationMinutes || 45) * 60);
  const [isConfirmSubmitOpen, setIsConfirmSubmitOpen] = useState<boolean>(false);
  const [completedSubmission, setCompletedSubmission] = useState<QuizSubmission | null>(null);

  const startTimeRef = useRef<number>(Date.now());
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const selectedAnswersRef = useRef<Record<string, string>>(selectedAnswers);
  const hasAutoSubmittedRef = useRef<boolean>(false);
  const lastSubmittedIdRef = useRef<string | null>(null);

  useEffect(() => {
    selectedAnswersRef.current = selectedAnswers;
  }, [selectedAnswers]);

  // Fetch authoritative quiz state from server (stripped of answers when taking, with solutions on review)
  useEffect(() => {
    if (!isOpen) return;
    if (existingSubmission && lastSubmittedIdRef.current === existingSubmission.id) {
      return;
    }
    let cancelled = false;

    const loadQuizFromServer = async (reviewMode: boolean) => {
      setLoadingQuiz(true);
      try {
        const res = await apiClient.get<{
          success: boolean;
          data?: Quiz;
          quiz?: Quiz;
        }>(`/api/quizzes/${encodeURIComponent(quiz.id)}${reviewMode ? '?review=1' : ''}`);
        const loadedQuiz = res.data || res.quiz;
        if (!cancelled && loadedQuiz) {
          setActiveQuiz(loadedQuiz);
        }
      } catch {
        if (!cancelled) {
          setActiveQuiz(quiz);
        }
      } finally {
        if (!cancelled) setLoadingQuiz(false);
      }
    };

    if (existingSubmission) {
      setCompletedSubmission(existingSubmission);
      setMode('review');
      setCurrentQuestionIndex(0);
      const answerMap: Record<string, string> = {};
      existingSubmission.answers.forEach((ans) => {
        if (ans.selectedOptionId) answerMap[ans.questionId] = ans.selectedOptionId;
      });
      setSelectedAnswers(answerMap);
      selectedAnswersRef.current = answerMap;
      loadQuizFromServer(true);
    } else {
      lastSubmittedIdRef.current = null;
      setMode('taking');
      setCurrentQuestionIndex(0);
      setSelectedAnswers({});
      selectedAnswersRef.current = {};
      setFlaggedQuestionIds(new Set());
      setTimeLeftSeconds((quiz.durationMinutes || 45) * 60);
      setCompletedSubmission(null);
      hasAutoSubmittedRef.current = false;
      startTimeRef.current = Date.now();
      loadQuizFromServer(false);
    }

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, quiz.id, existingSubmission?.id]);

  // Countdown Timer Interval
  useEffect(() => {
    if (!isOpen || mode !== 'taking' || loadingQuiz) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    timerRef.current = setInterval(() => {
      setTimeLeftSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isOpen, mode, loadingQuiz]);

  // Auto-submit on timer expiration
  useEffect(() => {
    if (!isOpen || mode !== 'taking' || loadingQuiz) return;
    if (timeLeftSeconds === 0 && !hasAutoSubmittedRef.current && (activeQuiz.questions?.length || 0) > 0) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      hasAutoSubmittedRef.current = true;
      showToast('Hết giờ làm bài! Hệ thống tự động nộp bài thi của bạn.', 'info');
      processSubmission();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeftSeconds, isOpen, mode, loadingQuiz]);

  if (!isOpen) return null;

  const questions = activeQuiz.questions || [];
  const currentQuestion: QuizQuestion | undefined = questions[currentQuestionIndex] || questions[0];

  const formatTime = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const answeredCount = Object.keys(selectedAnswers).length;
  const unansweredCount = Math.max(0, questions.length - answeredCount);

  const handleSelectOption = (questionId: string, optionId: string) => {
    if (mode === 'review') return;
    setSelectedAnswers((prev) => ({
      ...prev,
      [questionId]: optionId,
    }));
  };

  const handleToggleFlag = (questionId: string) => {
    setFlaggedQuestionIds((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  };

  const processSubmission = async (overrideAnswers?: Record<string, string>) => {
    if (submitting || questions.length === 0) return;
    hasAutoSubmittedRef.current = true;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    const isAnswersRecord =
      overrideAnswers &&
      typeof overrideAnswers === 'object' &&
      !('nativeEvent' in overrideAnswers) &&
      !('target' in overrideAnswers);
    const currentAnswers = isAnswersRecord ? overrideAnswers : selectedAnswersRef.current;
    const timeSpentSeconds = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));

    const payloadAnswers = questions.map((q) => ({
      questionId: q.id,
      selectedOptionId: currentAnswers[q.id] || null,
    }));

    setSubmitting(true);
    try {
      const res = await apiClient.post<{
        success: boolean;
        submission: QuizSubmission;
        quizWithSolutions?: Quiz;
      }>(`/api/quizzes/${encodeURIComponent(activeQuiz.id)}/submit`, {
        answers: payloadAnswers,
        startedAt: new Date(startTimeRef.current).toISOString(),
        timeSpentSeconds,
      });

      if (res.quizWithSolutions) {
        setActiveQuiz(res.quizWithSolutions);
      }
      lastSubmittedIdRef.current = res.submission.id;
      setCompletedSubmission(res.submission);
      setMode('review');
      setIsConfirmSubmitOpen(false);
      onCompleteQuiz(res.submission);
      showToast(`Hoàn thành bài thi! Kết quả: ${res.submission.score}/10 điểm.`, 'success');
    } catch (err: any) {
      hasAutoSubmittedRef.current = false;
      showToast(err.message || 'Không thể nộp bài thi lên máy chủ.', 'warning');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetake = async () => {
    lastSubmittedIdRef.current = null;
    setLoadingQuiz(true);
    try {
      const res = await apiClient.get<{ success: boolean; data?: Quiz; quiz?: Quiz }>(
        `/api/quizzes/${encodeURIComponent(quiz.id)}`,
        { force: true }
      );
      const loadedQuiz = res.data || res.quiz;
      if (loadedQuiz) setActiveQuiz(loadedQuiz);
    } catch {
      // keep existing structure stripped client-side if offline
    } finally {
      setLoadingQuiz(false);
    }
    setMode('taking');
    setSelectedAnswers({});
    selectedAnswersRef.current = {};
    setFlaggedQuestionIds(new Set());
    setTimeLeftSeconds((activeQuiz.durationMinutes || 45) * 60);
    setCurrentQuestionIndex(0);
    setCompletedSubmission(null);
    hasAutoSubmittedRef.current = false;
    startTimeRef.current = Date.now();
  };

  const activeSubmission = completedSubmission || existingSubmission;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-md animate-in fade-in overflow-hidden">
      <div
        className="bg-white w-full max-w-6xl h-[92vh] rounded-3xl shadow-float border border-slate-100 flex flex-col overflow-hidden animate-in zoom-in-95"
        onClick={(e) => e.stopPropagation()}
      >
        {/* HEADER BAR */}
        <div className="px-6 py-4 bg-slate-950 text-white flex items-center justify-between border-b border-indigo-950 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-indigo-900/60 border border-indigo-700/50 flex items-center justify-center text-amber-300 font-bold shrink-0 shadow-inner">
              <Brain className="w-5 h-5 text-amber-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-[10px] font-bold uppercase tracking-wider">
                  {mode === 'taking' ? 'Thi Thử Trực Tuyến' : 'Báo Cáo & Chữa Bài Chi Tiết'}
                </span>
                <span className="text-xs text-slate-400 hidden sm:inline">
                  • {activeQuiz.subject === 'math' ? 'Toán Học' : activeQuiz.subject === 'english' ? 'Tiếng Anh' : 'Chuyên đề'}
                </span>
              </div>
              <h3 className="font-black text-sm sm:text-base text-white truncate max-w-md mt-0.5">
                {activeQuiz.title}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {mode === 'taking' && (
              <div
                className={cn(
                  'px-4 py-2 rounded-2xl flex items-center gap-2 font-mono font-black text-sm tracking-wider shadow-sm transition-all',
                  timeLeftSeconds <= 120
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 animate-pulse'
                    : timeLeftSeconds <= 300
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-white/10 text-white border border-white/15'
                )}
              >
                <Clock className="w-4 h-4 text-amber-400" />
                <span>{formatTime(timeLeftSeconds)}</span>
              </div>
            )}

            {mode === 'review' && activeSubmission && (
              <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-2xl bg-amber-400/20 border border-amber-400/30 text-amber-300">
                <Award className="w-4 h-4 text-amber-400" />
                <span className="text-xs font-bold">Điểm số:</span>
                <span className="text-sm font-black text-amber-200">{activeSubmission.score} / 10</span>
              </div>
            )}

            {mode === 'taking' && questions.length > 0 && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => setIsConfirmSubmitOpen(true)}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-1.5 shadow-soft transition-all"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span className="hidden sm:inline">Nộp Bài Thi</span>
                <span className="sm:hidden">Nộp</span>
              </button>
            )}

            {mode === 'review' && (
              <button
                type="button"
                onClick={handleRetake}
                className="px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5 text-indigo-300" />
                <span className="hidden sm:inline">Làm lại bài thi</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* MAIN BODY */}
        {loadingQuiz ? (
          <div className="flex-1 flex items-center justify-center p-10 text-xs text-slate-500">
            Đang tải nội dung đề thi từ máy chủ...
          </div>
        ) : !currentQuestion ? (
          <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-3">
            <AlertCircle className="w-10 h-10 text-slate-300" />
            <p className="text-sm font-bold text-slate-700">Đề thi hiện chưa có câu hỏi nào.</p>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
            >
              Đóng cửa sổ
            </button>
          </div>
        ) : (
          <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
            {/* LEFT: QUESTION / CONTENT AREA */}
            <div className="flex-1 flex flex-col min-h-0 overflow-y-auto p-5 sm:p-7 space-y-6">
              {mode === 'review' && activeSubmission?.gapReport && (
                <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-3xl p-6 border border-indigo-900/40 shadow-soft relative overflow-hidden space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 border border-amber-400/30">
                          <Sparkles className="w-3 h-3 text-amber-300" />
                          Knowledge Gap Analysis
                        </span>
                        <span className="text-xs text-slate-300">Ma trận chẩn đoán năng lực học tập</span>
                      </div>
                      <h4 className="text-lg font-black text-white mt-1">
                        Báo Cáo Phân Tích Lỗ Hổng Kiến Thức & Mức Độ Thành Thạo
                      </h4>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="bg-white/10 backdrop-blur-md px-4 py-2 rounded-2xl border border-white/10 text-center">
                        <span className="text-[10px] uppercase font-bold text-amber-300 block">Độ chính xác</span>
                        <span className="text-xl font-black text-white">{activeSubmission.gapReport.accuracyRate}%</span>
                      </div>
                      <div className="bg-white/10 backdrop-blur-md px-4 py-2 rounded-2xl border border-white/10 text-center">
                        <span className="text-[10px] uppercase font-bold text-emerald-300 block">Số câu đúng</span>
                        <span className="text-xl font-black text-emerald-400">
                          {activeSubmission.gapReport.totalCorrect} / {activeSubmission.gapReport.totalQuestions}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 4 Bloom Levels Progress Bars (handle null as '—') */}
                  <div className="bg-white/5 backdrop-blur-sm rounded-2xl p-4 border border-white/10 space-y-3">
                    <span className="text-xs font-bold text-indigo-200 uppercase tracking-wide flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-indigo-400" />
                      Độ Chính Xác Theo 4 Cấp Độ Tư Duy Nhận Thức (Bloom Taxonomy)
                    </span>

                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                      {[
                        { label: 'Nhận Biết', pct: activeSubmission.gapReport.levelAccuracy.recognition, color: 'bg-emerald-400' },
                        { label: 'Thông Hiểu', pct: activeSubmission.gapReport.levelAccuracy.comprehension, color: 'bg-sky-400' },
                        { label: 'Vận Dụng', pct: activeSubmission.gapReport.levelAccuracy.application, color: 'bg-amber-400' },
                        { label: 'Vận Dụng Cao (9+)', pct: activeSubmission.gapReport.levelAccuracy.advancedApplication, color: 'bg-purple-400' },
                      ].map((lvl, idx) => {
                        const isNull = lvl.pct === null || lvl.pct === undefined;
                        return (
                          <div key={idx} className="bg-white/5 rounded-xl p-2.5 border border-white/10 space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-slate-300 text-[11px]">{lvl.label}</span>
                              <span className="font-black text-white">{isNull ? '—' : `${lvl.pct}%`}</span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                              <div
                                className={cn('h-full rounded-full transition-all duration-500', lvl.color)}
                                style={{ width: `${isNull ? 0 : lvl.pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Detailed Topic Gaps */}
                  <div className="space-y-2.5">
                    <span className="text-xs font-bold text-indigo-200 uppercase tracking-wide flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5 text-indigo-400" />
                      Chi Tiết Mức Độ Nắm Vững Từng Chuyên Đề & Lời Khuyên Hành Động
                    </span>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {activeSubmission.gapReport.topicGaps.map((gap, gIdx) => {
                        const isMastered = gap.masteryLevel === 'mastered';
                        const isProficient = gap.masteryLevel === 'proficient';

                        return (
                          <div
                            key={gIdx}
                            className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/10 space-y-2 flex flex-col justify-between"
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <h5 className="font-bold text-xs text-white leading-tight">{gap.topic}</h5>
                                <span
                                  className={cn(
                                    'px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0',
                                    isMastered
                                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                      : isProficient
                                      ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                                      : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                  )}
                                >
                                  {isMastered ? '✓ Nắm vững' : isProficient ? 'Khá' : '⚠️ Lỗ hổng cần ôn'}
                                </span>
                              </div>

                              <div className="flex items-center gap-3 mt-2 text-[11px] text-slate-300">
                                <span>Đúng: <strong>{gap.correctQuestions}/{gap.totalQuestions}</strong> câu</span>
                                <span>•</span>
                                <span>Độ chính xác: <strong>{gap.accuracyPercentage}%</strong></span>
                              </div>

                              <p className="text-[11px] text-slate-300 italic mt-1.5 bg-black/20 p-2 rounded-xl border border-white/5">
                                {gap.recommendationNote}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Question Header & Content Card */}
              <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-soft space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 rounded-full bg-slate-900 text-white font-black text-xs">
                      Câu {currentQuestion.orderNumber || currentQuestionIndex + 1} / {questions.length}
                    </span>
                    <span
                      className={cn(
                        'px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase',
                        currentQuestion.difficultyLevel === 'recognition' && 'bg-emerald-100 text-emerald-800',
                        currentQuestion.difficultyLevel === 'comprehension' && 'bg-sky-100 text-sky-800',
                        currentQuestion.difficultyLevel === 'application' && 'bg-amber-100 text-amber-800',
                        currentQuestion.difficultyLevel === 'advanced_application' && 'bg-purple-100 text-purple-800'
                      )}
                    >
                      {currentQuestion.difficultyLevel === 'recognition' && 'Nhận biết'}
                      {currentQuestion.difficultyLevel === 'comprehension' && 'Thông hiểu'}
                      {currentQuestion.difficultyLevel === 'application' && 'Vận dụng'}
                      {currentQuestion.difficultyLevel === 'advanced_application' && 'Vận dụng cao 9+'}
                    </span>
                    <span className="text-xs text-slate-500 font-medium truncate max-w-xs">
                      • {currentQuestion.topic}
                    </span>
                  </div>

                  {mode === 'taking' && (
                    <button
                      type="button"
                      onClick={() => handleToggleFlag(currentQuestion.id)}
                      className={cn(
                        'px-3 py-1 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors',
                        flaggedQuestionIds.has(currentQuestion.id)
                          ? 'bg-amber-100 text-amber-800 border border-amber-300'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      )}
                    >
                      <Flag className={cn('w-3.5 h-3.5', flaggedQuestionIds.has(currentQuestion.id) && 'fill-amber-500 text-amber-600')} />
                      <span>{flaggedQuestionIds.has(currentQuestion.id) ? 'Đã đánh dấu' : 'Đánh dấu xem lại'}</span>
                    </button>
                  )}
                </div>

                <div className="text-base sm:text-lg font-bold text-slate-900 leading-relaxed whitespace-pre-line">
                  {currentQuestion.content}
                </div>

                <div className="space-y-3 pt-2">
                  {currentQuestion.options.map((opt) => {
                    const isSelected = selectedAnswers[currentQuestion.id] === opt.id;
                    const isCorrect = currentQuestion.correctOptionId === opt.id;

                    let cardStyle = 'bg-slate-50/70 border-slate-200 hover:border-slate-300 hover:bg-slate-100/60';
                    let labelStyle = 'bg-slate-200 text-slate-700';

                    if (mode === 'taking') {
                      if (isSelected) {
                        cardStyle = 'bg-indigo-50/90 border-indigo-600 ring-2 ring-indigo-600/20 shadow-sm';
                        labelStyle = 'bg-indigo-600 text-white';
                      }
                    } else if (mode === 'review') {
                      if (isCorrect) {
                        cardStyle = 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-500/20';
                        labelStyle = 'bg-emerald-600 text-white';
                      } else if (isSelected && !isCorrect) {
                        cardStyle = 'bg-rose-50 border-rose-400 ring-2 ring-rose-400/20';
                        labelStyle = 'bg-rose-600 text-white';
                      }
                    }

                    return (
                      <div
                        key={opt.id}
                        onClick={() => handleSelectOption(currentQuestion.id, opt.id)}
                        className={cn(
                          'p-4 rounded-2xl border transition-all flex items-start gap-3.5 text-xs sm:text-sm',
                          mode === 'taking' ? 'cursor-pointer' : 'cursor-default',
                          cardStyle
                        )}
                      >
                        <span className={cn('w-7 h-7 rounded-xl flex items-center justify-center font-black text-xs shrink-0', labelStyle)}>
                          {opt.label}
                        </span>
                        <div className="flex-1 font-medium text-slate-900 leading-relaxed pt-0.5">
                          {opt.content}
                        </div>
                        {mode === 'review' && isCorrect && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center gap-1 shrink-0">
                            <Check className="w-3 h-3" /> Đáp án đúng
                          </span>
                        )}
                        {mode === 'review' && isSelected && !isCorrect && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold shrink-0">
                            ✕ Bạn đã chọn sai
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {mode === 'review' && currentQuestion.explanation && (
                  <div className="mt-4 p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200/80 space-y-2">
                    <div className="flex items-center gap-1.5 text-indigo-950 font-bold text-xs">
                      <BookOpen className="w-4 h-4 text-indigo-700" />
                      <span>Lời giải chi tiết & Phương pháp giải từ Thầy/Cô:</span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed font-medium">
                      {currentQuestion.explanation}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  disabled={currentQuestionIndex === 0}
                  onClick={() => setCurrentQuestionIndex((prev) => Math.max(0, prev - 1))}
                  className="px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Câu Trước</span>
                </button>

                <div className="text-xs font-bold text-slate-500">
                  Câu {currentQuestionIndex + 1} trên {questions.length}
                </div>

                <button
                  type="button"
                  disabled={currentQuestionIndex === questions.length - 1}
                  onClick={() => setCurrentQuestionIndex((prev) => Math.min(questions.length - 1, prev + 1))}
                  className="px-4 py-2.5 rounded-2xl bg-slate-900 text-white font-bold text-xs flex items-center gap-1.5 hover:bg-black disabled:opacity-40 disabled:pointer-events-none transition-colors"
                >
                  <span>Câu Tiếp Theo</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* RIGHT: QUESTION NAVIGATOR PALETTE */}
            <div className="w-full md:w-80 bg-slate-50/90 border-t md:border-t-0 md:border-l border-slate-200/80 p-5 flex flex-col justify-between shrink-0 overflow-y-auto">
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <h4 className="font-black text-xs text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <Target className="w-4 h-4 text-indigo-600" />
                    Bảng Chuyển Câu Hỏi
                  </h4>
                  <span className="text-[11px] font-bold text-slate-500">
                    {answeredCount}/{questions.length} đã làm
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[10px] font-semibold text-slate-600 bg-white p-2.5 rounded-2xl border border-slate-200/60">
                  {mode === 'taking' ? (
                    <>
                      <div className="flex items-center gap-1.5">
                        <span className="w-3 h-3 rounded-md bg-indigo-600" />
                        <span>Đã chọn ({answeredCount})</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-3 h-3 rounded-md bg-white border border-slate-300" />
                        <span>Chưa chọn ({unansweredCount})</span>
                      </div>
                      <div className="flex items-center gap-1.5 col-span-2">
                        <span className="w-3 h-3 rounded-md bg-amber-400" />
                        <span>Đánh dấu xem lại ({flaggedQuestionIds.size})</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center gap-1.5">
                        <span className="w-3 h-3 rounded-md bg-emerald-500" />
                        <span>Đáp án đúng</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-3 h-3 rounded-md bg-rose-500" />
                        <span>Đáp án sai</span>
                      </div>
                    </>
                  )}
                </div>

                <div className="grid grid-cols-5 gap-2 pt-1">
                  {questions.map((q, idx) => {
                    const isCurrent = currentQuestionIndex === idx;
                    const isAnswered = Boolean(selectedAnswers[q.id]);
                    const isFlagged = flaggedQuestionIds.has(q.id);

                    let cellStyle = 'bg-white text-slate-700 border-slate-200 hover:border-slate-400';

                    if (mode === 'taking') {
                      if (isAnswered) {
                        cellStyle = 'bg-indigo-600 text-white border-indigo-600 font-black shadow-xs';
                      }
                      if (isFlagged) {
                        cellStyle = 'bg-amber-400 text-slate-900 border-amber-500 font-black';
                      }
                      if (isCurrent) {
                        cellStyle += ' ring-2 ring-slate-900 ring-offset-1';
                      }
                    } else if (mode === 'review') {
                      const ans = activeSubmission?.answers.find((a) => a.questionId === q.id);
                      if (ans?.isCorrect) {
                        cellStyle = 'bg-emerald-500 text-white border-emerald-600 font-black';
                      } else {
                        cellStyle = 'bg-rose-500 text-white border-rose-600 font-black';
                      }
                      if (isCurrent) {
                        cellStyle += ' ring-2 ring-slate-900 ring-offset-1';
                      }
                    }

                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setCurrentQuestionIndex(idx)}
                        className={cn(
                          'h-9 rounded-xl border text-xs font-bold flex items-center justify-center transition-all',
                          cellStyle
                        )}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 mt-4 space-y-2">
                {mode === 'taking' ? (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setIsConfirmSubmitOpen(true)}
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-soft transition-all"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{submitting ? 'Đang chấm điểm...' : 'Hoàn Thành & Nộp Bài'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full py-3 rounded-2xl bg-slate-900 hover:bg-black text-white font-bold text-xs flex items-center justify-center gap-2 shadow-soft transition-all"
                  >
                    <span>Đóng Báo Cáo Chữa Bài</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* CONFIRM SUBMIT MODAL DIALOG (z-50) */}
      {isConfirmSubmitOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white max-w-sm w-full rounded-3xl p-6 shadow-float border border-slate-200 text-center space-y-4 animate-in zoom-in-95">
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 mx-auto">
              <CheckCircle2 className="w-7 h-7 text-indigo-600" />
            </div>

            <div>
              <h4 className="text-base font-black text-slate-900">Xác Nhận Nộp Bài Thi</h4>
              <p className="text-xs text-slate-600 mt-1">
                Bạn đã trả lời <strong className="text-indigo-600">{answeredCount}/{questions.length}</strong> câu hỏi.
                {unansweredCount > 0 && (
                  <span className="block text-amber-600 font-semibold mt-1">
                    ⚠️ Còn {unansweredCount} câu hỏi bạn chưa chọn đáp án!
                  </span>
                )}
              </p>
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setIsConfirmSubmitOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
              >
                Tiếp tục làm bài
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => processSubmission()}
                className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-black disabled:opacity-50 text-white text-xs font-bold transition-colors shadow-soft"
              >
                {submitting ? 'Đang chấm...' : 'Nộp bài ngay'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

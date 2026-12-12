'use client';

import React, { useEffect, useState } from 'react';
import { X, BarChart3, Award, Users, AlertTriangle } from 'lucide-react';
import { apiClient } from '@/lib/apiClient';
import { QuizSubmission } from '@/types';

interface QuizClassAnalyticsModalProps {
  quizId: string | null;
  onClose: () => void;
}

interface AnalyticsPayload {
  quizId: string;
  quizTitle: string;
  totalAttempts: number;
  avgScore: number;
  passRate: number;
  bloomAccuracy: {
    recognition: number | null;
    comprehension: number | null;
    application: number | null;
    advancedApplication: number | null;
  };
  topicStats: { topic: string; avgAccuracy: number; attempts: number }[];
  submissions: QuizSubmission[];
}

export function QuizClassAnalyticsModal({ quizId, onClose }: QuizClassAnalyticsModalProps) {
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!quizId) return;
    setLoading(true);
    apiClient
      .get<{ success: boolean; data: AnalyticsPayload }>(
        `/api/quizzes/${encodeURIComponent(quizId)}/analytics`
      )
      .then((res) => setData(res.data))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [quizId]);

  if (!quizId) return null;

  const bloomRows = data
    ? [
        { label: 'Nhận biết', val: data.bloomAccuracy.recognition, color: 'bg-emerald-500' },
        { label: 'Thông hiểu', val: data.bloomAccuracy.comprehension, color: 'bg-sky-500' },
        { label: 'Vận dụng', val: data.bloomAccuracy.application, color: 'bg-amber-500' },
        { label: 'Vận dụng cao', val: data.bloomAccuracy.advancedApplication, color: 'bg-rose-500' },
      ]
    : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl max-w-3xl w-full shadow-2xl border border-slate-200 max-h-[90vh] overflow-hidden flex flex-col"
      >
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="w-5 h-5 text-amber-300" />
            <div>
              <h3 className="font-bold text-base">Thống Kê Kết Quả Lớp Học (Bloom Analytics)</h3>
              <p className="text-[11px] text-slate-400">{data?.quizTitle || 'Đang tải...'}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6 text-xs">
          {loading ? (
            <div className="py-12 text-center text-slate-500">Đang tổng hợp dữ liệu bài thi...</div>
          ) : !data ? (
            <div className="py-12 text-center text-slate-500">Không thể tải dữ liệu thống kê.</div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div className="p-4 rounded-2xl bg-[#F5F3EF] border border-slate-200/80">
                  <span className="text-slate-500 font-semibold flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" /> Lượt nộp bài
                  </span>
                  <span className="text-2xl font-black text-slate-900 mt-1 block">{data.totalAttempts}</span>
                </div>
                <div className="p-4 rounded-2xl bg-[#F5F3EF] border border-slate-200/80">
                  <span className="text-slate-500 font-semibold flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5" /> Điểm trung bình
                  </span>
                  <span className="text-2xl font-black text-indigo-700 mt-1 block">{data.avgScore} / 10</span>
                </div>
                <div className="p-4 rounded-2xl bg-[#F5F3EF] border border-slate-200/80">
                  <span className="text-slate-500 font-semibold">Tỷ lệ đạt chuẩn</span>
                  <span className="text-2xl font-black text-emerald-700 mt-1 block">{data.passRate}%</span>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="font-bold text-slate-900 text-sm">Độ Chính Xác Theo 4 Cấp Độ Bloom</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {bloomRows.map((b) => (
                    <div key={b.label} className="p-3 rounded-2xl border border-slate-200 bg-slate-50 space-y-1.5">
                      <div className="flex justify-between font-bold">
                        <span>{b.label}</span>
                        <span>{b.val === null ? 'Không có câu' : `${b.val}%`}</span>
                      </div>
                      <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${b.color} rounded-full`}
                          style={{ width: `${b.val ?? 0}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {data.topicStats.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                    <span>Chuyên Đề Cần Ôn Tập Lại (Xếp từ thấp đến cao)</span>
                  </h4>
                  <div className="space-y-2">
                    {data.topicStats.map((t) => (
                      <div
                        key={t.topic}
                        className="flex items-center justify-between p-3 rounded-xl bg-white border border-slate-200"
                      >
                        <span className="font-bold text-slate-800">{t.topic}</span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-bold ${
                            t.avgAccuracy >= 80
                              ? 'bg-emerald-100 text-emerald-700'
                              : t.avgAccuracy >= 60
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {t.avgAccuracy}% đúng
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                <h4 className="font-bold text-slate-900 text-sm">Bảng Điểm Học Sinh Đã Nộp</h4>
                {data.submissions.length === 0 ? (
                  <p className="text-slate-500 text-center py-6 bg-slate-50 rounded-2xl">
                    Chưa có học sinh nào nộp bài cho đề thi này.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                    {data.submissions.map((sub) => (
                      <div key={sub.id} className="p-3 flex items-center justify-between bg-white">
                        <div className="flex items-center gap-2.5">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={sub.studentAvatar}
                            alt={sub.studentName}
                            className="w-8 h-8 rounded-full object-cover"
                          />
                          <div>
                            <span className="font-bold text-slate-900 block">{sub.studentName}</span>
                            <span className="text-[11px] text-slate-500">Nộp lúc: {sub.submittedAt}</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-sm font-black text-indigo-700 block">{sub.score} / 10</span>
                          <span className="text-[10px] text-slate-500">
                            Đúng {sub.gapReport.totalCorrect}/{sub.gapReport.totalQuestions} câu
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

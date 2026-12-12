'use client';

import React, { useState } from 'react';
import {
  ClipboardCheck,
  Plus,
  Clock,
  Edit3,
  Trash2,
  BarChart3,
  BookOpen,
  CheckCircle2,
  FileEdit,
} from 'lucide-react';
import { Course, Quiz } from '@/types';
import { getSubjectColor } from '@/lib/utils';
import { QuizBuilderModal } from './QuizBuilderModal';
import { QuizClassAnalyticsModal } from './QuizClassAnalyticsModal';

interface QuizManagementProps {
  quizzes: Quiz[];
  courses: Course[];
  onSaveQuiz: (quizData: Partial<Quiz>) => Promise<void>;
  onDeleteQuiz: (quizId: string) => Promise<void>;
}

export function QuizManagement({
  quizzes,
  courses,
  onSaveQuiz,
  onDeleteQuiz,
}: QuizManagementProps) {
  const [selectedCourseFilter, setSelectedCourseFilter] = useState<string>('all');
  const [editingQuiz, setEditingQuiz] = useState<Quiz | null>(null);
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [analyticsQuizId, setAnalyticsQuizId] = useState<string | null>(null);

  const filtered = quizzes.filter(
    (q) => selectedCourseFilter === 'all' || q.courseId === selectedCourseFilter
  );

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2.5">
            <ClipboardCheck className="w-6 h-6 text-indigo-600" />
            <span>Ngân Hàng Đề Thi & Ma Trận Bloom</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Soạn đề trắc nghiệm 4 cấp độ nhận thức, xuất bản bảo mật đáp án và xem thống kê lỗ hổng cả lớp.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingQuiz(null);
            setIsBuilderOpen(true);
          }}
          className="px-5 py-2.5 rounded-full bg-slate-900 hover:bg-black text-white text-xs font-bold flex items-center gap-2 shadow-soft self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 text-amber-300" />
          <span>Tạo Đề Thi Mới</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedCourseFilter('all')}
          className={`px-4 py-2 rounded-full text-xs font-bold border transition-all ${
            selectedCourseFilter === 'all'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          Tất cả đề ({quizzes.length})
        </button>
        {courses.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setSelectedCourseFilter(c.id)}
            className={`px-4 py-2 rounded-full text-xs font-bold border transition-all ${
              selectedCourseFilter === c.id
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {c.title.split(' - ')[0]}
          </button>
        ))}
      </div>

      {/* Quizzes Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/80 space-y-3">
          <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-slate-800">Chưa có đề thi nào trong mục này</p>
          <p className="text-xs text-slate-500">Bấm &ldquo;Tạo Đề Thi Mới&rdquo; để bắt đầu soạn câu hỏi.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((quiz) => {
            const colors = getSubjectColor(quiz.subject);
            const isDraft = quiz.status === 'draft';
            return (
              <div
                key={quiz.id}
                className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-soft flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${colors.badge}`}>
                      {colors.name}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 ${
                        isDraft
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {isDraft ? <FileEdit className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                      {isDraft ? 'Bản nháp' : 'Đã xuất bản'}
                    </span>
                  </div>

                  <h3 className="font-black text-base text-slate-900 leading-snug">{quiz.title}</h3>
                  <p className="text-xs text-slate-500 line-clamp-2">{quiz.description || quiz.courseTitle}</p>

                  <div className="flex flex-wrap gap-3 text-[11px] text-slate-600 pt-1">
                    <span className="flex items-center gap-1 font-semibold">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {quiz.durationMinutes} phút
                    </span>
                    <span className="font-semibold">• {quiz.questions.length} câu hỏi</span>
                    <span className="font-semibold">• Đạt: {quiz.passingScore}/10</span>
                    <span className="font-semibold">• Tối đa {quiz.maxAttempts ?? 2} lượt</span>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setAnalyticsQuizId(quiz.id)}
                    className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold flex items-center gap-1.5"
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                    <span>Thống kê lớp</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingQuiz(quiz);
                        setIsBuilderOpen(true);
                      }}
                      className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Sửa</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteQuiz(quiz.id)}
                      className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600"
                      title="Xóa đề thi"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <QuizBuilderModal
        isOpen={isBuilderOpen}
        onClose={() => setIsBuilderOpen(false)}
        courses={courses}
        initialQuiz={editingQuiz}
        onSaveQuiz={onSaveQuiz}
      />

      <QuizClassAnalyticsModal
        quizId={analyticsQuizId}
        onClose={() => setAnalyticsQuizId(null)}
      />
    </div>
  );
}

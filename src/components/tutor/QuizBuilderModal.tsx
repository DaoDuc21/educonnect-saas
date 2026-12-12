'use client';

import React, { useEffect, useState } from 'react';
import { X, Plus, Trash2, CheckCircle2, Brain, Save } from 'lucide-react';
import {
  Course,
  Quiz,
  QuizDifficultyLevel,
  QuizQuestion,
  SubjectType,
} from '@/types';
import { useToast } from '@/components/shared/ToastNotification';
import { cn, getVietnamDateISO } from '@/lib/utils';

interface QuizBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  courses: Course[];
  initialQuiz?: Quiz | null;
  onSaveQuiz: (quizData: Partial<Quiz>) => Promise<void>;
}

const createEmptyQuestion = (orderNumber: number): QuizQuestion => ({
  id: `q-${Date.now()}-${orderNumber}-${Math.random().toString(36).slice(2, 5)}`,
  quizId: '',
  orderNumber,
  content: '',
  difficultyLevel: 'recognition',
  topic: '',
  options: [
    { id: `opt-a-${orderNumber}`, label: 'A', content: '' },
    { id: `opt-b-${orderNumber}`, label: 'B', content: '' },
    { id: `opt-c-${orderNumber}`, label: 'C', content: '' },
    { id: `opt-d-${orderNumber}`, label: 'D', content: '' },
  ],
  correctOptionId: `opt-a-${orderNumber}`,
  explanation: '',
  points: 1,
});

export function QuizBuilderModal({
  isOpen,
  onClose,
  courses,
  initialQuiz,
  onSaveQuiz,
}: QuizBuilderModalProps) {
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [courseId, setCourseId] = useState(courses[0]?.id || 'course-1');
  const [description, setDescription] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [passingScore, setPassingScore] = useState(5.0);
  const [maxAttempts, setMaxAttempts] = useState(2);
  const [dueDate, setDueDate] = useState(`${getVietnamDateISO()} 23:59`);
  const [status, setStatus] = useState<'draft' | 'published'>('published');
  const [questions, setQuestions] = useState<QuizQuestion[]>([createEmptyQuestion(1)]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialQuiz) {
      setTitle(initialQuiz.title);
      setCourseId(initialQuiz.courseId);
      setDescription(initialQuiz.description);
      setDurationMinutes(initialQuiz.durationMinutes);
      setPassingScore(initialQuiz.passingScore);
      setMaxAttempts(initialQuiz.maxAttempts ?? 2);
      setDueDate(initialQuiz.dueDate);
      setStatus(initialQuiz.status === 'draft' ? 'draft' : 'published');
      setQuestions(
        initialQuiz.questions.length > 0
          ? JSON.parse(JSON.stringify(initialQuiz.questions))
          : [createEmptyQuestion(1)]
      );
    } else {
      setTitle('');
      setCourseId(courses[0]?.id || 'course-1');
      setDescription('');
      setDurationMinutes(45);
      setPassingScore(5.0);
      setMaxAttempts(2);
      setDueDate(`${getVietnamDateISO()} 23:59`);
      setStatus('published');
      setQuestions([createEmptyQuestion(1)]);
    }
  }, [isOpen, initialQuiz, courses]);

  if (!isOpen) return null;

  const selectedCourse = courses.find((c) => c.id === courseId) || courses[0];

  const bloomCounts = {
    recognition: questions.filter((q) => q.difficultyLevel === 'recognition').length,
    comprehension: questions.filter((q) => q.difficultyLevel === 'comprehension').length,
    application: questions.filter((q) => q.difficultyLevel === 'application').length,
    advanced_application: questions.filter((q) => q.difficultyLevel === 'advanced_application').length,
  };

  const updateQuestion = (index: number, patch: Partial<QuizQuestion>) => {
    setQuestions((prev) => prev.map((q, idx) => (idx === index ? { ...q, ...patch } : q)));
  };

  const updateOption = (qIndex: number, optIndex: number, content: string) => {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== qIndex) return q;
        const nextOpts = q.options.map((o, oi) => (oi === optIndex ? { ...o, content } : o));
        return { ...q, options: nextOpts };
      })
    );
  };

  const handleAddQuestion = () => {
    setQuestions((prev) => [...prev, createEmptyQuestion(prev.length + 1)]);
  };

  const handleRemoveQuestion = (index: number) => {
    if (questions.length <= 1) {
      showToast('Đề thi phải có ít nhất 1 câu hỏi.', 'warning');
      return;
    }
    setQuestions((prev) =>
      prev.filter((_, i) => i !== index).map((q, idx) => ({ ...q, orderNumber: idx + 1 }))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast('Vui lòng nhập tiêu đề đề thi.', 'warning');
      return;
    }
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.content.trim()) {
        showToast(`Câu ${i + 1} chưa có nội dung đề bài.`, 'warning');
        return;
      }
      if (q.options.some((o) => !o.content.trim())) {
        showToast(`Câu ${i + 1} cần điền đủ 4 đáp án A, B, C, D.`, 'warning');
        return;
      }
    }

    setSaving(true);
    try {
      await onSaveQuiz({
        id: initialQuiz?.id,
        courseId: selectedCourse?.id || courseId,
        courseTitle: selectedCourse?.title || initialQuiz?.courseTitle || 'Khóa học EduConnect',
        subject: (selectedCourse?.subject || initialQuiz?.subject || 'math') as SubjectType,
        title: title.trim(),
        description: description.trim(),
        durationMinutes: Math.max(5, Number(durationMinutes)),
        passingScore: Math.min(10, Math.max(0, Number(passingScore))),
        maxAttempts: Math.max(1, Number(maxAttempts)),
        dueDate,
        status,
        questions: questions.map((q, idx) => ({
          ...q,
          orderNumber: idx + 1,
          topic: q.topic.trim() || 'Chuyên đề tổng hợp',
          explanation: q.explanation.trim() || 'Xem hướng dẫn giải chi tiết từ giảng viên.',
        })),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl max-w-4xl w-full shadow-2xl border border-slate-200 flex flex-col max-h-[92vh] overflow-hidden"
      >
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-400/20 text-amber-300 flex items-center justify-center">
              <Brain className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base">
                {initialQuiz ? 'Chỉnh Sửa Đề Thi Trắc Nghiệm' : 'Soạn Đề Thi Trắc Nghiệm (4 Cấp Độ Bloom)'}
              </h3>
              <p className="text-[11px] text-slate-400">
                Hỗ trợ chấm điểm bảo mật Server-side & chẩn đoán lỗ hổng chuyên đề
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-6 text-xs">
          {/* Quiz Metadata */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#F5F3EF] p-4 rounded-2xl border border-slate-200/80">
            <div className="md:col-span-2">
              <label className="font-bold text-slate-800 block mb-1">Tiêu đề đề thi *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Kiểm tra giữa kỳ Toán 12 — Chuyên đề Tích phân & Số phức"
                className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold text-slate-900"
              />
            </div>

            <div>
              <label className="font-bold text-slate-800 block mb-1">Khóa học áp dụng</label>
              <select
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 font-semibold text-slate-800"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="font-bold text-slate-800 block mb-1">Thời gian (phút)</label>
                <input
                  type="number"
                  min={5}
                  max={180}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-2.5 font-bold text-center"
                />
              </div>
              <div>
                <label className="font-bold text-slate-800 block mb-1">Điểm đạt (/10)</label>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  max={10}
                  value={passingScore}
                  onChange={(e) => setPassingScore(Number(e.target.value))}
                  className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-2.5 font-bold text-center"
                />
              </div>
              <div>
                <label className="font-bold text-slate-800 block mb-1">Số lượt tối đa</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={maxAttempts}
                  onChange={(e) => setMaxAttempts(Number(e.target.value))}
                  className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-2.5 font-bold text-center"
                />
              </div>
            </div>

            <div>
              <label className="font-bold text-slate-800 block mb-1">Hạn nộp bài</label>
              <input
                type="text"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                placeholder="YYYY-MM-DD HH:mm"
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 font-semibold"
              />
            </div>

            <div>
              <label className="font-bold text-slate-800 block mb-1">Trạng thái xuất bản</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'draft' | 'published')}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 font-bold"
              >
                <option value="published">Xuất bản ngay (Học sinh làm được)</option>
                <option value="draft">Lưu nháp (Chưa hiển thị cho học sinh)</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="font-bold text-slate-800 block mb-1">Mô tả / Hướng dẫn làm bài</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Lưu ý phạm vi kiến thức và quy chế làm bài..."
                className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2 font-medium"
              />
            </div>
          </div>

          {/* Live Bloom Matrix Summary */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-indigo-50 border border-indigo-200/80">
            <span className="font-bold text-indigo-950">
              Ma trận Bloom ({questions.length} câu):
            </span>
            <div className="flex flex-wrap gap-2 text-[11px] font-bold">
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                Nhận biết: {bloomCounts.recognition}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800">
                Thông hiểu: {bloomCounts.comprehension}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                Vận dụng: {bloomCounts.application}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800">
                Vận dụng cao: {bloomCounts.advanced_application}
              </span>
            </div>
          </div>

          {/* Questions List */}
          <div className="space-y-4">
            {questions.map((q, qIdx) => (
              <div
                key={q.id}
                className="p-4 rounded-2xl border border-slate-200 bg-white shadow-xs space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <span className="font-black text-sm text-slate-900">Câu {qIdx + 1}</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={q.difficultyLevel}
                      onChange={(e) =>
                        updateQuestion(qIdx, { difficultyLevel: e.target.value as QuizDifficultyLevel })
                      }
                      className="bg-[#F5F3EF] border border-slate-200 rounded-lg px-2.5 py-1 font-bold text-slate-800"
                    >
                      <option value="recognition">Nhận biết</option>
                      <option value="comprehension">Thông hiểu</option>
                      <option value="application">Vận dụng</option>
                      <option value="advanced_application">Vận dụng cao</option>
                    </select>
                    <input
                      type="text"
                      value={q.topic}
                      onChange={(e) => updateQuestion(qIdx, { topic: e.target.value })}
                      placeholder="Chuyên đề (VD: Số phức)"
                      className="bg-[#F5F3EF] border border-slate-200 rounded-lg px-2.5 py-1 font-medium w-44"
                    />
                    <input
                      type="number"
                      step="0.5"
                      min={0.5}
                      max={10}
                      value={q.points}
                      onChange={(e) => updateQuestion(qIdx, { points: Number(e.target.value) })}
                      title="Điểm của câu"
                      className="bg-[#F5F3EF] border border-slate-200 rounded-lg px-2 py-1 font-bold w-16 text-center"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveQuestion(qIdx)}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                      title="Xóa câu hỏi"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <textarea
                  rows={2}
                  required
                  value={q.content}
                  onChange={(e) => updateQuestion(qIdx, { content: e.target.value })}
                  placeholder="Nhập nội dung câu hỏi..."
                  className="w-full bg-[#F5F3EF] border border-slate-200 rounded-xl px-3.5 py-2 font-medium text-slate-900"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {q.options.map((opt, oIdx) => {
                    const isCorrect = q.correctOptionId === opt.id;
                    return (
                      <div
                        key={opt.id}
                        className={cn(
                          'flex items-center gap-2 p-2 rounded-xl border',
                          isCorrect
                            ? 'bg-emerald-50 border-emerald-300'
                            : 'bg-slate-50 border-slate-200'
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => updateQuestion(qIdx, { correctOptionId: opt.id })}
                          className={cn(
                            'w-6 h-6 rounded-full flex items-center justify-center font-black shrink-0 border',
                            isCorrect
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white text-slate-600 border-slate-300'
                          )}
                          title="Đánh dấu là đáp án đúng"
                        >
                          {opt.label}
                        </button>
                        <input
                          type="text"
                          required
                          value={opt.content}
                          onChange={(e) => updateOption(qIdx, oIdx, e.target.value)}
                          placeholder={`Đáp án ${opt.label}...`}
                          className="flex-1 bg-transparent font-medium text-slate-900 focus:outline-none"
                        />
                        {isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                      </div>
                    );
                  })}
                </div>

                <input
                  type="text"
                  value={q.explanation}
                  onChange={(e) => updateQuestion(qIdx, { explanation: e.target.value })}
                  placeholder="Lời giải chi tiết & lưu ý bẫy thường gặp (hiển thị sau khi học sinh nộp bài)..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 font-medium text-slate-700"
                />
              </div>
            ))}

            <button
              type="button"
              onClick={handleAddQuestion}
              className="w-full py-3 rounded-2xl border-2 border-dashed border-slate-300 hover:border-slate-900 text-slate-700 font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm Câu Hỏi Mới</span>
            </button>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-full border border-slate-200 text-slate-700 font-semibold hover:bg-slate-100"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-full bg-slate-900 hover:bg-black disabled:opacity-60 text-white font-bold flex items-center gap-2 shadow-soft"
            >
              <Save className="w-4 h-4 text-amber-300" />
              <span>{saving ? 'Đang lưu đề...' : initialQuiz ? 'Cập Nhật Đề Thi' : 'Lưu & Xuất Bản Đề'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import { X, Receipt, AlertCircle } from 'lucide-react';
import { Course, Student, TuitionInvoice } from '@/types';
import { apiClient } from '@/lib/apiClient';
import { formatVND, getVietnamDateISO } from '@/lib/utils';

interface CreateInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  students: Student[];
  courses: Course[];
  onCreated: (invoice: TuitionInvoice) => void;
}

export function CreateInvoiceModal({
  isOpen,
  onClose,
  students,
  courses,
  onCreated,
}: CreateInvoiceModalProps) {
  const [studentId, setStudentId] = useState(students[0]?.id || '');
  const [courseId, setCourseId] = useState(courses[0]?.id || '');
  const [customCourseName, setCustomCourseName] = useState('');
  const [sessionsCount, setSessionsCount] = useState('12');
  const [amount, setAmount] = useState(courses[0] ? String(courses[0].price) : '3600000');
  const [dueDate, setDueDate] = useState(getVietnamDateISO());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const selectedCourse = courses.find((c) => c.id === courseId);
  const effectiveStudentId = studentId || students[0]?.id || '';

  const handleCourseChange = (nextCourseId: string) => {
    setCourseId(nextCourseId);
    const c = courses.find((item) => item.id === nextCourseId);
    if (c) {
      setAmount(String(c.price));
    }
  };

  const handleSessionsChange = (val: string) => {
    setSessionsCount(val);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const stu = students.find((s) => s.id === effectiveStudentId);
    if (!stu) {
      setError('Vui lòng chọn học sinh cần phát hành hóa đơn.');
      return;
    }

    const numSessions = Number(sessionsCount);
    const numAmount = Number(amount);
    const courseName = (selectedCourse?.title || customCourseName).trim();

    if (!courseName) {
      setError('Vui lòng chọn hoặc nhập tên khóa học.');
      return;
    }
    if (!Number.isFinite(numSessions) || numSessions < 1) {
      setError('Số buổi phải lớn hơn hoặc bằng 1.');
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount < 0) {
      setError('Số tiền học phí không hợp lệ.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiClient.post<{ success: boolean; data: TuitionInvoice }>('/api/invoices', {
        studentId: stu.id,
        studentName: stu.name,
        courseName,
        sessionsCount: numSessions,
        amount: numAmount,
        dueDate,
      });
      onCreated(res.data);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Không thể phát hành hóa đơn học phí.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="p-2.5 rounded-2xl bg-slate-900 text-amber-300">
              <Receipt className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-bold text-slate-900 text-lg">Phát Hành Hóa Đơn Học Phí</h3>
              <p className="text-xs text-slate-500">Chỉ Super Admin được phép tạo và phát hành hóa đơn mới</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Học sinh</label>
            <select
              value={effectiveStudentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.grade})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Khóa học</label>
            <select
              value={courseId}
              onChange={(e) => handleCourseChange(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({formatVND(c.price)}/khóa)
                </option>
              ))}
              <option value="__custom__">Khóa học / Gói học phí tùy chỉnh</option>
            </select>
          </div>

          {courseId === '__custom__' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Tên khóa học tùy chỉnh</label>
              <input
                type="text"
                value={customCourseName}
                onChange={(e) => setCustomCourseName(e.target.value)}
                placeholder="Ví dụ: Gói kèm riêng Toán 12 tháng 12"
                className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Số buổi học</label>
              <input
                type="number"
                min={1}
                value={sessionsCount}
                onChange={(e) => handleSessionsChange(e.target.value)}
                className="w-full px-3.5 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Hạn đóng học phí</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3.5 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Tổng số tiền (VNĐ)</label>
            <input
              type="number"
              min={0}
              step={50000}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-black disabled:opacity-50 text-white text-xs font-bold"
            >
              {submitting ? 'Đang phát hành...' : 'Phát hành hóa đơn'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

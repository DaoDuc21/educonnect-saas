'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  User,
  Phone,
  CheckCircle2,
  BookOpen,
  Brain,
  Receipt,
  Calendar,
  Clock,
  Star,
  AlertCircle,
} from 'lucide-react';
import {
  AttendanceRecord,
  HomeworkAssignment,
  HomeworkSubmission,
  QuizSubmission,
  ScheduleEvent,
  Student,
  TuitionInvoice,
} from '@/types';
import { apiClient } from '@/lib/apiClient';
import { formatVND, getVietnameseDayLabel } from '@/lib/utils';
import { StatusBadge } from '../shared/Badge';

interface Student360Payload {
  student: Student;
  attendance: AttendanceRecord[];
  attendanceRate: number | null;
  homeworkAssignments: HomeworkAssignment[];
  homeworkSubmissions: HomeworkSubmission[];
  avgHomeworkScore: number | null;
  quizSubmissions: QuizSubmission[];
  invoices: TuitionInvoice[];
  events: ScheduleEvent[];
}

interface StudentDetailModalProps {
  studentId: string | null;
  onClose: () => void;
}

export function StudentDetailModal({ studentId, onClose }: StudentDetailModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<Student360Payload | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'attendance' | 'academic' | 'finance'>('overview');

  useEffect(() => {
    if (!studentId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setActiveTab('overview');

    apiClient
      .get<{ success: boolean; data: Student360Payload }>(`/api/students/${encodeURIComponent(studentId)}`)
      .then((res) => {
        if (!cancelled) setData(res.data || null);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err.message || 'Không thể tải hồ sơ học viên.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [studentId]);

  if (!studentId) return null;

  const student = data?.student;
  const pendingDebt = (data?.invoices || [])
    .filter((i) => i.status === 'pending' || i.status === 'overdue' || i.status === 'verifying')
    .reduce((sum, i) => sum + i.amount, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-slate-950 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            {student?.avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={student.avatar}
                alt={student.name}
                className="w-11 h-11 rounded-full object-cover border-2 border-amber-400/50"
              />
            ) : (
              <div className="w-11 h-11 rounded-full bg-white/10 flex items-center justify-center">
                <User className="w-5 h-5 text-amber-300" />
              </div>
            )}
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                Hồ Sơ Học Viên 360°
              </span>
              <h3 className="text-lg font-black text-white leading-tight">
                {student?.name || 'Đang tải...'}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="p-12 text-center text-xs text-slate-500">Đang tổng hợp dữ liệu 360°...</div>
        ) : error ? (
          <div className="p-10 text-center space-y-2 text-xs text-rose-600">
            <AlertCircle className="w-8 h-8 mx-auto" />
            <p className="font-semibold">{error}</p>
          </div>
        ) : data && student ? (
          <>
            {/* Top Metrics */}
            <div className="p-5 bg-[#FBF9F5] border-b border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
              <div className="bg-white p-3.5 rounded-2xl border border-slate-200/70">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Chuyên cần</span>
                <span className="text-xl font-black text-emerald-700 mt-0.5 block">
                  {data.attendanceRate !== null ? `${data.attendanceRate}%` : 'Chưa có'}
                </span>
                <span className="text-[10px] text-slate-500">{data.attendance.length} lượt điểm danh</span>
              </div>
              <div className="bg-white p-3.5 rounded-2xl border border-slate-200/70">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Điểm TB BTVN</span>
                <span className="text-xl font-black text-indigo-700 mt-0.5 block">
                  {data.avgHomeworkScore !== null ? `${data.avgHomeworkScore}/10` : 'Chưa có'}
                </span>
                <span className="text-[10px] text-slate-500">{data.homeworkSubmissions.length} bài nộp</span>
              </div>
              <div className="bg-white p-3.5 rounded-2xl border border-slate-200/70">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Khảo thí Quiz</span>
                <span className="text-xl font-black text-amber-600 mt-0.5 block">
                  {data.quizSubmissions.length} bài
                </span>
                <span className="text-[10px] text-slate-500">
                  {data.quizSubmissions[0] ? `Gần nhất: ${data.quizSubmissions[0].score}/10` : 'Chưa có bài thi'}
                </span>
              </div>
              <div className="bg-white p-3.5 rounded-2xl border border-slate-200/70">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Học phí chờ đóng</span>
                <span className="text-xl font-black text-slate-900 mt-0.5 block">
                  {formatVND(pendingDebt)}
                </span>
                <span className="text-[10px] text-slate-500">{data.invoices.length} hóa đơn</span>
              </div>
            </div>

            {/* Sub-Tabs */}
            <div className="px-6 pt-3 border-b border-slate-100 flex items-center gap-2 overflow-x-auto shrink-0 text-xs font-bold">
              {[
                { id: 'overview', label: 'Tổng quan & Khóa học' },
                { id: 'attendance', label: `Điểm danh (${data.attendance.length})` },
                { id: 'academic', label: `BTVN & Quiz (${data.homeworkSubmissions.length + data.quizSubmissions.length})` },
                { id: 'finance', label: `Học phí & Lịch (${data.events.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id as any)}
                  className={`px-3.5 py-2 border-b-2 transition-colors whitespace-nowrap ${
                    activeTab === t.id
                      ? 'border-slate-900 text-slate-900'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
              {activeTab === 'overview' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                    <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
                      Thông tin cá nhân & Liên hệ
                    </h4>
                    <div className="space-y-1.5 text-slate-600">
                      <p>Mã học viên: <strong className="font-mono text-slate-900">{student.id.toUpperCase()}</strong></p>
                      <p>Khối lớp: <strong className="text-slate-900">{student.grade}</strong></p>
                      <p>Phụ huynh: <strong className="text-slate-900">{student.parentName}</strong></p>
                      <p className="flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        <span>{student.parentPhone || 'Chưa cập nhật'}</span>
                      </p>
                      <div className="pt-1 flex items-center gap-2">
                        <span>Trạng thái:</span>
                        <StatusBadge
                          status={student.status === 'active' ? 'active' : 'suspended'}
                          label={student.status === 'active' ? 'Đang theo học' : 'Bảo lưu'}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                    <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
                      Khóa học đang tham gia ({student.enrolledCourses.length})
                    </h4>
                    {student.enrolledCourses.length === 0 ? (
                      <p className="text-slate-400 italic">Chưa đăng ký khóa học nào.</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {student.enrolledCourses.map((c) => (
                          <span key={c} className="px-2.5 py-1 rounded-xl bg-white border border-slate-200 text-slate-800 font-semibold">
                            {c}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="pt-2">
                      <div className="flex justify-between text-[11px] font-bold mb-1">
                        <span className="text-slate-500">Tiến độ lộ trình</span>
                        <span>{student.overallProgress}%</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div className="h-full bg-slate-900 rounded-full" style={{ width: `${student.overallProgress}%` }} />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'attendance' && (
                <div className="space-y-2.5">
                  {data.attendance.length === 0 ? (
                    <p className="text-center py-8 text-slate-400">Chưa có bản ghi điểm danh nào.</p>
                  ) : (
                    data.attendance.map((att) => (
                      <div key={att.id} className="p-3.5 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <StatusBadge
                              status={att.status === 'present' ? 'confirmed' : att.status === 'late' ? 'pending' : 'overdue'}
                              label={att.status === 'present' ? 'Có mặt' : att.status === 'late' ? 'Đi muộn' : 'Vắng mặt'}
                            />
                            <span className="font-mono text-[11px] text-slate-500">{att.date}</span>
                          </div>
                          {att.remarks && <p className="text-slate-600 italic mt-1">{att.remarks}</p>}
                        </div>
                        <div className="flex items-center gap-1 text-amber-500 font-bold">
                          <Star className="w-3.5 h-3.5 fill-amber-400" />
                          <span>{att.comprehensionRating}/5</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeTab === 'academic' && (
                <div className="space-y-5">
                  <div>
                    <h4 className="font-bold text-slate-900 mb-2 flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4 text-indigo-600" />
                      <span>Bài tập về nhà ({data.homeworkSubmissions.length})</span>
                    </h4>
                    {data.homeworkSubmissions.length === 0 ? (
                      <p className="text-slate-400 italic">Chưa có bài nộp BTVN.</p>
                    ) : (
                      <div className="space-y-2">
                        {data.homeworkSubmissions.map((sub) => {
                          const hw = data.homeworkAssignments.find((h) => h.id === sub.homeworkId);
                          return (
                            <div key={sub.id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
                              <div>
                                <p className="font-bold text-slate-900">{hw?.title || sub.homeworkId}</p>
                                <p className="text-[11px] text-slate-500">{sub.tutorFeedback || sub.submissionText || 'Đã ghi nhận bài nộp'}</p>
                              </div>
                              <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 font-bold shrink-0">
                                {sub.status === 'graded' ? `${sub.score ?? 0}/${hw?.totalScore || 10}` : 'Chờ chấm'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div>
                    <h4 className="font-bold text-slate-900 mb-2 flex items-center gap-1.5">
                      <Brain className="w-4 h-4 text-amber-600" />
                      <span>Bài thi trắc nghiệm ({data.quizSubmissions.length})</span>
                    </h4>
                    {data.quizSubmissions.length === 0 ? (
                      <p className="text-slate-400 italic">Chưa làm bài trắc nghiệm nào.</p>
                    ) : (
                      <div className="space-y-2">
                        {data.quizSubmissions.map((q) => (
                          <div key={q.id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
                            <div>
                              <p className="font-bold text-slate-900">{q.quizTitle}</p>
                              <p className="text-[11px] text-slate-500">Nộp lúc: {q.submittedAt} • Chính xác: {q.gapReport.accuracyRate}%</p>
                            </div>
                            <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-black shrink-0">
                              {q.score}/10
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'finance' && (
                <div className="space-y-5">
                  <div>
                    <h4 className="font-bold text-slate-900 mb-2 flex items-center gap-1.5">
                      <Receipt className="w-4 h-4 text-emerald-600" />
                      <span>Hóa đơn học phí ({data.invoices.length})</span>
                    </h4>
                    {data.invoices.length === 0 ? (
                      <p className="text-slate-400 italic">Không có dữ liệu hóa đơn.</p>
                    ) : (
                      <div className="space-y-2">
                        {data.invoices.map((inv) => (
                          <div key={inv.id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
                            <div>
                              <span className="font-mono font-bold text-slate-800">{inv.paymentCode}</span>
                              <p className="text-slate-600">{inv.courseName} • Hạn: {inv.dueDate}</p>
                            </div>
                            <div className="text-right">
                              <span className="font-black text-slate-900 block">{formatVND(inv.amount)}</span>
                              <StatusBadge status={inv.status} label={inv.status} />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h4 className="font-bold text-slate-900 mb-2 flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-sky-600" />
                      <span>Lịch học đang xếp ({data.events.length})</span>
                    </h4>
                    {data.events.length === 0 ? (
                      <p className="text-slate-400 italic">Chưa có buổi học nào được xếp.</p>
                    ) : (
                      <div className="space-y-2">
                        {data.events.map((ev) => (
                          <div key={ev.id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
                            <div>
                              <p className="font-bold text-slate-900">{ev.title}</p>
                              <p className="text-[11px] text-slate-500">
                                {ev.tutorName} • {ev.room}
                              </p>
                            </div>
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              {getVietnameseDayLabel(ev.dayOfWeek)} ({ev.startTime}-{ev.endTime})
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </>
        ) : null}

        <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-full bg-slate-900 text-white text-xs font-bold hover:bg-black"
          >
            Đóng hồ sơ
          </button>
        </div>
      </div>
    </div>
  );
}

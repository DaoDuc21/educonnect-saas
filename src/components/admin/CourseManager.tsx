'use client';

import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  Trash2,
  Star,
  ShieldCheck,
  Calendar,
  FileCheck2,
  Video,
  MapPin,
  Edit3,
  XCircle,
} from 'lucide-react';
import { Course, CourseRegistration, Tutor } from '@/types';
import { formatVND } from '@/lib/utils';
import { useToast } from '@/components/shared/ToastNotification';
import { AddCourseModal } from './AddCourseModal';

interface CourseManagerProps {
  courses: Course[];
  onAddCourse: (course: Course) => void;
  onUpdateCourse?: (course: Course) => void;
  onDeleteCourse: (courseId: string) => void;
  registrations: CourseRegistration[];
  onApproveRegistration: (regId: string, assignedRoom?: string) => void;
  onRejectRegistration?: (regId: string, reason: string) => void;
  tutors: Tutor[];
  isSuperAdmin: boolean;
  currentUserTitle?: string;
}

export function CourseManager({
  courses,
  onAddCourse,
  onUpdateCourse,
  onDeleteCourse,
  registrations,
  onApproveRegistration,
  onRejectRegistration,
  tutors,
}: CourseManagerProps) {
  const { showToast } = useToast();

  const [activeSubTab, setActiveSubTab] = useState<'courses' | 'registrations'>('courses');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [selectedRegToApprove, setSelectedRegToApprove] = useState<CourseRegistration | null>(null);
  const [assignedRoomInput, setAssignedRoomInput] = useState('Phòng A101 (Offline)');
  const [selectedRegToReject, setSelectedRegToReject] = useState<CourseRegistration | null>(null);
  const [rejectionReasonInput, setRejectionReasonInput] = useState('');

  const pendingRegistrationsCount = useMemo(
    () => registrations.filter((r) => r.centerStatus === 'pending').length,
    [registrations]
  );

  const filteredCourses = useMemo(
    () =>
      courses.filter((c) => {
        const matchesSubject = selectedSubject === 'all' || c.subject === selectedSubject;
        const q = searchQuery.toLowerCase();
        const matchesQuery =
          c.title.toLowerCase().includes(q) ||
          c.tutorName.toLowerCase().includes(q) ||
          c.gradeLevel.toLowerCase().includes(q);
        return matchesSubject && matchesQuery;
      }),
    [courses, selectedSubject, searchQuery]
  );

  const handleConfirmApproval = () => {
    if (!selectedRegToApprove) return;
    onApproveRegistration(selectedRegToApprove.id, assignedRoomInput.trim() || 'Phòng A101 (Offline)');
    setSelectedRegToApprove(null);
    setAssignedRoomInput('Phòng A101 (Offline)');
  };

  const handleConfirmReject = () => {
    if (!selectedRegToReject || !onRejectRegistration) return;
    onRejectRegistration(
      selectedRegToReject.id,
      rejectionReasonInput.trim() || 'Chưa sắp xếp được khung giờ phù hợp.'
    );
    setSelectedRegToReject(null);
    setRejectionReasonInput('');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl p-6 lg:p-8 border border-slate-200/80 shadow-soft">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-slate-900">
                  Quản Lý Khóa Học & Phê Duyệt Ghi Danh
                </h1>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-900 text-white">
                  Website & Học Vụ
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Thêm/sửa khóa học hiển thị trên Landing Page và duyệt hoặc từ chối đơn đăng ký Bước 3.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingCourse(null);
              setIsAddModalOpen(true);
            }}
            className="px-5 py-2.5 rounded-full bg-slate-900 hover:bg-black text-white text-xs font-bold shadow-md flex items-center gap-2 transition-all active:scale-95 self-start md:self-auto"
          >
            <Plus className="w-4 h-4 text-amber-300" />
            <span>Thêm Khóa Học Mới</span>
          </button>
        </div>

        <div className="flex items-center gap-3 pt-4">
          <button
            type="button"
            onClick={() => setActiveSubTab('courses')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeSubTab === 'courses'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Khóa học trên Website ({courses.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('registrations')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 relative ${
              activeSubTab === 'registrations'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <FileCheck2 className="w-4 h-4" />
            <span>Đơn Đăng Ký Chờ Duyệt (Bước 3)</span>
            {pendingRegistrationsCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black animate-pulse">
                {pendingRegistrationsCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {activeSubTab === 'courses' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              {[
                { id: 'all', label: 'Tất cả môn' },
                { id: 'english', label: 'IELTS / Tiếng Anh' },
                { id: 'math', label: 'Toán Học' },
                { id: 'science', label: 'Vật Lý / KHTN' },
                { id: 'literature', label: 'Ngữ Văn' },
                { id: 'other', label: 'Gia sư 1:1' },
              ].map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setSelectedSubject(sub.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    selectedSubject === sub.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Tìm khóa học, giáo viên..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          {filteredCourses.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/80 space-y-2">
              <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">Không tìm thấy khóa học phù hợp</p>
              <p className="text-xs text-slate-500">Thử thay đổi bộ lọc môn học hoặc từ khóa tìm kiếm.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredCourses.map((course) => (
                <div
                  key={course.id}
                  className="bg-white rounded-3xl border border-slate-200/80 shadow-soft hover:shadow-md transition-all overflow-hidden flex flex-col justify-between group"
                >
                  <div>
                    <div className="relative h-44 w-full bg-slate-100 overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={course.bannerImage}
                        alt={course.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute top-3 left-3 flex items-center gap-1.5">
                        <span className="bg-white/95 backdrop-blur-sm text-slate-900 font-bold text-[11px] px-2.5 py-1 rounded-full shadow-xs">
                          {course.gradeLevel}
                        </span>
                      </div>
                      <div className="absolute top-3 right-3">
                        <span className="bg-slate-900/80 backdrop-blur-sm text-amber-300 font-bold text-xs px-2.5 py-1 rounded-full flex items-center gap-1">
                          <Star className="w-3 h-3 fill-amber-300 text-amber-300" />
                          {course.rating}
                        </span>
                      </div>
                    </div>

                    <div className="p-5 space-y-3">
                      <h3 className="font-extrabold text-sm sm:text-base text-slate-900 line-clamp-2 leading-snug">
                        {course.title}
                      </h3>

                      <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 border border-slate-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={course.tutorAvatar}
                          alt={course.tutorName}
                          className="w-7 h-7 rounded-full object-cover border border-slate-200"
                        />
                        <div className="truncate">
                          <span className="font-bold text-xs text-slate-900 block truncate">{course.tutorName}</span>
                          <span className="text-[10px] text-slate-500 truncate block">
                            {course.tutorTitle || 'Giảng viên chuyên môn'}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-1 text-xs text-slate-600">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{course.scheduleDescription}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>
                            Thời lượng: <strong>{course.duration}</strong>
                          </span>
                        </div>
                      </div>

                      {course.commitmentBadge && (
                        <div className="p-2 rounded-xl bg-amber-50 border border-amber-200/70 text-amber-900 text-[11px] font-bold flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span className="truncate">{course.commitmentBadge}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="p-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div>
                      {course.originalPrice && course.originalPrice > course.price && (
                        <span className="text-[11px] text-slate-400 line-through block">
                          {formatVND(course.originalPrice)}
                        </span>
                      )}
                      <span className="text-base font-black text-red-600">
                        {course.price === 0 ? 'Miễn phí' : formatVND(course.price)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCourse(course);
                          setIsAddModalOpen(true);
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1"
                        title="Chỉnh sửa khóa học"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Sửa</span>
                      </button>

                      {confirmDeleteId === course.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteCourse(course.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-rose-600 text-white text-[11px] font-bold"
                          >
                            Xác nhận xóa
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1.5 rounded-xl bg-slate-100 text-slate-600 text-[11px] font-bold"
                          >
                            Hủy
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(course.id)}
                          className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                          title="Gỡ khóa học khỏi website"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeSubTab === 'registrations' && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-soft space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h3 className="font-extrabold text-base text-slate-900">
                Danh Sách Đơn Đăng Ký Chờ Trung Tâm Xác Nhận (Bước 3)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Phê duyệt xếp phòng hoặc từ chối kèm lý do để thông báo ngay cho học viên.
              </p>
            </div>
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
              {pendingRegistrationsCount} đơn cần xử lý
            </span>
          </div>

          {registrations.length === 0 ? (
            <p className="text-xs text-slate-500 py-10 text-center">Chưa có đơn đăng ký nào.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 font-semibold">
                    <th className="pb-3 pl-2">MÃ ĐƠN</th>
                    <th className="pb-3">HỌC SINH</th>
                    <th className="pb-3">KHÓA HỌC & GIẢNG VIÊN</th>
                    <th className="pb-3">LỊCH DẠY CHỌN</th>
                    <th className="pb-3">HÌNH THỨC</th>
                    <th className="pb-3">TRẠNG THÁI</th>
                    <th className="pb-3 pr-2 text-right">THAO TÁC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {registrations.map((reg) => (
                    <tr key={reg.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-4 pl-2 font-mono font-bold text-slate-700">
                        {reg.paymentCode || reg.id}
                      </td>
                      <td className="py-4">
                        <div className="font-bold text-slate-900">{reg.studentName}</div>
                        <div className="text-[11px] text-slate-500">
                          {reg.studentPhone} • {reg.grade}
                        </div>
                      </td>
                      <td className="py-4">
                        <div className="font-bold text-slate-900 line-clamp-1">{reg.courseTitle}</div>
                        <div className="text-[11px] text-slate-500">
                          {reg.tutorName} • {formatVND(reg.price)}
                        </div>
                      </td>
                      <td className="py-4">
                        <div className="font-medium text-slate-800">{reg.selectedSchedule}</div>
                        <div className="text-[11px] text-slate-400">{reg.duration}</div>
                      </td>
                      <td className="py-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            reg.learningFormat === 'online'
                              ? 'bg-sky-50 text-sky-700 border border-sky-200'
                              : 'bg-purple-50 text-purple-700 border border-purple-200'
                          }`}
                        >
                          {reg.learningFormat === 'online' ? (
                            <Video className="w-3 h-3" />
                          ) : (
                            <MapPin className="w-3 h-3" />
                          )}
                          {reg.learningFormat === 'online' ? 'Online Meet' : 'Tại trung tâm'}
                        </span>
                      </td>
                      <td className="py-4">
                        {reg.centerStatus === 'rejected' ? (
                          <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 font-bold text-[10px]">
                            Đã từ chối
                          </span>
                        ) : reg.centerStatus === 'pending' ? (
                          <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px] border border-amber-200 animate-pulse">
                            Chờ duyệt (Bước 3)
                          </span>
                        ) : reg.paymentStatus !== 'paid' ? (
                          <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 font-bold text-[10px] border border-blue-200">
                            {reg.paymentStatus === 'verifying' ? 'Chờ đối soát' : 'Đã duyệt • Chờ đóng phí'}
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px] border border-emerald-200">
                            Đã kích hoạt
                          </span>
                        )}
                      </td>
                      <td className="py-4 pr-2 text-right">
                        {reg.centerStatus === 'pending' ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setAssignedRoomInput('Phòng A101 (Offline)');
                                setSelectedRegToApprove(reg);
                              }}
                              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-black text-white font-bold text-xs flex items-center gap-1"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                              <span>Duyệt</span>
                            </button>
                            {onRejectRegistration && (
                              <button
                                type="button"
                                onClick={() => setSelectedRegToReject(reg)}
                                className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs flex items-center gap-1"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Từ chối</span>
                              </button>
                            )}
                          </div>
                        ) : reg.centerStatus === 'rejected' ? (
                          <span className="text-[11px] text-rose-600 italic">{reg.rejectionReason}</span>
                        ) : (
                          <span className="text-[11px] text-slate-500">
                            {reg.assignedRoom || 'Đã xếp phòng'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Modal Duyệt Đơn */}
      {selectedRegToApprove && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedRegToApprove(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4"
          >
            <h3 className="font-extrabold text-base text-slate-900">Xác Nhận Lớp & Phê Duyệt Bước 3</h3>
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
              <div>
                Học sinh: <strong>{selectedRegToApprove.studentName}</strong>
              </div>
              <div>
                Khóa học: <strong>{selectedRegToApprove.courseTitle}</strong>
              </div>
              <div>
                Lịch chọn: <strong className="text-amber-700">{selectedRegToApprove.selectedSchedule}</strong>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Phòng học phân bổ:</label>
              <input
                type="text"
                value={assignedRoomInput}
                onChange={(e) => setAssignedRoomInput(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedRegToApprove(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirmApproval}
                className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
              >
                Phê Duyệt Bước 3
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Từ Chối Đơn */}
      {selectedRegToReject && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedRegToReject(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4"
          >
            <h3 className="font-extrabold text-base text-rose-700">Từ Chối Đơn Đăng Ký</h3>
            <p className="text-xs text-slate-600">
              Nhập lý do từ chối đơn của học sinh <strong>{selectedRegToReject.studentName}</strong>:
            </p>
            <textarea
              rows={3}
              value={rejectionReasonInput}
              onChange={(e) => setRejectionReasonInput(e.target.value)}
              placeholder="VD: Lớp hiện đã đủ sĩ số, đề xuất chuyển sang ca Thứ 4 & Chủ Nhật..."
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedRegToReject(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirmReject}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                Xác Nhận Từ Chối
              </button>
            </div>
          </div>
        </div>
      )}

      <AddCourseModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setEditingCourse(null);
        }}
        onAddCourse={onAddCourse}
        onUpdateCourse={onUpdateCourse}
        editCourse={editingCourse}
        tutors={tutors}
      />
    </div>
  );
}

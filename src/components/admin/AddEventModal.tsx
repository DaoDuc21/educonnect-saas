'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Calendar,
  Video,
  Sparkles,
  AlertTriangle,
  Users,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import {
  ScheduleEvent,
  SubjectType,
  Tutor,
  Classroom,
  Student,
  TutorAvailabilitySlot,
} from '@/types';
import { useToast } from '../shared/ToastNotification';
import { validateSmartScheduleConflict } from '@/lib/scheduleValidator';
import { mockClassrooms } from '@/data/mockData';
import { cn, getVietnameseDayLabel, getVietnamDateISO, sanitizeExternalUrl } from '@/lib/utils';
import { apiClient } from '@/lib/apiClient';

interface AddEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddEvent: (newEvent: ScheduleEvent) => void;
  onUpdateEvent?: (updatedEvent: ScheduleEvent) => void;
  tutors?: Tutor[];
  existingEvents?: ScheduleEvent[];
  classrooms?: Classroom[];
  students?: Student[];
  initialRoom?: string;
  initialDateStr?: string;
  initialStartTime?: string;
  editEvent?: ScheduleEvent | null;
}

export function AddEventModal({
  isOpen,
  onClose,
  onAddEvent,
  onUpdateEvent,
  tutors = [],
  existingEvents = [],
  classrooms = mockClassrooms,
  students = [],
  initialRoom,
  initialDateStr,
  initialStartTime,
  editEvent = null,
}: AddEventModalProps) {
  const { showToast } = useToast();

  const availableClassrooms = classrooms && classrooms.length > 0 ? classrooms : mockClassrooms;

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState<SubjectType>('math');
  const [dateStr, setDateStr] = useState<string>(getVietnamDateISO());
  const [startTime, setStartTime] = useState('19:30');
  const [endTime, setEndTime] = useState('21:00');
  const [tutorId, setTutorId] = useState(tutors[0]?.id || 'tut-1');
  const [room, setRoom] = useState(availableClassrooms[0]?.name || 'Phòng A101 (Offline)');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [onlineMeetingUrl, setOnlineMeetingUrl] = useState('https://meet.google.com/edu-math-12a');
  const [description, setDescription] = useState('');
  const [tutorAvailability, setTutorAvailability] = useState<TutorAvailabilitySlot[]>([]);

  // Infer dayOfWeek (1=Mon .. 7=Sun) from dateStr
  const dayOfWeek = useMemo(() => {
    if (!dateStr) return 1;
    const d = new Date(`${dateStr}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) return 1;
    const js = d.getUTCDay();
    return js === 0 ? 7 : js;
  }, [dateStr]);

  // Reset / hydrate form when modal opens or editEvent/initial props change
  useEffect(() => {
    if (!isOpen) return;
    if (editEvent) {
      setTitle(editEvent.title);
      setSubject(editEvent.subject);
      setDateStr(editEvent.dateStr || getVietnamDateISO());
      setStartTime(editEvent.startTime);
      setEndTime(editEvent.endTime);
      setTutorId(editEvent.tutorId);
      setRoom(editEvent.room);
      setSelectedStudentIds(editEvent.studentIds || []);
      setOnlineMeetingUrl(editEvent.onlineMeetingUrl || '');
      setDescription(editEvent.description || '');
    } else {
      setTitle('');
      setSubject('math');
      setDateStr(initialDateStr || getVietnamDateISO());
      const st = initialStartTime || '19:30';
      setStartTime(st);
      const [h, m] = st.split(':').map(Number);
      const endH = Math.min(22, (h || 19) + 1);
      const endM = (m || 0) + 30;
      const adjH = endM >= 60 ? endH + 1 : endH;
      const adjM = endM >= 60 ? endM - 60 : endM;
      setEndTime(`${String(Math.min(23, adjH)).padStart(2, '0')}:${String(adjM).padStart(2, '0')}`);
      setTutorId(tutors[0]?.id || 'tut-1');
      setRoom(initialRoom || availableClassrooms[0]?.name || 'Phòng A101 (Offline)');
      setSelectedStudentIds(students[0] ? [students[0].id] : []);
      setOnlineMeetingUrl('');
      setDescription('');
    }
  }, [isOpen, editEvent, initialRoom, initialDateStr, initialStartTime, tutors, availableClassrooms, students]);

  // Fetch tutor availability whenever tutorId changes
  useEffect(() => {
    if (!isOpen || !tutorId) return;
    apiClient
      .get<{ success: boolean; data: TutorAvailabilitySlot[] }>(
        `/api/tutors/${encodeURIComponent(tutorId)}/availability`
      )
      .then((res) => setTutorAvailability(res.data || []))
      .catch(() => setTutorAvailability([]));
  }, [isOpen, tutorId]);

  const onCloseRef = React.useRef(onClose);
  onCloseRef.current = onClose;

  // Escape key handler
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  const selectedClassroom = useMemo(() => {
    return (
      availableClassrooms.find((c) => c.name === room || c.id === room) || availableClassrooms[0]
    );
  }, [availableClassrooms, room]);

  const generateRandomMeet = () => {
    const chars = 'abcdefghijklmnopqrstuvwxyz';
    const segment = (len: number) =>
      Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    const code = `${segment(3)}-${segment(4)}-${segment(3)}`;
    setOnlineMeetingUrl(`https://meet.google.com/${code}`);
    showToast(`Đã tạo link phòng học: ${code}`, 'success');
  };

  const parseHour = (timeStr: string) => {
    const [h, m] = timeStr.split(':').map(Number);
    return (h || 0) + (m || 0) / 60;
  };

  const clashResult = useMemo(() => {
    return validateSmartScheduleConflict(
      {
        id: editEvent?.id,
        dayOfWeek,
        dateStr,
        startTime,
        endTime,
        tutorId,
        room,
        studentIds: selectedStudentIds,
        studentCount: selectedStudentIds.length,
        roomCapacity: selectedClassroom?.capacity,
      },
      existingEvents,
      availableClassrooms,
      tutorAvailability
    );
  }, [
    editEvent?.id,
    dayOfWeek,
    dateStr,
    startTime,
    endTime,
    tutorId,
    room,
    selectedStudentIds,
    selectedClassroom,
    existingEvents,
    availableClassrooms,
    tutorAvailability,
  ]);

  if (!isOpen) return null;

  const toggleStudent = (stuId: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(stuId) ? prev.filter((id) => id !== stuId) : [...prev, stuId]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast('Vui lòng nhập tên buổi học!', 'warning');
      return;
    }

    if (clashResult.hasConflict) {
      showToast(clashResult.message || 'Phát hiện xung đột lịch hoặc phòng học!', 'warning');
      return;
    }

    const safeMeet = onlineMeetingUrl.trim() ? sanitizeExternalUrl(onlineMeetingUrl) : undefined;
    if (onlineMeetingUrl.trim() && !safeMeet) {
      showToast('Đường dẫn Google Meet phải bắt đầu bằng https:// hoặc http://', 'warning');
      return;
    }

    const startH = parseHour(startTime);
    const endH = parseHour(endTime);
    const duration = Math.max(endH - startH, 0.5);

    const dynamicTutor = tutors.find((t) => t.id === tutorId);
    const tutorName = dynamicTutor ? dynamicTutor.name : editEvent?.tutorName || 'Giảng viên';
    const tutorAvatar =
      dynamicTutor?.avatar ||
      editEvent?.tutorAvatar ||
      'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80';

    const studentNames = selectedStudentIds.map(
      (id) => students.find((s) => s.id === id)?.name || id
    );

    const payload: ScheduleEvent = {
      id: editEvent ? editEvent.id : `ev-${Date.now()}`,
      courseId: editEvent?.courseId,
      title: title.trim(),
      subject,
      dayOfWeek,
      dateStr,
      startTime,
      endTime,
      startHour: startH,
      durationHours: duration,
      tutorId,
      tutorName,
      tutorAvatar,
      room,
      roomCapacity: selectedClassroom?.capacity,
      status: editEvent?.status || 'confirmed',
      studentIds: selectedStudentIds,
      studentNames,
      onlineMeetingUrl: safeMeet,
      description: description.trim(),
    };

    if (editEvent && onUpdateEvent) {
      onUpdateEvent(payload);
    } else {
      onAddEvent(payload);
    }
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in"
    >
      <div
        className="bg-white w-full max-w-xl rounded-3xl shadow-float overflow-hidden border border-slate-200/80 flex flex-col animate-in zoom-in-95 max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-400/20 text-amber-300 flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-base leading-tight">
                {editEvent ? 'Chỉnh Sửa Ca Học' : 'Xếp Lớp & Thêm Buổi Học Mới'}
              </h3>
              <p className="text-[11px] text-slate-400">
                Kiểm tra tự động trùng giảng viên, trùng phòng, bảo trì & lịch rảnh
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs overflow-y-auto">
          {clashResult.hasConflict && (
            <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-300 flex items-start gap-3 text-xs text-rose-900 shadow-sm">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <strong className="block font-bold text-rose-950 text-sm">
                  {clashResult.type === 'tutor'
                    ? '⚠️ Xung Đột: Trùng Lịch Giảng Viên'
                    : clashResult.type === 'room'
                    ? '⚠️ Xung Đột: Trùng Phòng Học Vật Lý'
                    : clashResult.type === 'room_maintenance'
                    ? '⚠️ Phòng Học Đang Bảo Trì'
                    : clashResult.type === 'capacity'
                    ? '⚠️ Quá Tải Sĩ Số Phòng Học'
                    : '⚠️ Khung Giờ Không Hợp Lệ'}
                </strong>
                <p className="text-xs leading-relaxed text-rose-800 font-medium">{clashResult.message}</p>
              </div>
            </div>
          )}

          {!clashResult.hasConflict && clashResult.warning && (
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
              <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{clashResult.warning}</span>
            </div>
          )}

          <div>
            <label className="font-bold text-slate-800 block mb-1.5">Tên môn học / Chuyên đề *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Toán 12 - Giải Tích Vận Dụng Cao"
              className="w-full bg-[#F5F3EF] border border-slate-200/90 rounded-2xl px-4 py-2.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 font-medium"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-slate-800 block mb-1.5">Môn học</label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value as SubjectType)}
                className="w-full bg-[#F5F3EF] border border-slate-200/90 rounded-2xl px-3 py-2.5 text-slate-800 font-medium focus:outline-none"
              >
                <option value="math">Toán & Tư duy Logic</option>
                <option value="literature">Ngữ Văn & Đọc Hiểu</option>
                <option value="english">Tiếng Anh & IELTS</option>
                <option value="science">Vật Lý & KHTN</option>
                <option value="art">Nghệ thuật & Đồ họa</option>
                <option value="other">Kỹ năng / Khác</option>
              </select>
            </div>

            <div>
              <label className="font-bold text-slate-800 block mb-1.5">
                Ngày học ({getVietnameseDayLabel(dayOfWeek)})
              </label>
              <input
                type="date"
                required
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="w-full bg-[#F5F3EF] border border-slate-200/90 rounded-2xl px-3 py-2.5 text-slate-800 font-medium focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-slate-800 block mb-1.5">Giờ bắt đầu</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full bg-[#F5F3EF] border border-slate-200/90 rounded-2xl px-3 py-2.5 text-slate-800 font-medium"
              />
            </div>
            <div>
              <label className="font-bold text-slate-800 block mb-1.5">Giờ kết thúc</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full bg-[#F5F3EF] border border-slate-200/90 rounded-2xl px-3 py-2.5 text-slate-800 font-medium"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-slate-800 block mb-1.5">Giảng viên / Gia sư</label>
              <select
                value={tutorId}
                onChange={(e) => setTutorId(e.target.value)}
                className="w-full bg-[#F5F3EF] border border-slate-200/90 rounded-2xl px-3 py-2.5 text-slate-800 font-medium"
              >
                {tutors.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.subject})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-bold text-slate-800 block mb-1.5 flex items-center justify-between">
                <span>Phòng học</span>
                {selectedClassroom && (
                  <span className="text-[10px] text-slate-500 font-normal">
                    Tối đa: <strong>{selectedClassroom.capacity} HS</strong>
                  </span>
                )}
              </label>
              <select
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                className="w-full bg-[#F5F3EF] border border-slate-200/90 rounded-2xl px-3 py-2.5 text-slate-800 font-medium truncate"
              >
                {availableClassrooms.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name} — {c.capacity} chỗ {c.status === 'maintenance' ? '(Đang bảo trì)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Tutor availability quick chips */}
          {tutorAvailability.length > 0 && (
            <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 space-y-1.5">
              <span className="text-[11px] font-bold text-emerald-800 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Khung giờ rảnh gia sư đã đăng ký (nhấn để áp dụng):
              </span>
              <div className="flex flex-wrap gap-1.5">
                {tutorAvailability.map((slot, idx) => (
                  <button
                    key={`${slot.dayOfWeek}-${slot.slotCode}-${idx}`}
                    type="button"
                    onClick={() => {
                      setStartTime(slot.startTime);
                      setEndTime(slot.endTime);
                    }}
                    className="px-2.5 py-1 rounded-full bg-white hover:bg-emerald-100 border border-emerald-200 text-[11px] font-semibold text-emerald-800 transition-colors"
                  >
                    {getVietnameseDayLabel(slot.dayOfWeek)}: {slot.startTime}–{slot.endTime}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Real Student Multi-Select */}
          <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/70 space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-700 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-slate-500" />
                <span>Học viên tham gia ({selectedStudentIds.length} đã chọn)</span>
              </label>
              <span className="text-[11px] text-slate-500">
                Sức chứa phòng: {selectedClassroom?.capacity || 20}
              </span>
            </div>
            {students.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                {students.map((stu) => {
                  const selected = selectedStudentIds.includes(stu.id);
                  return (
                    <button
                      key={stu.id}
                      type="button"
                      onClick={() => toggleStudent(stu.id)}
                      className={cn(
                        'px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all',
                        selected
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                      )}
                    >
                      {stu.name}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-[11px] text-slate-500">Chưa có danh sách học viên.</p>
            )}
          </div>

          <div className="bg-[#F5F3EF]/60 p-3.5 rounded-2xl border border-slate-200/80 space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-bold text-xs text-slate-800 flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5 text-emerald-600" />
                <span>Đường dẫn phòng học trực tuyến (tùy chọn)</span>
              </label>
              <button
                type="button"
                onClick={generateRandomMeet}
                className="text-[11px] font-bold text-emerald-600 hover:text-emerald-800 hover:underline flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3" />
                <span>Tạo mã phòng</span>
              </button>
            </div>
            <input
              type="url"
              value={onlineMeetingUrl}
              onChange={(e) => setOnlineMeetingUrl(e.target.value)}
              placeholder="https://meet.google.com/xxx-yyyy-zzz"
              className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-medium text-slate-800"
            />
          </div>

          <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full text-slate-600 font-semibold hover:bg-slate-100"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              disabled={Boolean(clashResult.hasConflict)}
              className={cn(
                'px-6 py-2.5 rounded-full text-white font-bold shadow-soft transition-all',
                clashResult.hasConflict
                  ? 'bg-slate-400 cursor-not-allowed opacity-60'
                  : 'bg-slate-900 hover:bg-black active:scale-95'
              )}
            >
              {editEvent ? 'Cập nhật ca học' : 'Lưu vào lịch'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

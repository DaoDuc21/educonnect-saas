'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  addDays,
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from 'date-fns';
import { vi } from 'date-fns/locale';
import {
  ChevronLeft,
  ChevronRight,
  Filter,
  Plus,
  MoreHorizontal,
  Clock,
  MapPin,
  User,
  CheckCircle2,
  Calendar as CalendarIcon,
  Video,
  FileText,
  Lock,
  ExternalLink,
  AlertTriangle,
  Building2,
  Users,
  Grid3X3,
  CalendarDays,
  CalendarRange,
  LayoutGrid,
  Wrench,
  Edit3,
  Trash2,
} from 'lucide-react';
import { ScheduleEvent, AdminRole, Tutor, Classroom, ScheduleConflictResult } from '@/types';
import { cn, getSubjectColor, getVietnamDateISO, sanitizeExternalUrl } from '@/lib/utils';
import { useToast } from '../shared/ToastNotification';
import { validateSmartScheduleConflict } from '@/lib/scheduleValidator';
import { mockClassrooms } from '@/data/mockData';

export interface SchedulePrefill {
  room?: string;
  dateStr?: string;
  startTime?: string;
}

interface MasterScheduleProps {
  events: ScheduleEvent[];
  onOpenAddEvent: (prefill?: SchedulePrefill) => void;
  onSelectEvent?: (event: ScheduleEvent) => void;
  onEditEvent?: (event: ScheduleEvent) => void;
  onDeleteEvent?: (eventId: string) => void | Promise<void>;
  onUpdateEvent?: (updatedEvent: ScheduleEvent) => void | Promise<void>;
  currentAdminRole?: AdminRole;
  tutors?: Tutor[];
  classrooms?: Classroom[];
  onToggleRoomStatus?: (roomId: string) => void;
}

type ViewMode = 'day' | 'week' | 'month' | 'room_matrix';

const VN_DAY_SHORT = ['', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const VN_DAY_FULL = ['', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'];

function parseIsoLocalDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

function getIsoDayId(d: Date): number {
  const day = d.getDay();
  return day === 0 ? 7 : day;
}

function formatHourFloatToTime(hourFloat: number): string {
  const totalMins = Math.round(hourFloat * 60);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

interface PositionedEvent {
  event: ScheduleEvent;
  colIndex: number;
  totalCols: number;
}

function layoutOverlappingDayEvents(dayEvents: ScheduleEvent[]): PositionedEvent[] {
  const sorted = [...dayEvents].sort((a, b) => a.startHour - b.startHour || b.durationHours - a.durationHours);
  const clusters: ScheduleEvent[][] = [];

  for (const ev of sorted) {
    const evEnd = ev.startHour + ev.durationHours;
    const lastCluster = clusters[clusters.length - 1];
    if (
      lastCluster &&
      lastCluster.some((other) => other.startHour + other.durationHours > ev.startHour)
    ) {
      lastCluster.push(ev);
    } else {
      clusters.push([ev]);
    }
  }

  const result: PositionedEvent[] = [];
  for (const cluster of clusters) {
    const colEnds: number[] = [];
    const assigned: { event: ScheduleEvent; colIndex: number }[] = [];

    for (const ev of cluster) {
      let placed = -1;
      for (let c = 0; c < colEnds.length; c++) {
        if (colEnds[c] <= ev.startHour) {
          placed = c;
          colEnds[c] = ev.startHour + ev.durationHours;
          break;
        }
      }
      if (placed === -1) {
        placed = colEnds.length;
        colEnds.push(ev.startHour + ev.durationHours);
      }
      assigned.push({ event: ev, colIndex: placed });
    }

    const totalCols = Math.max(1, colEnds.length);
    for (const item of assigned) {
      result.push({ event: item.event, colIndex: item.colIndex, totalCols });
    }
  }

  return result;
}

const TIME_SLOTS = [
  '06:00',
  '07:00',
  '08:00',
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
  '18:00',
  '19:00',
  '20:00',
];

const MATRIX_TIME_SLOTS = [
  { id: 'm1', label: '07:00 - 08:30', startH: 7.0, endH: 8.5 },
  { id: 'm2', label: '08:30 - 10:00', startH: 8.5, endH: 10.0 },
  { id: 'm3', label: '10:00 - 11:30', startH: 10.0, endH: 11.5 },
  { id: 'm4', label: '13:30 - 15:00', startH: 13.5, endH: 15.0 },
  { id: 'm5', label: '15:00 - 16:30', startH: 15.0, endH: 16.5 },
  { id: 'm6', label: '18:00 - 19:30', startH: 18.0, endH: 19.5 },
  { id: 'm7', label: '19:30 - 21:00', startH: 19.5, endH: 21.0 },
];

const START_HOUR = 6;
const PIXELS_PER_HOUR = 90;

export function MasterSchedule({
  events,
  onOpenAddEvent,
  onSelectEvent,
  onEditEvent,
  onDeleteEvent,
  onUpdateEvent,
  currentAdminRole = 'super_admin',
  tutors = [],
  classrooms = mockClassrooms,
  onToggleRoomStatus,
}: MasterScheduleProps) {
  const { showToast } = useToast();

  const [internalRooms, setInternalRooms] = useState<Classroom[]>([]);

  const availableClassrooms = useMemo(() => {
    const base = classrooms && classrooms.length > 0 ? classrooms : mockClassrooms;
    return base.map((r) => {
      const overridden = internalRooms.find((ir) => ir.id === r.id);
      return overridden ? overridden : r;
    });
  }, [classrooms, internalRooms]);

  const handleToggleRoomStatus = (roomId: string) => {
    if (onToggleRoomStatus) {
      onToggleRoomStatus(roomId);
    }
    setInternalRooms((prev) => {
      const base = availableClassrooms.find((r) => r.id === roomId);
      if (!base) return prev;
      const nextStatus = base.status === 'maintenance' ? 'active' : 'maintenance';
      const existing = prev.filter((r) => r.id !== roomId);
      return [...existing, { ...base, status: nextStatus }];
    });
  };

  const todayIso = useMemo(() => getVietnamDateISO(), []);
  const todayDate = useMemo(() => parseIsoLocalDate(todayIso), [todayIso]);

  const [viewMode, setViewMode] = useState<ViewMode>('week');
  const [anchorDate, setAnchorDate] = useState<Date>(() => parseIsoLocalDate(getVietnamDateISO()));
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [selectedTutor, setSelectedTutor] = useState<string>('all');
  const [selectedRoomFilter, setSelectedRoomFilter] = useState<string>('all');
  const [showFilterBar, setShowFilterBar] = useState(false);
  const [selectedEventModal, setSelectedEventModal] = useState<ScheduleEvent | null>(null);
  const [isEditingMeet, setIsEditingMeet] = useState(false);
  const [editedMeetUrl, setEditedMeetUrl] = useState('');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [draggedEvent, setDraggedEvent] = useState<ScheduleEvent | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<{ dayDateStr: string; hour: number } | null>(null);
  const [vnClock, setVnClock] = useState<{ hourFloat: number; label: string } | null>(null);

  useEffect(() => {
    const computeVnClock = () => {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Ho_Chi_Minh',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).formatToParts(new Date());
      const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '8');
      const m = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
      setVnClock({
        hourFloat: h + m / 60,
        label: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
      });
    };
    computeVnClock();
    const timer = setInterval(computeVnClock, 60000);
    return () => clearInterval(timer);
  }, []);

  const weekStart = useMemo(() => startOfWeek(anchorDate, { weekStartsOn: 1 }), [anchorDate]);
  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const date = addDays(weekStart, i);
      const id = i + 1;
      const dateStr = format(date, 'yyyy-MM-dd');
      const ddmm = format(date, 'dd/MM');
      return {
        id,
        date,
        dateStr,
        label: `${VN_DAY_SHORT[id]} ${format(date, 'dd')}`,
        full: `${VN_DAY_FULL[id]}, ${ddmm}`,
        isCurrent: isSameDay(date, todayDate),
      };
    });
  }, [weekStart, todayDate]);

  const selectedDay = useMemo(() => getIsoDayId(anchorDate), [anchorDate]);
  const activeDayObj = useMemo(
    () => weekDays.find((d) => d.id === selectedDay) || weekDays[0],
    [weekDays, selectedDay]
  );

  const monthDaysGrid = useMemo(() => {
    const monthStart = startOfMonth(anchorDate);
    const monthEnd = endOfMonth(anchorDate);
    const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
    return eachDayOfInterval({ start: gridStart, end: gridEnd });
  }, [anchorDate]);

  const canEditSchedule = currentAdminRole === 'super_admin' || currentAdminRole === 'academic_coordinator';

  const activeEvents = useMemo(
    () => events.filter((ev) => ev.status !== 'cancelled'),
    [events]
  );

  // Conflict detection across all active events
  const conflictMap = useMemo(() => {
    const map = new Map<string, ScheduleConflictResult>();
    for (let i = 0; i < activeEvents.length; i++) {
      const ev = activeEvents[i];
      const otherEvents = activeEvents.filter((_, idx) => idx !== i);
      const res = validateSmartScheduleConflict(ev, otherEvents, availableClassrooms);
      if (res.hasConflict || res.hasClash) {
        map.set(ev.id, res);
      }
    }
    return map;
  }, [activeEvents, availableClassrooms]);

  const activeConflicts = useMemo(() => {
    return Array.from(conflictMap.entries()).map(([eventId, res]) => {
      const ev = activeEvents.find((e) => e.id === eventId);
      return { event: ev, result: res };
    }).filter((item) => item.event !== undefined);
  }, [conflictMap, activeEvents]);

  const handleOpenEventModal = (ev: ScheduleEvent) => {
    setSelectedEventModal(ev);
    setEditedMeetUrl(ev.onlineMeetingUrl || '');
    setIsEditingMeet(false);
    setConfirmCancelId(null);
    if (onSelectEvent) onSelectEvent(ev);
  };

  const handleSaveMeetUrl = async () => {
    if (!selectedEventModal) return;
    const raw = editedMeetUrl.trim();
    let safeUrl: string | undefined;
    if (raw) {
      safeUrl = sanitizeExternalUrl(raw);
      if (!safeUrl) {
        showToast('Link Google Meet phải bắt đầu bằng https:// hoặc http:// hợp lệ.', 'warning');
        return;
      }
    }
    const updated: ScheduleEvent = {
      ...selectedEventModal,
      onlineMeetingUrl: safeUrl,
    };
    setSelectedEventModal(updated);
    if (onUpdateEvent) {
      await onUpdateEvent(updated);
    }
    setIsEditingMeet(false);
    showToast('Đã lưu đường dẫn Google Meet cho buổi học!', 'success');
  };

  // Vietnamese subject categories
  const categories = [
    { id: 'all', label: 'Tất cả' },
    { id: 'math', label: 'Toán học' },
    { id: 'literature', label: 'Ngữ văn' },
    { id: 'science', label: 'Khoa học & Vật lý' },
    { id: 'english', label: 'Tiếng Anh' },
    { id: 'art', label: 'Nghệ thuật' },
  ];

  // Filter events by subject, tutor, room (excluding cancelled)
  const filteredEvents = useMemo(() => {
    return activeEvents.filter((ev) => {
      const matchSubject = selectedSubject === 'all' || ev.subject === selectedSubject;
      const matchTutor = selectedTutor === 'all' || ev.tutorId === selectedTutor;
      const matchRoom =
        selectedRoomFilter === 'all' ||
        ev.room.trim().toLowerCase() === selectedRoomFilter.trim().toLowerCase();
      return matchSubject && matchTutor && matchRoom;
    });
  }, [activeEvents, selectedSubject, selectedTutor, selectedRoomFilter]);

  const matchesDay = (ev: ScheduleEvent, dayDateStr: string, dayId: number) => {
    if (ev.dateStr) return ev.dateStr === dayDateStr;
    return ev.dayOfWeek === dayId;
  };

  const handleShiftPeriod = (direction: -1 | 1) => {
    if (viewMode === 'day' || viewMode === 'room_matrix') {
      setAnchorDate((prev) => addDays(prev, direction));
    } else if (viewMode === 'month') {
      setAnchorDate((prev) => (direction < 0 ? subMonths(prev, 1) : addMonths(prev, 1)));
    } else {
      setAnchorDate((prev) => (direction < 0 ? subWeeks(prev, 1) : addWeeks(prev, 1)));
    }
  };

  const handleDropEventToSlot = async (targetDay: { id: number; dateStr: string }, targetHour: number) => {
    setDragOverSlot(null);
    if (!draggedEvent || !canEditSchedule || !onUpdateEvent) {
      setDraggedEvent(null);
      return;
    }

    const minutesFraction = draggedEvent.startHour - Math.floor(draggedEvent.startHour);
    const nextStartHour = Math.min(20, Math.max(START_HOUR, targetHour + minutesFraction));
    const nextEndHour = nextStartHour + draggedEvent.durationHours;

    if (
      draggedEvent.dateStr === targetDay.dateStr &&
      draggedEvent.dayOfWeek === targetDay.id &&
      Math.abs(draggedEvent.startHour - nextStartHour) < 0.01
    ) {
      setDraggedEvent(null);
      return;
    }

    const updated: ScheduleEvent = {
      ...draggedEvent,
      dayOfWeek: targetDay.id,
      dateStr: targetDay.dateStr,
      startHour: Number(nextStartHour.toFixed(2)),
      startTime: formatHourFloatToTime(nextStartHour),
      endTime: formatHourFloatToTime(nextEndHour),
    };
    setDraggedEvent(null);
    await onUpdateEvent(updated);
  };

  const showRealtimeLine =
    vnClock !== null && vnClock.hourFloat >= START_HOUR && vnClock.hourFloat <= 21;
  const currentTimeTop = vnClock ? (vnClock.hourFloat - START_HOUR) * PIXELS_PER_HOUR : 0;

  const headerDateTitle = useMemo(() => {
    if (viewMode === 'day') {
      return `${VN_DAY_FULL[selectedDay]}, ${format(anchorDate, 'dd/MM/yyyy')}`;
    }
    if (viewMode === 'month') {
      return `Tháng ${format(anchorDate, 'M, yyyy')}`;
    }
    if (viewMode === 'room_matrix') {
      return `Phòng học — ${VN_DAY_FULL[selectedDay]}, ${format(anchorDate, 'dd/MM')}`;
    }
    const wEnd = addDays(weekStart, 6);
    if (weekStart.getMonth() === wEnd.getMonth()) {
      return `${format(weekStart, 'dd')} - ${format(wEnd, 'dd')} Tháng ${format(wEnd, 'M, yyyy')}`;
    }
    return `${format(weekStart, 'dd/MM')} - ${format(wEnd, 'dd/MM/yyyy')}`;
  }, [viewMode, selectedDay, anchorDate, weekStart]);

  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-soft overflow-hidden flex flex-col">
      {/* Red Warning Banner when resource conflicts detected */}
      {activeConflicts.length > 0 && (
        <div className="bg-rose-50 border-b border-rose-200 px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 animate-in fade-in">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-rose-200 text-rose-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-xs font-bold text-rose-950 uppercase tracking-wide">
                  Cảnh Báo Xung Đột Tài Nguyên Lịch Học
                </h4>
                <span className="bg-rose-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                  {activeConflicts.length} cảnh báo
                </span>
              </div>
              <p className="text-xs text-rose-800 font-medium mt-0.5">
                {activeConflicts[0]?.result.message}
                {activeConflicts.length > 1 && ` (+${activeConflicts.length - 1} sự cố khác cần giải quyết)`}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              if (activeConflicts[0]?.event) {
                handleOpenEventModal(activeConflicts[0].event);
              }
            }}
            className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white rounded-full text-xs font-bold transition-all shadow-soft shrink-0"
          >
            Xem & Xử lý xung đột
          </button>
        </div>
      )}

      {/* Top Navigation & 4-View Switcher Bar */}
      <div className="p-4 sm:p-6 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 w-full md:w-auto">
          {/* 4-View Mode Switcher (overflow-x-auto for mobile) */}
          <div className="flex items-center overflow-x-auto max-w-full bg-[#F5F3EF] p-1 rounded-2xl border border-slate-200/80 shadow-xs">
            <button
              onClick={() => setViewMode('day')}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all',
                viewMode === 'day'
                  ? 'bg-slate-900 text-white shadow-soft'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              )}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Ngày</span>
            </button>
            <button
              onClick={() => setViewMode('week')}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all',
                viewMode === 'week'
                  ? 'bg-slate-900 text-white shadow-soft'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              )}
            >
              <CalendarRange className="w-3.5 h-3.5" />
              <span>Tuần</span>
            </button>
            <button
              onClick={() => setViewMode('month')}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all',
                viewMode === 'month'
                  ? 'bg-slate-900 text-white shadow-soft'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              )}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Tháng</span>
            </button>
            <button
              onClick={() => setViewMode('room_matrix')}
              className={cn(
                'flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all',
                viewMode === 'room_matrix'
                  ? 'bg-slate-900 text-white shadow-soft'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              )}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              <span>Ma trận Phòng học</span>
            </button>
          </div>

          {/* Date Label & Prev/Next */}
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              {headerDateTitle}
            </h2>
            <div className="flex items-center bg-slate-100 rounded-full p-0.5 ml-1">
              <button
                type="button"
                onClick={() => handleShiftPeriod(-1)}
                className="w-7 h-7 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-white transition-colors"
                title="Lùi thời gian"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setAnchorDate(parseIsoLocalDate(todayIso))}
                className="px-2 h-7 rounded-full text-[11px] font-bold text-slate-600 hover:text-slate-900 hover:bg-white transition-colors"
                title="Quay về hôm nay"
              >
                Hôm nay
              </button>
              <button
                type="button"
                onClick={() => handleShiftPeriod(1)}
                className="w-7 h-7 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-white transition-colors"
                title="Tiến thời gian"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Subject Pills (Hidden in room_matrix mode to save space) */}
          {viewMode !== 'room_matrix' && (
            <div className="hidden xl:flex items-center gap-1 bg-[#F5F3EF] p-1 rounded-full border border-slate-200/80">
              {categories.map((cat) => {
                const isActive = selectedSubject === cat.id;
                return (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedSubject(cat.id)}
                    className={cn(
                      'px-3 py-1 text-xs font-semibold rounded-full transition-all',
                      isActive
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white'
                    )}
                  >
                    {isActive && <span className="inline-block mr-1">✓</span>}
                    {cat.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Day Selector for Room Matrix or Day View */}
          {(viewMode === 'room_matrix' || viewMode === 'day') && (
            <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-full">
              {weekDays.map((d) => (
                <button
                  type="button"
                  key={d.id}
                  onClick={() => setAnchorDate(d.date)}
                  className={cn(
                    'px-2.5 py-1 text-[11px] font-bold rounded-full transition-all',
                    selectedDay === d.id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-white'
                  )}
                >
                  {d.label.split(' ')[0]}
                </button>
              ))}
            </div>
          )}

          {/* Tutor Selector */}
          <select
            value={selectedTutor}
            onChange={(e) => setSelectedTutor(e.target.value)}
            className="text-xs font-semibold bg-[#F5F3EF] border border-slate-200/80 rounded-full px-3 py-1.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400"
          >
            <option value="all">Tất cả Giảng viên ({tutors.length || 4})</option>
            {tutors.length > 0 ? (
              tutors.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))
            ) : (
              <>
                <option value="tut-1">Thầy Hoàng (Toán)</option>
                <option value="tut-2">Cô Linh (IELTS)</option>
                <option value="tut-3">Thầy Quang (Vật lý)</option>
                <option value="tut-4">Cô Thu (Ngữ Văn)</option>
              </>
            )}
          </select>

          {/* Filter button */}
          <button
            type="button"
            onClick={() => setShowFilterBar((prev) => !prev)}
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 border text-xs font-semibold rounded-full transition-colors shadow-soft',
              showFilterBar || selectedRoomFilter !== 'all' || selectedSubject !== 'all' || selectedTutor !== 'all'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white border-slate-200/90 hover:bg-slate-50 text-slate-700'
            )}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Bộ lọc</span>
          </button>

          {/* + Add Event button */}
          {canEditSchedule ? (
            <button
              type="button"
              onClick={() => onOpenAddEvent({ dateStr: activeDayObj.dateStr })}
              className="flex items-center gap-1.5 px-4 py-1.5 bg-slate-900 hover:bg-black text-white text-xs font-bold rounded-full transition-all shadow-soft active:scale-95"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Thêm lịch</span>
            </button>
          ) : (
            <div
              className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 text-amber-800 text-[11px] font-bold rounded-full border border-amber-200 shadow-sm cursor-not-allowed"
              title="Tài khoản hiện tại chỉ có quyền xem thời khóa biểu"
            >
              <Lock className="w-3 h-3 text-amber-600" />
              <span>Chỉ xem</span>
            </div>
          )}
        </div>
      </div>

      {/* Expandable Room & Subject Filter Bar */}
      {showFilterBar && (
        <div className="px-6 py-3 bg-[#FBF9F5] border-b border-slate-100 flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-600">Môn học:</span>
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 font-semibold text-slate-700"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-600">Phòng học:</span>
            <select
              value={selectedRoomFilter}
              onChange={(e) => setSelectedRoomFilter(e.target.value)}
              className="bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 font-semibold text-slate-700"
            >
              <option value="all">Tất cả phòng ({availableClassrooms.length})</option>
              {availableClassrooms.map((r) => (
                <option key={r.id} value={r.name}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          {(selectedSubject !== 'all' || selectedTutor !== 'all' || selectedRoomFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSelectedSubject('all');
                setSelectedTutor('all');
                setSelectedRoomFilter('all');
              }}
              className="px-3 py-1 rounded-full bg-rose-50 text-rose-700 font-bold hover:bg-rose-100"
            >
              Xóa bộ lọc
            </button>
          )}
          <span className="ml-auto text-[11px] text-slate-500 font-medium">
            {canEditSchedule && viewMode === 'week'
              ? 'Mẹo: Kéo thả thẻ ca học sang ô giờ/ngày khác để đổi lịch nhanh.'
              : `Hiển thị ${filteredEvents.length} ca học đang hoạt động`}
          </span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 1: WEEK VIEW (MODERN 7-DAY GRID WITH SHADOW-SOFT CARDS)               */}
      {/* ========================================================================= */}
      {viewMode === 'week' && (
        <div className="overflow-x-auto select-none">
          <div className="min-w-[1000px]">
            {/* Days Header Row */}
            <div className="grid grid-cols-[80px_repeat(7,1fr)] border-b border-slate-200/70 bg-white sticky top-0 z-20">
              <div className="p-3 text-center text-xs font-bold text-slate-400 border-r border-slate-100 flex items-center justify-center">
                Giờ
              </div>
              {weekDays.map((day) => (
                <div
                  key={day.dateStr}
                  className={cn(
                    'p-3 text-center text-xs font-bold border-r border-slate-100 last:border-r-0 flex flex-col items-center justify-center transition-colors',
                    day.isCurrent ? 'bg-slate-50/60' : 'text-slate-600'
                  )}
                >
                  {day.isCurrent ? (
                    <span className="bg-slate-900 text-white px-3.5 py-1 rounded-full text-xs font-bold shadow-soft">
                      {day.label}
                    </span>
                  ) : (
                    <span className="text-slate-600 hover:text-slate-900 font-semibold">{day.label}</span>
                  )}
                </div>
              ))}
            </div>

            {/* Time Rows & Event Canvas */}
            <div className="relative grid grid-cols-[80px_repeat(7,1fr)] bg-white">
              {/* Time Axis Column */}
              <div className="border-r border-slate-100 divide-y divide-slate-100/80 z-10 bg-white">
                {TIME_SLOTS.map((time) => (
                  <div
                    key={time}
                    style={{ height: `${PIXELS_PER_HOUR}px` }}
                    className="px-3 py-2 text-right text-[11px] font-semibold text-slate-400 tracking-wider"
                  >
                    {time}
                  </div>
                ))}
              </div>

              {/* 7 Day Columns */}
              {weekDays.map((day) => {
                const dayEvents = filteredEvents.filter((ev) => matchesDay(ev, day.dateStr, day.id));
                const positionedEvents = layoutOverlappingDayEvents(dayEvents);

                return (
                  <div
                    key={day.dateStr}
                    className={cn(
                      'relative border-r border-slate-100 last:border-r-0 divide-y divide-slate-100/60 min-h-full',
                      day.isCurrent ? 'bg-slate-50/20' : ''
                    )}
                  >
                    {/* Horizontal Grid lines + Drop Targets */}
                    {TIME_SLOTS.map((time, slotIdx) => {
                      const slotHour = START_HOUR + slotIdx;
                      const isOverThisSlot =
                        dragOverSlot?.dayDateStr === day.dateStr && dragOverSlot?.hour === slotHour;
                      return (
                        <div
                          key={time}
                          style={{ height: `${PIXELS_PER_HOUR}px` }}
                          onDragOver={(e) => {
                            if (!canEditSchedule || !draggedEvent) return;
                            e.preventDefault();
                            if (dragOverSlot?.dayDateStr !== day.dateStr || dragOverSlot?.hour !== slotHour) {
                              setDragOverSlot({ dayDateStr: day.dateStr, hour: slotHour });
                            }
                          }}
                          onDragLeave={() => {
                            if (dragOverSlot?.dayDateStr === day.dateStr && dragOverSlot?.hour === slotHour) {
                              setDragOverSlot(null);
                            }
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            handleDropEventToSlot({ id: day.id, dateStr: day.dateStr }, slotHour);
                          }}
                          onDoubleClick={() => {
                            if (!canEditSchedule) return;
                            onOpenAddEvent({
                              dateStr: day.dateStr,
                              startTime: time,
                            });
                          }}
                          className={cn(
                            'w-full transition-colors',
                            isOverThisSlot ? 'bg-amber-100/70 ring-1 ring-inset ring-amber-400' : 'hover:bg-slate-50/40'
                          )}
                        />
                      );
                    })}

                    {/* Day events mapped to absolute coordinates with overlap column splitting */}
                    {positionedEvents.map(({ event: ev, colIndex, totalCols }) => {
                      const topPx = (ev.startHour - START_HOUR) * PIXELS_PER_HOUR;
                      const heightPx = Math.max(ev.durationHours * PIXELS_PER_HOUR - 4, 52);
                      const colors = getSubjectColor(ev.subject);
                      const conflict = conflictMap.get(ev.id);
                      const widthExpr = `calc((100% - 10px) / ${totalCols} - 2px)`;
                      const leftExpr = `calc(5px + ((100% - 10px) * ${colIndex} / ${totalCols}))`;

                      return (
                        <div
                          key={ev.id}
                          draggable={canEditSchedule}
                          onDragStart={(e) => {
                            if (!canEditSchedule) return;
                            setDraggedEvent(ev);
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', ev.id);
                          }}
                          onDragEnd={() => {
                            setDraggedEvent(null);
                            setDragOverSlot(null);
                          }}
                          onClick={() => handleOpenEventModal(ev)}
                          style={{
                            top: `${topPx}px`,
                            height: `${heightPx}px`,
                            width: widthExpr,
                            left: leftExpr,
                          }}
                          className={cn(
                            'absolute z-10 p-2 rounded-2xl border transition-all cursor-pointer shadow-soft hover:shadow-float hover:z-20 flex flex-col justify-between overflow-hidden',
                            draggedEvent?.id === ev.id ? 'opacity-50 scale-95' : 'hover:scale-[1.01]',
                            conflict ? 'bg-rose-50 border-rose-400 text-rose-900 ring-2 ring-rose-300' : cn(colors.bg, colors.border, colors.text)
                          )}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-1">
                              <span className="font-bold text-xs leading-tight line-clamp-1">
                                {ev.title}
                              </span>
                              <div className="flex items-center gap-1 shrink-0">
                                {conflict && (
                                  <span
                                    className="px-1.5 py-0.5 rounded-md bg-rose-600 text-white text-[9px] font-extrabold flex items-center gap-0.5"
                                    title={conflict.message}
                                  >
                                    <AlertTriangle className="w-2.5 h-2.5" />
                                    Xung đột
                                  </span>
                                )}
                                {ev.onlineMeetingUrl && !conflict && (
                                  <span className="w-4 h-4 rounded-md bg-emerald-600/15 text-emerald-700 flex items-center justify-center" title="Phòng Google Meet">
                                    <Video className="w-2.5 h-2.5" />
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenEventModal(ev);
                                  }}
                                  className="text-current opacity-60 hover:opacity-100 p-0.5"
                                >
                                  <MoreHorizontal className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            <span className="text-[11px] font-medium opacity-80 block mt-0.5">
                              {ev.startTime} - {ev.endTime}
                            </span>
                          </div>

                          <div className="pt-1 border-t border-current/10 flex items-center justify-between gap-1 text-[11px]">
                            <span className="truncate opacity-90 font-medium">
                              {ev.tutorName} • {ev.room}
                            </span>
                            {ev.status === 'confirmed' && !conflict && totalCols === 1 && (
                              <span className="bg-white/80 backdrop-blur-sm text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0 border border-emerald-200">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                Đã xác nhận
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}

              {/* REAL-TIME HORIZONTAL INDICATOR */}
              {showRealtimeLine && vnClock && (
                <div
                  style={{ top: `${currentTimeTop}px` }}
                  className="absolute left-0 right-0 z-30 pointer-events-none flex items-center"
                >
                  <div className="bg-black text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full shadow-soft ml-14 pointer-events-auto">
                    {vnClock.label}
                  </div>
                  <div className="h-[2px] bg-black/90 flex-1 relative shadow-xs" />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 2: DAY VIEW (HOURLY TIMELINE WITH EXPANDED SESSION CARDS)             */}
      {/* ========================================================================= */}
      {viewMode === 'day' && (
        <div className="p-6">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Chi tiết Lịch Dạy & Phòng Học — {activeDayObj.full}
              </h3>
              <p className="text-xs text-slate-500">
                Tổng cộng {filteredEvents.filter((e) => matchesDay(e, activeDayObj.dateStr, activeDayObj.id)).length} ca học trong ngày
              </p>
            </div>
            {canEditSchedule && (
              <button
                type="button"
                onClick={() => onOpenAddEvent({ dateStr: activeDayObj.dateStr })}
                className="px-3.5 py-1.5 bg-slate-900 hover:bg-black text-white rounded-full text-xs font-bold flex items-center gap-1.5 shadow-soft transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Xếp ca học hôm nay</span>
              </button>
            )}
          </div>

          <div className="space-y-3">
            {filteredEvents.filter((ev) => matchesDay(ev, activeDayObj.dateStr, activeDayObj.id)).length === 0 ? (
              <div className="text-center py-16 bg-slate-50 rounded-3xl border border-slate-200/70">
                <CalendarIcon className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-700">Chưa có ca học nào được xếp vào ngày này</p>
                <p className="text-xs text-slate-500 mt-1">Bấm nút &quot;+ Xếp ca học hôm nay&quot; để bắt đầu xếp lịch mới</p>
              </div>
            ) : (
              filteredEvents
                .filter((ev) => matchesDay(ev, activeDayObj.dateStr, activeDayObj.id))
                .sort((a, b) => a.startHour - b.startHour)
                .map((ev) => {
                  const colors = getSubjectColor(ev.subject);
                  const conflict = conflictMap.get(ev.id);
                  const matchedClassroom = availableClassrooms.find((c) => c.name === ev.room);
                  const capacity = ev.roomCapacity || matchedClassroom?.capacity || 20;
                  const enrolledCount = ev.studentIds?.length || ev.studentNames?.length || 0;
                  const safeMeet = sanitizeExternalUrl(ev.onlineMeetingUrl);

                  return (
                    <div
                      key={ev.id}
                      onClick={() => handleOpenEventModal(ev)}
                      className={cn(
                        'p-5 rounded-3xl border transition-all cursor-pointer shadow-soft hover:shadow-float flex flex-wrap items-center justify-between gap-4',
                        conflict
                          ? 'bg-rose-50/70 border-rose-300 ring-2 ring-rose-200'
                          : 'bg-white border-slate-200/80 hover:border-slate-300'
                      )}
                    >
                      <div className="flex items-start gap-4">
                        {/* Time block */}
                        <div className="w-28 shrink-0 bg-slate-900 text-white rounded-2xl p-2.5 text-center flex flex-col justify-center">
                          <span className="text-xs font-bold">{ev.startTime}</span>
                          <span className="text-[10px] text-slate-400">đến</span>
                          <span className="text-xs font-bold text-amber-300">{ev.endTime}</span>
                          <span className="text-[9px] text-slate-400 mt-0.5">({ev.durationHours} giờ)</span>
                        </div>

                        {/* Class Info */}
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={cn('text-[11px] font-bold px-2.5 py-0.5 rounded-full border', colors.pill)}>
                              {colors.name}
                            </span>
                            <h4 className="text-sm font-bold text-slate-900">{ev.title}</h4>
                            {conflict && (
                              <span className="px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" />
                                {conflict.message}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                            <span className="flex items-center gap-1 font-medium">
                              <User className="w-3.5 h-3.5 text-slate-400" />
                              {ev.tutorName}
                            </span>
                            <span className="flex items-center gap-1 font-medium">
                              <MapPin className="w-3.5 h-3.5 text-slate-400" />
                              {ev.room}
                            </span>
                            <span className="flex items-center gap-1 font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded-full">
                              <Users className="w-3 h-3 text-slate-500" />
                              Sĩ số: <strong>{enrolledCount}/{capacity} học sinh</strong>
                            </span>
                          </div>

                          {ev.description && (
                            <p className="text-xs text-slate-500 line-clamp-1 italic">{ev.description}</p>
                          )}
                        </div>
                      </div>

                      {/* Right action badges */}
                      <div className="flex items-center gap-2">
                        {safeMeet && (
                          <a
                            href={safeMeet}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs"
                          >
                            <Video className="w-3.5 h-3.5" />
                            <span>Vào Meet</span>
                          </a>
                        )}
                        <span
                          className={cn(
                            'px-3 py-1 rounded-full border text-xs font-bold flex items-center gap-1',
                            ev.status === 'pending'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          )}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {ev.status === 'pending' ? 'Chờ xác nhận' : 'Đã xác nhận'}
                        </span>
                      </div>
                    </div>
                  );
                })
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 3: MONTH VIEW (DYNAMIC CALENDAR GRID WITH EVENT BADGES)              */}
      {/* ========================================================================= */}
      {viewMode === 'month' && (
        <div className="p-6">
          {/* Day of Week Headers */}
          <div className="grid grid-cols-7 gap-2 mb-2 text-center text-xs font-bold text-slate-500 uppercase tracking-wider">
            <span>Thứ 2</span>
            <span>Thứ 3</span>
            <span>Thứ 4</span>
            <span>Thứ 5</span>
            <span>Thứ 6</span>
            <span>Thứ 7</span>
            <span>Chủ Nhật</span>
          </div>

          <div className="grid grid-cols-7 gap-2">
            {monthDaysGrid.map((cellDate) => {
              const inCurrentMonth = isSameMonth(cellDate, anchorDate);
              const cellDateStr = format(cellDate, 'yyyy-MM-dd');
              const cellDayId = getIsoDayId(cellDate);
              const isTodayCell = isSameDay(cellDate, todayDate);
              const dayEvents = filteredEvents.filter((ev) => matchesDay(ev, cellDateStr, cellDayId));

              return (
                <div
                  key={cellDateStr}
                  onClick={() => {
                    setAnchorDate(cellDate);
                    setViewMode('day');
                  }}
                  className={cn(
                    'h-28 rounded-2xl p-2 border transition-all cursor-pointer flex flex-col justify-between overflow-hidden group hover:shadow-soft hover:border-slate-400',
                    !inCurrentMonth && 'bg-slate-50/50 border-slate-100 opacity-60',
                    isTodayCell
                      ? 'bg-amber-50/40 border-amber-300 ring-2 ring-amber-200/60'
                      : inCurrentMonth
                      ? 'bg-white border-slate-200/80'
                      : ''
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={cn(
                        'w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold',
                        isTodayCell
                          ? 'bg-slate-900 text-white shadow-xs'
                          : inCurrentMonth
                          ? 'text-slate-700'
                          : 'text-slate-400'
                      )}
                    >
                      {format(cellDate, 'd')}
                    </span>
                    {dayEvents.length > 0 && (
                      <span className="text-[10px] font-bold text-slate-500 group-hover:text-slate-900">
                        {dayEvents.length} ca
                      </span>
                    )}
                  </div>

                  {/* Micro event pills */}
                  <div className="space-y-1 overflow-hidden my-1">
                    {dayEvents.slice(0, 2).map((ev) => {
                      const colors = getSubjectColor(ev.subject);
                      const conflict = conflictMap.get(ev.id);
                      return (
                        <div
                          key={ev.id}
                          className={cn(
                            'px-1.5 py-0.5 rounded-lg text-[10px] truncate font-medium flex items-center gap-1',
                            conflict ? 'bg-rose-100 text-rose-800 font-bold' : cn(colors.bg, colors.text)
                          )}
                          title={`${ev.title} (${ev.startTime} - ${ev.endTime})`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
                          <span className="truncate">{ev.title}</span>
                        </div>
                      );
                    })}
                    {dayEvents.length > 2 && (
                      <span className="text-[9px] font-bold text-slate-400 pl-1">
                        +{dayEvents.length - 2} ca nữa
                      </span>
                    )}
                  </div>

                  <div className="text-[9px] text-slate-400 text-right opacity-0 group-hover:opacity-100 transition-opacity">
                    Xem chi tiết →
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 4: ROOM GRID MATRIX (MA TRẬN PHÒNG HỌC & CÔNG SUẤT CHỐNG TRÙNG)      */}
      {/* ========================================================================= */}
      {viewMode === 'room_matrix' && (
        <div className="overflow-x-auto select-none p-6">
          <div className="min-w-[1100px]">
            {/* Header info */}
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-slate-600" />
                  <span>Ma Trận Điều Phối Phòng Học — {activeDayObj.full}</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Phát hiện trực quan các khung giờ trống và ngăn ngừa xếp trùng phòng học vật lý
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs flex-wrap">
                <span className="flex items-center gap-1.5 text-slate-600 font-medium">
                  <span className="w-3 h-3 rounded-md bg-emerald-100 border border-emerald-300" />
                  Phòng đang trống
                </span>
                <span className="flex items-center gap-1.5 text-slate-600 font-medium">
                  <span className="w-3 h-3 rounded-md bg-slate-900 text-white" />
                  Đang có lớp học
                </span>
                <span className="flex items-center gap-1.5 text-rose-700 font-bold">
                  <span className="w-3 h-3 rounded-md bg-rose-500" />
                  Quá tải sĩ số / Trùng phòng
                </span>
                <span className="flex items-center gap-1.5 text-amber-700 font-bold">
                  <span className="w-3 h-3 rounded-md bg-amber-400 border border-amber-500" />
                  Bảo trì thiết bị
                </span>
              </div>
            </div>

            {/* Matrix Table */}
            <div className="border border-slate-200 rounded-3xl overflow-hidden shadow-soft bg-white">
              {/* Table Header: Time Slots on Horizontal Axis */}
              <div className="grid grid-cols-[220px_repeat(7,1fr)] bg-slate-900 text-white text-xs font-bold border-b border-slate-800">
                <div className="p-3.5 border-r border-slate-800 flex items-center justify-between">
                  <span>Phòng Học ({availableClassrooms.length})</span>
                  <span className="text-[10px] text-slate-400 font-normal">Sức chứa</span>
                </div>
                {MATRIX_TIME_SLOTS.map((slot) => (
                  <div key={slot.id} className="p-3 text-center border-r border-slate-800 last:border-r-0">
                    <span className="block text-xs">{slot.label}</span>
                  </div>
                ))}
              </div>

              {/* Table Rows: Rooms on Vertical Axis */}
              <div className="divide-y divide-slate-100">
                {availableClassrooms.map((roomItem) => (
                  <div
                    key={roomItem.id}
                    className="grid grid-cols-[220px_repeat(7,1fr)] hover:bg-slate-50/40 transition-colors"
                  >
                    {/* Room Info Left Header */}
                    <div className="p-3.5 border-r border-slate-100 bg-[#FBF9F5] flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold text-xs text-slate-900 line-clamp-1">
                            {roomItem.name}
                          </span>
                          {roomItem.status === 'maintenance' && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1 shrink-0">
                              <Wrench className="w-2.5 h-2.5 text-amber-700" />
                              Bảo trì
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span
                            className={cn(
                              'text-[10px] font-bold px-2 py-0.5 rounded-full',
                              roomItem.type === 'physical'
                                ? 'bg-sky-100 text-sky-800'
                                : roomItem.type === 'online'
                                ? 'bg-purple-100 text-purple-800'
                                : 'bg-emerald-100 text-emerald-800'
                            )}
                          >
                            {roomItem.type === 'physical'
                              ? 'Trực tiếp'
                              : roomItem.type === 'online'
                              ? 'Trực tuyến'
                              : 'Lab STEM'}
                          </span>
                          <span className="text-[10px] text-slate-500 font-medium">
                            Tối đa <strong>{roomItem.capacity} HS</strong>
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between mt-2 pt-1 border-t border-slate-200/60">
                        <span className="text-[10px] text-slate-400 truncate max-w-[110px]">
                          {roomItem.location}
                        </span>
                        {canEditSchedule && (
                          <button
                            type="button"
                            onClick={() => handleToggleRoomStatus(roomItem.id)}
                            className={cn(
                              'text-[10px] font-semibold px-1.5 py-0.5 rounded transition-colors',
                              roomItem.status === 'maintenance'
                                ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200'
                                : 'text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200'
                            )}
                            title={
                              roomItem.status === 'maintenance'
                                ? 'Chuyển sang hoạt động bình thường'
                                : 'Tạm dừng hoạt động để bảo trì'
                            }
                          >
                            {roomItem.status === 'maintenance' ? 'Kích hoạt' : 'Bảo trì'}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 7 Time Slot Cells for this room */}
                    {MATRIX_TIME_SLOTS.map((slot) => {
                      const firstOnlineId = availableClassrooms.find((c) => c.type === 'online')?.id;
                      const occupiedEvent = filteredEvents.find((ev) => {
                        if (!matchesDay(ev, activeDayObj.dateStr, activeDayObj.id)) return false;
                        const evRoomLower = ev.room.trim().toLowerCase();
                        const exactMatch = evRoomLower === roomItem.name.trim().toLowerCase();
                        const hasExactInCatalog = availableClassrooms.some(
                          (c) => c.name.trim().toLowerCase() === evRoomLower
                        );
                        const fallbackOnline =
                          !hasExactInCatalog &&
                          roomItem.type === 'online' &&
                          roomItem.id === firstOnlineId &&
                          evRoomLower.includes('online');
                        if (!exactMatch && !fallbackOnline) return false;

                        const evStart = ev.startHour;
                        const evEnd = ev.startHour + ev.durationHours;
                        return Math.max(slot.startH, evStart) < Math.min(slot.endH, evEnd);
                      });

                      const conflict = occupiedEvent ? conflictMap.get(occupiedEvent.id) : undefined;
                      const enrolledCount = occupiedEvent
                        ? occupiedEvent.studentIds?.length || occupiedEvent.studentNames?.length || 0
                        : 0;
                      const isOverCapacity = enrolledCount > roomItem.capacity;

                      return (
                        <div
                          key={slot.id}
                          className="p-2 border-r border-slate-100 last:border-r-0 min-h-[96px] flex flex-col justify-between"
                        >
                          {roomItem.status === 'maintenance' ? (
                            <div className="h-full rounded-2xl border border-amber-200 bg-amber-50/70 p-2 flex flex-col items-center justify-center text-center relative overflow-hidden select-none">
                              <div
                                className="absolute inset-0 opacity-15 pointer-events-none"
                                style={{
                                  backgroundImage:
                                    'repeating-linear-gradient(45deg, #d97706, #d97706 6px, transparent 6px, transparent 12px)',
                                }}
                              />
                              <Wrench className="w-4 h-4 text-amber-600 mb-1 z-10" />
                              <span className="text-[11px] font-bold text-amber-900 z-10">Bảo trì</span>
                              <span className="text-[9px] text-amber-700 font-medium z-10">Tạm dừng xếp lịch</span>
                            </div>
                          ) : occupiedEvent ? (
                            <div
                              onClick={() => handleOpenEventModal(occupiedEvent)}
                              className={cn(
                                'h-full p-2 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between text-left shadow-soft hover:shadow-float',
                                conflict || isOverCapacity
                                  ? 'bg-rose-50 border-rose-300 ring-2 ring-rose-200'
                                  : 'bg-slate-900 text-white border-slate-800'
                              )}
                            >
                              <div>
                                <span className={cn(
                                  'font-bold text-[11px] line-clamp-1',
                                  conflict || isOverCapacity ? 'text-rose-950' : 'text-white'
                                )}>
                                  {occupiedEvent.title}
                                </span>
                                <span className={cn(
                                  'text-[10px] block mt-0.5 truncate',
                                  conflict || isOverCapacity ? 'text-rose-800' : 'text-slate-300'
                                )}>
                                  {occupiedEvent.tutorName}
                                </span>
                              </div>

                              <div className="pt-1.5 border-t border-current/10 flex items-center justify-between text-[10px]">
                                <span className={cn(
                                  'font-bold px-1.5 py-0.5 rounded-md',
                                  isOverCapacity
                                    ? 'bg-rose-600 text-white'
                                    : conflict
                                    ? 'bg-amber-500 text-white'
                                    : 'bg-white/20 text-white'
                                )}>
                                  {enrolledCount}/{roomItem.capacity} HS
                                </span>
                                {conflict ? (
                                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                ) : (
                                  <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="h-full rounded-2xl border border-dashed border-slate-200 hover:border-slate-400 bg-slate-50/40 hover:bg-slate-50 transition-all p-2 flex flex-col items-center justify-center text-center group">
                              <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60 mb-1">
                                Trống
                              </span>
                              {canEditSchedule && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenAddEvent({
                                      room: roomItem.name,
                                      dateStr: activeDayObj.dateStr,
                                      startTime: slot.label.split(' - ')[0],
                                    });
                                  }}
                                  className="text-[10px] font-bold text-slate-500 group-hover:text-slate-900 group-hover:underline flex items-center gap-0.5 transition-colors"
                                >
                                  <Plus className="w-2.5 h-2.5" />
                                  <span>Xếp lớp</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* INTERACTIVE EVENT DETAIL MODAL                                             */}
      {/* ========================================================================= */}
      {selectedEventModal && (() => {
        const safeModalMeetUrl = sanitizeExternalUrl(selectedEventModal.onlineMeetingUrl);
        const safeModalDocUrl = sanitizeExternalUrl(selectedEventModal.documentUrl);
        return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-float border border-slate-100 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <span className={cn('text-xs font-semibold px-2.5 py-1 rounded-full border', getSubjectColor(selectedEventModal.subject).pill)}>
                  {getSubjectColor(selectedEventModal.subject).name}
                </span>
                <h3 className="font-bold text-lg text-slate-900 mt-2">
                  {selectedEventModal.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEventModal(null)}
                className="text-slate-400 hover:text-slate-700 p-1 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            {conflictMap.has(selectedEventModal.id) && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="block font-bold">Cảnh báo xung đột lịch học:</strong>
                  <span>{conflictMap.get(selectedEventModal.id)?.message}</span>
                </div>
              </div>
            )}

            <div className="space-y-2.5 text-xs text-slate-600 bg-slate-50 p-4 rounded-2xl border border-slate-100">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-400" />
                <span>
                  Thời gian: <strong>{selectedEventModal.startTime} - {selectedEventModal.endTime}</strong>{' '}
                  ({VN_DAY_FULL[selectedEventModal.dayOfWeek] || 'Lịch tuần'}
                  {selectedEventModal.dateStr ? `, ${selectedEventModal.dateStr}` : ''})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-slate-400" />
                <span>Giảng viên phụ trách: <strong>{selectedEventModal.tutorName}</strong></span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-slate-400" />
                <span>Phòng học: <strong>{selectedEventModal.room}</strong></span>
              </div>
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-slate-400" />
                <span>
                  Sĩ số: <strong>{selectedEventModal.studentIds?.length || selectedEventModal.studentNames?.length || 0}</strong>
                  {selectedEventModal.roomCapacity && ` / tối đa ${selectedEventModal.roomCapacity} chỗ`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>
                  Trạng thái:{' '}
                  <strong className={selectedEventModal.status === 'pending' ? 'text-amber-700' : 'text-emerald-700'}>
                    {selectedEventModal.status === 'pending' ? 'Chờ xác nhận' : 'Đã xác nhận'}
                  </strong>
                </span>
              </div>
            </div>

            {selectedEventModal.studentNames.length > 0 && (
              <div>
                <span className="text-xs font-semibold text-slate-700 block mb-1.5">
                  Danh sách học sinh ({selectedEventModal.studentNames.length}):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {selectedEventModal.studentNames.map((name) => (
                    <span key={name} className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-medium">
                      {name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Google Meet Link Management */}
            <div className="p-3.5 bg-emerald-50/70 rounded-2xl border border-emerald-200/80 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                  <Video className="w-4 h-4 text-emerald-600" />
                  <span>Phòng Học Google Meet</span>
                </div>
                {canEditSchedule && (
                  <button
                    type="button"
                    onClick={() => setIsEditingMeet(!isEditingMeet)}
                    className="text-[11px] font-bold text-emerald-700 hover:text-emerald-900 underline"
                  >
                    {isEditingMeet ? 'Đóng' : 'Chỉnh sửa link'}
                  </button>
                )}
              </div>

              {isEditingMeet ? (
                <div className="space-y-2 pt-1">
                  <input
                    type="url"
                    value={editedMeetUrl}
                    onChange={(e) => setEditedMeetUrl(e.target.value)}
                    placeholder="https://meet.google.com/xxx-yyyy-zzz"
                    className="w-full bg-white border border-emerald-300 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSaveMeetUrl}
                      className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition-all shadow-xs"
                    >
                      Lưu link Google Meet
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const chars = 'abcdefghijklmnopqrstuvwxyz';
                        const seg = (len: number) => Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
                        setEditedMeetUrl(`https://meet.google.com/${seg(3)}-${seg(4)}-${seg(3)}`);
                      }}
                      className="text-[10px] font-medium text-emerald-700 hover:underline"
                    >
                      + Tạo link ngẫu nhiên
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 truncate font-mono text-[11px] max-w-[240px]">
                    {safeModalMeetUrl || 'Chưa thiết lập link Google Meet'}
                  </span>
                  {safeModalMeetUrl && (
                    <a
                      href={safeModalMeetUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="shrink-0 ml-2 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-[11px] flex items-center gap-1 shadow-xs"
                    >
                      <span>Vào Meet</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              )}
            </div>

            {canEditSchedule && (onEditEvent || onDeleteEvent) && (
              <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
                {onEditEvent && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedEventModal;
                      setSelectedEventModal(null);
                      onEditEvent(target);
                    }}
                    className="flex-1 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Chỉnh sửa ca học
                  </button>
                )}
                {onDeleteEvent && (
                  confirmCancelId === selectedEventModal.id ? (
                    <div className="flex-1 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeleteEvent(selectedEventModal.id);
                          setSelectedEventModal(null);
                        }}
                        className="flex-1 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                      >
                        Xác nhận hủy
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmCancelId(null)}
                        className="px-3 py-2 rounded-full bg-slate-100 text-slate-600 text-xs font-bold"
                      >
                        Giữ
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmCancelId(selectedEventModal.id)}
                      className="flex-1 py-2 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Hủy ca học
                    </button>
                  )
                )}
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              {safeModalMeetUrl && (
                <a
                  href={safeModalMeetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 py-2 rounded-full bg-slate-900 hover:bg-black text-white text-xs font-semibold text-center flex items-center justify-center gap-1.5 shadow-soft"
                >
                  <Video className="w-3.5 h-3.5" />
                  Vào phòng Online
                </a>
              )}
              {safeModalDocUrl && (
                <a
                  href={safeModalDocUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Tài liệu học
                </a>
              )}
            </div>
          </div>
        </div>
        );
      })()}
    </div>
  );
}

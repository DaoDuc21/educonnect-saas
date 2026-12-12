'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Sparkles,
  Flame,
  Award,
  Video,
  Clock,
  BookOpen,
  Calendar,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  FolderOpen,
  MessageSquare,
  Star,
  ExternalLink,
  Target,
  ArrowRight,
  TrendingUp,
  Smile,
  ShieldCheck
} from 'lucide-react';
import { Student, ScheduleEvent, HomeworkAssignment, HomeworkSubmission, CourseResource, Quiz, QuizSubmission } from '@/types';
import { cn, getSubjectColor, getVietnameseDayLabel, sanitizeExternalUrl } from '@/lib/utils';
import { useToast } from '../shared/ToastNotification';

interface StudentLearningHubProps {
  student: Student;
  events: ScheduleEvent[];
  homeworkList: HomeworkAssignment[];
  submissionsList: HomeworkSubmission[];
  resources: CourseResource[];
  quizzes?: Quiz[];
  quizSubmissions?: QuizSubmission[];
  onOpenQuiz?: (quiz: Quiz) => void;
  onNavigateTab: (tab: string, entityId?: string) => void;
  onOpenOnlineClass?: (event?: ScheduleEvent) => void;
}

const MOTIVATIONAL_QUOTES = [
  { text: 'Kỷ luật hôm nay là thành công rực rỡ ngày mai!', author: 'EduConnect Motivation' },
  { text: 'Mỗi bài toán khó giải xong là một bước vững chắc tới cánh cổng Đại học mơ ước.', author: 'Thầy Trần Huy Hoàng' },
  { text: 'Học tập không phải là lấp đầy một chiếc bình, mà là thắp lên một ngọn lửa.', author: 'William Butler Yeats' },
  { text: 'Hãy kiên trì từng ngày, điểm 9+ là phần thưởng cho những nỗ lực không ngừng nghỉ!', author: 'Cô Vũ Thu Hương' },
];

// Isolated component so its 1-second timer only re-renders this box, not the entire hub
const ExamCountdownCard: React.FC = () => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [targetExam, setTargetExam] = useState<'thpt' | 'dgnl_hn' | 'dgnl_hcm' | 'ielts'>('thpt');

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const examConfig = useMemo(() => {
    switch (targetExam) {
      case 'dgnl_hn':
        return {
          key: 'dgnl_hn',
          title: 'Kỳ Thi ĐGNL ĐHQG Hà Nội (HSA)',
          targetScore: '110+ / 150',
          date: new Date('2027-04-10T07:30:00'),
        };
      case 'dgnl_hcm':
        return {
          key: 'dgnl_hcm',
          title: 'Kỳ Thi ĐGNL ĐHQG TP.HCM (V-SAT)',
          targetScore: '1,050+ / 1,200',
          date: new Date('2027-03-28T07:30:00'),
        };
      case 'ielts':
        return {
          key: 'ielts',
          title: 'IELTS Academic 7.5+',
          targetScore: 'Band 7.5+ Overall',
          date: new Date('2026-12-15T08:00:00'),
        };
      case 'thpt':
      default:
        return {
          key: 'thpt',
          title: 'Kỳ Thi THPT Quốc Gia',
          targetScore: '9.0+ / 10',
          date: new Date('2027-06-25T07:30:00'),
        };
    }
  }, [targetExam]);

  const countdown = useMemo(() => {
    const diff = examConfig.date.getTime() - now.getTime();
    if (diff <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0 };
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);
    return { days, hours, minutes, seconds };
  }, [now, examConfig.date]);

  return (
    <div className="bg-white/10 backdrop-blur-md rounded-3xl p-5 border border-white/20 shadow-lg text-center shrink-0 min-w-[300px]">
      <div className="flex items-center justify-between gap-1 mb-2.5">
        <div className="flex items-center gap-1.5 text-amber-300 text-xs font-bold uppercase tracking-wider">
          <Target className="w-4 h-4" />
          <span>Đếm Ngược Mục Tiêu</span>
        </div>
        <span className="text-[10px] text-slate-300 font-semibold">{examConfig.title}</span>
      </div>

      <div className="grid grid-cols-2 gap-1 bg-slate-900/60 p-1 rounded-xl mb-3 border border-white/10">
        {[
          { id: 'thpt', label: 'THPT Quốc Gia' },
          { id: 'dgnl_hn', label: 'ĐGNL Hà Nội' },
          { id: 'dgnl_hcm', label: 'ĐGNL TP.HCM' },
          { id: 'ielts', label: 'IELTS 7.5+' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTargetExam(item.id as any)}
            className={cn(
              'py-1 text-[10px] font-bold rounded-lg transition-all',
              targetExam === item.id ? 'bg-amber-400 text-slate-950 shadow-sm font-black' : 'text-slate-300 hover:text-white'
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-4 gap-2 text-center my-3">
        <div className="bg-slate-900/70 p-2 rounded-xl border border-white/10">
          <span className="text-xl font-black text-white block">{countdown.days}</span>
          <span className="text-[9px] text-slate-400 font-bold uppercase">Ngày</span>
        </div>
        <div className="bg-slate-900/70 p-2 rounded-xl border border-white/10">
          <span className="text-xl font-black text-amber-300 block">{countdown.hours}</span>
          <span className="text-[9px] text-slate-400 font-bold uppercase">Giờ</span>
        </div>
        <div className="bg-slate-900/70 p-2 rounded-xl border border-white/10">
          <span className="text-xl font-black text-white block">{countdown.minutes}</span>
          <span className="text-[9px] text-slate-400 font-bold uppercase">Phút</span>
        </div>
        <div className="bg-slate-900/70 p-2 rounded-xl border border-white/10">
          <span className="text-xl font-black text-emerald-400 block">{countdown.seconds}</span>
          <span className="text-[9px] text-slate-400 font-bold uppercase">Giây</span>
        </div>
      </div>

      <p className="text-[11px] text-slate-300">
        Mục tiêu điểm số: <strong className="text-amber-300 font-black">{examConfig.targetScore}</strong>
      </p>
    </div>
  );
};

export const StudentLearningHub: React.FC<StudentLearningHubProps> = ({
  student,
  events,
  homeworkList,
  submissionsList,
  resources,
  quizzes = [],
  quizSubmissions = [],
  onOpenQuiz,
  onNavigateTab,
  onOpenOnlineClass,
}) => {
  const { showToast } = useToast();
  const [streakFrozen, setStreakFrozen] = useState<boolean>(false);

  const initialNow = useMemo(() => new Date(), []);

  // Time-based greeting
  const greeting = useMemo(() => {
    const hour = initialNow.getHours();
    if (hour < 12) return { text: 'Chào buổi sáng', icon: '☀️', mood: 'Chúc bạn một ngày học tập hứng khởi và tràn đầy năng lượng!' };
    if (hour < 18) return { text: 'Chào buổi chiều', icon: '🌤️', mood: 'Hãy giữ vững tinh thần tập trung và bứt phá mục tiêu hôm nay nhé!' };
    return { text: 'Chào buổi tối', icon: '🌙', mood: 'Tối nay cùng hoàn thành bài tập và ôn luyện kiến thức thật tốt nhé!' };
  }, [initialNow]);

  // Quote of the day
  const dailyQuote = useMemo(() => {
    const day = initialNow.getDate() % MOTIVATIONAL_QUOTES.length;
    return MOTIVATIONAL_QUOTES[day];
  }, [initialNow]);

  // Visual weekly streak definition dynamically calculated based on current day
  const weeklyStreakDays = useMemo(() => {
    const currentDayIdx = (initialNow.getDay() + 6) % 7; // 0 = Mon, 6 = Sun
    const baseDays = [
      { label: 'T2', name: 'Thứ Hai' },
      { label: 'T3', name: 'Thứ Ba' },
      { label: 'T4', name: 'Thứ Tư' },
      { label: 'T5', name: 'Thứ Năm' },
      { label: 'T6', name: 'Thứ Sáu' },
      { label: 'T7', name: 'Thứ Bảy' },
      { label: 'CN', name: 'Chủ Nhật' },
    ];
    return baseDays.map((d, idx) => ({
      ...d,
      status: idx < currentDayIdx ? 'completed' : idx === currentDayIdx ? 'today' : 'upcoming',
    }));
  }, [initialNow]);

  const handleToggleStreakFreeze = () => {
    setStreakFrozen(!streakFrozen);
    showToast(
      !streakFrozen
        ? 'Đã kích hoạt BẢO LƯU CHUỖI! Chuỗi học tập của bạn được bảo vệ 24h.'
        : 'Đã hủy bảo lưu chuỗi học tập.',
      'info'
    );
  };

  // Find next upcoming class
  const upcomingEvent = useMemo(() => {
    const active = events.filter((ev) => ev.status !== 'cancelled');
    return active.find((ev) => ev.status === 'confirmed') || active[0];
  }, [events]);

  // My submissions & pending homework scoped to authenticated student.id
  const mySubmissions = useMemo(() => {
    if (!student?.id) return [];
    return submissionsList.filter((s) => s.studentId === student.id);
  }, [submissionsList, student?.id]);

  const pendingHomework = useMemo(() => {
    return homeworkList.filter((hw) => {
      const sub = mySubmissions.find((s) => s.homeworkId === hw.id);
      return !sub || sub.status === 'not_submitted';
    });
  }, [homeworkList, mySubmissions]);

  const recentGraded = useMemo(() => {
    return mySubmissions
      .filter((s) => s.status === 'graded')
      .slice(0, 2);
  }, [mySubmissions]);

  const avgScoreText = useMemo(() => {
    const gradedScores = mySubmissions
      .filter((s) => s.status === 'graded' && typeof s.score === 'number')
      .map((s) => s.score as number);
    const quizScores = quizSubmissions
      .filter((q) => !student?.id || q.studentId === student.id)
      .map((q) => q.score);
    const all = [...gradedScores, ...quizScores];
    if (all.length === 0) return 'Chưa có';
    return `${(all.reduce((a, b) => a + b, 0) / all.length).toFixed(1)} / 10`;
  }, [mySubmissions, quizSubmissions, student?.id]);

  const recommendedQuiz = quizzes[0] || null;
  const safeUpcomingMeetUrl = sanitizeExternalUrl(upcomingEvent?.onlineMeetingUrl);

  // Badges collection
  const badges = [
    {
      id: 'b-1',
      title: 'Chiến Binh Chuyên Cần',
      desc: 'Học liên tục 7 ngày đúng giờ',
      icon: Flame,
      color: 'from-amber-400 to-orange-500',
      textColor: 'text-amber-700',
      bgColor: 'bg-amber-50',
      borderColor: 'border-amber-200',
      unlocked: true,
    },
    {
      id: 'b-2',
      title: 'Thợ Săn Điểm 10',
      desc: 'Đạt điểm tối đa bài trắc nghiệm Toán',
      icon: Star,
      color: 'from-yellow-400 to-amber-500',
      textColor: 'text-yellow-700',
      bgColor: 'bg-yellow-50',
      borderColor: 'border-yellow-200',
      unlocked: true,
    },
    {
      id: 'b-3',
      title: 'Thần Tốc Nộp Bài',
      desc: 'Nộp bài trước hạn chót 12 giờ',
      icon: Clock,
      color: 'from-indigo-400 to-purple-500',
      textColor: 'text-indigo-700',
      bgColor: 'bg-indigo-50',
      borderColor: 'border-indigo-200',
      unlocked: true,
    },
    {
      id: 'b-4',
      title: 'Mọt Sách Chăm Chỉ',
      desc: 'Xem 100% video bài giảng ghi hình',
      icon: BookOpen,
      color: 'from-emerald-400 to-teal-500',
      textColor: 'text-emerald-700',
      bgColor: 'bg-emerald-50',
      borderColor: 'border-emerald-200',
      unlocked: true,
    },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* SECTION 1: MODERN STUDENT OVERVIEW & STUDY STREAK */}
      <div className="bg-[#0F172A] text-white rounded-2xl p-6 sm:p-7 border border-slate-800">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
              <span>Góc học tập · {student.grade || 'Học viên'}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1.5 font-mono tabular text-[#FB923C] font-medium">
                <Flame className="w-3.5 h-3.5" strokeWidth={1.75} />
                Chuỗi 7 ngày liên tiếp
              </span>
            </div>

            <h1 className="text-2xl sm:text-[32px] font-bold tracking-[-0.02em] text-white leading-tight">
              {student.name}
            </h1>

            <p className="text-sm text-slate-300 leading-relaxed">
              {greeting.mood}
            </p>

            <div className="pt-1">
              <blockquote className="text-xs text-slate-300 border-l-2 border-[#DC2626] pl-3 py-0.5 max-w-xl leading-relaxed">
                &ldquo;{dailyQuote.text}&rdquo;
                <span className="block text-[11px] text-slate-500 mt-0.5">
                  — {dailyQuote.author}
                </span>
              </blockquote>
            </div>
          </div>

          <ExamCountdownCard />
        </div>

        {/* Weekly Study Consistency */}
        <div className="mt-6 pt-5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-semibold text-white">Tuần chuyên cần</span>
              <span className="text-xs font-mono tabular text-[#FB923C]">7 ngày</span>
              {streakFrozen && (
                <span className="text-xs text-slate-300 inline-flex items-center gap-1">
                  · <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.75} /> Đang bảo lưu
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Duy trì nhịp tự học mỗi ngày theo lịch đã đăng ký
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {weeklyStreakDays.map((d, idx) => {
              const isDone = d.status === 'completed';
              const isToday = d.status === 'today';
              return (
                <div key={idx} className="flex flex-col items-center gap-1">
                  <span className="text-[11px] font-mono text-slate-400">{d.label}</span>
                  <div
                    className={cn(
                      'w-8 h-8 rounded-lg flex items-center justify-center text-xs transition-colors border',
                      isDone
                        ? 'bg-slate-800 text-emerald-400 border-emerald-500/30'
                        : isToday
                        ? 'bg-[#DC2626] text-white border-[#DC2626]'
                        : 'bg-slate-800/60 text-slate-500 border-slate-700/70'
                    )}
                    title={`${d.name}: ${isDone ? 'Đã học' : isToday ? 'Hôm nay' : 'Sắp tới'}`}
                  >
                    {isDone ? (
                      <CheckCircle2 className="w-4 h-4" strokeWidth={2} />
                    ) : isToday ? (
                      <Flame className="w-4 h-4" strokeWidth={1.75} />
                    ) : (
                      <span>·</span>
                    )}
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={handleToggleStreakFreeze}
              className={cn(
                'ml-2 h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors border cursor-pointer',
                streakFrozen
                  ? 'bg-white text-[#0F172A] border-white'
                  : 'bg-slate-800 hover:bg-slate-700 text-white border-slate-700'
              )}
              title="Bảo lưu chuỗi ngày nếu có việc bận"
            >
              <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{streakFrozen ? 'Đang bảo lưu' : 'Bảo lưu chuỗi'}</span>
            </button>
          </div>
        </div>

        {/* Quick KPI Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-slate-800">
          <div className="bg-slate-800/70 p-3.5 rounded-xl border border-slate-700/70">
            <span className="text-xs text-slate-400 block">Buổi học tuần này</span>
            <span className="text-2xl font-bold font-mono tabular text-white mt-1 block">
              {events.filter((e) => e.status !== 'cancelled').length}
            </span>
            <span className="text-[11px] text-slate-400">Lịch học hiện hành</span>
          </div>

          <div className="bg-slate-800/70 p-3.5 rounded-xl border border-slate-700/70">
            <span className="text-xs text-slate-400 block">Bài tập hoàn thành</span>
            <span className="text-2xl font-bold font-mono tabular text-white mt-1 block">
              {mySubmissions.filter((s) => s.status !== 'not_submitted').length}/{homeworkList.length}
            </span>
            <span className="text-[11px] text-slate-400">
              {pendingHomework.length > 0 ? `Còn ${pendingHomework.length} bài cần nộp` : 'Đã nộp đầy đủ'}
            </span>
          </div>

          <div className="bg-slate-800/70 p-3.5 rounded-xl border border-slate-700/70">
            <span className="text-xs text-slate-400 block">Điểm trung bình</span>
            <span className="text-2xl font-bold font-mono tabular text-[#FB923C] mt-1 block">{avgScoreText}</span>
            <span className="text-[11px] text-slate-400">BTVN &amp; bài thi thử</span>
          </div>

          <div className="bg-slate-800/70 p-3.5 rounded-xl border border-slate-700/70">
            <span className="text-xs text-slate-400 block">Tài liệu học tập</span>
            <span className="text-2xl font-bold font-mono tabular text-white mt-1 block">{resources.length}</span>
            <span className="text-[11px] text-slate-400">Thư viện khóa học</span>
          </div>
        </div>
      </div>

      {/* SECTION 1.5: RECOMMENDED QUIZ & WEEKLY SCHEDULE */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-[#E2E8F0] shadow-soft flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="text-xs font-semibold text-[#DC2626]">
                Đề thi thử đề xuất hôm nay
              </span>
              <span className="text-xs font-mono tabular text-[#64748B]">
                {recommendedQuiz ? `${recommendedQuiz.totalQuestions} câu · ${recommendedQuiz.durationMinutes} phút` : 'Trắc nghiệm chuẩn Bloom'}
              </span>
            </div>

            <h3 className="text-lg font-bold text-[#0F172A]">
              {recommendedQuiz ? recommendedQuiz.title : 'Khảo sát năng lực định kỳ'}
            </h3>
            <p className="text-[13px] text-[#475569] mt-1.5 line-clamp-2 leading-relaxed">
              {recommendedQuiz
                ? recommendedQuiz.description
                : 'Tham gia làm đề thi trắc nghiệm tính giờ theo 4 cấp độ Bloom để hệ thống chấm điểm và phân tích lỗ hổng kiến thức.'}
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4 pt-4 border-t border-[#F1F5F9] text-xs">
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="text-[#64748B] block text-[11px]">Thời lượng</span>
                <span className="font-semibold font-mono tabular text-[#0F172A] mt-0.5 block">{recommendedQuiz?.durationMinutes || 45} phút</span>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="text-[#64748B] block text-[11px]">Số câu hỏi</span>
                <span className="font-semibold font-mono tabular text-[#0F172A] mt-0.5 block">{recommendedQuiz?.totalQuestions || 0} câu</span>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="text-[#64748B] block text-[11px]">Điểm đạt</span>
                <span className="font-semibold font-mono tabular text-[#DC2626] mt-0.5 block">{recommendedQuiz?.passingScore || 5.0}/10</span>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="text-[#64748B] block text-[11px]">Đã nộp bài</span>
                <span className="font-semibold font-mono tabular text-[#0F172A] mt-0.5 block">
                  {quizSubmissions.length} lượt
                </span>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[#64748B]">
              Chấm điểm tự động trên máy chủ và phân tích theo từng mức độ
            </span>
            <button
              type="button"
              onClick={() => {
                if (recommendedQuiz && onOpenQuiz) {
                  onOpenQuiz(recommendedQuiz);
                } else {
                  onNavigateTab('homework');
                }
              }}
              className="h-9 px-4 rounded-xl btn-accent text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <span>Bắt đầu làm bài</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* Weekly Schedule Quick Preview Widget */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-soft flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-indigo-600" />
                <h3 className="font-bold text-slate-900 text-sm">Thời Khóa Biểu Tuần Nhanh</h3>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                {events.length} ca học
              </span>
            </div>

            <div className="space-y-2 mt-3 max-h-[190px] overflow-y-auto pr-1">
              {events.filter((e) => e.status !== 'cancelled').slice(0, 3).map((ev) => {
                const colors = getSubjectColor(ev.subject);
                return (
                  <div
                    key={ev.id}
                    className={cn('p-2.5 rounded-xl border text-xs flex items-center justify-between', colors.bg, colors.border)}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-[10px] px-1.5 py-0.5 rounded bg-white text-slate-800 border">
                          {getVietnameseDayLabel(ev.dayOfWeek)}
                        </span>
                        <span className="font-bold text-slate-900 truncate block text-[11px]">{ev.title}</span>
                      </div>
                      <span className="text-[10px] text-slate-500 block mt-0.5">
                        {ev.startTime} - {ev.endTime} • {ev.room}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('student-schedule')}
            className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
          >
            <span>Xem chi tiết thời khóa biểu</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* SECTION 2: NEXT LIVE CLASS & URGENT HOMEWORK */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {upcomingEvent && (
          <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-[#E2E8F0] shadow-soft flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#F1F5F9]">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
                  <span className="text-xs font-semibold text-[#0F172A]">
                    Ca học trực tuyến sắp diễn ra
                  </span>
                </div>
                <span className="text-xs font-mono tabular text-[#475569]">
                  {getVietnameseDayLabel(upcomingEvent.dayOfWeek)} · {upcomingEvent.startTime} – {upcomingEvent.endTime}
                </span>
              </div>

              <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <h3 className="text-lg font-bold text-[#0F172A] leading-snug">
                    {upcomingEvent.title}
                  </h3>
                  <div className="flex items-center gap-2.5 text-xs text-[#64748B]">
                    <span className="font-semibold text-[#334155] flex items-center gap-1.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={upcomingEvent.tutorAvatar}
                        alt={upcomingEvent.tutorName}
                        className="w-5 h-5 rounded-full object-cover"
                      />
                      {upcomingEvent.tutorName}
                    </span>
                    <span>·</span>
                    <span>{upcomingEvent.room}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenOnlineClass) onOpenOnlineClass(upcomingEvent);
                      else onNavigateTab('online-room');
                    }}
                    className="h-10 px-4 rounded-xl btn-accent text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Video className="w-4 h-4" strokeWidth={1.75} />
                    <span>Mở lớp học ảo</span>
                  </button>

                  {safeUpcomingMeetUrl && (
                    <a
                      href={safeUpcomingMeetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-10 px-4 rounded-xl btn-secondary text-xs font-semibold inline-flex items-center gap-1.5"
                      title="Mở Google Meet liên kết với lớp học này"
                    >
                      <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Google Meet</span>
                    </a>
                  )}
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#475569] leading-relaxed">
              <strong className="font-semibold text-[#0F172A]">Chuẩn bị trước giờ học:</strong> Tài liệu chuyên đề, máy tính bỏ túi và kiểm tra micro trước khi vào phòng.
            </div>
          </div>
        )}

        {/* Quick To-Do & Deadlines */}
        <div className="bg-white rounded-2xl p-6 border border-[#E2E8F0] shadow-soft flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9]">
              <h3 className="font-bold text-[#0F172A] text-sm">Bài tập cần nộp</h3>
              <span className="text-xs font-mono tabular font-semibold text-[#DC2626]">
                {pendingHomework.length} bài
              </span>
            </div>

            <div className="divide-y divide-[#F1F5F9] mt-2 space-y-2">
              {pendingHomework.length === 0 ? (
                <div className="py-8 text-center text-[#64748B] space-y-1">
                  <CheckCircle2 className="w-6 h-6 text-[#16A34A] mx-auto" strokeWidth={1.75} />
                  <p className="text-xs font-semibold text-[#0F172A]">Đã hoàn thành toàn bộ bài tập</p>
                  <p className="text-xs text-[#64748B]">Không còn bài tập tồn đọng hôm nay</p>
                </div>
              ) : (
                pendingHomework.slice(0, 2).map((hw) => (
                  <div key={hw.id} className="pt-2.5 first:pt-0 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <h4 className="font-semibold text-[#0F172A] truncate">{hw.title}</h4>
                      <span className="text-[11px] font-mono tabular font-medium text-[#DC2626] shrink-0">
                        {hw.dueDate}
                      </span>
                    </div>
                    <p className="text-xs text-[#64748B] truncate">{hw.sessionTitle}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('homework')}
            className="w-full h-9 rounded-xl btn-secondary text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>Mở danh sách bài tập</span>
            <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* SECTION 3: RECENT GRADED RESULTS & BADGES */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl p-6 border border-[#E2E8F0] shadow-soft space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9]">
            <h3 className="font-bold text-[#0F172A] text-sm">Điểm số &amp; nhận xét của giảng viên</h3>
            <button
              type="button"
              onClick={() => onNavigateTab('homework')}
              className="text-xs font-semibold text-[#DC2626] hover:text-[#B91C1C] inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <span>Xem tất cả</span>
              <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>

          <div className="space-y-3">
            {recentGraded.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#64748B]">
                Chưa có bài tập nào được chấm gần đây.
              </div>
            ) : (
              recentGraded.map((sub) => {
                const hw = homeworkList.find((h) => h.id === sub.homeworkId);
                return (
                  <div key={sub.id} className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-semibold text-xs text-[#0F172A]">{hw?.title || 'Bài tập rèn luyện'}</h4>
                      <span className="text-xs font-mono tabular font-bold text-[#DC2626] bg-[#FFF1F2] px-2 py-0.5 rounded">
                        {sub.score ?? 0} / 10
                      </span>
                    </div>

                    <p className="text-xs text-[#475569] leading-relaxed">
                      &ldquo;{sub.tutorFeedback || 'Bài làm mạch lạc, trình bày rõ ràng theo từng bước.'}&rdquo;
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-[#E2E8F0] shadow-soft space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9]">
            <h3 className="font-bold text-[#0F172A] text-sm">Mốc thành tích học tập</h3>
            <span className="text-xs font-mono tabular text-[#64748B]">
              4 mốc đã đạt
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {badges.map((b) => {
              const Icon = b.icon;
              return (
                <div
                  key={b.id}
                  className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-start gap-3"
                >
                  <div className="w-8 h-8 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-center text-[#DC2626] shrink-0">
                    <Icon className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-semibold text-[#0F172A] leading-snug">{b.title}</h4>
                    <p className="text-[11px] text-[#64748B] mt-0.5 leading-snug">{b.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* SECTION 4: QUICK SHORTCUTS */}
      <div className="bg-white rounded-2xl p-6 border border-[#E2E8F0] shadow-soft space-y-4">
        <h3 className="font-bold text-[#0F172A] text-sm">Lối tắt học tập</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { tab: 'student-schedule', icon: Calendar, title: 'Thời khóa biểu', desc: 'Lịch học 7 ngày trong tuần' },
            { tab: 'learning-resources', icon: FolderOpen, title: 'Kho tài liệu & video', desc: 'Đề thi PDF và bài giảng ghi hình' },
            { tab: 'messages', icon: MessageSquare, title: 'Hỏi bài giảng viên', desc: 'Hộp thư trao đổi trực tiếp' },
            { tab: 'courses', icon: BookOpen, title: 'Đăng ký khóa mới', desc: 'Chọn lớp theo mục tiêu' },
          ].map((s) => {
            const Icon = s.icon;
            return (
              <button
                key={s.tab}
                type="button"
                onClick={() => onNavigateTab(s.tab)}
                className="p-4 rounded-xl bg-[#F8FAFC] hover:bg-white border border-[#E2E8F0] hover:border-[#DC2626]/40 hover:shadow-card-hover text-left transition-all cursor-pointer"
              >
                <div className="w-8 h-8 rounded-lg bg-white border border-[#E2E8F0] text-[#DC2626] flex items-center justify-center mb-2.5">
                  <Icon className="w-4 h-4" strokeWidth={1.75} />
                </div>
                <h4 className="font-semibold text-xs text-[#0F172A]">{s.title}</h4>
                <p className="text-[11px] text-[#64748B] mt-0.5">{s.desc}</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

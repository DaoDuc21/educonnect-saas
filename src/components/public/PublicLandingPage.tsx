'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  Check,
  X,
  Search,
  ArrowUpDown,
  Clock,
  CalendarDays,
  Star,
  GraduationCap,
  FileCheck2,
  Video,
  Users,
  ShieldCheck,
  Target,
  PhoneCall,
} from 'lucide-react';
import { PublicNavbar } from './PublicNavbar';
import { PublicFooter } from './PublicFooter';
import { formatVND, removeVietnameseTones } from '@/lib/utils';
import { mockTutors, mockCoursesCatalog } from '@/data/mockData';
import { Course, Tutor, AdmissionsLead, CourseRegistration } from '@/types';
import { useToast } from '@/components/shared/ToastNotification';
import { CourseEnrollmentModal } from '@/components/student/CourseEnrollmentModal';
import { TuitionCalculator, TuitionPlanSelection } from './TuitionCalculator';
import { AmbientMeshBackground } from '@/components/shared/AmbientMeshBackground';

interface PublicLandingPageProps {
  onOpenLogin: () => void;
  onRegisterLead?: (leadData: Omit<AdmissionsLead, 'id' | 'createdAt' | 'status' | 'requestedAt' | 'provisionedAt'>) => void;
  courses?: Course[];
  tutors?: Tutor[];
  onCompleteEnrollment?: (registration: CourseRegistration) => void;
}

const DRAFT_STORAGE_KEY = 'educonnect_admissions_draft';
const VIETNAMESE_PHONE_REGEX = /^(0[35789])[0-9]{8}$/;

const STANDARD_GRADE_OPTIONS = [
  'Lớp 1',
  'Lớp 2',
  'Lớp 3',
  'Lớp 4',
  'Lớp 5',
  'Lớp 5 (Chuyển cấp)',
  'Lớp 6',
  'Lớp 7',
  'Lớp 8',
  'Lớp 9 (Thi vào 10)',
  'Lớp 9 (Luyện thi vào 10)',
  'Lớp 10',
  'Lớp 11',
  'Lớp 12 (Luyện thi ĐH)',
  'Lớp 12 & Ôn Thi ĐH',
  'Đại học / Người đi làm',
];

const STANDARD_COURSE_OPTIONS = [
  'IELTS Academic Master 7.0+ Toàn Diện (4 Kỹ Năng)',
  'Toán Học Tuyển Sinh 10 Chuyên (KHTN, Sư Phạm, Ams)',
  'Toán 12 - Chinh Phục Điểm 9+ THPT Quốc Gia & ĐGNL',
  'Vật Lý 11 - 12 Cốt Lõi & Luyện Đề Đánh Giá Năng Lực',
  'Ngữ Văn 9 - Bí Quyết Viết Nghị Luận Điểm 9 Vào 10',
  'Toán Tiểu Học (Lớp 1 - 5) - Phát Triển Tư Duy Nền Tảng',
  'Tiếng Anh Tiểu Học (Lớp 1 - 5) - Chuẩn Cambridge',
  'Gia Sư Kèm Riêng 1:1 Cá Nhân Hóa (Toán - Lý - Anh)',
];

const HERO_SCHEDULE_PREVIEW = [
  { time: '18:00 – 19:30', title: 'Toán 12 · Chuyên đề Tích phân & Ứng dụng', tutor: 'Thầy Trần Huy Hoàng', mode: 'Micro 5 HS', active: true },
  { time: '19:45 – 21:15', title: 'IELTS Writing Task 2 · Chấm chữa trực tiếp', tutor: 'Cô Nguyễn Thùy Linh', mode: 'Solo 1:1', active: false },
  { time: 'Thứ 7 · 08:30', title: 'Thi thử định kỳ & gửi báo cáo phụ huynh', tutor: 'Phòng Học vụ', mode: 'Định kỳ', active: false },
];

export function PublicLandingPage({
  onOpenLogin,
  onRegisterLead,
  courses = mockCoursesCatalog,
  tutors = mockTutors,
  onCompleteEnrollment,
}: PublicLandingPageProps) {
  const { showToast } = useToast();

  // Category filter state for courses
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'ielts' | 'math' | 'science' | 'literature' | 'tutoring'>('all');
  const [gradeLevelFilter, setGradeLevelFilter] = useState<'all' | 'primary' | 'secondary' | 'high' | 'exam'>('all');
  const [courseSearch, setCourseSearch] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'rating'>('featured');

  // Selected course for detail modal
  const [selectedCourseForModal, setSelectedCourseForModal] = useState<Course | null>(null);

  // Selected course for 4-step enrollment modal
  const [selectedCourseForEnroll, setSelectedCourseForEnroll] = useState<Course | null>(null);
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState(false);

  // Lead Form States (Bottom Consultation Section)
  const [leadStudentName, setLeadStudentName] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadGrade, setLeadGrade] = useState('Lớp 10');
  const [leadCourse, setLeadCourse] = useState('IELTS Academic Master 7.0+ Toàn Diện (4 Kỹ Năng)');
  const [leadNotes, setLeadNotes] = useState('');
  const [isSubmittedSuccess, setIsSubmittedSuccess] = useState(false);
  const [registrationCode, setRegistrationCode] = useState('');

  // Draft persistence to localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.studentName) setLeadStudentName(parsed.studentName);
        if (parsed.phone) setLeadPhone(parsed.phone);
        if (parsed.email) setLeadEmail(parsed.email);
        if (parsed.grade) setLeadGrade(parsed.grade);
        if (parsed.course) setLeadCourse(parsed.course);
        if (parsed.notes) setLeadNotes(parsed.notes);
      }
    } catch {}
  }, []);

  useEffect(() => {
    try {
      if (leadStudentName || leadPhone || leadEmail || leadNotes) {
        localStorage.setItem(
          DRAFT_STORAGE_KEY,
          JSON.stringify({
            studentName: leadStudentName,
            phone: leadPhone,
            email: leadEmail,
            grade: leadGrade,
            course: leadCourse,
            notes: leadNotes,
          })
        );
      }
    } catch {}
  }, [leadStudentName, leadPhone, leadEmail, leadGrade, leadCourse, leadNotes]);

  const handleLeadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadStudentName.trim() || !leadPhone.trim()) {
      showToast('Vui lòng nhập họ tên và số điện thoại liên hệ.', 'warning');
      return;
    }

    const cleanPhone = leadPhone.replace(/[\s.-]/g, '');
    if (!VIETNAMESE_PHONE_REGEX.test(cleanPhone)) {
      showToast('Số điện thoại chưa hợp lệ. Vui lòng nhập số di động Việt Nam 10 chữ số.', 'warning');
      return;
    }

    if (leadEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(leadEmail.trim())) {
      showToast('Địa chỉ email chưa đúng định dạng.', 'warning');
      return;
    }

    const genCode = `TS-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    setRegistrationCode(genCode);

    if (onRegisterLead) {
      onRegisterLead({
        studentName: leadStudentName.trim(),
        grade: leadGrade,
        parentName: 'Phụ huynh ' + leadStudentName.trim(),
        parentPhone: cleanPhone,
        studentEmail:
          leadEmail.trim() ||
          `${removeVietnameseTones(leadStudentName).toLowerCase().replace(/[^a-z0-9]/g, '')}@gmail.com`,
        desiredCourse: leadCourse,
        consultantId: 'adm-marketing',
        consultantName: 'Đỗ Minh Đức (Tuyển Sinh Online)',
        notes: `${leadNotes ? leadNotes + ' | ' : ''}Mã tư vấn: ${genCode}`,
      });
    }

    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {}

    setIsSubmittedSuccess(true);
    showToast(`Đã tiếp nhận hồ sơ ${genCode}. Phòng tuyển sinh sẽ liên hệ xếp lịch kiểm tra.`, 'success');
  };

  const handleSelectTuitionPlan = (plan: TuitionPlanSelection) => {
    setLeadCourse(`${plan.subject} - ${plan.grade} (${plan.format})`);
    setLeadGrade(plan.grade);
    setLeadNotes(`Tra cứu học phí: ${formatVND(plan.finalPrice)} / ${plan.cycle} (${plan.totalSessions} buổi)`);
    showToast(`Đã áp dụng gói ${formatVND(plan.finalPrice)} cho môn ${plan.subject}.`, 'info');
  };

  const handleQuickSelectTrack = (
    category: 'all' | 'ielts' | 'math' | 'science' | 'literature' | 'tutoring',
    gradeLevel: 'all' | 'primary' | 'secondary' | 'high' | 'exam'
  ) => {
    setSelectedCategory(category);
    setGradeLevelFilter(gradeLevel);
    setCourseSearch('');
    const el = document.getElementById('courses');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const courseList = courses && courses.length > 0 ? courses : mockCoursesCatalog;

  const filteredCourses = useMemo(() => {
    let result = courseList.filter((course) => {
      if (selectedCategory === 'ielts' && course.subject !== 'english') return false;
      if (selectedCategory === 'math' && course.subject !== 'math') return false;
      if (selectedCategory === 'science' && course.subject !== 'science') return false;
      if (selectedCategory === 'literature' && course.subject !== 'literature') return false;
      if (selectedCategory === 'tutoring' && course.subject !== 'other') return false;

      if (gradeLevelFilter !== 'all') {
        const gl = (course.gradeLevel || '').toLowerCase();
        if (gradeLevelFilter === 'primary' && !gl.includes('tiểu học') && !/\b[1-5]\b/.test(gl)) return false;
        if (gradeLevelFilter === 'secondary' && !gl.includes('thcs') && !/\b[6-9]\b/.test(gl)) return false;
        if (gradeLevelFilter === 'high' && !gl.includes('thpt') && !/\b(10|11|12)\b/.test(gl)) return false;
        if (gradeLevelFilter === 'exam' && !gl.includes('luyện thi') && !gl.includes('đgnl') && !gl.includes('ielts') && !gl.includes('đại học')) return false;
      }

      if (courseSearch.trim()) {
        const q = courseSearch.toLowerCase().trim();
        const matchTitle = course.title.toLowerCase().includes(q);
        const matchDesc = (course.description || course.courseOverview || '').toLowerCase().includes(q);
        const matchTutor = (course.tutorName || '').toLowerCase().includes(q);
        const matchCode = (course.code || '').toLowerCase().includes(q);
        if (!matchTitle && !matchDesc && !matchTutor && !matchCode) return false;
      }

      return true;
    });

    if (sortBy === 'price_asc') {
      result = [...result].sort((a, b) => (a.price ?? (a as any).tuitionFee ?? 0) - (b.price ?? (b as any).tuitionFee ?? 0));
    } else if (sortBy === 'price_desc') {
      result = [...result].sort((a, b) => (b.price ?? (b as any).tuitionFee ?? 0) - (a.price ?? (a as any).tuitionFee ?? 0));
    } else if (sortBy === 'rating') {
      result = [...result].sort((a, b) => (b.rating || 5) - (a.rating || 5));
    }

    return result;
  }, [courseList, selectedCategory, gradeLevelFilter, courseSearch, sortBy]);

  return (
    <div className="min-h-screen landing-seamless-canvas text-[#0F172A] flex flex-col relative selection:bg-[#DC2626] selection:text-white">
      <AmbientMeshBackground variant="page" />
      <PublicNavbar onOpenLogin={onOpenLogin} />

      {/* ============================================================ */}
      {/* 1. WIDESCREEN MODERN HERO + QUICK COURSE TRACK CARDS         */}
      {/* ============================================================ */}
      <section className="relative z-10">
        <AmbientMeshBackground variant="hero" />
        {/* Crisp Architectural Studio Background Illustration */}
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none select-none z-0 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/hero-academy-modern.jpg"
            alt="Không gian bàn học hiện đại với sổ ghi chép, máy tính bảng và bút đỏ cam dưới ánh sáng tự nhiên"
            fetchPriority="high"
            className="w-full h-full object-cover object-right opacity-95 hero-image-seamless-mask"
          />
        </div>

        <div className="max-w-7xl mx-auto px-6 pt-14 pb-12 md:pt-20 md:pb-16 relative z-10 animate-fade-in-soft">
          {/* Top Hero Content */}
          <div className="max-w-2xl space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFF1F2] border border-[#FECDD3] text-xs font-semibold text-[#DC2626]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626]" />
              <span>Hệ thống đào tạo cá nhân hóa &amp; luyện thi chuẩn đầu ra</span>
            </div>

            <h1 className="text-[36px] sm:text-[48px] lg:text-[56px] font-bold text-[#0F172A] tracking-[-0.03em] leading-[1.08]">
              Lộ trình học{' '}
              <span className="text-[#DC2626]">cá nhân hóa</span>{' '}
              chinh phục mọi kỳ thi mục tiêu
            </h1>

            <p className="text-base sm:text-[18px] text-[#475569] leading-relaxed max-w-xl">
              Kết hợp mô hình lớp học linh hoạt Solo 1:1 và Micro 4–6 học sinh cùng hệ thống chấm chữa Rubric 24 giờ, giúp học viên tối ưu thời gian ôn thi IELTS, vào lớp 10 chuyên và THPT Quốc gia.
            </p>

            {/* Primary & Secondary Actions */}
            <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <a
                href="#register"
                className="h-12 px-6 rounded-xl btn-accent text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <span>Đăng ký kiểm tra trình độ miễn phí</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </a>

              <a
                href="#tuition-calculator"
                className="h-12 px-6 rounded-xl btn-secondary text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <span>Dự toán học phí 2026</span>
              </a>
            </div>

            {/* Quiet Credibility Strip */}
            <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-[#475569]">
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-4 h-4 text-[#DC2626]" strokeWidth={2} />
                <span>Sĩ số Solo 1:1 &amp; Micro 4–6</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-4 h-4 text-[#DC2626]" strokeWidth={2} />
                <span>Chấm bài chi tiết trong 24 giờ</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-4 h-4 text-[#DC2626]" strokeWidth={2} />
                <span>Báo cáo phụ huynh từng buổi</span>
              </span>
            </div>
          </div>

          {/* Bottom Hero Strip: 4 Quick Course Track Cards (ZIM-inspired) */}
          <div className="mt-12 lg:mt-16">
            <div className="flex items-center justify-between mb-3.5">
              <p className="text-xs font-semibold text-[#64748B]">
                Chọn nhanh chương trình theo mục tiêu học tập
              </p>
              <a
                href="#courses"
                className="text-xs font-semibold text-[#DC2626] hover:text-[#B91C1C] inline-flex items-center gap-1 transition-colors"
              >
                <span>Xem toàn bộ {courseList.length} khóa học</span>
                <ChevronRight className="w-3.5 h-3.5" strokeWidth={2} />
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  tag: 'Chứng chỉ quốc tế',
                  title: 'Luyện thi IELTS 4 kỹ năng',
                  meta: 'Mục tiêu 6.5 – 7.5+ · Sửa Writing 1:1',
                  cat: 'ielts' as const,
                  grade: 'all' as const,
                  icon: Target,
                },
                {
                  tag: 'Tuyển sinh lớp 10',
                  title: 'Toán & Văn vào 10 Chuyên',
                  meta: 'Ôn thi KHTN, Sư Phạm, Ams, CNN',
                  cat: 'math' as const,
                  grade: 'secondary' as const,
                  icon: BookOpen,
                },
                {
                  tag: 'Xét tuyển Đại học',
                  title: 'THPT Quốc gia & ĐGNL',
                  meta: 'Toán · Vật lý · Luyện đề chuẩn cấu trúc',
                  cat: 'all' as const,
                  grade: 'exam' as const,
                  icon: GraduationCap,
                },
                {
                  tag: 'Mô hình Solo',
                  title: 'Gia sư kèm riêng 1:1',
                  meta: 'Lịch học linh hoạt · Giáo trình riêng',
                  cat: 'tutoring' as const,
                  grade: 'all' as const,
                  icon: Users,
                },
              ].map((track) => {
                const Icon = track.icon;
                return (
                  <button
                    key={track.title}
                    type="button"
                    onClick={() => handleQuickSelectTrack(track.cat, track.grade)}
                    className="group text-left bg-white/95 backdrop-blur-sm rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] hover:border-[#DC2626]/45 shadow-soft hover:shadow-card-hover transition-all flex flex-col justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="w-9 h-9 rounded-xl bg-[#FFF1F2] text-[#DC2626] flex items-center justify-center shrink-0 group-hover:bg-[#DC2626] group-hover:text-white transition-colors">
                        <Icon className="w-4 h-4" strokeWidth={1.75} />
                      </div>
                      <span className="text-[11px] font-medium text-[#64748B] bg-[#F1F5F9] px-2 py-0.5 rounded-md">
                        {track.tag}
                      </span>
                    </div>

                    <div>
                      <h2 className="text-[15px] font-bold text-[#0F172A] group-hover:text-[#DC2626] transition-colors flex items-center justify-between gap-2">
                        <span>{track.title}</span>
                        <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#DC2626] group-hover:translate-x-0.5 transition-all shrink-0" strokeWidth={1.75} />
                      </h2>
                      <p className="text-xs text-[#64748B] mt-1 leading-snug">{track.meta}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 2. BENTO GRID: PERSONALIZED LEARNING ECOSYSTEM (ZIM-STYLE)   */}
      {/* ============================================================ */}
      <section id="ecosystem" className="py-20 relative z-10">
        <div className="max-w-7xl mx-auto px-6 w-full space-y-10 relative z-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <span className="text-xs font-semibold text-[#DC2626]">Hệ sinh thái học tập EduConnect</span>
            <h2 className="text-2xl sm:text-[34px] font-bold text-[#0F172A] tracking-[-0.02em] leading-[1.15]">
              Học tập cá nhân hóa và điều phối đồng bộ trên một nền tảng
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed">
              Mỗi học sinh được đánh giá năng lực đầu vào, xếp lớp theo đúng nhịp tiếp thu và theo dõi kết quả minh bạch qua cổng học tập trực tuyến.
            </p>
          </div>
          <a
            href="#register"
            className="text-[13px] font-semibold text-[#DC2626] hover:text-[#B91C1C] inline-flex items-center gap-1 shrink-0"
          >
            <span>Nhận tư vấn lộ trình miễn phí</span>
            <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
          </a>
        </div>

        {/* Asymmetric 12-Col Bento Box Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Card 1 (7 Cols): Live Schedule Coordination Preview */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-soft flex flex-col justify-between gap-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#DC2626]">
                  <CalendarDays className="w-4 h-4" strokeWidth={1.75} />
                  <span>Điều phối lịch học không trùng ca</span>
                </span>
                <h3 className="text-lg font-bold text-[#0F172A]">
                  Thời khóa biểu đồng bộ giữa học sinh, giảng viên và phòng học
                </h3>
                <p className="text-[13px] text-[#475569]">
                  Tự động kiểm tra xung đột lịch dạy, gửi thông báo nhắc lịch và link phòng Google Meet ngay trên cổng học viên.
                </p>
              </div>
            </div>

            <div className="bg-[#F8FAFC] rounded-xl border border-[#E2E8F0] overflow-hidden">
              <div className="px-4 py-2.5 border-b border-[#E2E8F0] flex items-center justify-between text-xs">
                <span className="font-semibold text-[#0F172A]">Lịch học trong tuần</span>
                <span className="font-mono tabular text-[11px] text-[#64748B]">3 ca tiêu biểu</span>
              </div>
              <div className="divide-y divide-[#E2E8F0]">
                {HERO_SCHEDULE_PREVIEW.map((slot) => (
                  <div
                    key={slot.title}
                    className="px-4 py-3 flex items-center justify-between gap-4 text-xs bg-white/70"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className={`w-1 self-stretch rounded-full shrink-0 ${
                          slot.active ? 'bg-[#DC2626]' : 'bg-[#CBD5E1]'
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0F172A] truncate">{slot.title}</p>
                        <p className="text-[11px] text-[#64748B] mt-0.5 truncate">{slot.tutor}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-mono tabular text-[11px] font-medium text-[#0F172A] block">
                        {slot.time}
                      </span>
                      <span className="text-[11px] text-[#64748B]">{slot.mode}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Card 2 (5 Cols): Dark Contrast Class Size Models (Solo / Micro / Standard) */}
          <div className="lg:col-span-5 bg-[#0F172A] text-white rounded-2xl border border-slate-800 p-6 flex flex-col justify-between gap-5">
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-[#FB923C]">Mô hình sĩ số linh hoạt</span>
              <h3 className="text-lg font-bold text-white">
                Tối ưu tương tác theo đúng mục tiêu điểm số
              </h3>
              <p className="text-[13px] text-slate-400 leading-relaxed">
                Lựa chọn quy mô lớp phù hợp với khả năng tự học và ngân sách của gia đình.
              </p>
            </div>

            <div className="space-y-2.5">
              {[
                { code: 'Solo', size: '1 : 1', desc: 'Kèm riêng toàn thời gian, giáo trình thiết kế theo điểm yếu' },
                { code: 'Micro', size: '4 – 6 HS', desc: 'Tương tác nhóm nhỏ, sửa bài trực tiếp từng học viên' },
                { code: 'Standard', size: '10 – 15 HS', desc: 'Lớp chuyên đề luyện đề trọng điểm, tối ưu chi phí' },
              ].map((m) => (
                <div
                  key={m.code}
                  className="p-3.5 rounded-xl bg-slate-800/70 border border-slate-700/80 flex items-start justify-between gap-3"
                >
                  <div>
                    <span className="text-[13px] font-bold text-white block">{m.code}</span>
                    <span className="text-xs text-slate-400 block mt-0.5">{m.desc}</span>
                  </div>
                  <span className="font-mono tabular text-xs font-semibold text-[#FB923C] bg-orange-500/10 border border-orange-500/20 px-2.5 py-1 rounded-md shrink-0">
                    {m.size}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Card 3 (5 Cols): Rubric Grading & 24h Feedback */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-soft flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EA580C]">
                <FileCheck2 className="w-4 h-4" strokeWidth={1.75} />
                <span>Chấm bài theo tiêu chí Rubric</span>
              </span>
              <h3 className="text-lg font-bold text-[#0F172A]">
                Trả kết quả và lời phê chi tiết trong 24 giờ
              </h3>
              <p className="text-[13px] text-[#475569] leading-relaxed">
                Bài tập về nhà và đề thi thử trắc nghiệm tự động tổng hợp điểm yếu theo chuyên đề để giảng viên bổ trợ kịp thời.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#0F172A]">IELTS Writing Task 2 · Tuần 06</span>
                <span className="font-mono tabular font-bold text-[#DC2626] bg-[#FFF1F2] px-2 py-0.5 rounded">
                  7.5 / 9.0
                </span>
              </div>
              <p className="text-xs text-[#475569] leading-relaxed">
                &ldquo;Lập luận Task Response mạch lạc, cần bổ sung collocation học thuật ở đoạn thân bài 2.&rdquo;
              </p>
            </div>
          </div>

          {/* Card 4 (7 Cols): Online Room, Video Library & Parent Portal */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-soft flex flex-col justify-between gap-5">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#DC2626]">
                <Video className="w-4 h-4" strokeWidth={1.75} />
                <span>Học trực tuyến &amp; minh bạch học vụ</span>
              </span>
              <h3 className="text-lg font-bold text-[#0F172A]">
                Lưu trữ trọn bộ tài liệu, video ghi hình và sổ liên lạc phụ huynh
              </h3>
              <p className="text-[13px] text-[#475569]">
                Học viên dễ dàng xem lại bài giảng mọi lúc, còn phụ huynh nắm rõ chuyên cần, điểm số và tình trạng học phí theo thời gian thực.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { label: 'Kho tài liệu số', value: 'PDF · Slide · Video', desc: 'Phân loại theo từng lớp học' },
                { label: 'Ngân hàng Quiz', value: '4 mức độ Bloom', desc: 'Tự động chấm và phân tích lỗi' },
                { label: 'Cổng phụ huynh', value: 'Báo cáo định kỳ', desc: 'Theo dõi điểm danh & học phí' },
              ].map((box) => (
                <div key={box.label} className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                  <span className="text-[11px] font-medium text-[#64748B] block">{box.label}</span>
                  <span className="text-sm font-bold text-[#0F172A] block mt-1">{box.value}</span>
                  <span className="text-[11px] text-[#475569] block mt-0.5">{box.desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 3. FEATURED COURSES CATALOG                                  */}
      {/* ============================================================ */}
      <section id="courses" className="py-20 relative z-10">
        <div className="max-w-7xl mx-auto px-6 w-full space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <span className="text-xs font-semibold text-[#DC2626]">Chương trình đào tạo 2026</span>
              <h2 className="text-2xl sm:text-[34px] font-bold text-[#0F172A] tracking-[-0.02em] leading-[1.15]">
                Khóa học thiết kế theo trình độ và kỳ thi mục tiêu
              </h2>
              <p className="text-sm text-[#475569] leading-relaxed">
                Lọc nhanh theo môn học hoặc khối lớp để xem lộ trình, giảng viên phụ trách và học phí niêm yết.
              </p>
            </div>
            <span className="text-xs font-mono tabular font-medium text-[#64748B] bg-[#F1F5F9] px-3 py-1.5 rounded-lg self-start lg:self-auto">
              Hiển thị {filteredCourses.length} / {courseList.length} khóa học
            </span>
          </div>

          {/* Category Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all', label: `Tất cả (${courseList.length})` },
              { id: 'ielts', label: 'IELTS & Tiếng Anh' },
              { id: 'math', label: 'Toán chuyên & THPT' },
              { id: 'science', label: 'Vật lý & ĐGNL' },
              { id: 'literature', label: 'Ngữ văn' },
              { id: 'tutoring', label: 'Gia sư 1:1' },
            ].map((tab) => {
              const active = selectedCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedCategory(tab.id as any)}
                  className={`h-9 px-4 rounded-xl text-[13px] font-semibold transition-colors border cursor-pointer ${
                    active
                      ? 'bg-[#DC2626] text-white border-[#DC2626]'
                      : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:text-[#0F172A] hover:bg-[#F1F5F9]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Search, Grade Filter & Sort */}
          <div className="bg-[#F8FAFC] rounded-2xl p-4 border border-[#E2E8F0] space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
              <div className="md:col-span-8 relative">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.75} />
                <input
                  type="text"
                  value={courseSearch}
                  onChange={(e) => setCourseSearch(e.target.value)}
                  placeholder="Tìm kiếm theo tên khóa học, mã lớp hoặc giảng viên"
                  className="w-full h-10 pl-10 pr-9 bg-white border border-[#E2E8F0] rounded-xl text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626] transition-colors"
                />
                {courseSearch && (
                  <button
                    type="button"
                    onClick={() => setCourseSearch('')}
                    aria-label="Xóa từ khóa tìm kiếm"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] p-1"
                  >
                    <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                )}
              </div>

              <div className="md:col-span-4 flex items-center gap-2">
                <ArrowUpDown className="w-4 h-4 text-[#64748B] shrink-0" strokeWidth={1.75} />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  aria-label="Sắp xếp khóa học"
                  className="w-full h-10 px-3 bg-white border border-[#E2E8F0] rounded-xl text-[13px] font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626] cursor-pointer"
                >
                  <option value="featured">Sắp xếp: Khóa nổi bật</option>
                  <option value="price_asc">Học phí: Thấp đến cao</option>
                  <option value="price_desc">Học phí: Cao đến thấp</option>
                  <option value="rating">Đánh giá cao nhất</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E2E8F0]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-medium text-[#64748B] mr-1">Khối lớp:</span>
                {[
                  { id: 'all', label: 'Tất cả' },
                  { id: 'primary', label: 'Tiểu học (1–5)' },
                  { id: 'secondary', label: 'THCS (6–9)' },
                  { id: 'high', label: 'THPT (10–12)' },
                  { id: 'exam', label: 'Luyện thi & ĐGNL' },
                ].map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGradeLevelFilter(g.id as any)}
                    className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      gradeLevelFilter === g.id
                        ? 'bg-[#0F172A] text-white'
                        : 'bg-white text-[#475569] border border-[#E2E8F0] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>

              {(courseSearch || gradeLevelFilter !== 'all' || selectedCategory !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setCourseSearch('');
                    setGradeLevelFilter('all');
                    setSelectedCategory('all');
                  }}
                  className="text-xs font-semibold text-[#DC2626] hover:underline"
                >
                  Đặt lại bộ lọc
                </button>
              )}
            </div>
          </div>

          {/* Empty State */}
          {filteredCourses.length === 0 && (
            <div className="bg-[#F8FAFC] rounded-2xl p-12 text-center border border-[#E2E8F0] space-y-3">
              <BookOpen className="w-8 h-8 text-[#94A3B8] mx-auto" strokeWidth={1.5} />
              <h3 className="font-semibold text-base text-[#0F172A]">Không tìm thấy khóa học phù hợp</h3>
              <p className="text-xs text-[#64748B] max-w-sm mx-auto">
                Thử đổi từ khóa hoặc đặt lại bộ lọc khối lớp để xem toàn bộ chương trình đang mở.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCourseSearch('');
                  setGradeLevelFilter('all');
                  setSelectedCategory('all');
                }}
                className="h-9 px-4 rounded-xl btn-ink text-xs font-semibold mt-2"
              >
                Xem tất cả khóa học
              </button>
            </div>
          )}

          {/* Courses Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCourses.map((course) => (
              <article
                key={course.id}
                className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden flex flex-col justify-between shadow-soft hover:shadow-card-hover hover:border-[#CBD5E1] transition-all"
              >
                <div>
                  <div className="relative h-44 bg-[#F1F5F9] overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={course.bannerImage}
                      alt={course.title}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-3 left-3 bg-white/95 text-[#0F172A] text-[11px] font-semibold px-2.5 py-1 rounded-lg border border-[#E2E8F0] shadow-soft">
                      {course.gradeLevel}
                    </span>
                    {course.originalPrice && course.originalPrice > course.price && (
                      <span className="absolute top-3 right-3 bg-[#DC2626] text-white text-[11px] font-mono tabular font-semibold px-2 py-0.5 rounded-md">
                        -{Math.round(((course.originalPrice - course.price) / course.originalPrice) * 100)}%
                      </span>
                    )}
                  </div>

                  <div className="p-5 space-y-4">
                    <div className="space-y-1.5">
                      {course.commitmentBadge && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#DC2626] bg-[#FFF1F2] px-2 py-0.5 rounded-md">
                          <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>{course.commitmentBadge}</span>
                        </span>
                      )}
                      <h3 className="font-bold text-base text-[#0F172A] line-clamp-2 leading-snug">
                        {course.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={course.tutorAvatar}
                        alt={course.tutorName}
                        className="w-8 h-8 rounded-full object-cover border border-[#E2E8F0] shrink-0"
                      />
                      <div className="min-w-0">
                        <span className="text-[13px] font-semibold text-[#0F172A] block truncate">{course.tutorName}</span>
                        <span className="text-[11px] text-[#64748B] truncate block">{course.tutorTitle || 'Giảng viên phụ trách'}</span>
                      </div>
                    </div>

                    {course.courseOverview && (
                      <p className="text-[13px] text-[#475569] line-clamp-2 leading-relaxed">
                        {course.courseOverview}
                      </p>
                    )}

                    <ul className="space-y-1.5">
                      {course.features.slice(0, 3).map((feature, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs text-[#475569]">
                          <Check className="w-3.5 h-3.5 text-[#DC2626] shrink-0 mt-0.5" strokeWidth={2} />
                          <span className="line-clamp-1">{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="px-5 pb-5 space-y-4">
                  <div className="pt-3 border-t border-[#F1F5F9] text-xs text-[#64748B] flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>{course.duration}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono tabular text-[#0F172A] font-medium">
                      <Star className="w-3.5 h-3.5 text-[#EA580C] fill-[#EA580C]" strokeWidth={1.5} />
                      <span>{course.rating}</span>
                      <span className="text-[#64748B] font-normal">({course.enrolledCount})</span>
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div>
                      {course.originalPrice && (
                        <span className="text-xs font-mono tabular text-[#94A3B8] line-through block">
                          {formatVND(course.originalPrice)}
                        </span>
                      )}
                      <span className="font-bold font-mono tabular text-base text-[#DC2626] block leading-tight">
                        {formatVND(course.price)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedCourseForModal(course)}
                        className="h-9 px-3 rounded-xl btn-secondary text-xs font-semibold cursor-pointer"
                      >
                        Chi tiết
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCourseForEnroll(course);
                          setIsEnrollModalOpen(true);
                        }}
                        className="h-9 px-3.5 rounded-xl btn-accent text-xs font-semibold whitespace-nowrap cursor-pointer"
                      >
                        Đăng ký
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 4. DYNAMIC TUITION CALCULATOR                                */}
      {/* ============================================================ */}
      <TuitionCalculator onSelectPlan={handleSelectTuitionPlan} />

      {/* ============================================================ */}
      {/* 5. FACULTY & TUTORS SHOWCASE                                 */}
      {/* ============================================================ */}
      <section id="tutors" className="py-20 relative z-10">
        <div className="max-w-7xl mx-auto px-6 space-y-10">
          <div className="max-w-2xl space-y-2">
            <span className="text-xs font-semibold text-[#DC2626]">Đội ngũ chuyên môn</span>
            <h2 className="text-2xl sm:text-[34px] font-bold text-[#0F172A] tracking-[-0.02em] leading-[1.15]">
              Giảng viên trực tiếp giảng dạy và chấm chữa từng bài nộp
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed">
              Đội ngũ giáo viên và thạc sĩ chuyên ngành Toán, Vật lý, Ngữ văn và IELTS theo sát tiến độ học sinh xuyên suốt lộ trình.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {(tutors && tutors.length > 0 ? tutors : mockTutors).map((tutor) => (
              <div
                key={tutor.id}
                className="bg-[#F8FAFC] rounded-2xl p-5 border border-[#E2E8F0] hover:border-[#CBD5E1] hover:bg-white hover:shadow-card-hover transition-all flex flex-col justify-between space-y-5"
              >
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={tutor.avatar}
                      alt={tutor.name}
                      className="w-12 h-12 rounded-xl object-cover border border-[#E2E8F0] shrink-0"
                    />
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm text-[#0F172A] truncate">{tutor.name}</h3>
                      <p className="text-xs font-medium text-[#DC2626] truncate">{tutor.subject}</p>
                      <p className="text-[11px] font-mono tabular text-[#64748B] mt-0.5">
                        {tutor.rating}/5.0 · {tutor.experienceYears || 7} năm KN
                      </p>
                    </div>
                  </div>

                  {tutor.quote && (
                    <p className="text-xs text-[#475569] bg-white p-3.5 rounded-xl border border-[#E2E8F0] leading-relaxed">
                      &ldquo;{tutor.quote}&rdquo;
                    </p>
                  )}

                  {tutor.achievements && (
                    <ul className="space-y-1.5">
                      {tutor.achievements.slice(0, 2).map((ach, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs text-[#475569]">
                          <Check className="w-3.5 h-3.5 text-[#DC2626] shrink-0 mt-0.5" strokeWidth={2} />
                          <span className="line-clamp-2">{ach}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <a
                  href="#register"
                  onClick={() => {
                    setLeadCourse(`Học cùng ${tutor.name} (${tutor.subject})`);
                    setLeadNotes(`Muốn xếp lịch học cùng ${tutor.name}`);
                  }}
                  className="w-full h-9 rounded-xl btn-secondary text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <span>Đăng ký học cùng giảng viên</span>
                  <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 6. HALL OF FAME & STUDENT OUTCOMES                           */}
      {/* ============================================================ */}
      <section id="reviews" className="py-20 relative z-10">
        <div className="max-w-7xl mx-auto px-6 space-y-10 relative z-10">
          <div className="max-w-2xl space-y-2">
            <span className="text-xs font-semibold text-[#DC2626]">Bảng vàng kết quả</span>
            <h2 className="text-2xl sm:text-[34px] font-bold text-[#0F172A] tracking-[-0.02em] leading-[1.15]">
              Kết quả thực tế và đánh giá từ học viên
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed">
              Các mốc điểm tiêu biểu đạt được sau khi hoàn thành lộ trình luyện thi cá nhân hóa tại EduConnect.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                name: 'Hoàng Minh Châu',
                school: 'Lớp 11 Chuyên Ngoại Ngữ',
                avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80',
                score: '8.0 IELTS',
                detail: 'Listening 8.5 · Reading 9.0',
                quote: 'Cô Linh sửa bài Writing rất kỹ, chỉ rõ từng lỗi diễn đạt chưa tự nhiên. Sau 3 tháng mình nâng điểm từ 6.5 lên 8.0.',
              },
              {
                name: 'Trần Gia Bảo',
                school: 'Học sinh Chuyên KHTN',
                avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=100&auto=format&fit=crop&q=80',
                score: '9.75 Toán',
                detail: 'Kỳ thi tuyển sinh vào lớp 10',
                quote: 'Thầy Hoàng hướng dẫn cách phân tích hình học và bất đẳng thức mạch lạc, giúp mình xử lý bài phân loại chắc chắn hơn.',
              },
              {
                name: 'Đỗ Thùy Trang',
                school: 'Tân sinh viên ĐH Ngoại Thương',
                avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=100&auto=format&fit=crop&q=80',
                score: '28.8 điểm',
                detail: 'Khối D01 · Toán 9.6 · Anh 9.8',
                quote: 'Ngân hàng đề thi bám sát cấu trúc giúp mình quen nhịp phòng thi và kiểm soát thời gian làm bài ổn định.',
              },
              {
                name: 'Lê Hoàng Nam',
                school: 'Lớp 12 Chuyên Lê Hồng Phong',
                avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop&q=80',
                score: '9.5 Vật lý',
                detail: '980/1200 điểm ĐGNL',
                quote: 'Cách giảng trực quan về điện xoay chiều và sóng cơ giúp mình nắm chắc bản chất thay vì học thuộc công thức.',
              },
            ].map((item) => (
              <div
                key={item.name}
                className="bg-white rounded-2xl p-5 border border-[#E2E8F0] shadow-soft flex flex-col justify-between space-y-4"
              >
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.avatar}
                      alt={item.name}
                      className="w-10 h-10 rounded-full object-cover border border-[#E2E8F0]"
                    />
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm text-[#0F172A] truncate">{item.name}</h3>
                      <span className="text-xs text-[#64748B] block truncate">{item.school}</span>
                    </div>
                  </div>

                  <div className="p-3.5 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0] border-l-[3px] border-l-[#DC2626]">
                    <span className="text-xl font-bold font-mono tabular text-[#0F172A] block leading-tight">
                      {item.score}
                    </span>
                    <span className="text-[11px] font-medium text-[#475569] block mt-0.5">{item.detail}</span>
                  </div>

                  <p className="text-xs text-[#475569] leading-relaxed">
                    &ldquo;{item.quote}&rdquo;
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 7. BOTTOM 2-COLUMN CONSULTATION & PLACEMENT TEST FORM        */}
      {/* ============================================================ */}
      <section id="register" className="py-20 relative z-10">
        <div className="max-w-7xl mx-auto px-6">
          <div className="bg-[#0F172A] rounded-3xl p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start relative overflow-hidden">
            <div aria-hidden="true" className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#DC2626]/20 blur-3xl pointer-events-none" />
            {/* Left Info & 3-Step Placement Process (5 Cols) */}
            <div className="lg:col-span-5 text-white space-y-6 relative z-10">
              <div className="space-y-3">
                <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#DC2626] text-white text-xs font-semibold">
                  Kiểm tra năng lực miễn phí
                </span>
                <h2 className="text-2xl sm:text-[32px] font-bold tracking-[-0.02em] leading-[1.15]">
                  Đăng ký đánh giá trình độ và nhận lộ trình học 1:1
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Để lại thông tin để phòng học vụ liên hệ xếp lịch kiểm tra 4 kỹ năng hoặc môn trọng tâm, kèm dự toán học phí minh bạch.
                </p>
              </div>

              <ol className="space-y-4 pt-2">
                {[
                  { step: '01', title: 'Tiếp nhận thông tin & mục tiêu', desc: 'Tư vấn viên xác nhận khối lớp, kỳ thi và lịch rảnh trong tuần.' },
                  { step: '02', title: 'Làm bài đánh giá chuẩn hóa', desc: 'Kiểm tra năng lực hiện tại trực tiếp hoặc trực tuyến qua cổng EduConnect.' },
                  { step: '03', title: 'Nhận lộ trình & xếp lớp phù hợp', desc: 'Đề xuất giáo viên, sĩ số Solo/Micro và thời khóa biểu cá nhân hóa.' },
                ].map((s) => (
                  <li key={s.step} className="flex items-start gap-3">
                    <span className="w-7 h-7 rounded-lg bg-slate-800 border border-slate-700 text-[#FB923C] font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                      {s.step}
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-white">{s.title}</h3>
                      <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{s.desc}</p>
                    </div>
                  </li>
                ))}
              </ol>

              <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center gap-4 text-xs text-slate-300">
                <a href="tel:19008888" className="inline-flex items-center gap-1.5 font-mono tabular text-white hover:text-orange-300">
                  <PhoneCall className="w-3.5 h-3.5 text-[#EA580C]" strokeWidth={1.75} />
                  <span>1900 8888</span>
                </a>
                <span className="text-slate-600">|</span>
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="font-semibold text-[#FB923C] hover:text-orange-300 transition-colors cursor-pointer"
                >
                  Đã có tài khoản? Đăng nhập cổng học tập
                </button>
              </div>
            </div>

            {/* Right Form Card (7 Cols) */}
            <div className="lg:col-span-7 relative z-10">
              <div
                id="admissions-form"
                className="bg-white text-[#0F172A] rounded-2xl p-6 sm:p-8 border border-[#E2E8F0] shadow-float"
              >
                <div className="pb-4 border-b border-[#F1F5F9]">
                  <h3 className="text-lg font-bold text-[#0F172A]">
                    Thông tin đăng ký kiểm tra đầu vào
                  </h3>
                  <p className="text-xs text-[#64748B] mt-1">
                    Học sinh và phụ huynh điền thông tin bên dưới để nhận lịch test miễn phí
                  </p>
                </div>

                {isSubmittedSuccess ? (
                  <div className="py-10 text-center space-y-4">
                    <div className="w-12 h-12 rounded-2xl bg-[#F0FDF4] text-[#16A34A] flex items-center justify-center mx-auto border border-[#BBF7D0]">
                      <Check className="w-6 h-6" strokeWidth={2} />
                    </div>
                    <h4 className="font-bold text-lg text-[#0F172A]">Đã tiếp nhận thông tin đăng ký</h4>
                    {registrationCode && (
                      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[#F1F5F9] text-[#0F172A] font-mono text-xs border border-[#E2E8F0]">
                        <span className="text-[#64748B]">Mã hồ sơ</span>
                        <span className="font-semibold">{registrationCode}</span>
                      </div>
                    )}
                    <p className="text-xs text-[#475569] max-w-sm mx-auto leading-relaxed">
                      Bộ phận học vụ sẽ liên hệ qua số <span className="font-mono font-semibold text-[#0F172A]">{leadPhone}</span> để xếp lịch kiểm tra năng lực và gửi tài liệu tham khảo.
                    </p>
                    <button
                      type="button"
                      onClick={() => setIsSubmittedSuccess(false)}
                      className="text-xs font-semibold text-[#DC2626] hover:underline block mx-auto pt-1 cursor-pointer"
                    >
                      Đăng ký cho học viên khác
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleLeadSubmit} className="space-y-4 mt-5">
                    {leadNotes && leadNotes.includes('Tra cứu học phí:') && (
                      <div className="p-3.5 bg-[#FFF7ED] border border-[#FED7AA] rounded-xl text-xs text-[#0F172A]">
                        <p className="font-semibold text-[#C2410C]">Gói học phí đã chọn từ bảng dự toán</p>
                        <p className="text-[11px] text-[#475569] mt-0.5">
                          {leadCourse} · {leadNotes}
                        </p>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="leadStudentName" className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                          Họ và tên học sinh / phụ huynh <span className="text-[#DC2626]">*</span>
                        </label>
                        <input
                          id="leadStudentName"
                          type="text"
                          required
                          placeholder="Hoàng Minh Châu"
                          value={leadStudentName}
                          onChange={(e) => setLeadStudentName(e.target.value)}
                          className="w-full h-10 px-3.5 text-[13px] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626] transition-colors"
                        />
                      </div>

                      <div>
                        <label htmlFor="leadPhone" className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                          Số điện thoại liên hệ <span className="text-[#DC2626]">*</span>
                        </label>
                        <input
                          id="leadPhone"
                          type="tel"
                          required
                          placeholder="0912 345 678"
                          value={leadPhone}
                          onChange={(e) => setLeadPhone(e.target.value)}
                          className="w-full h-10 px-3.5 text-[13px] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626] transition-colors"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="leadGrade" className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                          Khối lớp hiện tại
                        </label>
                        <select
                          id="leadGrade"
                          value={leadGrade}
                          onChange={(e) => setLeadGrade(e.target.value)}
                          className="w-full h-10 px-3.5 text-[13px] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626] transition-colors"
                        >
                          {leadGrade && !STANDARD_GRADE_OPTIONS.includes(leadGrade) && (
                            <option value={leadGrade}>{leadGrade}</option>
                          )}
                          {STANDARD_GRADE_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="leadEmail" className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                          Email nhận tài liệu học tập
                        </label>
                        <input
                          id="leadEmail"
                          type="email"
                          placeholder="minhchau@gmail.com"
                          value={leadEmail}
                          onChange={(e) => setLeadEmail(e.target.value)}
                          className="w-full h-10 px-3.5 text-[13px] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626] transition-colors"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="leadCourse" className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                        Chương trình quan tâm <span className="text-[#DC2626]">*</span>
                      </label>
                      <select
                        id="leadCourse"
                        value={leadCourse}
                        onChange={(e) => setLeadCourse(e.target.value)}
                        className="w-full h-10 px-3.5 text-[13px] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626] transition-colors"
                      >
                        {leadCourse && !STANDARD_COURSE_OPTIONS.includes(leadCourse) && (
                          <option value={leadCourse}>{leadCourse}</option>
                        )}
                        <option value="IELTS Academic Master 7.0+ Toàn Diện (4 Kỹ Năng)">Luyện thi IELTS 7.0+ (4 kỹ năng)</option>
                        <option value="Toán Học Tuyển Sinh 10 Chuyên (KHTN, Sư Phạm, Ams)">Toán tuyển sinh lớp 10 chuyên</option>
                        <option value="Toán 12 - Chinh Phục Điểm 9+ THPT Quốc Gia & ĐGNL">Toán 12 ôn thi THPT Quốc gia &amp; ĐGNL</option>
                        <option value="Vật Lý 11 - 12 Cốt Lõi & Luyện Đề Đánh Giá Năng Lực">Vật lý 11 – 12 &amp; luyện đề ĐGNL</option>
                        <option value="Ngữ Văn 9 - Bí Quyết Viết Nghị Luận Điểm 9 Vào 10">Ngữ văn 9 luyện thi vào lớp 10</option>
                        <option value="Toán Tiểu Học (Lớp 1 - 5) - Phát Triển Tư Duy Nền Tảng">Toán Tiểu học (Lớp 1 – 5)</option>
                        <option value="Tiếng Anh Tiểu Học (Lớp 1 - 5) - Chuẩn Cambridge">Tiếng Anh Tiểu học chuẩn Cambridge</option>
                        <option value="Gia Sư Kèm Riêng 1:1 Cá Nhân Hóa (Toán - Lý - Anh)">Gia sư kèm riêng 1:1 theo mục tiêu</option>
                      </select>
                    </div>

                    <button
                      type="submit"
                      className="w-full h-11 rounded-xl btn-accent text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>Gửi đăng ký kiểm tra năng lực</span>
                      <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                    </button>

                    <p className="text-[11px] text-[#64748B]">
                      Thông tin đăng ký được bảo mật và chỉ sử dụng cho mục đích tư vấn học tập.
                    </p>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 8. COURSE DETAIL MODAL                                       */}
      {/* ============================================================ */}
      {selectedCourseForModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedCourseForModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 backdrop-blur-xs p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-2xl w-full p-6 sm:p-7 shadow-float border border-[#E2E8F0] max-h-[90vh] overflow-y-auto space-y-5"
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#F1F5F9]">
              <div>
                <span className="text-xs font-semibold text-[#DC2626]">
                  {selectedCourseForModal.gradeLevel}
                </span>
                <h3 className="font-bold text-xl text-[#0F172A] mt-1 leading-snug">
                  {selectedCourseForModal.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCourseForModal(null)}
                className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded-lg hover:bg-[#F1F5F9] transition-colors"
                aria-label="Đóng chi tiết khóa học"
              >
                <X className="w-5 h-5" strokeWidth={1.75} />
              </button>
            </div>

            <div className="space-y-4 text-[13px] text-[#475569]">
              <div className="flex items-center gap-3 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={selectedCourseForModal.tutorAvatar}
                  alt={selectedCourseForModal.tutorName}
                  className="w-11 h-11 rounded-full object-cover border border-[#E2E8F0] shrink-0"
                />
                <div>
                  <span className="font-semibold text-sm text-[#0F172A] block">{selectedCourseForModal.tutorName}</span>
                  <span className="text-xs text-[#64748B]">{selectedCourseForModal.tutorTitle || 'Giảng viên phụ trách'}</span>
                </div>
              </div>

              {selectedCourseForModal.courseOverview && (
                <div>
                  <h4 className="font-semibold text-[#0F172A] text-xs mb-1.5">Mục tiêu và nội dung</h4>
                  <p className="leading-relaxed bg-[#F8FAFC] p-3.5 rounded-xl border border-[#E2E8F0]">
                    {selectedCourseForModal.courseOverview}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                  <span className="text-[#64748B] block">Thời lượng</span>
                  <span className="font-semibold text-[#0F172A] mt-0.5 block">{selectedCourseForModal.duration}</span>
                </div>
                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                  <span className="text-[#64748B] block">Lịch học hàng tuần</span>
                  <span className="font-semibold text-[#0F172A] mt-0.5 block">{selectedCourseForModal.scheduleDescription}</span>
                </div>
              </div>

              <div>
                <h4 className="font-semibold text-[#0F172A] text-xs mb-2">Quyền lợi học viên</h4>
                <ul className="space-y-1.5">
                  {selectedCourseForModal.features.map((f, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" strokeWidth={2} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs text-[#64748B] block">Học phí trọn khóa</span>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="text-2xl font-bold font-mono tabular text-[#DC2626]">
                      {formatVND(selectedCourseForModal.price)}
                    </span>
                    {selectedCourseForModal.originalPrice && (
                      <span className="text-xs font-mono tabular text-[#94A3B8] line-through">
                        {formatVND(selectedCourseForModal.originalPrice)}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCourseForEnroll(selectedCourseForModal);
                    setIsEnrollModalOpen(true);
                    setSelectedCourseForModal(null);
                  }}
                  className="h-10 px-5 rounded-xl btn-accent text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  Đăng ký khóa học
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4-Step Course Enrollment Modal */}
      <CourseEnrollmentModal
        isOpen={isEnrollModalOpen}
        onClose={() => setIsEnrollModalOpen(false)}
        selectedCourse={selectedCourseForEnroll}
        onCompleteEnrollment={(reg) => {
          if (onCompleteEnrollment) {
            onCompleteEnrollment(reg);
          }
          setIsEnrollModalOpen(false);
        }}
      />

      <div className="relative z-10">
        <PublicFooter />
      </div>
    </div>
  );
}

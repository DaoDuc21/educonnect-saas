'use client';

import React, { useState, useMemo } from 'react';
import {
  Check,
  ArrowRight,
  BookOpen,
  Users,
  Calendar,
  Layers,
  Coins,
} from 'lucide-react';
import { formatVND } from '@/lib/utils';

export interface TuitionPlanSelection {
  subject: string;
  grade: string;
  format: string;
  frequency: number;
  cycle: string;
  totalSessions: number;
  originalPrice: number;
  discountRate: number;
  finalPrice: number;
  pricePerSession: number;
}

interface TuitionCalculatorProps {
  onSelectPlan?: (plan: TuitionPlanSelection) => void;
}

const SUBJECTS = [
  { id: 'math', name: 'Toán học' },
  { id: 'literature', name: 'Ngữ văn' },
  { id: 'english', name: 'Tiếng Anh & IELTS' },
  { id: 'physics', name: 'Vật lý' },
  { id: 'chemistry', name: 'Hóa học' },
  { id: 'biology', name: 'Sinh học' },
];

const GRADES = [
  { id: 'grade-1', name: 'Lớp 1', level: 'primary', baseRate: 180000 },
  { id: 'grade-2', name: 'Lớp 2', level: 'primary', baseRate: 180000 },
  { id: 'grade-3', name: 'Lớp 3', level: 'primary', baseRate: 190000 },
  { id: 'grade-4', name: 'Lớp 4', level: 'primary', baseRate: 200000 },
  { id: 'grade-5', name: 'Lớp 5 (Chuyển cấp)', level: 'primary', baseRate: 220000 },
  { id: 'grade-6', name: 'Lớp 6', level: 'secondary', baseRate: 240000 },
  { id: 'grade-7', name: 'Lớp 7', level: 'secondary', baseRate: 250000 },
  { id: 'grade-8', name: 'Lớp 8', level: 'secondary', baseRate: 260000 },
  { id: 'grade-9', name: 'Lớp 9 (Thi vào 10)', level: 'secondary', baseRate: 290000 },
  { id: 'grade-10', name: 'Lớp 10', level: 'high', baseRate: 310000 },
  { id: 'grade-11', name: 'Lớp 11', level: 'high', baseRate: 330000 },
  { id: 'grade-12', name: 'Lớp 12 & Ôn thi ĐH', level: 'high', baseRate: 360000 },
];

const FORMATS = [
  { id: 'vip', name: 'Solo 1:1 theo mục tiêu', multiplier: 1.8, badge: 'Tập trung 1 học sinh' },
  { id: 'small', name: 'Micro 4 – 6 học sinh', multiplier: 1.15, badge: 'Tương tác sát sao' },
  { id: 'standard', name: 'Standard 10 – 15 học sinh', multiplier: 1.0, badge: 'Tối ưu chi phí' },
  { id: 'online', name: 'Trực tuyến Google Meet', multiplier: 0.85, badge: 'Linh hoạt địa điểm' },
];

const FREQUENCIES = [
  { sessionsPerWeek: 2, label: '2 buổi / tuần (8 buổi / tháng)' },
  { sessionsPerWeek: 3, label: '3 buổi / tuần (12 buổi / tháng)' },
  { sessionsPerWeek: 4, label: '4 buổi / tuần (16 buổi / tháng)' },
];

const CYCLES = [
  { id: 'month', name: 'Theo tháng (1 tháng)', months: 1, discount: 0 },
  { id: 'quarter', name: 'Theo quý (3 tháng)', months: 3, discount: 0.1, badge: '-10%' },
  { id: 'semester', name: 'Theo học kỳ (6 tháng)', months: 6, discount: 0.15, badge: '-15%' },
  { id: 'year', name: 'Cả năm học (12 tháng)', months: 12, discount: 0.2, badge: '-20%' },
];

export function TuitionCalculator({ onSelectPlan }: TuitionCalculatorProps) {
  const [selectedSubjectId, setSelectedSubjectId] = useState('math');
  const [selectedGradeId, setSelectedGradeId] = useState('grade-10');
  const [selectedFormatId, setSelectedFormatId] = useState('small');
  const [selectedFrequency, setSelectedFrequency] = useState(2);
  const [selectedCycleId, setSelectedCycleId] = useState('quarter');

  const selectedSubject = SUBJECTS.find((s) => s.id === selectedSubjectId) || SUBJECTS[0];
  const selectedGrade = GRADES.find((g) => g.id === selectedGradeId) || GRADES[9];
  const selectedFormat = FORMATS.find((f) => f.id === selectedFormatId) || FORMATS[1];
  const selectedCycle = CYCLES.find((c) => c.id === selectedCycleId) || CYCLES[1];

  const calculatedPlan: TuitionPlanSelection = useMemo(() => {
    const baseRate = selectedGrade.baseRate;
    const formatMultiplier = selectedFormat.multiplier;
    const sessionRate = Math.round(baseRate * formatMultiplier);

    const monthlySessions = selectedFrequency * 4;
    const totalSessions = monthlySessions * selectedCycle.months;

    const originalPrice = sessionRate * totalSessions;
    const discountRate = selectedCycle.discount;
    const discountAmount = Math.round(originalPrice * discountRate);
    const finalPrice = originalPrice - discountAmount;
    const pricePerSession = totalSessions > 0 ? Math.round(finalPrice / totalSessions) : sessionRate;

    return {
      subject: selectedSubject.name,
      grade: selectedGrade.name,
      format: selectedFormat.name,
      frequency: selectedFrequency,
      cycle: selectedCycle.name,
      totalSessions,
      originalPrice,
      discountRate,
      finalPrice,
      pricePerSession,
    };
  }, [selectedSubject, selectedGrade, selectedFormat, selectedFrequency, selectedCycle]);

  const handleApplyPlan = () => {
    if (onSelectPlan) {
      onSelectPlan(calculatedPlan);
    }
    const leadForm = document.getElementById('admissions-form');
    if (leadForm) {
      leadForm.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section id="tuition-calculator" className="py-20 relative z-10">
      <div className="max-w-7xl mx-auto px-6 relative z-10">
        <div className="max-w-2xl mb-10 space-y-2">
          <span className="text-xs font-semibold text-[#DC2626]">Tra cứu học phí minh bạch</span>
          <h2 className="text-2xl sm:text-[34px] font-bold text-[#0F172A] tracking-[-0.02em] leading-[1.15]">
            Dự toán học phí theo môn học và mô hình lớp
          </h2>
          <p className="text-sm text-[#475569] leading-relaxed">
            Chọn môn học, khối lớp và tần suất mỗi tuần để tính chi phí theo buổi và tổng học phí theo kỳ thanh toán.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Controls Column (7 Cols) */}
          <div className="lg:col-span-7 bg-white rounded-2xl p-6 sm:p-8 border border-[#E2E8F0] shadow-soft space-y-6">
            <div>
              <label className="text-[13px] font-semibold text-[#0F172A] mb-2.5 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#DC2626]" strokeWidth={1.75} />
                <span>1. Môn học</span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {SUBJECTS.map((sub) => {
                  const isSelected = sub.id === selectedSubjectId;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setSelectedSubjectId(sub.id)}
                      className={`h-10 px-3 rounded-xl text-[13px] font-semibold text-left transition-colors border cursor-pointer ${
                        isSelected
                          ? 'bg-[#0F172A] text-white border-[#0F172A]'
                          : 'bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#0F172A] border-[#E2E8F0]'
                      }`}
                    >
                      <span className="truncate block">{sub.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-[13px] font-semibold text-[#0F172A] mb-2.5 flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#DC2626]" strokeWidth={1.75} />
                <span>2. Khối lớp</span>
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {GRADES.map((g) => {
                  const isSelected = g.id === selectedGradeId;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setSelectedGradeId(g.id)}
                      className={`h-9 px-2.5 rounded-xl text-xs font-semibold text-center transition-colors border cursor-pointer ${
                        isSelected
                          ? 'bg-[#FFF1F2] text-[#DC2626] border-[#DC2626]/40'
                          : 'bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#334155] border-[#E2E8F0]'
                      }`}
                    >
                      <span className="truncate block">{g.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-[13px] font-semibold text-[#0F172A] mb-2.5 flex items-center gap-2">
                <Users className="w-4 h-4 text-[#DC2626]" strokeWidth={1.75} />
                <span>3. Mô hình lớp học</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {FORMATS.map((fmt) => {
                  const isSelected = fmt.id === selectedFormatId;
                  return (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => setSelectedFormatId(fmt.id)}
                      className={`p-3.5 rounded-xl text-left transition-colors border flex flex-col justify-between cursor-pointer ${
                        isSelected
                          ? 'bg-[#FFF1F2]/70 border-[#DC2626]/50 text-[#0F172A]'
                          : 'bg-[#F8FAFC] hover:bg-[#F1F5F9] border-[#E2E8F0] text-[#0F172A]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-[#0F172A]">{fmt.name}</span>
                        {isSelected && <Check className="w-4 h-4 text-[#DC2626] shrink-0" strokeWidth={2} />}
                      </div>
                      <span className="text-xs text-[#64748B] mt-1">{fmt.badge}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t border-[#F1F5F9]">
              <div>
                <label className="text-[13px] font-semibold text-[#0F172A] mb-2 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#DC2626]" strokeWidth={1.75} />
                  <span>4. Tần suất mỗi tuần</span>
                </label>
                <div className="space-y-1.5">
                  {FREQUENCIES.map((freq) => {
                    const isSelected = freq.sessionsPerWeek === selectedFrequency;
                    return (
                      <button
                        key={freq.sessionsPerWeek}
                        type="button"
                        onClick={() => setSelectedFrequency(freq.sessionsPerWeek)}
                        className={`w-full h-10 px-3 rounded-xl text-xs font-semibold text-left transition-colors border flex items-center justify-between cursor-pointer ${
                          isSelected
                            ? 'bg-[#0F172A] text-white border-[#0F172A]'
                            : 'bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#334155] border-[#E2E8F0]'
                        }`}
                      >
                        <span className="tabular">{freq.label}</span>
                        {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-[#EA580C]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-[13px] font-semibold text-[#0F172A] mb-2 flex items-center gap-2">
                  <Coins className="w-4 h-4 text-[#DC2626]" strokeWidth={1.75} />
                  <span>5. Kỳ đóng học phí</span>
                </label>
                <div className="space-y-1.5">
                  {CYCLES.map((cycle) => {
                    const isSelected = cycle.id === selectedCycleId;
                    return (
                      <button
                        key={cycle.id}
                        type="button"
                        onClick={() => setSelectedCycleId(cycle.id)}
                        className={`w-full h-10 px-3 rounded-xl text-xs font-semibold text-left transition-colors border flex items-center justify-between gap-2 cursor-pointer ${
                          isSelected
                            ? 'bg-[#FFF1F2] text-[#DC2626] border-[#DC2626]/40'
                            : 'bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#334155] border-[#E2E8F0]'
                        }`}
                      >
                        <span className="truncate">{cycle.name}</span>
                        {cycle.badge && (
                          <span className="font-mono tabular text-[11px] font-bold text-[#DC2626] shrink-0">
                            {cycle.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Pricing Estimation Card (5 Cols) */}
          <div className="lg:col-span-5 bg-[#0F172A] text-white rounded-2xl p-6 sm:p-7 border border-slate-800 sticky top-28 space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <span className="text-sm font-bold text-white">Bảng dự toán chi tiết</span>
              <span className="text-xs font-mono text-slate-400">Biểu phí 2026</span>
            </div>

            <dl className="space-y-2.5 text-[13px]">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Môn học &amp; khối</dt>
                <dd className="font-semibold text-white text-right">
                  {calculatedPlan.subject} · {calculatedPlan.grade}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Mô hình lớp</dt>
                <dd className="font-semibold text-white text-right">{calculatedPlan.format}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Tổng số buổi</dt>
                <dd className="font-mono tabular text-white">
                  {calculatedPlan.totalSessions} buổi ({calculatedPlan.frequency}/tuần)
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Kỳ thanh toán</dt>
                <dd className="font-semibold text-white">{calculatedPlan.cycle}</dd>
              </div>
            </dl>

            <div className="p-4 rounded-xl bg-slate-800/70 border border-slate-700/80 space-y-3">
              <div className="flex justify-between text-xs text-slate-400">
                <span>Học phí niêm yết</span>
                <span className={`font-mono tabular ${calculatedPlan.discountRate > 0 ? 'line-through text-slate-500' : 'text-white'}`}>
                  {formatVND(calculatedPlan.originalPrice)}
                </span>
              </div>

              {calculatedPlan.discountRate > 0 && (
                <div className="flex justify-between text-xs text-emerald-400 font-medium">
                  <span>Ưu đãi đóng theo kỳ ({(calculatedPlan.discountRate * 100).toFixed(0)}%)</span>
                  <span className="font-mono tabular">
                    -{formatVND(calculatedPlan.originalPrice - calculatedPlan.finalPrice)}
                  </span>
                </div>
              )}

              <div className="pt-3 border-t border-slate-700/80 flex items-baseline justify-between gap-2">
                <div>
                  <span className="text-xs text-slate-300 block">Học phí thực thu</span>
                  <span className="text-xs font-mono tabular text-slate-400">
                    {formatVND(calculatedPlan.pricePerSession)} / buổi
                  </span>
                </div>
                <span className="text-2xl sm:text-[28px] font-bold font-mono tabular text-white">
                  {formatVND(calculatedPlan.finalPrice)}
                </span>
              </div>
            </div>

            <ul className="space-y-2 text-xs text-slate-300">
              <li className="flex items-start gap-2">
                <Check className="w-3.5 h-3.5 text-[#FB923C] shrink-0 mt-0.5" strokeWidth={2} />
                <span>Bao gồm 1 buổi kiểm tra năng lực đầu vào và học thử</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-3.5 h-3.5 text-[#FB923C] shrink-0 mt-0.5" strokeWidth={2} />
                <span>Hoàn trả học phí cho các buổi chưa sử dụng theo quy định học vụ</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-3.5 h-3.5 text-[#FB923C] shrink-0 mt-0.5" strokeWidth={2} />
                <span>Lưu trữ tài liệu, đề thi và video buổi học trên cổng học viên</span>
              </li>
            </ul>

            <button
              type="button"
              onClick={handleApplyPlan}
              className="w-full h-11 px-5 rounded-xl btn-accent text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Áp dụng gói này vào đăng ký tư vấn</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

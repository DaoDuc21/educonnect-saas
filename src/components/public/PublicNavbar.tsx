'use client';

import React, { useState } from 'react';
import { ChevronRight, Menu, X, PhoneCall, ArrowRight } from 'lucide-react';
import { BrandMark } from '@/components/shared/BrandMark';

interface PublicNavbarProps {
  onOpenLogin: () => void;
  onExploreCourses?: () => void;
}

export function PublicNavbar({ onOpenLogin }: PublicNavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { href: '#courses', label: 'Chương trình học' },
    { href: '#ecosystem', label: 'Hệ sinh thái' },
    { href: '#tuition-calculator', label: 'Dự toán học phí' },
    { href: '#tutors', label: 'Đội ngũ giảng viên' },
    { href: '#reviews', label: 'Thành tích học viên' },
  ];

  return (
    <div className="sticky top-0 z-40">
      {/* Top Announcement Bar (ZIM Academy style) */}
      <div className="bg-[#0F172A] text-slate-200 text-xs">
        <div className="max-w-7xl mx-auto px-6 h-9 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#DC2626] text-white text-[10px] font-semibold shrink-0">
              Khai giảng 2026
            </span>
            <span className="truncate text-slate-300">
              Mở đăng ký lớp IELTS, Toán vào 10 chuyên và THPT Quốc gia · Kiểm tra năng lực đầu vào miễn phí
            </span>
          </div>
          <div className="hidden md:flex items-center gap-4 shrink-0 text-slate-300">
            <a
              href="tel:19008888"
              className="inline-flex items-center gap-1.5 font-mono tabular hover:text-white transition-colors"
            >
              <PhoneCall className="w-3.5 h-3.5 text-[#EA580C]" strokeWidth={1.75} />
              <span>1900 8888</span>
            </a>
            <span className="text-slate-600">|</span>
            <a href="#register" className="font-medium text-white hover:text-orange-300 transition-colors">
              Đặt lịch test ngay
            </a>
          </div>
        </div>
      </div>

      {/* Main Warm Glass Header */}
      <header className="bg-[#FFFBF8]/82 backdrop-blur-md border-b border-[#0F172A]/[0.06]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <a
            href="#"
            className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] focus-visible:ring-offset-2 rounded-lg"
          >
            <BrandMark size="sm" subtitle="Học viện & điều phối học tập" surface="light" />
          </a>

          <nav aria-label="Điều hướng chính" className="hidden lg:flex items-center gap-1 text-[13.5px] font-medium text-[#475569]">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="px-3 py-2 rounded-lg hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            <a
              href="#register"
              className="hidden sm:inline-flex items-center justify-center h-9 px-3.5 rounded-lg text-[13px] font-semibold text-[#DC2626] hover:bg-[#FFF1F2] transition-colors"
            >
              Kiểm tra trình độ
            </a>

            <button
              type="button"
              onClick={onOpenLogin}
              className="hidden sm:inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-lg btn-ink text-[13px] font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] focus-visible:ring-offset-2"
            >
              <span>Đăng nhập</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden w-9 h-9 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] hover:bg-[#F8FAFC] transition-colors"
              aria-label="Mở menu điều hướng"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" strokeWidth={1.75} /> : <Menu className="w-4 h-4" strokeWidth={1.75} />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden bg-white border-b border-[#E2E8F0] px-6 py-4 shadow-float">
            <div className="flex flex-col space-y-1">
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2.5 text-sm font-medium text-[#0F172A] hover:text-[#DC2626] transition-colors border-b border-[#F1F5F9] flex items-center justify-between"
                >
                  <span>{link.label}</span>
                  <ChevronRight className="w-4 h-4 text-[#64748B]" strokeWidth={1.5} />
                </a>
              ))}

              <div className="pt-3 flex flex-col gap-2">
                <a
                  href="#register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="h-10 rounded-lg btn-accent text-sm font-semibold flex items-center justify-center"
                >
                  Đăng ký kiểm tra trình độ
                </a>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenLogin();
                  }}
                  className="w-full h-10 rounded-lg btn-ink text-sm font-semibold"
                >
                  Đăng nhập cổng học tập
                </button>
              </div>
            </div>
          </div>
        )}
      </header>
    </div>
  );
}

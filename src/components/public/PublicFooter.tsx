'use client';

import React from 'react';
import Link from 'next/link';
import { Phone, Mail, MapPin, ArrowUpRight } from 'lucide-react';
import { BrandMark } from '@/components/shared/BrandMark';

export function PublicFooter() {
  return (
    <footer className="bg-[#0F172A] text-slate-300 pt-16 pb-10 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-slate-800">
          <div className="space-y-4">
            <BrandMark size="md" subtitle="Học viện & điều phối học tập" surface="dark" />
            <p className="text-[13px] leading-relaxed text-slate-400">
              Hệ thống đào tạo cá nhân hóa 1:1 và nhóm nhỏ cho các kỳ thi IELTS, tuyển sinh lớp 10 và THPT Quốc gia, đồng bộ lịch học, chấm bài và báo cáo phụ huynh trên một nền tảng.
            </p>
          </div>

          <div className="space-y-3">
            <h4 className="text-[13px] font-semibold text-white">Chương trình đào tạo</h4>
            <ul className="space-y-2.5 text-[13px] text-slate-400">
              <li>
                <a href="#courses" className="hover:text-white transition-colors">
                  Luyện thi IELTS học thuật (4 kỹ năng)
                </a>
              </li>
              <li>
                <a href="#courses" className="hover:text-white transition-colors">
                  Toán &amp; Lý ôn thi THPT Quốc gia &amp; ĐGNL
                </a>
              </li>
              <li>
                <a href="#courses" className="hover:text-white transition-colors">
                  Luyện thi vào lớp 10 chuyên
                </a>
              </li>
              <li>
                <a href="#courses" className="hover:text-white transition-colors">
                  Gia sư kèm riêng 1:1 theo mục tiêu
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-[13px] font-semibold text-white">Hệ sinh thái học tập</h4>
            <ul className="space-y-2.5 text-[13px] text-slate-400">
              <li>
                <a href="#ecosystem" className="hover:text-white transition-colors">
                  Mô hình Personalized Learning
                </a>
              </li>
              <li>
                <a href="#tuition-calculator" className="hover:text-white transition-colors">
                  Công cụ dự toán học phí
                </a>
              </li>
              <li>
                <a href="#tutors" className="hover:text-white transition-colors">
                  Đội ngũ giảng viên chuyên môn
                </a>
              </li>
              <li>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1 text-[#FB923C] font-medium hover:text-orange-300 transition-colors"
                >
                  <span>Cổng đăng nhập học viên &amp; gia sư</span>
                  <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-[13px] font-semibold text-white">Liên hệ tuyển sinh</h4>
            <ul className="space-y-2.5 text-[13px] text-slate-400">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" strokeWidth={1.5} />
                <span>Tầng 4, Tòa nhà Giáo dục, Quận Cầu Giấy, Hà Nội</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#EA580C] shrink-0" strokeWidth={1.5} />
                <a href="tel:19008888" className="font-mono tabular text-white hover:text-orange-300 transition-colors">
                  1900 8888 (08:00 – 21:00)
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#EA580C] shrink-0" strokeWidth={1.5} />
                <a href="mailto:tuyensinh@educonnect.vn" className="hover:text-white transition-colors">
                  tuyensinh@educonnect.vn
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>© 2026 EduConnect. Hệ thống Đào tạo &amp; Điều phối Học tập.</p>
          <div className="flex items-center gap-5">
            <a href="#ecosystem" className="hover:text-slate-300 transition-colors">Quy định học vụ</a>
            <a href="#register" className="hover:text-slate-300 transition-colors">Tư vấn tuyển sinh</a>
          </div>
        </div>
      </div>
    </footer>
  );
}

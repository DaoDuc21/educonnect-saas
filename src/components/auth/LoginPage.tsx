'use client';

import React, { useState } from 'react';
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  KeyRound,
  ShieldCheck,
} from 'lucide-react';
import { AuthUser } from '@/types';
import { useToast } from '../shared/ToastNotification';
import { apiClient } from '@/lib/apiClient';
import { BrandMark } from '../shared/BrandMark';
import { AmbientMeshBackground } from '../shared/AmbientMeshBackground';

interface RoleDirectoryItem {
  id: string;
  email: string;
  name: string;
  avatar: string;
  badge: string;
  description: string;
}

const ROLE_DIRECTORY: RoleDirectoryItem[] = [
  {
    id: 'adm-1',
    email: 'dang.pham@educonnect.vn',
    name: 'Phạm Hồng Đăng',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80',
    badge: 'Chủ trung tâm',
    description: 'Toàn quyền học vụ, tài chính, đối soát VietQR và phân quyền',
  },
  {
    id: 'adm-2',
    email: 'huong.vu@educonnect.vn',
    name: 'Vũ Thu Hương',
    avatar: 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=150&auto=format&fit=crop&q=80',
    badge: 'Điều phối học vụ',
    description: 'Xếp lịch, duyệt đăng ký khóa học, quản lý học sinh và gia sư',
  },
  {
    id: 'adm-4',
    email: 'duc.do@educonnect.vn',
    name: 'Đỗ Minh Đức',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    badge: 'Tư vấn tuyển sinh',
    description: 'Tiếp nhận học viên mới và gửi yêu cầu cấp tài khoản',
  },
  {
    id: 'tut-1',
    email: 'hoang.tran@educonnect.vn',
    name: 'Thầy Trần Huy Hoàng',
    avatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80',
    badge: 'Giảng viên',
    description: 'Điểm danh, giao và chấm Rubric, soạn Quiz và theo dõi thù lao',
  },
  {
    id: 'stu-1',
    email: 'quan.nguyen@educonnect.vn',
    name: 'Nguyễn Minh Quân',
    avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80',
    badge: 'Học sinh',
    description: 'Thời khóa biểu, phòng học trực tuyến, bài tập và học phí',
  },
  {
    id: 'par-2',
    email: 'my.hoang@educonnect.vn',
    name: 'Chị Hoàng Thảo My',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80',
    badge: 'Phụ huynh',
    description: 'Theo dõi tiến độ các con, sổ liên lạc và thanh toán học phí',
  },
];

interface LoginPageProps {
  onLoginSuccess: (user: AuthUser, redirectPath: string) => void;
  onBackToHome: () => void;
}

export function LoginPage({ onLoginSuccess, onBackToHome }: LoginPageProps) {
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      showToast('Vui lòng nhập đầy đủ email và mật khẩu.', 'warning');
      return;
    }

    setIsLoading(true);
    try {
      const res = await apiClient.post<{
        success: boolean;
        user: AuthUser;
        redirectPath: string;
      }>('/api/auth/login', { email: email.trim(), password });

      showToast(`Đăng nhập thành công với tài khoản ${res.user.name}.`, 'success');
      onLoginSuccess(res.user, res.redirectPath);
    } catch (err: any) {
      showToast(err.message || 'Email hoặc mật khẩu chưa chính xác.', 'warning');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectEmail = (item: RoleDirectoryItem) => {
    setEmail(item.email);
    showToast(`Đã điền email ${item.email}. Nhập mật khẩu để tiếp tục.`, 'info');
  };

  return (
    <div className="min-h-screen relative overflow-hidden login-aura-canvas text-[#0F172A] flex flex-col justify-between p-4 sm:p-6 lg:p-8">
      <AmbientMeshBackground variant="login" />

      {/* Top Bar */}
      <div className="max-w-5xl w-full mx-auto flex flex-wrap items-center justify-between gap-3 pb-4 relative z-10">
        <button
          type="button"
          onClick={onBackToHome}
          className="inline-flex items-center gap-2 h-9 px-3.5 rounded-xl bg-white border border-[#E2E8F0] text-[13px] font-semibold text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
          <span>Về trang chủ</span>
        </button>

        <div className="inline-flex items-center gap-2 text-xs text-[#64748B]">
          <ShieldCheck className="w-4 h-4 text-[#16A34A]" strokeWidth={1.75} />
          <span>Phiên đăng nhập HttpOnly &amp; phân quyền máy chủ</span>
        </div>
      </div>

      {/* Main Login Container */}
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 my-auto relative z-10 animate-fade-in-soft">
        {/* Left: White Crisp Form */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] shadow-soft p-6 sm:p-8 lg:p-10 flex flex-col justify-between">
          <div>
            <div className="mb-8">
              <BrandMark size="md" subtitle="Cổng đăng nhập học tập & điều hành" surface="light" />
            </div>

            <div className="mb-7">
              <h1 className="text-2xl sm:text-[28px] font-bold tracking-[-0.02em] text-[#0F172A] leading-tight">
                Đăng nhập vào EduConnect
              </h1>
              <p className="text-sm text-[#475569] mt-2 leading-relaxed">
                Sử dụng tài khoản do phòng Học vụ cấp để truy cập lịch học, tài liệu và báo cáo tiến độ.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-[13px] font-semibold text-[#0F172A] mb-1.5">
                  Email đăng nhập
                </label>
                <div className="relative">
                  <input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="username"
                    placeholder="name@educonnect.vn"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-11 pl-10 pr-3.5 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626] transition-colors"
                  />
                  <Mail className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.75} />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="login-password" className="block text-[13px] font-semibold text-[#0F172A]">
                    Mật khẩu
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      showToast('Liên hệ phòng Học vụ (1900 8888) để đặt lại mật khẩu.', 'info')
                    }
                    className="text-xs font-semibold text-[#DC2626] hover:text-[#B91C1C] transition-colors cursor-pointer"
                  >
                    Quên mật khẩu
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    placeholder="Nhập mật khẩu"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full h-11 pl-10 pr-10 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#DC2626]/20 focus:border-[#DC2626] transition-colors"
                  />
                  <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.75} />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] p-1 transition-colors cursor-pointer"
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" strokeWidth={1.75} /> : <Eye className="w-4 h-4" strokeWidth={1.75} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full h-11 mt-2 rounded-xl btn-accent text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/80 border-t-transparent rounded-full animate-spin" />
                    <span>Đang xác thực</span>
                  </>
                ) : (
                  <>
                    <span>Đăng nhập</span>
                    <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                  </>
                )}
              </button>
            </form>
          </div>

          <div className="pt-6 mt-8 border-t border-[#F1F5F9] flex items-center justify-between text-xs text-[#64748B]">
            <span>Mật khẩu bảo vệ bằng scrypt</span>
            <span className="font-mono">EduConnect</span>
          </div>
        </div>

        {/* Right: Role Directory (Modern Slate #0F172A) */}
        <div className="lg:col-span-5 bg-[#0F172A] text-white rounded-2xl border border-slate-800 p-6 sm:p-7 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-400 mb-3">
              <KeyRound className="w-4 h-4 text-[#FB923C]" strokeWidth={1.75} />
              <span>Danh mục tài khoản thử nghiệm</span>
            </div>

            <h2 className="text-lg font-bold text-white leading-snug">
              Chọn nhanh vai trò để điền email
            </h2>
            <p className="text-[13px] text-slate-400 mt-1.5 leading-relaxed">
              Nhấn vào một vai trò để điền sẵn email vào biểu mẫu, sau đó nhập mật khẩu được cấp để kiểm tra phân quyền.
            </p>

            <div className="space-y-2 mt-5">
              {ROLE_DIRECTORY.map((item) => {
                const isSelected = email.trim().toLowerCase() === item.email.toLowerCase();
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectEmail(item)}
                    className={`w-full text-left p-3 rounded-xl border transition-colors flex items-start gap-3 cursor-pointer ${
                      isSelected
                        ? 'bg-slate-800 border-[#DC2626] text-white'
                        : 'bg-slate-800/50 border-slate-700/70 hover:bg-slate-800 hover:border-slate-600 text-white'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.avatar}
                      alt={item.name}
                      className="w-9 h-9 rounded-lg object-cover shrink-0 border border-slate-700"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-white truncate">
                          {item.name}
                        </span>
                        <span
                          className={`text-[11px] shrink-0 font-mono ${
                            isSelected ? 'text-[#FB923C]' : 'text-slate-400'
                          }`}
                        >
                          {item.badge}
                        </span>
                      </div>
                      <p className="text-[11px] font-mono text-slate-400 truncate mt-0.5">
                        {item.email}
                      </p>
                      <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                        {item.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-800 text-[11px] text-slate-500 leading-relaxed">
            Mật khẩu tài khoản kiểm thử không hiển thị công khai trên giao diện. Sử dụng mật khẩu chuẩn của môi trường nội bộ.
          </div>
        </div>
      </div>

      {/* Bottom meta */}
      <div className="max-w-5xl w-full mx-auto pt-4 flex items-center justify-between text-xs text-[#64748B] relative z-10">
        <span>© 2026 EduConnect</span>
        <span>Hỗ trợ học vụ: 1900 8888</span>
      </div>
    </div>
  );
}

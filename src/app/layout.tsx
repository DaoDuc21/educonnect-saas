import './globals.css';
import type { Metadata, Viewport } from 'next';
import { ToastProvider } from '@/components/shared/ToastNotification';
import { AuthProvider } from '@/components/providers/AuthProvider';

export const metadata: Metadata = {
  title: 'EduConnect — Hệ thống Đào tạo & Điều phối Học tập Cá nhân hóa',
  description: 'Nền tảng luyện thi IELTS, Toán chuyên, THPT Quốc gia và điều phối gia sư 1:1 theo lộ trình cá nhân hóa',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#FFFFFF',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi">
      <body className="min-h-screen bg-[#F8FAFC] text-[#0F172A] antialiased selection:bg-[#DC2626] selection:text-white">
        <ToastProvider>
          <AuthProvider>{children}</AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}

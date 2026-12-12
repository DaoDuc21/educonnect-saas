import Link from 'next/link';
import { Compass, ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#F5F3EF] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-slate-200 shadow-soft text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-slate-900 text-amber-300 flex items-center justify-center mx-auto">
          <Compass className="w-7 h-7" />
        </div>
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-slate-400">404</span>
          <h1 className="text-2xl font-black text-slate-900 mt-1">Không tìm thấy trang</h1>
          <p className="text-xs text-slate-500 mt-2">
            Đường dẫn bạn yêu cầu không tồn tại hoặc đã được chuyển sang phân hệ khác.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-slate-900 hover:bg-black text-white text-xs font-bold transition-all"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay về Trang chủ</span>
        </Link>
      </div>
    </div>
  );
}

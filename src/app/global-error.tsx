'use client';

import React from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="vi">
      <body className="bg-[#F5F3EF] min-h-screen flex items-center justify-center p-6 font-sans">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-slate-200 shadow-lg text-center space-y-4">
          <h2 className="text-xl font-black text-slate-900">Lỗi hệ thống nghiêm trọng</h2>
          <p className="text-xs text-slate-600">{error.message || 'Vui lòng tải lại ứng dụng.'}</p>
          <button
            type="button"
            onClick={reset}
            className="px-6 py-2.5 rounded-full bg-slate-900 text-white text-xs font-bold"
          >
            Khôi phục ứng dụng
          </button>
        </div>
      </body>
    </html>
  );
}

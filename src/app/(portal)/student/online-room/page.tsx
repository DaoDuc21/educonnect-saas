'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { Video, ExternalLink } from 'lucide-react';
import { apiClient } from '@/lib/apiClient';
import { ScheduleEvent } from '@/types';
import { sanitizeExternalUrl } from '@/lib/utils';

const OnlineClassModal = dynamic(
  () => import('@/components/student/OnlineClassModal').then((m) => m.OnlineClassModal),
  { ssr: false }
);

export default function StudentOnlineRoomPage() {
  const [events, setEvents] = useState<ScheduleEvent[]>(
    () => apiClient.peek<{ success: boolean; data: ScheduleEvent[] }>('/api/schedule')?.data || []
  );
  const [selectedEvent, setSelectedEvent] = useState<ScheduleEvent | null>(
    () => apiClient.peek<{ success: boolean; data: ScheduleEvent[] }>('/api/schedule')?.data?.[0] || null
  );
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    apiClient
      .get<{ success: boolean; data: ScheduleEvent[] }>('/api/schedule')
      .then((res) => {
        const list = res.data || [];
        setEvents(list);
        if (list[0]) setSelectedEvent(list[0]);
      })
      .catch(() => {});
  }, []);

  const meetUrl =
    sanitizeExternalUrl(selectedEvent?.onlineMeetingUrl) || 'https://meet.google.com/edu-math-12a';

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-3xl p-6 sm:p-10 border border-slate-200/80 shadow-soft text-center space-y-5">
        <div className="w-16 h-16 rounded-full bg-slate-900 text-white flex items-center justify-center mx-auto shadow-md">
          <Video className="w-8 h-8 text-amber-300" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-900">Phòng Học Trực Tuyến Tương Tác 2.0</h2>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Tích hợp Bảng trắng vẽ HTML5 Canvas lưu theo buổi học, trình chiếu slide bài giảng và thảo luận lớp học.
          </p>
        </div>

        {events.length > 0 && (
          <div className="max-w-md mx-auto text-left">
            <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
              Chọn buổi học tham gia
            </label>
            <select
              value={selectedEvent?.id || ''}
              onChange={(e) => setSelectedEvent(events.find((x) => x.id === e.target.value) || null)}
              className="w-full bg-[#F5F3EF] border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-900"
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title} ({ev.dateStr} • {ev.startTime})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex items-center justify-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            className="px-6 py-3 rounded-full bg-slate-900 hover:bg-black text-white text-xs font-bold shadow-soft flex items-center gap-2 transition-all active:scale-95"
          >
            <Video className="w-4 h-4 text-amber-300" />
            <span>Mở Phòng Học Ảo Tương Tác</span>
          </button>

          <a
            href={meetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-6 py-3 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md flex items-center gap-2 transition-all active:scale-95"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Chuyển Sang Google Meet Trực Tiếp</span>
          </a>
        </div>
      </div>

      {isOpen && (
        <OnlineClassModal
          isOpen={isOpen}
          onClose={() => setIsOpen(false)}
          classTitle={selectedEvent?.title || 'Phòng Học Trực Tuyến EduConnect'}
          tutorName={selectedEvent?.tutorName || 'Giảng viên EduConnect'}
          meetUrl={meetUrl}
          event={selectedEvent}
          onEventUpdated={(updated) => {
            setSelectedEvent(updated);
            setEvents((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
          }}
        />
      )}
    </div>
  );
}

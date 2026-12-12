'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Mic,
  MicOff,
  Video as VideoIcon,
  VideoOff,
  Share2,
  MessageSquare,
  Users,
  Hand,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Send,
  Plus,
} from 'lucide-react';
import { ScheduleEvent, SlidePage, WhiteboardData } from '@/types';
import { apiClient } from '@/lib/apiClient';
import { sanitizeExternalUrl } from '@/lib/utils';
import { useToast } from '../shared/ToastNotification';
import { WhiteboardCanvas } from './WhiteboardCanvas';

interface OnlineClassModalProps {
  isOpen: boolean;
  onClose: () => void;
  classTitle?: string;
  tutorName?: string;
  meetUrl?: string;
  event?: ScheduleEvent | null;
  canEdit?: boolean;
  currentUserName?: string;
  onEventUpdated?: (updated: ScheduleEvent) => void;
}

interface FloatingReaction {
  id: string;
  emoji: string;
  leftPercent: number;
}

export function OnlineClassModal({
  isOpen,
  onClose,
  classTitle = 'Phòng Học Trực Tuyến EduConnect',
  tutorName = 'Giảng viên EduConnect',
  meetUrl,
  event = null,
  canEdit = false,
  currentUserName = 'Bạn',
  onEventUpdated,
}: OnlineClassModalProps) {
  const { showToast } = useToast();
  const [micOn, setMicOn] = useState(true);
  const [videoOn, setVideoOn] = useState(true);
  const [handRaised, setHandRaised] = useState(false);
  const [chatMessage, setChatMessage] = useState('');
  const [activeView, setActiveView] = useState<'whiteboard' | 'slide' | 'roster'>('whiteboard');
  const [currentSlideIdx, setCurrentSlideIdx] = useState(0);
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);
  const [slides, setSlides] = useState<SlidePage[]>([]);
  const [isAddingSlide, setIsAddingSlide] = useState(false);
  const [newSlideTitle, setNewSlideTitle] = useState('');
  const [newSlideBullets, setNewSlideBullets] = useState('');
  const [chatLog, setChatLog] = useState<{ sender: string; text: string; time: string }[]>([]);

  const displayTitle = event?.title || classTitle;
  const displayTutor = event?.tutorName || tutorName;
  const safeMeetUrl = sanitizeExternalUrl(event?.onlineMeetingUrl || meetUrl);
  const rosterNames = event?.studentNames || [];

  useEffect(() => {
    if (!isOpen) return;
    const defaultSlides: SlidePage[] = [
      {
        id: 'sl-1',
        badge: 'Nội dung trọng tâm',
        title: displayTitle,
        bullets: [
          `Giảng viên phụ trách: ${displayTutor}`,
          'Theo dõi bảng viết trực quan và ghi chú các bước biến đổi chính.',
          'Đặt câu hỏi qua hộp thoại thảo luận bên phải bất kỳ lúc nào.',
        ],
      },
    ];
    setSlides(event?.slidesData && event.slidesData.length > 0 ? event.slidesData : defaultSlides);
    setCurrentSlideIdx(0);
    setIsAddingSlide(false);
  }, [isOpen, event, displayTitle, displayTutor]);

  useEffect(() => {
    if (reactions.length === 0) return;
    const timer = setTimeout(() => {
      setReactions((prev) => prev.slice(1));
    }, 2200);
    return () => clearTimeout(timer);
  }, [reactions]);

  if (!isOpen) return null;

  const handleSaveWhiteboard = async (wb: WhiteboardData) => {
    if (!event?.id) {
      showToast('Đã lưu tạm nét vẽ trên trình duyệt.', 'info');
      return;
    }
    try {
      const res = await apiClient.patch<{ success: boolean; data: ScheduleEvent }>(
        `/api/schedule/${encodeURIComponent(event.id)}`,
        { whiteboardData: wb }
      );
      onEventUpdated?.(res.data);
      showToast('Đã lưu Bảng viết lên máy chủ cho buổi học!', 'success');
    } catch (err: any) {
      showToast(err.message || 'Không thể lưu bảng viết.', 'warning');
    }
  };

  const handleAddSlide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSlideTitle.trim()) return;
    const nextSlides: SlidePage[] = [
      ...slides,
      {
        id: `sl-${Date.now()}`,
        badge: `Slide ${slides.length + 1}`,
        title: newSlideTitle.trim(),
        bullets: newSlideBullets
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
      },
    ];
    setSlides(nextSlides);
    setCurrentSlideIdx(nextSlides.length - 1);
    setNewSlideTitle('');
    setNewSlideBullets('');
    setIsAddingSlide(false);

    if (event?.id) {
      try {
        const res = await apiClient.patch<{ success: boolean; data: ScheduleEvent }>(
          `/api/schedule/${encodeURIComponent(event.id)}`,
          { slidesData: nextSlides }
        );
        onEventUpdated?.(res.data);
        showToast('Đã lưu Slide mới vào buổi học!', 'success');
      } catch (err: any) {
        showToast(err.message || 'Không thể lưu slide.', 'warning');
      }
    }
  };

  const handleSendMessage = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!chatMessage.trim()) return;
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setChatLog((prev) => [...prev, { sender: currentUserName, text: chatMessage.trim(), time: timeStr }]);
    setChatMessage('');
  };

  const handleQuickChat = (text: string) => {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setChatLog((prev) => [...prev, { sender: currentUserName, text, time: timeStr }]);
  };

  const triggerReaction = (emoji: string) => {
    const newReaction: FloatingReaction = {
      id: Date.now().toString(36) + Math.random().toString(36).substring(2),
      emoji,
      leftPercent: 20 + Math.random() * 60,
    };
    setReactions((prev) => [...prev, newReaction]);
  };

  const toggleHand = () => {
    setHandRaised(!handRaised);
    showToast(handRaised ? 'Đã hạ tay xuống' : 'Đã giơ tay xin phát biểu!', 'info');
  };

  const activeSlide = slides[currentSlideIdx] || slides[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 md:p-6 bg-black/85 backdrop-blur-md animate-in fade-in">
      <div
        className="bg-slate-950 text-white w-full max-w-5xl h-full sm:h-[90vh] sm:rounded-3xl overflow-hidden shadow-2xl flex flex-col border border-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Bar */}
        <div className="px-3 sm:px-5 py-3 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[11px] font-bold shrink-0">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
              <span>LIVE</span>
            </div>

            <div className="truncate">
              <h3 className="font-bold text-xs sm:text-sm tracking-wide text-white truncate">{displayTitle}</h3>
              <p className="text-[10px] text-slate-400 truncate">
                Chủ phòng: <strong className="text-amber-300">{displayTutor}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {safeMeetUrl && (
              <a
                href={safeMeetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 sm:px-3.5 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] sm:text-xs font-bold shadow-md flex items-center gap-1 transition-all group"
                title="Mở phòng Google Meet liên kết với lớp học"
              >
                <VideoIcon className="w-3.5 h-3.5 text-amber-300" />
                <span className="hidden xs:inline sm:inline">Google Meet</span>
                <ExternalLink className="w-3 h-3 text-white/80" />
              </a>
            )}

            <div className="hidden sm:flex items-center gap-1 bg-slate-800/80 p-0.5 rounded-xl text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveView('whiteboard')}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  activeView === 'whiteboard' ? 'bg-amber-400 text-slate-950 font-bold' : 'text-slate-300 hover:text-white'
                }`}
              >
                Bảng viết
              </button>
              <button
                type="button"
                onClick={() => setActiveView('slide')}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  activeView === 'slide' ? 'bg-amber-400 text-slate-950 font-bold' : 'text-slate-300 hover:text-white'
                }`}
              >
                Slide
              </button>
              <button
                type="button"
                onClick={() => setActiveView('roster')}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  activeView === 'roster' ? 'bg-amber-400 text-slate-950 font-bold' : 'text-slate-300 hover:text-white'
                }`}
              >
                Sĩ số ({rosterNames.length})
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 hover:text-white transition-colors ml-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile View Selector Bar */}
        <div className="sm:hidden flex items-center justify-around bg-slate-900 border-b border-slate-800 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveView('whiteboard')}
            className={`flex-1 py-1 text-center rounded-lg ${
              activeView === 'whiteboard' ? 'bg-amber-400 text-slate-950 font-bold' : 'text-slate-400'
            }`}
          >
            Bảng viết
          </button>
          <button
            type="button"
            onClick={() => setActiveView('slide')}
            className={`flex-1 py-1 text-center rounded-lg ${
              activeView === 'slide' ? 'bg-amber-400 text-slate-950 font-bold' : 'text-slate-400'
            }`}
          >
            Slide
          </button>
          <button
            type="button"
            onClick={() => setActiveView('roster')}
            className={`flex-1 py-1 text-center rounded-lg ${
              activeView === 'roster' ? 'bg-amber-400 text-slate-950 font-bold' : 'text-slate-400'
            }`}
          >
            Sĩ số ({rosterNames.length})
          </button>
        </div>

        {/* Main Body */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 overflow-hidden">
          <div className="lg:col-span-2 p-3 sm:p-4 flex flex-col justify-between relative bg-gradient-to-b from-slate-950 to-black overflow-hidden">
            {/* Floating Reactions Overlay */}
            <div className="absolute inset-0 pointer-events-none z-30 overflow-hidden">
              {reactions.map((r) => (
                <div
                  key={r.id}
                  style={{
                    left: `${r.leftPercent}%`,
                    bottom: '80px',
                    animation: 'floatUpAndFade 2s ease-out forwards',
                  }}
                  className="absolute text-4xl select-none"
                >
                  {r.emoji}
                </div>
              ))}
            </div>

            {/* Stage */}
            <div className="flex-1 rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden relative flex flex-col">
              {activeView === 'whiteboard' && (
                <WhiteboardCanvas
                  initialData={event?.whiteboardData}
                  canSave={Boolean(event?.id)}
                  onSave={handleSaveWhiteboard}
                />
              )}

              {activeView === 'slide' && (
                <div className="w-full h-full flex flex-col items-center justify-between p-6 bg-slate-900 overflow-y-auto">
                  <div className="w-full flex items-center justify-between text-xs text-slate-400 border-b border-slate-800 pb-2">
                    <span className="font-bold text-white flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4 text-amber-400" />
                      {displayTitle}
                    </span>
                    <div className="flex items-center gap-2">
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => setIsAddingSlide(!isAddingSlide)}
                          className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-bold text-[11px] flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3" />
                          <span>{isAddingSlide ? 'Đóng' : 'Thêm Slide'}</span>
                        </button>
                      )}
                      <span>
                        Trang {currentSlideIdx + 1} / {Math.max(1, slides.length)}
                      </span>
                    </div>
                  </div>

                  {isAddingSlide ? (
                    <form onSubmit={handleAddSlide} className="w-full max-w-md space-y-3 my-auto">
                      <input
                        type="text"
                        required
                        value={newSlideTitle}
                        onChange={(e) => setNewSlideTitle(e.target.value)}
                        placeholder="Tiêu đề Slide..."
                        className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                      />
                      <textarea
                        rows={4}
                        value={newSlideBullets}
                        onChange={(e) => setNewSlideBullets(e.target.value)}
                        placeholder="Mỗi gạch đầu dòng một dòng..."
                        className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                      />
                      <button
                        type="submit"
                        className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                      >
                        Lưu Slide vào buổi học
                      </button>
                    </form>
                  ) : activeSlide ? (
                    <div className="my-auto text-center space-y-3 max-w-lg">
                      <span className="px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-bold">
                        {activeSlide.badge}
                      </span>
                      <h3 className="text-xl font-black text-white">{activeSlide.title}</h3>
                      <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 text-left text-xs text-slate-300 space-y-2">
                        {activeSlide.bullets.map((b, i) => (
                          <p key={i}>• {b}</p>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setCurrentSlideIdx((prev) => Math.max(0, prev - 1))}
                      className="p-2 rounded-full bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white"
                      disabled={currentSlideIdx <= 0}
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="text-xs font-bold text-slate-400">Trang {currentSlideIdx + 1}</span>
                    <button
                      type="button"
                      onClick={() => setCurrentSlideIdx((prev) => Math.min(slides.length - 1, prev + 1))}
                      className="p-2 rounded-full bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white"
                      disabled={currentSlideIdx >= slides.length - 1}
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {activeView === 'roster' && (
                <div className="w-full h-full p-6 bg-slate-900 flex flex-col justify-start overflow-y-auto">
                  <h4 className="font-bold text-sm text-white mb-4 flex items-center gap-2">
                    <Users className="w-4 h-4 text-amber-400" />
                    <span>Danh Sách Thành Viên Tham Gia ({rosterNames.length + 1})</span>
                  </h4>
                  <div className="space-y-2.5">
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center text-xs font-black">
                          GV
                        </div>
                        <div>
                          <p className="text-xs font-bold text-white">{displayTutor} (Chủ trì)</p>
                          <span className="text-[10px] text-amber-400">Giảng viên phụ trách</span>
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">
                        Đang giảng dạy
                      </span>
                    </div>

                    {rosterNames.length === 0 ? (
                      <p className="text-xs text-slate-400 italic py-4 text-center">
                        Chưa có danh sách học sinh cụ thể được gắn cho buổi học này.
                      </p>
                    ) : (
                      rosterNames.map((stuName, idx) => (
                        <div
                          key={`${stuName}-${idx}`}
                          className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-xs font-bold text-white">
                              {stuName.trim().slice(-2).toUpperCase()}
                            </div>
                            <div>
                              <p className="text-xs font-bold text-white">{stuName}</p>
                              <span className="text-[10px] text-slate-400">Học viên lớp</span>
                            </div>
                          </div>
                          <span className="text-[11px] text-slate-400">Học viên</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Control Bar */}
            <div className="pt-2 pb-1 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 bg-slate-900/90 border border-slate-800 px-2 sm:px-3 py-1 rounded-full overflow-x-auto max-w-[200px] sm:max-w-none">
                <span className="text-[11px] font-bold text-slate-400 mr-1 hidden md:inline">Cảm xúc:</span>
                {[
                  { emoji: '👍', label: 'Like' },
                  { emoji: '❤️', label: 'Thả tim' },
                  { emoji: '👏', label: 'Vỗ tay' },
                  { emoji: '🔥', label: 'Nhiệt huyết' },
                  { emoji: '💡', label: 'Hiểu bài' },
                ].map((item) => (
                  <button
                    key={item.emoji}
                    type="button"
                    onClick={() => triggerReaction(item.emoji)}
                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-full hover:bg-slate-800 hover:scale-125 active:scale-95 transition-transform flex items-center justify-center text-sm sm:text-base shrink-0"
                    title={item.label}
                  >
                    {item.emoji}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => setMicOn(!micOn)}
                  className={`p-2.5 rounded-full transition-all ${
                    micOn ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-rose-600 text-white'
                  }`}
                  title={micOn ? 'Tắt Mic' : 'Bật Mic'}
                >
                  {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => setVideoOn(!videoOn)}
                  className={`p-2.5 rounded-full transition-all ${
                    videoOn ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-rose-600 text-white'
                  }`}
                  title={videoOn ? 'Tắt Camera' : 'Bật Camera'}
                >
                  {videoOn ? <VideoIcon className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={toggleHand}
                  className={`p-2.5 rounded-full transition-all ${
                    handRaised ? 'bg-amber-400 text-slate-950 font-bold shadow-lg shadow-amber-400/30' : 'bg-slate-800 hover:bg-slate-700 text-white'
                  }`}
                  title={handRaised ? 'Hạ tay' : 'Giơ tay phát biểu'}
                >
                  <Hand className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => showToast('Chia sẻ màn hình chỉ hoạt động khi kết nối trực tiếp trên Google Meet.', 'info')}
                  className="p-2.5 rounded-full bg-slate-800 hover:bg-slate-700 text-white hidden sm:flex"
                  title="Chia sẻ màn hình"
                >
                  <Share2 className="w-4 h-4" />
                </button>

                {safeMeetUrl && (
                  <a
                    href={safeMeetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md flex items-center gap-1.5 transition-all"
                  >
                    <VideoIcon className="w-4 h-4 text-amber-300" />
                    <span className="hidden sm:inline">Vào Google Meet</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md transition-colors"
                >
                  Rời phòng
                </button>
              </div>
            </div>
          </div>

          {/* Right Discussion Sidebar */}
          <div className="border-t lg:border-t-0 lg:border-l border-slate-800 bg-slate-900/70 flex flex-col justify-between p-4 h-full">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 text-xs font-bold text-slate-200">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-amber-400" />
                <span>Thảo Luận Buổi Học</span>
              </div>
              <span className="text-[10px] text-slate-400">Trong phiên</span>
            </div>

            <div className="flex-1 py-3 overflow-y-auto space-y-2.5 text-xs">
              {chatLog.length === 0 ? (
                <p className="text-center text-slate-500 italic py-8">
                  Chưa có tin nhắn thảo luận trong phiên này.
                </p>
              ) : (
                chatLog.map((chat, idx) => (
                  <div key={idx} className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700/50 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-amber-300 text-[11px]">{chat.sender}</span>
                      <span className="text-[10px] text-slate-400">{chat.time}</span>
                    </div>
                    <p className="text-slate-200 text-xs leading-relaxed">{chat.text}</p>
                  </div>
                ))
              )}
            </div>

            <div className="py-2 border-t border-slate-800/80">
              <span className="text-[10px] text-slate-400 block mb-1.5 font-medium">Câu hỏi nhanh 1-chạm:</span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  '💡 Em đã hiểu bài ạ',
                  '🙋‍♂️ Thầy giải thích lại nhé',
                  '📝 Cho em xin link tài liệu',
                ].map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleQuickChat(preset)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300 hover:text-white transition-colors border border-slate-700/40"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSendMessage} className="pt-2 flex gap-2">
              <input
                type="text"
                value={chatMessage}
                onChange={(e) => setChatMessage(e.target.value)}
                placeholder="Nhập câu hỏi hoặc phản hồi..."
                className="flex-1 bg-slate-950 border border-slate-700 rounded-full px-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                className="w-8 h-8 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center justify-center font-bold text-xs transition-colors shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      </div>

      <style jsx global>{`
        @keyframes floatUpAndFade {
          0% {
            transform: translateY(0px) scale(0.8);
            opacity: 1;
          }
          50% {
            transform: translateY(-80px) scale(1.3);
            opacity: 0.9;
          }
          100% {
            transform: translateY(-160px) scale(1.5);
            opacity: 0;
          }
        }
      `}</style>
    </div>
  );
}

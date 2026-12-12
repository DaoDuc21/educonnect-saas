'use client';

import React, { useEffect, useState } from 'react';
import { X, Sparkles, Check } from 'lucide-react';
import { Course, SubjectType, Tutor } from '@/types';
import { useToast } from '@/components/shared/ToastNotification';
import { sanitizeExternalUrl } from '@/lib/utils';

interface AddCourseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddCourse: (newCourse: Course) => void;
  onUpdateCourse?: (updatedCourse: Course) => void;
  editCourse?: Course | null;
  tutors: Tutor[];
}

const PRESET_BANNERS: { label: string; subject: SubjectType; url: string }[] = [
  {
    label: 'Tiếng Anh & IELTS',
    subject: 'english',
    url: 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=600&auto=format&fit=crop&q=80',
  },
  {
    label: 'Toán học & Luyện thi',
    subject: 'math',
    url: 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=600&auto=format&fit=crop&q=80',
  },
  {
    label: 'Vật Lý & Khoa học',
    subject: 'science',
    url: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=600&auto=format&fit=crop&q=80',
  },
  {
    label: 'Ngữ Văn & Nghị Luận',
    subject: 'literature',
    url: 'https://images.unsplash.com/photo-1455390582262-044cdead277a?w=600&auto=format&fit=crop&q=80',
  },
  {
    label: 'Gia sư kèm riêng 1:1',
    subject: 'other',
    url: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=600&auto=format&fit=crop&q=80',
  },
];

export function AddCourseModal({
  isOpen,
  onClose,
  onAddCourse,
  onUpdateCourse,
  editCourse = null,
  tutors,
}: AddCourseModalProps) {
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState<SubjectType>('english');
  const [gradeLevel, setGradeLevel] = useState('Lớp 12 & Luyện thi');
  const [selectedTutorId, setSelectedTutorId] = useState(tutors[0]?.id || '');
  const [duration, setDuration] = useState('24 buổi (3 tháng)');
  const [price, setPrice] = useState<number>(3500000);
  const [originalPrice, setOriginalPrice] = useState<number>(4500000);
  const [scheduleDescription, setScheduleDescription] = useState('Thứ 3 & Thứ 6 (19:30 - 21:00)');
  const [commitmentBadge, setCommitmentBadge] = useState('Cam kết đầu ra bằng văn bản');
  const [targetAudience, setTargetAudience] = useState('Dành cho học sinh đặt mục tiêu đạt kết quả xuất sắc');
  const [courseOverview, setCourseOverview] = useState('');
  const [featuresText, setFeaturesText] = useState(
    'Lộ trình cá nhân hóa 1:1\nKiểm tra định kỳ hàng tuần\nHọc lại miễn phí nếu không đạt cam kết'
  );
  const [bannerImage, setBannerImage] = useState(PRESET_BANNERS[0].url);

  useEffect(() => {
    if (!isOpen) return;
    if (editCourse) {
      setTitle(editCourse.title);
      setSubject(editCourse.subject);
      setGradeLevel(editCourse.gradeLevel);
      const matchedTut = tutors.find((t) => t.name === editCourse.tutorName);
      setSelectedTutorId(matchedTut?.id || tutors[0]?.id || '');
      setDuration(editCourse.duration);
      setPrice(editCourse.price);
      setOriginalPrice(editCourse.originalPrice ?? 0);
      setScheduleDescription(editCourse.scheduleDescription);
      setCommitmentBadge(editCourse.commitmentBadge || '');
      setTargetAudience(editCourse.targetAudience || '');
      setCourseOverview(editCourse.courseOverview || '');
      setFeaturesText((editCourse.features || []).join('\n'));
      setBannerImage(editCourse.bannerImage);
    } else {
      setTitle('');
      setSubject('english');
      setGradeLevel('Lớp 12 & Luyện thi');
      setSelectedTutorId(tutors[0]?.id || '');
      setDuration('24 buổi (3 tháng)');
      setPrice(3500000);
      setOriginalPrice(4500000);
      setScheduleDescription('Thứ 3 & Thứ 6 (19:30 - 21:00)');
      setCommitmentBadge('Cam kết đầu ra bằng văn bản');
      setTargetAudience('Dành cho học sinh đặt mục tiêu đạt kết quả xuất sắc');
      setCourseOverview('');
      setFeaturesText(
        'Lộ trình cá nhân hóa 1:1\nKiểm tra định kỳ hàng tuần\nHọc lại miễn phí nếu không đạt cam kết'
      );
      setBannerImage(PRESET_BANNERS[0].url);
    }
  }, [isOpen, editCourse, tutors]);

  const onCloseRef = React.useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      showToast('Vui lòng nhập tên khóa học!', 'warning');
      return;
    }

    const numericPrice = Math.max(0, Number.isFinite(price) ? price : 0);
    const numericOriginal = Math.max(0, Number.isFinite(originalPrice) ? originalPrice : 0);
    if (numericOriginal > 0 && numericOriginal < numericPrice) {
      showToast('Giá gốc niêm yết phải lớn hơn hoặc bằng học phí ưu đãi!', 'warning');
      return;
    }

    const safeBanner = sanitizeExternalUrl(bannerImage);
    if (!safeBanner) {
      showToast('URL ảnh bìa không hợp lệ (chỉ hỗ trợ https:// hoặc http://).', 'warning');
      return;
    }

    const tutorObj = tutors.find((t) => t.id === selectedTutorId) || tutors[0];
    const featuresList = featuresText
      .split('\n')
      .map((f) => f.trim())
      .filter((f) => f.length > 0);

    const payload: Course = {
      id: editCourse ? editCourse.id : `course-${Date.now()}`,
      title: title.trim(),
      subject,
      gradeLevel: gradeLevel.trim(),
      tutorName: tutorObj ? tutorObj.name : editCourse?.tutorName || 'Giảng viên Chuyên môn',
      tutorTitle: tutorObj
        ? `${tutorObj.subject} • ${tutorObj.experienceYears || 5}+ năm kinh nghiệm`
        : editCourse?.tutorTitle || 'Giảng viên cao cấp',
      tutorAvatar:
        tutorObj?.avatar ||
        editCourse?.tutorAvatar ||
        'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80',
      duration: duration.trim(),
      price: numericPrice,
      originalPrice: numericOriginal > 0 ? numericOriginal : undefined,
      scheduleDescription: scheduleDescription.trim(),
      rating: editCourse?.rating ?? 5.0,
      enrolledCount: editCourse?.enrolledCount ?? 0,
      maxStudents: editCourse?.maxStudents ?? 20,
      commitmentBadge: commitmentBadge.trim(),
      targetAudience: targetAudience.trim(),
      courseOverview:
        courseOverview.trim() ||
        `Khóa học được thiết kế chuyên sâu dành cho đối tượng ${gradeLevel}, giúp bứt phá điểm số trong thời gian ngắn nhất.`,
      features:
        featuresList.length > 0
          ? featuresList
          : ['Giáo trình chuyên sâu', 'Tương tác trực tiếp cùng Giảng viên', 'Chữa bài 1:1 tỉ mỉ'],
      bannerImage: safeBanner,
    };

    if (editCourse && onUpdateCourse) {
      onUpdateCourse(payload);
      showToast(`Đã cập nhật khóa học "${payload.title}"!`, 'success');
    } else {
      onAddCourse(payload);
      showToast(`Đã xuất bản khóa học "${payload.title}" ra trang web!`, 'success');
    }
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-slate-100 my-8 relative max-h-[92vh] flex flex-col"
      >
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900">
                {editCourse ? 'Chỉnh Sửa Thông Tin Khóa Học' : 'Thêm Khóa Học Xuất Bản Ra Website'}
              </h2>
              <p className="text-xs text-slate-500">
                Quản lý danh mục khóa học Landing Page & Cổng Học viên
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto pr-1 space-y-4 py-4 flex-1">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Tên khóa học hiển thị ngoài web <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="VD: IELTS Intensive 7.0+ Bứt Tốc 90 Ngày..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Phân loại môn học <span className="text-red-500">*</span>
              </label>
              <select
                value={subject}
                onChange={(e) => {
                  const val = e.target.value as SubjectType;
                  setSubject(val);
                  if (!editCourse) {
                    const banner = PRESET_BANNERS.find((b) => b.subject === val);
                    if (banner) setBannerImage(banner.url);
                  }
                }}
                className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium"
              >
                <option value="english">Tiếng Anh / IELTS</option>
                <option value="math">Toán Học</option>
                <option value="science">Vật Lý / Khoa Học</option>
                <option value="literature">Ngữ Văn</option>
                <option value="other">Gia Sư Kèm Riêng 1:1</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Khối lớp / Đối tượng học viên <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Giảng viên phụ trách <span className="text-red-500">*</span>
            </label>
            <select
              value={selectedTutorId}
              onChange={(e) => setSelectedTutorId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium"
            >
              {tutors.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} — {t.subject}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Học phí ưu đãi (VND, 0 = Miễn phí) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                required
                min={0}
                step={50000}
                value={price}
                onChange={(e) => setPrice(Math.max(0, Number(e.target.value)))}
                className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl font-bold text-red-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Học phí gốc niêm yết (VND)
              </label>
              <input
                type="number"
                min={0}
                step={50000}
                value={originalPrice}
                onChange={(e) => setOriginalPrice(Math.max(0, Number(e.target.value)))}
                className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Thời lượng khóa học *</label>
              <input
                type="text"
                required
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Lịch học dự kiến *</label>
              <input
                type="text"
                required
                value={scheduleDescription}
                onChange={(e) => setScheduleDescription(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Badge cam kết chất lượng</label>
              <input
                type="text"
                value={commitmentBadge}
                onChange={(e) => setCommitmentBadge(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Đối tượng phù hợp</label>
              <input
                type="text"
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Tóm tắt nội dung khóa học</label>
            <textarea
              rows={2}
              value={courseOverview}
              onChange={(e) => setCourseOverview(e.target.value)}
              className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Đặc điểm nổi bật (Mỗi dòng 1 ý)
            </label>
            <textarea
              rows={3}
              value={featuresText}
              onChange={(e) => setFeaturesText(e.target.value)}
              className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-mono resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Ảnh bìa khóa học</label>
            <div className="flex flex-wrap gap-2 mb-2">
              {PRESET_BANNERS.map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setBannerImage(preset.url)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border transition-all ${
                    bannerImage === preset.url
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <input
              type="url"
              required
              value={bannerImage}
              onChange={(e) => setBannerImage(e.target.value)}
              className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-600"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-100"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold shadow-md flex items-center gap-2 active:scale-95"
            >
              <Check className="w-4 h-4 text-emerald-400" />
              <span>{editCourse ? 'Lưu Thay Đổi' : 'Xuất Bản Khóa Học'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

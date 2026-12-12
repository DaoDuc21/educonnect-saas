import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { SubjectType } from '@/types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatVND(amount: number): string {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat('vi-VN').format(num);
}

/**
 * Validates external URLs and allows only http:// or https:// protocols.
 * Prevents javascript:, data:, vbscript: XSS vectors in <a href> and <img>.
 */
export function sanitizeExternalUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

const SAFE_DATA_IMAGE_REGEX =
  /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i;
const MAX_AVATAR_DATA_URL_LENGTH = 250_000;

/**
 * Validates profile avatars: permits http(s) URLs or compact PNG/JPEG/WEBP base64 data URLs.
 * Blocks SVG/HTML/javascript XSS payloads and oversized data blobs.
 */
export function sanitizeAvatarUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (trimmed.toLowerCase().startsWith('data:')) {
    if (
      trimmed.length <= MAX_AVATAR_DATA_URL_LENGTH &&
      SAFE_DATA_IMAGE_REGEX.test(trimmed)
    ) {
      return trimmed;
    }
    return undefined;
  }
  return sanitizeExternalUrl(trimmed);
}

/**
 * Maps dayOfWeek (1=Mon .. 7=Sun) to proper Vietnamese label (never "Thứ 8").
 */
export function getVietnameseDayLabel(dayOfWeek: number): string {
  switch (dayOfWeek) {
    case 1:
      return 'Thứ 2';
    case 2:
      return 'Thứ 3';
    case 3:
      return 'Thứ 4';
    case 4:
      return 'Thứ 5';
    case 5:
      return 'Thứ 6';
    case 6:
      return 'Thứ 7';
    case 7:
      return 'Chủ Nhật';
    default:
      return 'Không xác định';
  }
}

/**
 * Extracts the given name (last word) from a Vietnamese full name.
 */
export function getShortVietnameseName(fullName?: string | null): string {
  if (!fullName) return 'Người dùng';
  const parts = fullName.trim().split(/\s+/);
  return parts[parts.length - 1] || fullName;
}

/**
 * Formats a Date or timestamp string into Asia/Ho_Chi_Minh local display.
 */
export function formatVietnamDateTime(dateInput: Date | string = new Date()): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return String(dateInput);
  return date.toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Returns today's date in YYYY-MM-DD formatted in Asia/Ho_Chi_Minh timezone.
 */
export function getVietnamDateISO(dateInput: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(dateInput);
  const year = parts.find((p) => p.type === 'year')?.value || '2026';
  const month = parts.find((p) => p.type === 'month')?.value || '01';
  const day = parts.find((p) => p.type === 'day')?.value || '01';
  return `${year}-${month}-${day}`;
}

/**
 * Removes Vietnamese diacritics for valid email / filename slug generation.
 */
export function removeVietnameseTones(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

const VN_DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];

function readThreeDigits(num: number, full: boolean): string {
  const hundreds = Math.floor(num / 100);
  const tens = Math.floor((num % 100) / 10);
  const ones = num % 10;
  let res = '';

  if (hundreds > 0 || full) {
    res += `${VN_DIGITS[hundreds]} trăm `;
  }
  if (tens > 1) {
    res += `${VN_DIGITS[tens]} mươi `;
    if (ones === 1) res += 'mốt ';
    else if (ones === 5) res += 'lăm ';
    else if (ones > 0) res += `${VN_DIGITS[ones]} `;
  } else if (tens === 1) {
    res += 'mười ';
    if (ones === 5) res += 'lăm ';
    else if (ones > 0) res += `${VN_DIGITS[ones]} `;
  } else if (ones > 0) {
    if (hundreds > 0 || full) res += 'lẻ ';
    res += `${VN_DIGITS[ones]} `;
  }
  return res.trim();
}

/**
 * Converts any non-negative VND integer amount into Vietnamese words.
 */
export function numberToVietnameseWords(amount: number): string {
  const n = Math.round(Math.abs(amount));
  if (n === 0) return 'Không đồng';

  const units = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ', 'triệu tỷ'];
  const groups: number[] = [];
  let temp = n;
  while (temp > 0) {
    groups.push(temp % 1000);
    temp = Math.floor(temp / 1000);
  }

  const parts: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const val = groups[i];
    if (val > 0) {
      const full = i < groups.length - 1;
      parts.push(`${readThreeDigits(val, full)} ${units[i]}`.trim());
    }
  }

  const joined = parts.join(' ').replace(/\s+/g, ' ').trim();
  return joined.charAt(0).toUpperCase() + joined.slice(1) + ' đồng chẵn';
}

export function getSubjectColor(subject: SubjectType) {
  switch (subject) {
    case 'math':
      return {
        bg: 'bg-violet-100',
        text: 'text-violet-700',
        border: 'border-violet-200',
        dot: 'bg-violet-500',
        pill: 'bg-violet-50 text-violet-700 border border-violet-200',
        badge: 'bg-violet-100 text-violet-700 border border-violet-200',
        name: 'Toán học & Logic',
        label: 'Toán học & Logic',
      };
    case 'literature':
      return {
        bg: 'bg-sky-100',
        text: 'text-sky-700',
        border: 'border-sky-200',
        dot: 'bg-sky-500',
        pill: 'bg-sky-50 text-sky-700 border border-sky-200',
        badge: 'bg-sky-100 text-sky-700 border border-sky-200',
        name: 'Ngữ văn & Xã hội',
        label: 'Ngữ văn & Xã hội',
      };
    case 'english':
      return {
        bg: 'bg-emerald-100',
        text: 'text-emerald-700',
        border: 'border-emerald-200',
        dot: 'bg-emerald-500',
        pill: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
        badge: 'bg-emerald-100 text-emerald-700 border border-emerald-200',
        name: 'Tiếng Anh & Ngoại ngữ',
        label: 'Tiếng Anh & Ngoại ngữ',
      };
    case 'science':
      return {
        bg: 'bg-amber-100',
        text: 'text-amber-800',
        border: 'border-amber-200',
        dot: 'bg-amber-500',
        pill: 'bg-amber-50 text-amber-800 border border-amber-200',
        badge: 'bg-amber-100 text-amber-800 border border-amber-200',
        name: 'Khoa học Tự nhiên',
        label: 'Khoa học Tự nhiên',
      };
    case 'art':
      return {
        bg: 'bg-pink-100',
        text: 'text-pink-700',
        border: 'border-pink-200',
        dot: 'bg-pink-500',
        pill: 'bg-pink-50 text-pink-700 border border-pink-200',
        badge: 'bg-pink-100 text-pink-700 border border-pink-200',
        name: 'Nghệ thuật & Kỹ năng',
        label: 'Nghệ thuật & Kỹ năng',
      };
    default:
      return {
        bg: 'bg-slate-100',
        text: 'text-slate-700',
        border: 'border-slate-200',
        dot: 'bg-slate-500',
        pill: 'bg-slate-50 text-slate-700 border border-slate-200',
        badge: 'bg-slate-100 text-slate-700 border border-slate-200',
        name: 'Môn khác',
        label: 'Môn khác',
      };
  }
}

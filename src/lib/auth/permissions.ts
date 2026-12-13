import type { RolePermission, TutorPermissionKey } from '@/types';

export const TUTOR_PERMISSION_KEYS: readonly TutorPermissionKey[] = [
  'tutor.schedule.view',
  'tutor.attendance.manage',
  'tutor.homework.manage',
  'tutor.quizzes.manage',
  'tutor.resources.manage',
  'tutor.earnings.view',
  'tutor.messages.use',
] as const;

export const DEFAULT_PERMISSIONS_MATRIX: RolePermission[] = [
  {
    id: 'perm-1',
    key: 'admin.schedule.view',
    scope: 'admin',
    module: 'Master Schedule',
    action: 'Xem lịch tuần',
    label: 'Khung nhìn lịch tổng quan',
    description: 'Truy cập xem thời khóa biểu 7 ngày toàn trung tâm',
    super_admin: true,
    academic_coordinator: true,
    admissions: true,
    tutor: false,
  },
  {
    id: 'perm-2',
    key: 'admin.schedule.manage',
    scope: 'admin',
    module: 'Master Schedule',
    action: 'Xếp lịch & Thêm buổi học',
    label: 'Thêm, sửa, dời lịch học',
    description: 'Điều phối ca dạy, gán phòng học và xếp gia sư',
    super_admin: true,
    academic_coordinator: true,
    admissions: false,
    tutor: false,
  },
  {
    id: 'perm-3',
    key: 'admin.students.manage',
    scope: 'admin',
    module: 'Học Sinh',
    action: 'Ghi danh & Quản lý học viên',
    label: 'Hồ sơ học sinh',
    description: 'Thêm học sinh mới, chỉnh sửa thông tin, đổi lớp',
    super_admin: true,
    academic_coordinator: true,
    admissions: true,
    tutor: false,
  },
  {
    id: 'perm-4',
    key: 'admin.tuition.view',
    scope: 'admin',
    module: 'Học Phí',
    action: 'Xem báo cáo doanh thu & KPI',
    label: 'Bảng theo dõi tài chính',
    description: 'Xem 3 thẻ KPI dự thu, đã thu, nợ đọng học phí',
    super_admin: true,
    academic_coordinator: true,
    admissions: false,
    tutor: false,
  },
  {
    id: 'perm-5',
    key: 'admin.tuition.approve',
    scope: 'admin',
    module: 'Học Phí',
    action: 'Duyệt thu tiền & Gửi nhắc nợ',
    label: 'Xử lý hóa đơn VietQR',
    description: 'Xác nhận thanh toán, gửi nhắc Zalo/SMS cho phụ huynh',
    super_admin: true,
    academic_coordinator: false,
    admissions: false,
    tutor: false,
  },
  {
    id: 'perm-6',
    key: 'admin.tutors.salary',
    scope: 'admin',
    module: 'Gia Sư & Lương',
    action: 'Điều chỉnh & Duyệt lương gia sư',
    label: 'Bảng kê tiết dạy & Duyệt lương',
    description: 'Điều chỉnh đơn giá/giờ, tính toán và duyệt bảng chi trả',
    super_admin: true,
    academic_coordinator: false,
    admissions: false,
    tutor: false,
  },
  {
    id: 'perm-7',
    key: 'admin.admissions.manage',
    scope: 'admin',
    module: 'Tuyển Sinh',
    action: 'Tiếp nhận & Gửi yêu cầu cấp tài khoản',
    label: 'Quản lý phễu tuyển sinh & ghi danh',
    description: 'Tư vấn ghi danh và chuyển gửi Admin duyệt cấp tài khoản',
    super_admin: true,
    academic_coordinator: false,
    admissions: true,
    tutor: false,
  },
  {
    id: 'perm-8',
    key: 'admin.system.rbac',
    scope: 'admin',
    module: 'Hệ Thống',
    action: 'Phân quyền & Cấp tài khoản hệ thống',
    label: 'Quản trị viên & Phê duyệt tài khoản',
    description: 'Duyệt yêu cầu cấp tài khoản học sinh, phân quyền hệ thống',
    super_admin: true,
    academic_coordinator: false,
    admissions: false,
    tutor: false,
  },
  {
    id: 'perm-tutor-1',
    key: 'tutor.schedule.view',
    scope: 'tutor',
    module: 'Lịch Dạy & Ca Học',
    action: 'tutor.schedule.view',
    label: 'Xem lịch dạy & Đăng ký ca rảnh',
    description: 'Xem các lớp phụ trách, phòng học Google Meet và đăng ký khung giờ rảnh',
    super_admin: true,
    academic_coordinator: true,
    admissions: false,
    tutor: true,
  },
  {
    id: 'perm-tutor-2',
    key: 'tutor.attendance.manage',
    scope: 'tutor',
    module: 'Điểm Danh & Nhận Xét',
    action: 'tutor.attendance.manage',
    label: 'Điểm danh & Nhận xét buổi học',
    description: 'Ghi nhận chuyên cần, đánh giá mức độ tiếp thu sau mỗi ca dạy',
    super_admin: true,
    academic_coordinator: true,
    admissions: false,
    tutor: true,
  },
  {
    id: 'perm-tutor-3',
    key: 'tutor.homework.manage',
    scope: 'tutor',
    module: 'Bài Tập Về Nhà',
    action: 'tutor.homework.manage',
    label: 'Giao & Chấm bài tập về nhà',
    description: 'Tạo bài tập giao cho lớp, chấm điểm Rubric và gửi nhận xét cho học viên',
    super_admin: true,
    academic_coordinator: true,
    admissions: false,
    tutor: true,
  },
  {
    id: 'perm-tutor-4',
    key: 'tutor.quizzes.manage',
    scope: 'tutor',
    module: 'Đề Thi & Kiểm Tra',
    action: 'tutor.quizzes.manage',
    label: 'Tạo & Quản lý đề thi kiểm tra',
    description: 'Biên soạn ngân hàng câu hỏi trắc nghiệm và xem phân tích lỗ hổng kiến thức',
    super_admin: true,
    academic_coordinator: true,
    admissions: false,
    tutor: true,
  },
  {
    id: 'perm-tutor-5',
    key: 'tutor.resources.manage',
    scope: 'tutor',
    module: 'Thư Viện Học Liệu',
    action: 'tutor.resources.manage',
    label: 'Đăng tải & Quản lý tài liệu bài giảng',
    description: 'Tải lên PDF, slide bài giảng và link video ghi hình lớp học',
    super_admin: true,
    academic_coordinator: true,
    admissions: false,
    tutor: true,
  },
  {
    id: 'perm-tutor-6',
    key: 'tutor.earnings.view',
    scope: 'tutor',
    module: 'Thù Lao Giảng Dạy',
    action: 'tutor.earnings.view',
    label: 'Xem bảng kê giờ dạy & thù lao',
    description: 'Theo dõi số giờ dạy thực tế, đơn giá theo giờ và trạng thái duyệt lương',
    super_admin: true,
    academic_coordinator: true,
    admissions: false,
    tutor: true,
  },
  {
    id: 'perm-tutor-7',
    key: 'tutor.messages.use',
    scope: 'tutor',
    module: 'Liên Lạc & Trao Đổi',
    action: 'tutor.messages.use',
    label: 'Nhắn tin trao đổi với học viên & phụ huynh',
    description: 'Truy cập hộp thư trao đổi trực tuyến và gửi tin nhắn hỗ trợ lớp học',
    super_admin: true,
    academic_coordinator: true,
    admissions: false,
    tutor: true,
  },
];

function clonePerm(p: RolePermission): RolePermission {
  return { ...p };
}

/**
 * Merges legacy permission matrices (from older Drive/disk snapshots) cleanly:
 * - Preserves 100% of customized `super_admin`, `academic_coordinator`, `admissions` flags.
 * - Backfills `key`, `scope`, and `tutor` column on existing rows.
 * - Appends any missing default rows (such as `perm-tutor-1..7`).
 */
export function normalizePermissionsMatrix(raw: unknown): RolePermission[] {
  const defaultById = new Map<string, RolePermission>();
  const defaultByKey = new Map<string, RolePermission>();
  for (const item of DEFAULT_PERMISSIONS_MATRIX) {
    defaultById.set(item.id, item);
    if (item.key) defaultByKey.set(item.key, item);
  }

  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_PERMISSIONS_MATRIX.map(clonePerm);
  }

  const normalized: RolePermission[] = [];
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const rawItem = entry as Partial<RolePermission>;
    const id = typeof rawItem.id === 'string' ? rawItem.id.trim() : '';
    if (!id) continue;

    const matchedDefault =
      defaultById.get(id) ||
      (typeof rawItem.key === 'string' ? defaultByKey.get(rawItem.key) : undefined);

    const key =
      typeof rawItem.key === 'string' && rawItem.key.trim()
        ? rawItem.key.trim()
        : matchedDefault?.key;
    const scope =
      rawItem.scope === 'admin' || rawItem.scope === 'tutor' || rawItem.scope === 'both'
        ? rawItem.scope
        : matchedDefault?.scope || (id.startsWith('perm-tutor-') ? 'tutor' : 'admin');

    const tutorFlag =
      typeof rawItem.tutor === 'boolean'
        ? rawItem.tutor
        : matchedDefault
          ? Boolean(matchedDefault.tutor)
          : false;

    const merged: RolePermission = {
      id,
      key,
      scope,
      module: typeof rawItem.module === 'string' && rawItem.module ? rawItem.module : matchedDefault?.module || 'Hệ Thống',
      action: typeof rawItem.action === 'string' && rawItem.action ? rawItem.action : matchedDefault?.action || id,
      label: typeof rawItem.label === 'string' && rawItem.label ? rawItem.label : matchedDefault?.label || id,
      description:
        typeof rawItem.description === 'string' ? rawItem.description : matchedDefault?.description || '',
      super_admin: typeof rawItem.super_admin === 'boolean' ? rawItem.super_admin : matchedDefault?.super_admin ?? true,
      academic_coordinator:
        typeof rawItem.academic_coordinator === 'boolean'
          ? rawItem.academic_coordinator
          : matchedDefault?.academic_coordinator ?? false,
      admissions: typeof rawItem.admissions === 'boolean' ? rawItem.admissions : matchedDefault?.admissions ?? false,
      tutor: tutorFlag,
    };

    normalized.push(merged);
    seenIds.add(merged.id);
    if (merged.key) seenKeys.add(merged.key);
  }

  for (const defItem of DEFAULT_PERMISSIONS_MATRIX) {
    const hasById = seenIds.has(defItem.id);
    const hasByKey = defItem.key ? seenKeys.has(defItem.key) : false;
    if (!hasById && !hasByKey) {
      normalized.push(clonePerm(defItem));
    }
  }

  return normalized;
}

export function resolveTutorPermissionFromList(
  permissions: RolePermission[],
  keyOrAction: string
): boolean {
  if (!keyOrAction || !Array.isArray(permissions)) return false;
  const matched = permissions.find(
    (p) => p.key === keyOrAction || p.id === keyOrAction || p.action === keyOrAction
  );
  if (!matched) return false;
  return Boolean(matched.tutor);
}

export function extractEnabledTutorPermissions(permissions: RolePermission[]): string[] {
  if (!Array.isArray(permissions)) return [];
  const enabled: string[] = [];
  for (const p of permissions) {
    if (p.tutor === true) {
      enabled.push(p.key || p.action || p.id);
    }
  }
  return enabled;
}

const PERMISSIONS_CACHE_TTL_MS = 30_000;
let permissionsCacheEntry: { items: RolePermission[]; expiresAt: number } | null = null;

export function getCachedPermissionsMatrix(): RolePermission[] | null {
  if (permissionsCacheEntry && permissionsCacheEntry.expiresAt > Date.now()) {
    return permissionsCacheEntry.items;
  }
  return null;
}

export function setCachedPermissionsMatrix(items: RolePermission[]): void {
  permissionsCacheEntry = { items, expiresAt: Date.now() + PERMISSIONS_CACHE_TTL_MS };
}

export function invalidatePermissionsCache(): void {
  permissionsCacheEntry = null;
}

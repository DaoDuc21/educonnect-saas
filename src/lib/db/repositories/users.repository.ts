import { isDbReachable, query } from '../client';
import {
  enrichStudentsWithUsers,
  enrichTutorsWithUsers,
  getMemoryStore,
  toAdminAccounts,
  toParentAccounts,
} from '../memoryStore';
import { markMemoryStoreDirty } from '../persistence';
import { resolveInitialPassword } from '@/lib/auth/password';
import { invalidatePermissionsCache, normalizePermissionsMatrix } from '@/lib/auth/permissions';
import { revokeUserSessions } from '@/lib/auth/session';
import type {
  AdminAccount,
  AdminRole,
  ParentAccount,
  PermissionRoleKey,
  RolePermission,
  Student,
  Tutor,
  TutorType,
  UserRole,
} from '@/types';
import { removeVietnameseTones, sanitizeAvatarUrl } from '@/lib/utils';

export class ConflictError extends Error {
  statusCode = 409;
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

export class ValidationError extends Error {
  statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

const VALID_ADMIN_ROLES: AdminRole[] = ['super_admin', 'academic_coordinator', 'admissions'];
const VALID_PERMISSION_ROLES: PermissionRoleKey[] = [
  'super_admin',
  'academic_coordinator',
  'admissions',
  'tutor',
];

function buildEmailSlug(name: string, fallbackPrefix: string): string {
  const slug = removeVietnameseTones(name)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .trim()
    .replace(/\s+/g, '.');
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${slug || fallbackPrefix}.${suffix}@educonnect.vn`;
}

function normalizeEmail(raw?: string | null): string {
  return (raw || '').trim().toLowerCase();
}

function validateAndSanitizeAvatar(raw?: string | null): string {
  if (!raw || !raw.trim()) return '';
  const sanitized = sanitizeAvatarUrl(raw);
  if (!sanitized) {
    throw new ValidationError('Định dạng ảnh đại diện không hợp lệ hoặc vượt quá dung lượng cho phép.');
  }
  return sanitized;
}

async function assertEmailUnique(email: string, excludeUserId?: string): Promise<void> {
  if (!email) {
    throw new ValidationError('Email đăng nhập là bắt buộc.');
  }
  if (await isDbReachable()) {
    const res = await query(
      `SELECT id FROM users WHERE LOWER(email) = $1 AND deleted_at IS NULL LIMIT 1`,
      [email]
    );
    const existing = res.rows[0];
    if (existing && existing.id !== excludeUserId) {
      throw new ConflictError(`Email "${email}" đã tồn tại trên hệ thống.`);
    }
    return;
  }

  const mem = getMemoryStore();
  const conflict = mem.users.find(
    (u) => u.email.toLowerCase() === email && u.id !== excludeUserId
  );
  if (conflict) {
    throw new ConflictError(`Email "${email}" đã tồn tại trên hệ thống.`);
  }
}

async function assertNotLastActiveSuperAdmin(targetUserId: string, reason: 'suspend' | 'demote'): Promise<void> {
  if (await isDbReachable()) {
    const targetRes = await query(
      `SELECT id, role, admin_role, status FROM users WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
      [targetUserId]
    );
    const target = targetRes.rows[0];
    if (!target || target.role !== 'admin' || target.admin_role !== 'super_admin') return;
    const countRes = await query(
      `SELECT COUNT(*)::int as cnt FROM users WHERE role = 'admin' AND admin_role = 'super_admin' AND status = 'active' AND deleted_at IS NULL AND id <> $1`,
      [targetUserId]
    );
    if ((countRes.rows[0]?.cnt ?? 0) === 0) {
      throw new ValidationError(
        reason === 'suspend'
          ? 'Không thể tạm khóa Super Admin đang hoạt động duy nhất của hệ thống.'
          : 'Không thể hạ cấp Super Admin đang hoạt động duy nhất của hệ thống.'
      );
    }
    return;
  }

  const mem = getMemoryStore();
  const target = mem.users.find((u) => u.id === targetUserId);
  if (!target || target.role !== 'admin' || target.adminRole !== 'super_admin') return;
  const otherActiveSuperAdmins = mem.users.filter(
    (u) =>
      u.id !== targetUserId &&
      u.role === 'admin' &&
      u.adminRole === 'super_admin' &&
      u.status === 'active'
  );
  if (otherActiveSuperAdmins.length === 0) {
    throw new ValidationError(
      reason === 'suspend'
        ? 'Không thể tạm khóa Super Admin đang hoạt động duy nhất của hệ thống.'
        : 'Không thể hạ cấp Super Admin đang hoạt động duy nhất của hệ thống.'
    );
  }
}

export interface CreateStudentInput extends Partial<Student> {
  email?: string;
  password?: string;
  parentMode?: 'existing' | 'create' | 'none';
  newParent?: {
    name?: string;
    email?: string;
    phone?: string;
    password?: string;
    address?: string;
    notes?: string;
  };
}

export class UsersRepository {
  // =========================================================================
  // ADMIN ACCOUNTS
  // =========================================================================
  public static async listAdminAccounts(): Promise<AdminAccount[]> {
    if (await isDbReachable()) {
      const res = await query(
        `SELECT id, full_name as name, email, avatar_url as avatar, admin_role as role,
                title, department, status, COALESCE(TO_CHAR(last_login, 'DD/MM/YYYY HH24:MI'), 'Chưa đăng nhập') as "lastLogin",
                phone
         FROM users
         WHERE role = 'admin' AND deleted_at IS NULL
         ORDER BY created_at DESC`
      );
      return res.rows;
    }
    return toAdminAccounts(getMemoryStore().users);
  }

  public static async createAdminAccount(
    input: Partial<AdminAccount> & { password?: string }
  ): Promise<{ account: AdminAccount; generatedPassword: string }> {
    const id = `adm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const name = (input.name || '').trim();
    if (!name) throw new ValidationError('Họ tên quản trị viên là bắt buộc.');
    const email = normalizeEmail(input.email);
    await assertEmailUnique(email);

    const role: AdminRole =
      input.role && VALID_ADMIN_ROLES.includes(input.role) ? input.role : 'academic_coordinator';
    const avatar = validateAndSanitizeAvatar(input.avatar);
    const { plainPassword, passwordHash } = resolveInitialPassword(input.password);

    const account: AdminAccount = {
      id,
      name,
      email,
      avatar,
      role,
      title: (input.title || 'Chuyên Viên Quản Trị').trim(),
      department: (input.department || 'Ban Điều Hành').trim(),
      status: 'active',
      lastLogin: 'Chưa đăng nhập',
      phone: (input.phone || '').trim(),
    };

    if (await isDbReachable()) {
      await query(
        `INSERT INTO users (id, email, password_hash, full_name, avatar_url, role, admin_role, title, phone, department, status)
         VALUES ($1, $2, $3, $4, $5, 'admin', $6, $7, $8, $9, 'active')`,
        [
          account.id,
          account.email,
          passwordHash,
          account.name,
          account.avatar,
          account.role,
          account.title,
          account.phone,
          account.department,
        ]
      );
    } else {
      const mem = getMemoryStore();
      mem.users.unshift({
        id: account.id,
        email: account.email,
        passwordHash,
        name: account.name,
        avatar: account.avatar,
        role: 'admin',
        adminRole: account.role,
        title: account.title,
        phone: account.phone,
        department: account.department,
        status: 'active',
        lastLogin: account.lastLogin,
      });
      markMemoryStoreDirty('users.createAdminAccount');
    }

    return { account, generatedPassword: plainPassword };
  }

  public static async updateAdminAccount(
    userId: string,
    patch: Partial<AdminAccount> & { adminRole?: AdminRole; status?: 'active' | 'suspended' }
  ): Promise<AdminAccount | null> {
    const nextAdminRole = patch.adminRole || patch.role;
    const nextEmail = patch.email !== undefined ? normalizeEmail(patch.email) : undefined;
    if (nextEmail !== undefined) {
      await assertEmailUnique(nextEmail, userId);
    }
    const nextAvatar =
      patch.avatar !== undefined ? validateAndSanitizeAvatar(patch.avatar) : undefined;

    if (nextAdminRole && !VALID_ADMIN_ROLES.includes(nextAdminRole)) {
      throw new ValidationError('Vai trò quản trị không hợp lệ.');
    }

    if (await isDbReachable()) {
      const existingRes = await query(
        `SELECT id, full_name as name, email, avatar_url as avatar, admin_role as role,
                title, department, status, phone
         FROM users WHERE id = $1 AND role = 'admin' AND deleted_at IS NULL LIMIT 1`,
        [userId]
      );
      const current = existingRes.rows[0];
      if (!current) return null;

      const roleChanged = Boolean(nextAdminRole && nextAdminRole !== current.role);
      if (roleChanged && current.role === 'super_admin' && nextAdminRole !== 'super_admin') {
        await assertNotLastActiveSuperAdmin(userId, 'demote');
      }
      if (patch.status === 'suspended') {
        await assertNotLastActiveSuperAdmin(userId, 'suspend');
      }

      const res = await query(
        `UPDATE users SET
          full_name = COALESCE($2, full_name),
          email = COALESCE($3, email),
          phone = COALESCE($4, phone),
          department = COALESCE($5, department),
          title = COALESCE($6, title),
          admin_role = COALESCE($7, admin_role),
          avatar_url = COALESCE($8, avatar_url),
          status = COALESCE($9, status),
          updated_at = NOW()
         WHERE id = $1
         RETURNING id, full_name as name, email, avatar_url as avatar, admin_role as role,
                   title, department, status, COALESCE(TO_CHAR(last_login, 'DD/MM/YYYY HH24:MI'), 'Chưa đăng nhập') as "lastLogin", phone`,
        [
          userId,
          patch.name?.trim() || null,
          nextEmail ?? null,
          patch.phone !== undefined ? patch.phone.trim() : null,
          patch.department !== undefined ? patch.department.trim() : null,
          patch.title !== undefined ? patch.title.trim() : null,
          nextAdminRole || null,
          nextAvatar !== undefined ? nextAvatar : null,
          patch.status || null,
        ]
      );
      if (roleChanged || patch.status === 'suspended') {
        await revokeUserSessions(userId);
      }
      return res.rows[0] || null;
    }

    const mem = getMemoryStore();
    const u = mem.users.find((x) => x.id === userId && x.role === 'admin');
    if (!u) return null;

    const roleChanged = Boolean(nextAdminRole && nextAdminRole !== u.adminRole);
    if (roleChanged && u.adminRole === 'super_admin' && nextAdminRole !== 'super_admin') {
      await assertNotLastActiveSuperAdmin(userId, 'demote');
    }
    if (patch.status === 'suspended') {
      await assertNotLastActiveSuperAdmin(userId, 'suspend');
    }

    if (patch.name?.trim()) u.name = patch.name.trim();
    if (nextEmail !== undefined) u.email = nextEmail;
    if (patch.phone !== undefined) u.phone = patch.phone.trim();
    if (patch.department !== undefined) u.department = patch.department.trim();
    if (patch.title !== undefined) u.title = patch.title.trim();
    if (nextAdminRole) u.adminRole = nextAdminRole;
    if (nextAvatar !== undefined) u.avatar = nextAvatar;
    if (patch.status) u.status = patch.status;

    if (roleChanged || patch.status === 'suspended') {
      await revokeUserSessions(userId);
    }
    markMemoryStoreDirty('users.updateAdminAccount');
    return toAdminAccounts([u])[0];
  }

  public static async updateUserStatus(
    userId: string,
    status: 'active' | 'suspended'
  ): Promise<boolean> {
    if (status === 'suspended') {
      await assertNotLastActiveSuperAdmin(userId, 'suspend');
    }

    if (await isDbReachable()) {
      const res = await query(
        `UPDATE users SET status = $2, updated_at = NOW() WHERE id = $1 AND deleted_at IS NULL`,
        [userId, status]
      );
      if ((res.rowCount || 0) === 0) return false;
      if (status === 'suspended') {
        await revokeUserSessions(userId);
      }
      return true;
    }

    const mem = getMemoryStore();
    const user = mem.users.find((u) => u.id === userId);
    if (!user) return false;
    user.status = status;

    if (user.role === 'tutor') {
      const t = mem.tutors.find((x) => x.id === userId);
      if (t) t.status = status;
    } else if (user.role === 'student') {
      const s = mem.students.find((x) => x.id === userId);
      if (s) s.accountStatus = status;
    }

    if (status === 'suspended') {
      await revokeUserSessions(userId);
    }
    markMemoryStoreDirty('users.updateUserStatus');
    return true;
  }

  public static async resetUserPassword(
    userId: string,
    rawPassword?: string
  ): Promise<{
    user: { id: string; email: string; name: string; role: UserRole; adminRole?: AdminRole };
    generatedPassword: string;
  } | null> {
    const { plainPassword, passwordHash } = resolveInitialPassword(rawPassword);

    if (await isDbReachable()) {
      const res = await query(
        `UPDATE users SET password_hash = $2, updated_at = NOW()
         WHERE id = $1 AND deleted_at IS NULL
         RETURNING id, email, full_name as name, role, admin_role as "adminRole"`,
        [userId, passwordHash]
      );
      const row = res.rows[0];
      if (!row) return null;
      await revokeUserSessions(userId);
      return { user: row, generatedPassword: plainPassword };
    }

    const mem = getMemoryStore();
    const u = mem.users.find((x) => x.id === userId);
    if (!u) return null;
    u.passwordHash = passwordHash;
    await revokeUserSessions(userId);
    markMemoryStoreDirty('users.resetUserPassword');
    return {
      user: {
        id: u.id,
        email: u.email,
        name: u.name,
        role: u.role,
        adminRole: u.adminRole,
      },
      generatedPassword: plainPassword,
    };
  }

  public static async updateProfile(
    userId: string,
    patch: { name?: string; phone?: string; avatar?: string; title?: string; quote?: string }
  ) {
    const clearAvatar = patch.avatar === '';
    const safeAvatar =
      !clearAvatar && typeof patch.avatar === 'string' && patch.avatar.trim()
        ? sanitizeAvatarUrl(patch.avatar)
        : undefined;

    if (await isDbReachable()) {
      await query(
        `UPDATE users SET
          full_name = COALESCE($2, full_name),
          phone = COALESCE($3, phone),
          avatar_url = CASE WHEN $4::boolean THEN '' ELSE COALESCE($5, avatar_url) END,
          title = COALESCE($6, title)
         WHERE id = $1`,
        [
          userId,
          patch.name?.trim() || null,
          patch.phone?.trim() ?? null,
          clearAvatar,
          safeAvatar || null,
          patch.title?.trim() || null,
        ]
      );
      if (patch.quote !== undefined) {
        await query(`UPDATE tutor_profiles SET quote = $2 WHERE user_id = $1`, [userId, patch.quote]);
      }
      return true;
    }

    const mem = getMemoryStore();
    const u = mem.users.find((x) => x.id === userId);
    if (!u) return false;
    if (patch.name?.trim()) u.name = patch.name.trim();
    if (patch.phone !== undefined) u.phone = patch.phone.trim();
    if (clearAvatar) u.avatar = '';
    else if (safeAvatar) u.avatar = safeAvatar;
    if (patch.title?.trim()) u.title = patch.title.trim();

    if (u.role === 'tutor') {
      const t = mem.tutors.find((x) => x.id === userId);
      if (t) {
        if (patch.name?.trim()) t.name = patch.name.trim();
        if (patch.phone !== undefined) t.phone = patch.phone.trim();
        if (clearAvatar) t.avatar = '';
        else if (safeAvatar) t.avatar = safeAvatar;
        if (patch.quote !== undefined) t.quote = patch.quote;
      }
    }
    markMemoryStoreDirty('users.updateProfile');
    return true;
  }

  // =========================================================================
  // PERMISSIONS MATRIX (ADMIN RBAC + TUTOR RBAC)
  // =========================================================================
  public static async listPermissions(): Promise<RolePermission[]> {
    if (await isDbReachable()) {
      const res = await query(
        `SELECT id, perm_key as key, scope, module, action, label, description,
                super_admin, academic_coordinator, admissions, tutor
         FROM role_permissions ORDER BY id ASC`
      );
      return normalizePermissionsMatrix(res.rows);
    }
    const mem = getMemoryStore();
    mem.permissions = normalizePermissionsMatrix(mem.permissions);
    return mem.permissions.map((p) => ({ ...p }));
  }

  public static async togglePermission(
    permId: string,
    role: PermissionRoleKey,
    enabled: boolean
  ): Promise<RolePermission | null> {
    if (!VALID_PERMISSION_ROLES.includes(role)) {
      throw new ValidationError('Vai trò phân quyền không hợp lệ.');
    }
    if (role === 'super_admin' && !enabled) {
      throw new ValidationError('Không thể thu hồi quyền của Super Admin để tránh tự khóa hệ thống.');
    }

    if (await isDbReachable()) {
      const col =
        role === 'super_admin'
          ? 'super_admin'
          : role === 'academic_coordinator'
            ? 'academic_coordinator'
            : role === 'admissions'
              ? 'admissions'
              : 'tutor';
      // Ensure row exists if it's a newly introduced permission like perm-tutor-*
      const existingList = await this.listPermissions();
      const targetDef = existingList.find((p) => p.id === permId);
      if (!targetDef) return null;

      await query(
        `INSERT INTO role_permissions (id, perm_key, scope, module, action, label, description, super_admin, academic_coordinator, admissions, tutor)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (id) DO NOTHING`,
        [
          targetDef.id,
          targetDef.key || null,
          targetDef.scope || 'admin',
          targetDef.module,
          targetDef.action,
          targetDef.label,
          targetDef.description,
          targetDef.super_admin,
          targetDef.academic_coordinator,
          targetDef.admissions,
          Boolean(targetDef.tutor),
        ]
      );

      const res = await query(
        `UPDATE role_permissions SET ${col} = $2, updated_at = NOW()
         WHERE id = $1
         RETURNING id, perm_key as key, scope, module, action, label, description,
                   super_admin, academic_coordinator, admissions, tutor`,
        [permId, enabled]
      );
      invalidatePermissionsCache();
      return res.rows[0] || null;
    }

    const mem = getMemoryStore();
    mem.permissions = normalizePermissionsMatrix(mem.permissions);
    const perm = mem.permissions.find((p) => p.id === permId);
    if (!perm) return null;
    perm[role] = enabled;
    invalidatePermissionsCache();
    markMemoryStoreDirty('users.togglePermission');
    return { ...perm };
  }

  // =========================================================================
  // TUTORS & INSTRUCTORS
  // =========================================================================
  public static async listTutors(): Promise<Tutor[]> {
    if (await isDbReachable()) {
      const res = await query(
        `SELECT u.id, u.full_name as name, u.avatar_url as avatar, tp.subject,
                COALESCE(tp.tutor_type, 'instructor') as "tutorType",
                u.status,
                COALESCE(TO_CHAR(u.last_login, 'DD/MM/YYYY HH24:MI'), 'Chưa đăng nhập') as "lastLogin",
                u.department,
                tp.hourly_rate::float as "hourlyRate",
                tp.hourly_rate_notes as "hourlyRateNotes",
                tp.completed_hours_month::float as "completedHoursThisMonth",
                tp.total_earnings_month::float as "totalEarningsThisMonth",
                tp.rating::float as rating,
                tp.active_classes_count as "activeClassesCount",
                u.phone, u.email, tp.salary_status as "salaryStatus",
                tp.approved_at as "approvedAt",
                tp.approved_by as "approvedBy",
                tp.degrees, tp.experience_years as "experienceYears",
                tp.achievements, tp.quote, tp.badge_title as "badgeTitle"
         FROM tutor_profiles tp
         JOIN users u ON u.id = tp.user_id
         WHERE u.deleted_at IS NULL
         ORDER BY tp.rating DESC`
      );
      return res.rows;
    }
    const mem = getMemoryStore();
    return enrichTutorsWithUsers(mem.tutors, mem.users);
  }

  public static async createTutor(
    input: Partial<Tutor> & { password?: string }
  ): Promise<{ tutor: Tutor; generatedPassword: string }> {
    const id = `tut-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const name = (input.name || '').trim();
    if (!name) throw new ValidationError('Họ tên giảng viên/gia sư là bắt buộc.');
    const email = normalizeEmail(input.email);
    await assertEmailUnique(email);

    const tutorType: TutorType = input.tutorType === 'tutor' ? 'tutor' : 'instructor';
    const hourlyRate = Math.max(0, Number(input.hourlyRate ?? 350000));
    const experienceYears = Math.max(0, Number(input.experienceYears ?? 1));
    const avatar = validateAndSanitizeAvatar(input.avatar);
    const { plainPassword, passwordHash } = resolveInitialPassword(input.password);
    const degrees = Array.isArray(input.degrees)
      ? input.degrees.map((d) => d.trim()).filter(Boolean)
      : [];
    const achievements = Array.isArray(input.achievements)
      ? input.achievements.map((a) => a.trim()).filter(Boolean)
      : [];
    const department =
      (input.department || '').trim() ||
      (tutorType === 'tutor' ? 'Đội ngũ Gia sư 1:1' : 'Đội ngũ Giảng viên');

    const tutor: Tutor = {
      id,
      name,
      avatar,
      subject: (input.subject || 'Toán học').trim(),
      tutorType,
      status: 'active',
      lastLogin: 'Chưa đăng nhập',
      department,
      hourlyRate,
      completedHoursThisMonth: 0,
      totalEarningsThisMonth: 0,
      rating: 5.0,
      activeClassesCount: 0,
      phone: (input.phone || '').trim(),
      email,
      salaryStatus: 'pending_approval',
      salaryMonth: 'Tháng hiện tại',
      degrees: degrees.length > 0 ? degrees : ['Cử nhân Sư Phạm'],
      experienceYears,
      achievements,
      quote: (input.quote || 'Đồng hành cùng học viên bứt phá mục tiêu.').trim(),
      badgeTitle:
        (input.badgeTitle || '').trim() ||
        (tutorType === 'tutor' ? 'Gia Sư Chuyên Biệt 1:1' : 'Giảng Viên Cơ Hữu'),
    };

    if (await isDbReachable()) {
      await query(
        `INSERT INTO users (id, email, password_hash, full_name, avatar_url, role, title, phone, department, status)
         VALUES ($1, $2, $3, $4, $5, 'tutor', $6, $7, $8, 'active')`,
        [tutor.id, tutor.email, passwordHash, tutor.name, tutor.avatar, tutor.subject, tutor.phone, department]
      );
      await query(
        `INSERT INTO tutor_profiles (id, user_id, subject, tutor_type, hourly_rate, rating, completed_hours_month, total_earnings_month, active_classes_count, salary_status, degrees, experience_years, achievements, quote, badge_title)
         VALUES ($1, $2, $3, $4, $5, $6, 0, 0, 0, 'pending_approval', $7, $8, $9, $10, $11)`,
        [
          `tut-prof-${Date.now()}`,
          tutor.id,
          tutor.subject,
          tutor.tutorType,
          tutor.hourlyRate,
          tutor.rating,
          tutor.degrees || [],
          tutor.experienceYears || 1,
          tutor.achievements || [],
          tutor.quote || '',
          tutor.badgeTitle || '',
        ]
      );
    } else {
      const mem = getMemoryStore();
      mem.tutors.unshift(tutor);
      mem.users.unshift({
        id: tutor.id,
        email: tutor.email,
        passwordHash,
        name: tutor.name,
        avatar: tutor.avatar,
        role: 'tutor',
        title: tutor.subject,
        phone: tutor.phone,
        department,
        status: 'active',
        lastLogin: 'Chưa đăng nhập',
      });
      markMemoryStoreDirty('users.createTutor');
    }
    return { tutor, generatedPassword: plainPassword };
  }

  public static async updateTutorProfile(
    tutorId: string,
    patch: Partial<Tutor> & { approvedBy?: string }
  ): Promise<Tutor | null> {
    const tutors = await this.listTutors();
    const existing = tutors.find((t) => t.id === tutorId);
    if (!existing) return null;

    const nextEmail = patch.email !== undefined ? normalizeEmail(patch.email) : existing.email;
    if (patch.email !== undefined) {
      await assertEmailUnique(nextEmail, tutorId);
    }
    const nextAvatar =
      patch.avatar !== undefined ? validateAndSanitizeAvatar(patch.avatar) : existing.avatar;
    const newRate =
      patch.hourlyRate !== undefined ? Math.max(0, Number(patch.hourlyRate)) : existing.hourlyRate;
    const totalEarnings = Math.round(existing.completedHoursThisMonth * newRate);
    const nextStatus = patch.status || existing.status || 'active';

    const updated: Tutor = {
      ...existing,
      name: patch.name?.trim() || existing.name,
      email: nextEmail,
      phone: patch.phone !== undefined ? patch.phone.trim() : existing.phone,
      avatar: nextAvatar,
      subject: patch.subject !== undefined ? patch.subject.trim() : existing.subject,
      tutorType:
        patch.tutorType === 'tutor' || patch.tutorType === 'instructor'
          ? patch.tutorType
          : existing.tutorType || 'instructor',
      department: patch.department !== undefined ? patch.department.trim() : existing.department || '',
      status: nextStatus,
      hourlyRate: newRate,
      hourlyRateNotes:
        patch.hourlyRateNotes !== undefined ? patch.hourlyRateNotes : existing.hourlyRateNotes,
      salaryStatus: patch.salaryStatus ?? existing.salaryStatus,
      totalEarningsThisMonth: totalEarnings,
      approvedAt:
        patch.salaryStatus === 'approved'
          ? new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
          : existing.approvedAt,
      approvedBy: patch.approvedBy ?? existing.approvedBy,
      degrees: Array.isArray(patch.degrees)
        ? patch.degrees.map((d) => d.trim()).filter(Boolean)
        : existing.degrees,
      experienceYears:
        patch.experienceYears !== undefined
          ? Math.max(0, Number(patch.experienceYears))
          : existing.experienceYears,
      achievements: Array.isArray(patch.achievements)
        ? patch.achievements.map((a) => a.trim()).filter(Boolean)
        : existing.achievements,
      quote: patch.quote !== undefined ? patch.quote.trim() : existing.quote,
      badgeTitle: patch.badgeTitle !== undefined ? patch.badgeTitle.trim() : existing.badgeTitle,
    };

    if (await isDbReachable()) {
      await query(
        `UPDATE users SET
          full_name = $2,
          email = $3,
          phone = $4,
          avatar_url = $5,
          title = $6,
          department = $7,
          status = $8,
          updated_at = NOW()
         WHERE id = $1`,
        [
          tutorId,
          updated.name,
          updated.email,
          updated.phone,
          updated.avatar,
          updated.subject,
          updated.department || '',
          updated.status || 'active',
        ]
      );
      await query(
        `UPDATE tutor_profiles SET
          subject = $2,
          tutor_type = $3,
          hourly_rate = $4,
          hourly_rate_notes = $5,
          total_earnings_month = $6,
          salary_status = $7,
          approved_at = $8,
          approved_by = $9,
          degrees = $10,
          experience_years = $11,
          achievements = $12,
          quote = $13,
          badge_title = $14,
          updated_at = NOW()
         WHERE user_id = $1`,
        [
          tutorId,
          updated.subject,
          updated.tutorType || 'instructor',
          updated.hourlyRate,
          updated.hourlyRateNotes || '',
          updated.totalEarningsThisMonth,
          updated.salaryStatus || 'pending_approval',
          updated.approvedAt || '',
          updated.approvedBy || '',
          updated.degrees || [],
          updated.experienceYears ?? 1,
          updated.achievements || [],
          updated.quote || '',
          updated.badgeTitle || '',
        ]
      );
      if (patch.status === 'suspended') {
        await revokeUserSessions(tutorId);
      }
    } else {
      const mem = getMemoryStore();
      mem.tutors = mem.tutors.map((t) => (t.id === tutorId ? updated : t));
      const u = mem.users.find((x) => x.id === tutorId);
      if (u) {
        u.name = updated.name;
        u.email = updated.email;
        u.phone = updated.phone;
        u.avatar = updated.avatar;
        u.title = updated.subject;
        u.department = updated.department || '';
        u.status = updated.status || 'active';
      }
      if (patch.status === 'suspended') {
        await revokeUserSessions(tutorId);
      }
      markMemoryStoreDirty('users.updateTutorProfile');
    }
    return updated;
  }

  public static async updateTutorSalary(
    tutorId: string,
    patch: {
      hourlyRate?: number;
      hourlyRateNotes?: string;
      salaryStatus?: 'pending_approval' | 'approved' | 'paid';
      approvedBy?: string;
    }
  ): Promise<Tutor | null> {
    return this.updateTutorProfile(tutorId, patch);
  }

  public static async batchApproveSalaries(approvedBy: string): Promise<Tutor[]> {
    const nowStr = new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
    if (await isDbReachable()) {
      await query(
        `UPDATE tutor_profiles SET salary_status = 'approved', approved_at = $1, approved_by = $2 WHERE salary_status = 'pending_approval'`,
        [nowStr, approvedBy]
      );
      return this.listTutors();
    }
    const mem = getMemoryStore();
    mem.tutors = mem.tutors.map((t) =>
      t.salaryStatus === 'pending_approval' || !t.salaryStatus
        ? { ...t, salaryStatus: 'approved', approvedAt: nowStr, approvedBy }
        : t
    );
    markMemoryStoreDirty('users.batchApproveSalaries');
    return enrichTutorsWithUsers(mem.tutors, mem.users);
  }

  // =========================================================================
  // STUDENTS & LINKED PARENTS
  // =========================================================================
  public static async listStudents(parentId?: string): Promise<Student[]> {
    if (await isDbReachable()) {
      const res = await query(
        `SELECT u.id, u.full_name as name, u.email, u.phone, u.avatar_url as avatar,
                u.status as "accountStatus",
                COALESCE(TO_CHAR(u.last_login, 'DD/MM/YYYY HH24:MI'), 'Chưa đăng nhập') as "lastLogin",
                sp.grade, COALESCE(sp.school, '') as school, COALESCE(sp.target_goal, '') as "targetGoal",
                COALESCE(sp.enrolled_courses, '{}') as "enrolledCourses",
                COALESCE(sp.parent_id, '') as "parentId",
                COALESCE(pu.full_name, 'Phụ huynh') as "parentName",
                COALESCE(pu.phone, u.phone, '') as "parentPhone",
                sp.overall_progress as "overallProgress",
                sp.status, sp.tuition_status as "tuitionStatus",
                sp.study_streak_days as "studyStreakDays",
                sp.exam_goal as "examGoal"
         FROM student_profiles sp
         JOIN users u ON u.id = sp.user_id
         LEFT JOIN users pu ON pu.id = sp.parent_id
         WHERE sp.deleted_at IS NULL AND u.deleted_at IS NULL
         ORDER BY u.created_at DESC`
      );
      return parentId ? res.rows.filter((s) => s.parentId === parentId) : res.rows;
    }
    const mem = getMemoryStore();
    const enriched = enrichStudentsWithUsers(mem.students, mem.users);
    return parentId ? enriched.filter((s) => s.parentId === parentId) : enriched;
  }

  public static async createStudent(input: CreateStudentInput): Promise<{
    student: Student;
    generatedPassword: string;
    createdParent?: ParentAccount;
    parentGeneratedPassword?: string;
  }> {
    const id = input.id || `stu-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const name = (input.name || '').trim();
    if (!name) throw new ValidationError('Họ tên học sinh là bắt buộc.');

    const email = normalizeEmail(input.email) || buildEmailSlug(name, 'hocsinh');
    await assertEmailUnique(email);

    const avatar = validateAndSanitizeAvatar(input.avatar);
    const { plainPassword, passwordHash } = resolveInitialPassword(input.password);

    const parentMode =
      input.parentMode || (input.parentId ? 'existing' : input.newParent?.email ? 'create' : 'none');

    let resolvedParentId = '';
    let resolvedParentName = (input.parentName || '').trim() || 'Chưa liên kết';
    let resolvedParentPhone = (input.parentPhone || '').trim();
    let createdParent: ParentAccount | undefined;
    let parentGeneratedPassword: string | undefined;
    let newParentRecord: {
      id: string;
      name: string;
      email: string;
      phone: string;
      passwordHash: string;
      address: string;
      notes: string;
    } | null = null;

    if (parentMode === 'existing') {
      const targetParentId = (input.parentId || '').trim();
      if (!targetParentId) {
        throw new ValidationError('Vui lòng chọn tài khoản Phụ huynh để liên kết.');
      }
      const parents = await this.listParents();
      const existingParent = parents.find((p) => p.id === targetParentId);
      if (!existingParent) {
        throw new ValidationError('Tài khoản Phụ huynh được chọn không tồn tại.');
      }
      resolvedParentId = existingParent.id;
      resolvedParentName = existingParent.name;
      resolvedParentPhone = existingParent.phone || resolvedParentPhone;
    } else if (parentMode === 'create') {
      const np = input.newParent || {};
      const pName = (np.name || input.parentName || '').trim();
      const pEmail = normalizeEmail(np.email);
      const pPhone = (np.phone || input.parentPhone || '').trim();
      if (!pName || !pEmail) {
        throw new ValidationError('Họ tên và Email của Phụ huynh là bắt buộc khi tạo tài khoản mới.');
      }
      if (pEmail === email) {
        throw new ValidationError('Email Phụ huynh và Email Học sinh không được trùng nhau.');
      }
      await assertEmailUnique(pEmail);
      const parentPw = resolveInitialPassword(np.password);
      parentGeneratedPassword = parentPw.plainPassword;
      resolvedParentId = `par-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      resolvedParentName = pName;
      resolvedParentPhone = pPhone;
      newParentRecord = {
        id: resolvedParentId,
        name: pName,
        email: pEmail,
        phone: pPhone,
        passwordHash: parentPw.passwordHash,
        address: (np.address || '').trim(),
        notes: (np.notes || '').trim(),
      };
    }

    const grade = (input.grade || 'Lớp 12').trim();
    const studentPhone = (input.phone || '').trim();
    const student: Student = {
      id,
      name,
      avatar,
      grade,
      school: (input.school || '').trim(),
      targetGoal: (input.targetGoal || '').trim(),
      email,
      phone: studentPhone,
      accountStatus: 'active',
      lastLogin: 'Chưa đăng nhập',
      parentId: resolvedParentId,
      parentName: resolvedParentName,
      parentPhone: resolvedParentPhone,
      enrolledCourses: (input.enrolledCourses || []).filter((c) => Boolean(c.trim())),
      overallProgress: input.overallProgress ?? 0,
      status: input.status || 'active',
      tuitionStatus: input.tuitionStatus || 'pending',
      studyStreakDays: 0,
      examGoal: input.examGoal,
    };

    if (await isDbReachable()) {
      if (newParentRecord) {
        await query(
          `INSERT INTO users (id, email, password_hash, full_name, avatar_url, role, title, phone, department, address, notes, status)
           VALUES ($1, $2, $3, $4, '', 'parent', $5, $6, 'Hội Phụ Huynh', $7, $8, 'active')`,
          [
            newParentRecord.id,
            newParentRecord.email,
            newParentRecord.passwordHash,
            newParentRecord.name,
            `Phụ Huynh Em ${student.name}`,
            newParentRecord.phone,
            newParentRecord.address,
            newParentRecord.notes,
          ]
        );
      }

      await query(
        `INSERT INTO users (id, email, password_hash, full_name, avatar_url, role, title, phone, department, status)
         VALUES ($1, $2, $3, $4, $5, 'student', $6, $7, $8, 'active')`,
        [
          student.id,
          email,
          passwordHash,
          student.name,
          student.avatar,
          `Học sinh ${student.grade}`,
          studentPhone || resolvedParentPhone,
          student.grade,
        ]
      );
      await query(
        `INSERT INTO student_profiles (id, user_id, parent_id, grade, school, target_goal, enrolled_courses, overall_progress, status, tuition_status, study_streak_days)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 0)`,
        [
          `stu-prof-${Date.now()}`,
          student.id,
          resolvedParentId || null,
          student.grade,
          student.school || '',
          student.targetGoal || '',
          student.enrolledCourses,
          student.overallProgress,
          student.status,
          student.tuitionStatus,
        ]
      );
    } else {
      const mem = getMemoryStore();
      if (newParentRecord) {
        mem.users.unshift({
          id: newParentRecord.id,
          email: newParentRecord.email,
          passwordHash: newParentRecord.passwordHash,
          name: newParentRecord.name,
          avatar: '',
          role: 'parent',
          title: `Phụ Huynh Em ${student.name}`,
          phone: newParentRecord.phone,
          department: 'Hội Phụ Huynh',
          address: newParentRecord.address,
          notes: newParentRecord.notes,
          status: 'active',
          lastLogin: 'Chưa đăng nhập',
        });
      }
      mem.students.unshift(student);
      mem.users.unshift({
        id: student.id,
        email,
        passwordHash,
        name: student.name,
        avatar: student.avatar,
        role: 'student',
        title: `Học sinh ${student.grade}`,
        phone: studentPhone || resolvedParentPhone,
        department: student.grade,
        status: 'active',
        lastLogin: 'Chưa đăng nhập',
      });
      markMemoryStoreDirty('users.createStudent');
    }

    if (newParentRecord) {
      createdParent = {
        id: newParentRecord.id,
        name: newParentRecord.name,
        email: newParentRecord.email,
        phone: newParentRecord.phone,
        avatar: '',
        title: `Phụ Huynh Em ${student.name}`,
        status: 'active',
        lastLogin: 'Chưa đăng nhập',
        childrenIds: [student.id],
        childrenNames: [student.name],
        address: newParentRecord.address,
        notes: newParentRecord.notes,
      };
    }

    return {
      student,
      generatedPassword: plainPassword,
      createdParent,
      parentGeneratedPassword,
    };
  }

  public static async updateStudent(id: string, patch: Partial<Student>): Promise<Student | null> {
    const all = await this.listStudents();
    const existing = all.find((s) => s.id === id);
    if (!existing) return null;

    const nextEmail = patch.email !== undefined ? normalizeEmail(patch.email) : existing.email;
    if (patch.email !== undefined && nextEmail) {
      await assertEmailUnique(nextEmail, id);
    }
    const nextAvatar =
      patch.avatar !== undefined ? validateAndSanitizeAvatar(patch.avatar) : existing.avatar;

    let nextParentId = patch.parentId !== undefined ? patch.parentId.trim() : existing.parentId;
    let nextParentName = patch.parentName !== undefined ? patch.parentName.trim() : existing.parentName;
    let nextParentPhone =
      patch.parentPhone !== undefined ? patch.parentPhone.trim() : existing.parentPhone;

    if (patch.parentId !== undefined && patch.parentId !== existing.parentId) {
      if (!nextParentId) {
        nextParentId = '';
        if (patch.parentName === undefined) nextParentName = 'Chưa liên kết';
      } else {
        const parents = await this.listParents();
        const foundParent = parents.find((p) => p.id === nextParentId);
        if (!foundParent) {
          throw new ValidationError('Tài khoản Phụ huynh được chọn không tồn tại.');
        }
        nextParentName = foundParent.name;
        nextParentPhone = foundParent.phone || nextParentPhone;
      }
    }

    const updated: Student = {
      ...existing,
      ...patch,
      id,
      email: nextEmail,
      avatar: nextAvatar,
      parentId: nextParentId,
      parentName: nextParentName,
      parentPhone: nextParentPhone,
      enrolledCourses: patch.enrolledCourses
        ? patch.enrolledCourses.filter((c) => Boolean(c.trim()))
        : existing.enrolledCourses,
    };

    if (await isDbReachable()) {
      await query(
        `UPDATE users SET
          full_name = $2,
          email = COALESCE(NULLIF($3, ''), email),
          phone = $4,
          avatar_url = $5,
          title = $6,
          department = $7,
          status = $8,
          updated_at = NOW()
         WHERE id = $1`,
        [
          id,
          updated.name,
          updated.email || '',
          updated.phone || updated.parentPhone || '',
          updated.avatar,
          `Học sinh ${updated.grade}`,
          updated.grade,
          updated.accountStatus || 'active',
        ]
      );
      await query(
        `UPDATE student_profiles SET
          parent_id = $2,
          grade = $3,
          school = $4,
          target_goal = $5,
          enrolled_courses = $6,
          overall_progress = $7,
          status = $8,
          tuition_status = $9,
          updated_at = NOW()
         WHERE user_id = $1`,
        [
          id,
          updated.parentId || null,
          updated.grade,
          updated.school || '',
          updated.targetGoal || '',
          updated.enrolledCourses,
          updated.overallProgress,
          updated.status,
          updated.tuitionStatus,
        ]
      );
      if (patch.accountStatus === 'suspended') {
        await revokeUserSessions(id);
      }
    } else {
      const mem = getMemoryStore();
      mem.students = mem.students.map((s) => (s.id === id ? updated : s));
      const u = mem.users.find((x) => x.id === id);
      if (u) {
        u.name = updated.name;
        if (updated.email) u.email = updated.email;
        u.phone = updated.phone || updated.parentPhone || '';
        u.avatar = updated.avatar;
        u.title = `Học sinh ${updated.grade}`;
        u.department = updated.grade;
        if (updated.accountStatus) u.status = updated.accountStatus;
      }
      if (patch.accountStatus === 'suspended') {
        await revokeUserSessions(id);
      }
      markMemoryStoreDirty('users.updateStudent');
    }
    return updated;
  }

  // =========================================================================
  // PARENTS (SINGLE SOURCE OF TRUTH: users WHERE role='parent' + students.parentId)
  // =========================================================================
  public static async listParents(): Promise<ParentAccount[]> {
    if (await isDbReachable()) {
      const [uRes, students] = await Promise.all([
        query(
          `SELECT id, full_name as name, email, phone, avatar_url as avatar, title, status,
                  COALESCE(TO_CHAR(last_login, 'DD/MM/YYYY HH24:MI'), 'Chưa đăng nhập') as "lastLogin",
                  COALESCE(address, '') as address, COALESCE(notes, '') as notes
           FROM users
           WHERE role = 'parent' AND deleted_at IS NULL
           ORDER BY created_at DESC`
        ),
        this.listStudents(),
      ]);
      const childrenByParent = new Map<string, Student[]>();
      for (const stu of students) {
        if (!stu.parentId) continue;
        const list = childrenByParent.get(stu.parentId) || [];
        list.push(stu);
        childrenByParent.set(stu.parentId, list);
      }
      return uRes.rows.map((u) => {
        const children = childrenByParent.get(u.id) || [];
        return {
          ...u,
          childrenIds: children.map((c) => c.id),
          childrenNames: children.map((c) => c.name),
        };
      });
    }

    const mem = getMemoryStore();
    return toParentAccounts(mem.users, mem.students);
  }

  public static async getParentById(parentId: string): Promise<ParentAccount | null> {
    const parents = await this.listParents();
    return parents.find((p) => p.id === parentId) || null;
  }

  public static async createParent(
    input: Partial<ParentAccount> & { password?: string }
  ): Promise<{ parent: ParentAccount; generatedPassword: string }> {
    const name = (input.name || '').trim();
    if (!name) throw new ValidationError('Họ tên phụ huynh là bắt buộc.');
    const email = normalizeEmail(input.email);
    await assertEmailUnique(email);

    const avatar = validateAndSanitizeAvatar(input.avatar);
    const { plainPassword, passwordHash } = resolveInitialPassword(input.password);
    const id = `par-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const phone = (input.phone || '').trim();
    const address = (input.address || '').trim();
    const notes = (input.notes || '').trim();
    const desiredChildrenIds = Array.isArray(input.childrenIds)
      ? Array.from(new Set(input.childrenIds.map((c) => c.trim()).filter(Boolean)))
      : [];

    const allStudents = await this.listStudents();
    const validChildren = allStudents.filter((s) => desiredChildrenIds.includes(s.id));
    const title =
      (input.title || '').trim() ||
      (validChildren.length > 0
        ? `Phụ Huynh ${validChildren.map((c) => c.name).join(' & ')}`
        : 'Phụ Huynh Học Sinh');

    if (await isDbReachable()) {
      await query(
        `INSERT INTO users (id, email, password_hash, full_name, avatar_url, role, title, phone, department, address, notes, status)
         VALUES ($1, $2, $3, $4, $5, 'parent', $6, $7, 'Hội Phụ Huynh', $8, $9, 'active')`,
        [id, email, passwordHash, name, avatar, title, phone, address, notes]
      );
      if (validChildren.length > 0) {
        await query(
          `UPDATE student_profiles SET parent_id = $1, updated_at = NOW() WHERE user_id = ANY($2::varchar[])`,
          [id, validChildren.map((c) => c.id)]
        );
      }
    } else {
      const mem = getMemoryStore();
      mem.users.unshift({
        id,
        email,
        passwordHash,
        name,
        avatar,
        role: 'parent',
        title,
        phone,
        department: 'Hội Phụ Huynh',
        address,
        notes,
        status: 'active',
        lastLogin: 'Chưa đăng nhập',
      });
      if (validChildren.length > 0) {
        const idSet = new Set(validChildren.map((c) => c.id));
        mem.students = mem.students.map((s) =>
          idSet.has(s.id)
            ? { ...s, parentId: id, parentName: name, parentPhone: phone || s.parentPhone }
            : s
        );
      }
      markMemoryStoreDirty('users.createParent');
    }

    const parent: ParentAccount = {
      id,
      name,
      email,
      phone,
      avatar,
      title,
      status: 'active',
      lastLogin: 'Chưa đăng nhập',
      childrenIds: validChildren.map((c) => c.id),
      childrenNames: validChildren.map((c) => c.name),
      address,
      notes,
    };

    return { parent, generatedPassword: plainPassword };
  }

  public static async updateParent(
    parentId: string,
    patch: Partial<ParentAccount>
  ): Promise<ParentAccount | null> {
    const existing = await this.getParentById(parentId);
    if (!existing) return null;

    const nextEmail = patch.email !== undefined ? normalizeEmail(patch.email) : existing.email;
    if (patch.email !== undefined) {
      await assertEmailUnique(nextEmail, parentId);
    }
    const nextAvatar =
      patch.avatar !== undefined ? validateAndSanitizeAvatar(patch.avatar) : existing.avatar;
    const nextName = patch.name?.trim() || existing.name;
    const nextPhone = patch.phone !== undefined ? patch.phone.trim() : existing.phone;
    const nextAddress = patch.address !== undefined ? patch.address.trim() : existing.address || '';
    const nextNotes = patch.notes !== undefined ? patch.notes.trim() : existing.notes || '';
    const nextStatus = patch.status || existing.status;

    const desiredChildrenIds = Array.isArray(patch.childrenIds)
      ? Array.from(new Set(patch.childrenIds.map((c) => c.trim()).filter(Boolean)))
      : undefined;

    if (await isDbReachable()) {
      await query(
        `UPDATE users SET
          full_name = $2,
          email = $3,
          phone = $4,
          avatar_url = $5,
          title = COALESCE($6, title),
          address = $7,
          notes = $8,
          status = $9,
          updated_at = NOW()
         WHERE id = $1 AND role = 'parent'`,
        [parentId, nextName, nextEmail, nextPhone, nextAvatar, patch.title?.trim() || null, nextAddress, nextNotes, nextStatus]
      );

      if (desiredChildrenIds !== undefined) {
        await query(`UPDATE student_profiles SET parent_id = NULL WHERE parent_id = $1`, [parentId]);
        if (desiredChildrenIds.length > 0) {
          await query(
            `UPDATE student_profiles SET parent_id = $1 WHERE user_id = ANY($2::varchar[])`,
            [parentId, desiredChildrenIds]
          );
        }
      }
      if (nextStatus === 'suspended') {
        await revokeUserSessions(parentId);
      }
      return this.getParentById(parentId);
    }

    const mem = getMemoryStore();
    const u = mem.users.find((x) => x.id === parentId && x.role === 'parent');
    if (!u) return null;
    u.name = nextName;
    u.email = nextEmail;
    u.phone = nextPhone;
    u.avatar = nextAvatar;
    if (patch.title !== undefined) u.title = patch.title.trim();
    u.address = nextAddress;
    u.notes = nextNotes;
    u.status = nextStatus;

    if (desiredChildrenIds !== undefined) {
      const idSet = new Set(desiredChildrenIds);
      mem.students = mem.students.map((s) => {
        if (idSet.has(s.id)) {
          return { ...s, parentId, parentName: nextName, parentPhone: nextPhone || s.parentPhone };
        }
        if (s.parentId === parentId) {
          return { ...s, parentId: '', parentName: 'Chưa liên kết' };
        }
        return s;
      });
    } else {
      // Sync name & phone down to already-linked children
      mem.students = mem.students.map((s) =>
        s.parentId === parentId
          ? { ...s, parentName: nextName, parentPhone: nextPhone || s.parentPhone }
          : s
      );
    }

    if (nextStatus === 'suspended') {
      await revokeUserSessions(parentId);
    }
    markMemoryStoreDirty('users.updateParent');
    return this.getParentById(parentId);
  }
}

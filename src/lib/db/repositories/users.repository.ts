import { isDbReachable, query } from '../client';
import { getMemoryStore, toAdminAccounts } from '../memoryStore';
import { markMemoryStoreDirty } from '../persistence';
import { hashPassword } from '@/lib/auth/password';
import { AdminAccount, AdminRole, RolePermission, Student, Tutor } from '@/types';
import { sanitizeAvatarUrl, sanitizeExternalUrl } from '@/lib/utils';

export class UsersRepository {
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
  ): Promise<AdminAccount> {
    const id = `adm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const email = (input.email || '').trim().toLowerCase();
    const avatar =
      sanitizeExternalUrl(input.avatar) ||
      'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80';
    const pwHash = hashPassword(input.password || 'admin123');
    const account: AdminAccount = {
      id,
      name: (input.name || 'Quản trị viên').trim(),
      email,
      avatar,
      role: input.role || 'academic_coordinator',
      title: input.title || 'Chuyên Viên Quản Trị',
      department: input.department || 'Ban Điều Hành',
      status: 'active',
      lastLogin: 'Mới tạo',
      phone: input.phone || '',
    };

    if (await isDbReachable()) {
      await query(
        `INSERT INTO users (id, email, password_hash, full_name, avatar_url, role, admin_role, title, phone, department, status)
         VALUES ($1, $2, $3, $4, $5, 'admin', $6, $7, $8, $9, 'active')`,
        [
          account.id,
          account.email,
          pwHash,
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
      if (mem.users.some((u) => u.email.toLowerCase() === email)) {
        throw new Error('Email này đã tồn tại trên hệ thống.');
      }
      mem.users.unshift({
        id: account.id,
        email: account.email,
        passwordHash: pwHash,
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
    return account;
  }

  public static async updateUserStatus(
    userId: string,
    status: 'active' | 'suspended'
  ): Promise<boolean> {
    if (await isDbReachable()) {
      const res = await query(
        `UPDATE users SET status = $2 WHERE id = $1 AND deleted_at IS NULL`,
        [userId, status]
      );
      if (status === 'suspended') {
        await query(`DELETE FROM user_sessions WHERE user_id = $1`, [userId]);
      }
      return (res.rowCount || 0) > 0;
    }

    const mem = getMemoryStore();
    const user = mem.users.find((u) => u.id === userId);
    if (!user) return false;
    user.status = status;
    if (status === 'suspended') {
      for (const [sid, sess] of Array.from(mem.sessions.entries())) {
        if (sess.userId === userId) mem.sessions.delete(sid);
      }
    }
    markMemoryStoreDirty('users.updateUserStatus');
    return true;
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

  public static async listPermissions(): Promise<RolePermission[]> {
    if (await isDbReachable()) {
      const res = await query(
        `SELECT id, module, action, label, description, super_admin, academic_coordinator, admissions
         FROM role_permissions ORDER BY id ASC`
      );
      return res.rows;
    }
    return [...getMemoryStore().permissions];
  }

  public static async togglePermission(
    permId: string,
    role: AdminRole,
    enabled: boolean
  ): Promise<RolePermission | null> {
    if (role === 'super_admin' && !enabled) {
      throw new Error('Không thể thu hồi quyền của Super Admin để tránh tự khóa hệ thống.');
    }

    if (await isDbReachable()) {
      const col =
        role === 'super_admin'
          ? 'super_admin'
          : role === 'academic_coordinator'
          ? 'academic_coordinator'
          : 'admissions';
      const res = await query(
        `UPDATE role_permissions SET ${col} = $2, updated_at = NOW()
         WHERE id = $1
         RETURNING id, module, action, label, description, super_admin, academic_coordinator, admissions`,
        [permId, enabled]
      );
      return res.rows[0] || null;
    }

    const mem = getMemoryStore();
    const perm = mem.permissions.find((p) => p.id === permId);
    if (!perm) return null;
    perm[role] = enabled;
    markMemoryStoreDirty('users.togglePermission');
    return { ...perm };
  }

  public static async listTutors(): Promise<Tutor[]> {
    if (await isDbReachable()) {
      const res = await query(
        `SELECT u.id, u.full_name as name, u.avatar_url as avatar, tp.subject,
                tp.hourly_rate::float as "hourlyRate",
                tp.completed_hours_month::float as "completedHoursThisMonth",
                tp.total_earnings_month::float as "totalEarningsThisMonth",
                tp.rating::float as rating,
                tp.active_classes_count as "activeClassesCount",
                u.phone, u.email, tp.salary_status as "salaryStatus",
                tp.degrees, tp.experience_years as "experienceYears",
                tp.achievements, tp.quote, tp.badge_title as "badgeTitle"
         FROM tutor_profiles tp
         JOIN users u ON u.id = tp.user_id
         WHERE u.deleted_at IS NULL
         ORDER BY tp.rating DESC`
      );
      return res.rows;
    }
    return [...getMemoryStore().tutors];
  }

  public static async createTutor(input: Partial<Tutor>): Promise<Tutor> {
    const id = `tut-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const email = (input.email || '').trim().toLowerCase();
    const hourlyRate = Math.max(0, Number(input.hourlyRate ?? 350000));
    const avatar =
      sanitizeExternalUrl(input.avatar) ||
      'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80';
    const tutor: Tutor = {
      id,
      name: (input.name || 'Giảng viên mới').trim(),
      avatar,
      subject: input.subject || 'Toán học',
      hourlyRate,
      completedHoursThisMonth: 0,
      totalEarningsThisMonth: 0,
      rating: 5.0,
      activeClassesCount: 0,
      phone: input.phone || '',
      email,
      salaryStatus: 'pending_approval',
      salaryMonth: 'Tháng hiện tại',
      degrees: input.degrees || ['Cử nhân Sư Phạm'],
      experienceYears: input.experienceYears || 1,
      quote: input.quote || 'Đồng hành cùng học viên bứt phá mục tiêu.',
      badgeTitle: input.badgeTitle || 'Giảng Viên Mới',
    };

    const pwHash = hashPassword('giasu123');
    if (await isDbReachable()) {
      await query(
        `INSERT INTO users (id, email, password_hash, full_name, avatar_url, role, title, phone, department, status)
         VALUES ($1, $2, $3, $4, $5, 'tutor', $6, $7, 'Đội ngũ Giảng viên', 'active')`,
        [tutor.id, tutor.email, pwHash, tutor.name, tutor.avatar, tutor.subject, tutor.phone]
      );
      await query(
        `INSERT INTO tutor_profiles (id, user_id, subject, hourly_rate, rating, completed_hours_month, total_earnings_month, active_classes_count, salary_status, degrees, experience_years, quote, badge_title)
         VALUES ($1, $2, $3, $4, $5, 0, 0, 0, 'pending_approval', $6, $7, $8, $9)`,
        [
          `tut-prof-${Date.now()}`,
          tutor.id,
          tutor.subject,
          tutor.hourlyRate,
          tutor.rating,
          tutor.degrees || [],
          tutor.experienceYears || 1,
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
        passwordHash: pwHash,
        name: tutor.name,
        avatar: tutor.avatar,
        role: 'tutor',
        title: tutor.subject,
        phone: tutor.phone,
        department: 'Giảng viên',
        status: 'active',
        lastLogin: 'Mới tạo',
      });
      markMemoryStoreDirty('users.createTutor');
    }
    return tutor;
  }

  public static async updateTutorSalary(
    tutorId: string,
    patch: { hourlyRate?: number; hourlyRateNotes?: string; salaryStatus?: 'pending_approval' | 'approved' | 'paid'; approvedBy?: string }
  ): Promise<Tutor | null> {
    const tutors = await this.listTutors();
    const existing = tutors.find((t) => t.id === tutorId);
    if (!existing) return null;

    const newRate = patch.hourlyRate !== undefined ? Math.max(0, Number(patch.hourlyRate)) : existing.hourlyRate;
    const totalEarnings = Math.round(existing.completedHoursThisMonth * newRate);
    const updated: Tutor = {
      ...existing,
      hourlyRate: newRate,
      hourlyRateNotes: patch.hourlyRateNotes ?? existing.hourlyRateNotes,
      salaryStatus: patch.salaryStatus ?? existing.salaryStatus,
      totalEarningsThisMonth: totalEarnings,
      approvedAt: patch.salaryStatus === 'approved' ? new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : existing.approvedAt,
      approvedBy: patch.approvedBy ?? existing.approvedBy,
    };

    if (await isDbReachable()) {
      await query(
        `UPDATE tutor_profiles SET
          hourly_rate = $2,
          total_earnings_month = $3,
          salary_status = $4
         WHERE user_id = $1`,
        [tutorId, updated.hourlyRate, updated.totalEarningsThisMonth, updated.salaryStatus || 'pending_approval']
      );
    } else {
      const mem = getMemoryStore();
      mem.tutors = mem.tutors.map((t) => (t.id === tutorId ? updated : t));
      markMemoryStoreDirty('users.updateTutorSalary');
    }
    return updated;
  }

  public static async batchApproveSalaries(approvedBy: string): Promise<Tutor[]> {
    const nowStr = new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
    if (await isDbReachable()) {
      await query(`UPDATE tutor_profiles SET salary_status = 'approved' WHERE salary_status = 'pending_approval'`);
      return this.listTutors();
    }
    const mem = getMemoryStore();
    mem.tutors = mem.tutors.map((t) =>
      t.salaryStatus === 'pending_approval' || !t.salaryStatus
        ? { ...t, salaryStatus: 'approved', approvedAt: nowStr, approvedBy }
        : t
    );
    markMemoryStoreDirty('users.batchApproveSalaries');
    return [...mem.tutors];
  }

  public static async listStudents(parentId?: string): Promise<Student[]> {
    if (await isDbReachable()) {
      const res = await query(
        `SELECT u.id, u.full_name as name, u.avatar_url as avatar, sp.grade,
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
      const rows = res.rows.map((r) => ({ ...r, enrolledCourses: [] as string[] }));
      return parentId ? rows.filter((s) => s.parentId === parentId) : rows;
    }
    const all = getMemoryStore().students;
    return parentId ? all.filter((s) => s.parentId === parentId) : [...all];
  }

  public static async createStudent(input: Partial<Student> & { email?: string; password?: string }): Promise<Student> {
    const id = input.id || `stu-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const email = (input.email || `${id}@educonnect.vn`).trim().toLowerCase();
    const avatar =
      sanitizeExternalUrl(input.avatar) ||
      'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80';
    const student: Student = {
      id,
      name: (input.name || 'Học viên mới').trim(),
      avatar,
      grade: input.grade || 'Lớp 12',
      parentId: input.parentId || 'par-1',
      parentName: input.parentName || 'Phụ huynh',
      parentPhone: input.parentPhone || '',
      enrolledCourses: (input.enrolledCourses || []).filter((c) => Boolean(c.trim())),
      overallProgress: input.overallProgress ?? 0,
      status: input.status || 'active',
      tuitionStatus: input.tuitionStatus || 'pending',
      studyStreakDays: 0,
    };

    const pwHash = hashPassword(input.password || 'hocsinh123');
    if (await isDbReachable()) {
      await query(
        `INSERT INTO users (id, email, password_hash, full_name, avatar_url, role, title, phone, department, status)
         VALUES ($1, $2, $3, $4, $5, 'student', $6, $7, $8, 'active')`,
        [student.id, email, pwHash, student.name, student.avatar, `Học sinh ${student.grade}`, student.parentPhone, student.grade]
      );
      await query(
        `INSERT INTO student_profiles (id, user_id, parent_id, grade, overall_progress, status, tuition_status, study_streak_days)
         VALUES ($1, $2, NULL, $3, $4, $5, $6, 0)`,
        [`stu-prof-${Date.now()}`, student.id, student.grade, student.overallProgress, student.status, student.tuitionStatus]
      );
    } else {
      const mem = getMemoryStore();
      mem.students.unshift(student);
      mem.users.unshift({
        id: student.id,
        email,
        passwordHash: pwHash,
        name: student.name,
        avatar: student.avatar,
        role: 'student',
        title: `Học sinh ${student.grade}`,
        phone: student.parentPhone,
        department: student.grade,
        status: 'active',
        lastLogin: 'Mới tạo',
      });
      markMemoryStoreDirty('users.createStudent');
    }
    return student;
  }

  public static async updateStudent(id: string, patch: Partial<Student>): Promise<Student | null> {
    const all = await this.listStudents();
    const existing = all.find((s) => s.id === id);
    if (!existing) return null;

    const updated: Student = {
      ...existing,
      ...patch,
      id,
      enrolledCourses: patch.enrolledCourses
        ? patch.enrolledCourses.filter((c) => Boolean(c.trim()))
        : existing.enrolledCourses,
    };

    if (await isDbReachable()) {
      await query(`UPDATE users SET full_name = $2 WHERE id = $1`, [id, updated.name]);
      await query(
        `UPDATE student_profiles SET grade = $2, overall_progress = $3, status = $4, tuition_status = $5 WHERE user_id = $1`,
        [id, updated.grade, updated.overallProgress, updated.status, updated.tuitionStatus]
      );
    } else {
      const mem = getMemoryStore();
      mem.students = mem.students.map((s) => (s.id === id ? updated : s));
      markMemoryStoreDirty('users.updateStudent');
    }
    return updated;
  }
}

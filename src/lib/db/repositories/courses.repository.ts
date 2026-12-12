import { isDbReachable, query } from '../client';
import { cache } from '../redis';
import { getMemoryStore } from '../memoryStore';
import { markMemoryStoreDirty } from '../persistence';
import { Course } from '@/types';
import { sanitizeExternalUrl } from '@/lib/utils';

export class CourseRepository {
  private static CACHE_TTL = 120;

  public static async listAll(): Promise<Course[]> {
    const cacheKey = 'courses:all';
    const cached = await cache.get<Course[]>(cacheKey);
    if (cached) return cached;

    let courses: Course[];
    if (await isDbReachable()) {
      const res = await query(`
        SELECT 
          id, code, title, subject, grade_level as "gradeLevel",
          tutor_id as "tutorId", tutor_name as "tutorName", tutor_avatar as "tutorAvatar",
          tutor_title as "tutorTitle", duration, price::float, original_price::float as "originalPrice",
          schedule_description as "scheduleDescription", rating::float, enrolled_count as "enrolledCount",
          max_students as "maxStudents", features, banner_image as "bannerImage",
          commitment_badge as "commitmentBadge", target_audience as "targetAudience",
          course_overview as "courseOverview", description, status
        FROM courses
        WHERE deleted_at IS NULL AND status = 'active'
        ORDER BY rating DESC, enrolled_count DESC
      `);
      courses = res.rows;
    } else {
      courses = [...getMemoryStore().courses];
    }

    await cache.set(cacheKey, courses, this.CACHE_TTL);
    return courses;
  }

  public static async getById(id: string): Promise<Course | null> {
    if (await isDbReachable()) {
      const res = await query(
        `SELECT 
          id, code, title, subject, grade_level as "gradeLevel",
          tutor_id as "tutorId", tutor_name as "tutorName", tutor_avatar as "tutorAvatar",
          tutor_title as "tutorTitle", duration, price::float, original_price::float as "originalPrice",
          schedule_description as "scheduleDescription", rating::float, enrolled_count as "enrolledCount",
          max_students as "maxStudents", features, banner_image as "bannerImage",
          commitment_badge as "commitmentBadge", target_audience as "targetAudience",
          course_overview as "courseOverview", description, status
        FROM courses
        WHERE id = $1 AND deleted_at IS NULL`,
        [id]
      );
      return res.rows[0] || null;
    }
    return getMemoryStore().courses.find((c) => c.id === id) || null;
  }

  public static async create(input: Partial<Course>): Promise<Course> {
    const id = input.id || `course-${Date.now()}`;
    const price = Math.max(0, Number(input.price ?? 0));
    const originalPrice =
      input.originalPrice !== undefined && input.originalPrice !== null
        ? Math.max(price, Number(input.originalPrice))
        : undefined;
    const banner =
      sanitizeExternalUrl(input.bannerImage) ||
      'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=600&auto=format&fit=crop&q=80';

    const newCourse: Course = {
      id,
      code: input.code || `EDU-${Date.now().toString().slice(-4)}`,
      title: (input.title || 'Khóa học mới').trim(),
      subject: input.subject || 'math',
      gradeLevel: input.gradeLevel || 'Lớp 12',
      tutorName: input.tutorName || 'Thầy Trần Huy Hoàng',
      tutorAvatar:
        sanitizeExternalUrl(input.tutorAvatar) ||
        'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80',
      tutorTitle: input.tutorTitle || 'Giảng viên EduConnect',
      duration: input.duration || '24 buổi (3 tháng)',
      price,
      originalPrice,
      scheduleDescription: input.scheduleDescription || 'Thứ 3 & Thứ 6 (19:30 - 21:00)',
      rating: input.rating ?? 5.0,
      enrolledCount: input.enrolledCount ?? 0,
      maxStudents: Math.max(1, Number(input.maxStudents ?? 25)),
      features: Array.isArray(input.features) ? input.features : [],
      bannerImage: banner,
      commitmentBadge: input.commitmentBadge || 'Cam kết đầu ra',
      targetAudience: input.targetAudience || '',
      courseOverview: input.courseOverview || '',
      description: input.description || input.courseOverview || '',
    };

    if (await isDbReachable()) {
      await query(
        `INSERT INTO courses (
          id, code, title, subject, grade_level, tutor_name, tutor_avatar, tutor_title,
          duration, price, original_price, schedule_description, rating, enrolled_count,
          max_students, features, banner_image, commitment_badge, target_audience,
          course_overview, description, status
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,'active')`,
        [
          newCourse.id, newCourse.code, newCourse.title, newCourse.subject, newCourse.gradeLevel,
          newCourse.tutorName, newCourse.tutorAvatar, newCourse.tutorTitle, newCourse.duration,
          newCourse.price, newCourse.originalPrice ?? null, newCourse.scheduleDescription,
          newCourse.rating, newCourse.enrolledCount, newCourse.maxStudents, newCourse.features,
          newCourse.bannerImage, newCourse.commitmentBadge, newCourse.targetAudience,
          newCourse.courseOverview, newCourse.description,
        ]
      );
    } else {
      getMemoryStore().courses.unshift(newCourse);
      markMemoryStoreDirty('courses.create');
    }

    await cache.invalidatePattern('courses:*');
    return newCourse;
  }

  public static async update(id: string, patch: Partial<Course>): Promise<Course | null> {
    const existing = await this.getById(id);
    if (!existing) return null;

    const price = patch.price !== undefined ? Math.max(0, Number(patch.price)) : existing.price;
    const originalPrice =
      patch.originalPrice !== undefined
        ? Math.max(price, Number(patch.originalPrice))
        : existing.originalPrice;

    const updated: Course = {
      ...existing,
      ...patch,
      id,
      price,
      originalPrice,
      bannerImage:
        (patch.bannerImage ? sanitizeExternalUrl(patch.bannerImage) : undefined) || existing.bannerImage,
      maxStudents: patch.maxStudents !== undefined ? Math.max(1, Number(patch.maxStudents)) : existing.maxStudents,
    };

    if (await isDbReachable()) {
      await query(
        `UPDATE courses SET
          title = $2, subject = $3, grade_level = $4, tutor_name = $5, tutor_avatar = $6,
          tutor_title = $7, duration = $8, price = $9, original_price = $10,
          schedule_description = $11, max_students = $12, features = $13,
          banner_image = $14, commitment_badge = $15, target_audience = $16,
          course_overview = $17, description = $18
        WHERE id = $1`,
        [
          id, updated.title, updated.subject, updated.gradeLevel, updated.tutorName,
          updated.tutorAvatar, updated.tutorTitle || '', updated.duration, updated.price,
          updated.originalPrice ?? null, updated.scheduleDescription, updated.maxStudents,
          updated.features, updated.bannerImage, updated.commitmentBadge || '',
          updated.targetAudience || '', updated.courseOverview || '', updated.description || '',
        ]
      );
    } else {
      const mem = getMemoryStore();
      mem.courses = mem.courses.map((c) => (c.id === id ? updated : c));
      markMemoryStoreDirty('courses.update');
    }

    await cache.invalidatePattern('courses:*');
    return updated;
  }

  public static async remove(id: string): Promise<boolean> {
    if (await isDbReachable()) {
      const res = await query(`UPDATE courses SET deleted_at = NOW(), status = 'inactive' WHERE id = $1`, [id]);
      await cache.invalidatePattern('courses:*');
      return (res.rowCount || 0) > 0;
    }
    const mem = getMemoryStore();
    const before = mem.courses.length;
    mem.courses = mem.courses.filter((c) => c.id !== id);
    const removed = mem.courses.length < before;
    if (removed) {
      markMemoryStoreDirty('courses.remove');
    }
    await cache.invalidatePattern('courses:*');
    return removed;
  }

  public static async search(searchTerm: string): Promise<Course[]> {
    const q = searchTerm.trim().toLowerCase();
    const all = await this.listAll();
    if (!q) return all;
    return all.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.subject.toLowerCase().includes(q) ||
        c.gradeLevel.toLowerCase().includes(q) ||
        c.tutorName.toLowerCase().includes(q)
    );
  }
}

import { isDbReachable, query } from '../client';
import { cache } from '../redis';
import { getMemoryStore } from '../memoryStore';
import { markMemoryStoreDirty } from '../persistence';
import {
  Classroom,
  ScheduleConflictResult,
  ScheduleEvent,
  TutorAvailabilitySlot,
} from '@/types';
import { validateSmartScheduleConflict } from '@/lib/scheduleValidator';
import { sanitizeExternalUrl } from '@/lib/utils';

export class ScheduleRepository {
  public static async listClassrooms(): Promise<Classroom[]> {
    if (await isDbReachable()) {
      const res = await query(
        `SELECT id, name, type, capacity, facilities, location, status FROM classrooms ORDER BY name ASC`
      );
      return res.rows;
    }
    return [...getMemoryStore().classrooms];
  }

  public static async updateClassroomStatus(
    id: string,
    status: 'active' | 'maintenance'
  ): Promise<Classroom | null> {
    if (await isDbReachable()) {
      const res = await query(
        `UPDATE classrooms SET status = $2 WHERE id = $1 RETURNING id, name, type, capacity, facilities, location, status`,
        [id, status]
      );
      return res.rows[0] || null;
    }
    const mem = getMemoryStore();
    const found = mem.classrooms.find((c) => c.id === id);
    if (!found) return null;
    found.status = status;
    markMemoryStoreDirty('schedule.updateClassroomStatus');
    return { ...found };
  }

  public static async listTutorAvailability(tutorId?: string): Promise<TutorAvailabilitySlot[]> {
    if (await isDbReachable()) {
      const res = tutorId
        ? await query(
            `SELECT id, tutor_id as "tutorId", day_of_week as "dayOfWeek", slot_code as "slotCode", start_time as "startTime", end_time as "endTime"
             FROM tutor_availability WHERE tutor_id = $1 ORDER BY day_of_week ASC, start_time ASC`,
            [tutorId]
          )
        : await query(
            `SELECT id, tutor_id as "tutorId", day_of_week as "dayOfWeek", slot_code as "slotCode", start_time as "startTime", end_time as "endTime"
             FROM tutor_availability ORDER BY day_of_week ASC, start_time ASC`
          );
      return res.rows;
    }
    const slots = getMemoryStore().tutorAvailability;
    return tutorId ? slots.filter((s) => s.tutorId === tutorId) : [...slots];
  }

  public static async saveTutorAvailability(
    tutorId: string,
    slots: Omit<TutorAvailabilitySlot, 'tutorId' | 'id'>[]
  ): Promise<TutorAvailabilitySlot[]> {
    if (await isDbReachable()) {
      await query(`DELETE FROM tutor_availability WHERE tutor_id = $1`, [tutorId]);
      for (const slot of slots) {
        await query(
          `INSERT INTO tutor_availability (tutor_id, day_of_week, slot_code, start_time, end_time)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (tutor_id, day_of_week, slot_code) DO NOTHING`,
          [tutorId, slot.dayOfWeek, slot.slotCode, slot.startTime, slot.endTime]
        );
      }
      return this.listTutorAvailability(tutorId);
    }

    const mem = getMemoryStore();
    mem.tutorAvailability = mem.tutorAvailability.filter((s) => s.tutorId !== tutorId);
    const created: TutorAvailabilitySlot[] = slots.map((s, idx) => ({
      id: Date.now() + idx,
      tutorId,
      dayOfWeek: s.dayOfWeek,
      slotCode: s.slotCode,
      startTime: s.startTime,
      endTime: s.endTime,
    }));
    mem.tutorAvailability.push(...created);
    markMemoryStoreDirty('schedule.saveTutorAvailability');
    return created;
  }

  public static async listAll(): Promise<ScheduleEvent[]> {
    if (await isDbReachable()) {
      const res = await query(`
        SELECT 
          id, course_id as "courseId", title, subject, day_of_week as "dayOfWeek", date_str as "dateStr",
          start_time as "startTime", end_time as "endTime", start_hour::float as "startHour",
          duration_hours::float as "durationHours", tutor_id as "tutorId", tutor_name as "tutorName",
          tutor_avatar as "tutorAvatar", room, room_capacity as "roomCapacity",
          status, student_ids as "studentIds", student_names as "studentNames",
          online_meeting_url as "onlineMeetingUrl", document_url as "documentUrl",
          description, whiteboard_data as "whiteboardData", slides_data as "slidesData"
        FROM schedule_events
        WHERE status != 'cancelled'
        ORDER BY date_str ASC, start_time ASC
      `);
      return res.rows;
    }
    return getMemoryStore().events.filter((e) => e.status !== 'cancelled');
  }

  public static async listByDateRange(startDate: string, endDate: string): Promise<ScheduleEvent[]> {
    const all = await this.listAll();
    return all.filter((e) => e.dateStr >= startDate && e.dateStr <= endDate);
  }

  public static async checkConflict(
    tutorId: string,
    room: string,
    dateStr: string,
    startTime: string,
    endTime: string,
    excludeEventId?: string,
    dayOfWeek?: number,
    studentIds?: string[]
  ): Promise<ScheduleConflictResult> {
    const existing = await this.listAll();
    const classrooms = await this.listClassrooms();
    const avail = tutorId ? await this.listTutorAvailability(tutorId) : [];

    const inferredDay =
      dayOfWeek ||
      (() => {
        if (!dateStr) return 1;
        const d = new Date(`${dateStr}T00:00:00Z`);
        const js = d.getUTCDay();
        return js === 0 ? 7 : js;
      })();

    return validateSmartScheduleConflict(
      {
        id: excludeEventId,
        dayOfWeek: inferredDay,
        dateStr,
        startTime,
        endTime,
        tutorId,
        room,
        studentIds,
      },
      existing,
      classrooms,
      avail
    );
  }

  public static async create(input: Partial<ScheduleEvent>): Promise<ScheduleEvent> {
    const id = input.id || `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const startTime = input.startTime || '19:30';
    const endTime = input.endTime || '21:00';
    const [sh, sm] = startTime.split(':').map(Number);
    const [eh, em] = endTime.split(':').map(Number);
    const startHour = input.startHour ?? (sh || 0) + (sm || 0) / 60;
    const durationHours =
      input.durationHours ?? Math.max(((eh || 0) + (em || 0) / 60) - startHour, 0.5);

    const classrooms = await this.listClassrooms();
    const matchedRoom = classrooms.find(
      (c) => c.name.toLowerCase() === (input.room || '').toLowerCase()
    );

    const ev: ScheduleEvent = {
      id,
      courseId: input.courseId,
      title: (input.title || 'Buổi học mới').trim(),
      subject: input.subject || 'math',
      dayOfWeek: input.dayOfWeek || 1,
      dateStr: input.dateStr || '2026-12-01',
      startTime,
      endTime,
      startHour,
      durationHours,
      tutorId: input.tutorId || 'tut-1',
      tutorName: input.tutorName || 'Thầy Trần Huy Hoàng',
      tutorAvatar:
        sanitizeExternalUrl(input.tutorAvatar) ||
        'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80',
      room: input.room || 'Phòng A101 (Offline)',
      roomCapacity: input.roomCapacity ?? matchedRoom?.capacity ?? 20,
      status: input.status || 'confirmed',
      studentIds: Array.isArray(input.studentIds) ? input.studentIds : [],
      studentNames: Array.isArray(input.studentNames) ? input.studentNames : [],
      onlineMeetingUrl: sanitizeExternalUrl(input.onlineMeetingUrl),
      documentUrl: sanitizeExternalUrl(input.documentUrl),
      description: input.description || '',
      whiteboardData: input.whiteboardData || { strokes: [] },
      slidesData: input.slidesData || [],
    };

    if (await isDbReachable()) {
      await query(
        `INSERT INTO schedule_events (
          id, course_id, title, subject, day_of_week, date_str, start_time, end_time,
          start_hour, duration_hours, tutor_id, tutor_name, tutor_avatar, room,
          room_capacity, status, student_ids, student_names, online_meeting_url,
          document_url, description, whiteboard_data, slides_data
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)`,
        [
          ev.id, ev.courseId || null, ev.title, ev.subject, ev.dayOfWeek, ev.dateStr,
          ev.startTime, ev.endTime, ev.startHour, ev.durationHours, ev.tutorId,
          ev.tutorName, ev.tutorAvatar, ev.room, ev.roomCapacity, ev.status,
          ev.studentIds, ev.studentNames, ev.onlineMeetingUrl || null,
          ev.documentUrl || null, ev.description || '',
          JSON.stringify(ev.whiteboardData), JSON.stringify(ev.slidesData),
        ]
      );
    } else {
      getMemoryStore().events.unshift(ev);
      markMemoryStoreDirty('schedule.create');
    }

    await cache.invalidatePattern('schedule:*');
    return ev;
  }

  public static async update(id: string, patch: Partial<ScheduleEvent>): Promise<ScheduleEvent | null> {
    const all = await this.listAll();
    const existing = all.find((e) => e.id === id);
    if (!existing) return null;

    const startTime = patch.startTime ?? existing.startTime;
    const endTime = patch.endTime ?? existing.endTime;
    const [sh, sm] = startTime.split(':').map(Number);
    const [eh, em] = endTime.split(':').map(Number);
    const startHour = patch.startHour ?? (sh || 0) + (sm || 0) / 60;
    const durationHours =
      patch.durationHours ?? Math.max(((eh || 0) + (em || 0) / 60) - startHour, 0.5);

    const updated: ScheduleEvent = {
      ...existing,
      ...patch,
      id,
      startTime,
      endTime,
      startHour,
      durationHours,
      onlineMeetingUrl:
        patch.onlineMeetingUrl !== undefined
          ? sanitizeExternalUrl(patch.onlineMeetingUrl)
          : existing.onlineMeetingUrl,
      documentUrl:
        patch.documentUrl !== undefined
          ? sanitizeExternalUrl(patch.documentUrl)
          : existing.documentUrl,
    };

    if (await isDbReachable()) {
      await query(
        `UPDATE schedule_events SET
          title = $2, subject = $3, day_of_week = $4, date_str = $5,
          start_time = $6, end_time = $7, start_hour = $8, duration_hours = $9,
          tutor_id = $10, tutor_name = $11, room = $12, room_capacity = $13,
          status = $14, student_ids = $15, student_names = $16,
          online_meeting_url = $17, document_url = $18, description = $19,
          whiteboard_data = $20, slides_data = $21
        WHERE id = $1`,
        [
          id, updated.title, updated.subject, updated.dayOfWeek, updated.dateStr,
          updated.startTime, updated.endTime, updated.startHour, updated.durationHours,
          updated.tutorId, updated.tutorName, updated.room, updated.roomCapacity ?? 20,
          updated.status, updated.studentIds, updated.studentNames,
          updated.onlineMeetingUrl || null, updated.documentUrl || null,
          updated.description || '',
          JSON.stringify(updated.whiteboardData || { strokes: [] }),
          JSON.stringify(updated.slidesData || []),
        ]
      );
    } else {
      const mem = getMemoryStore();
      mem.events = mem.events.map((e) => (e.id === id ? updated : e));
      markMemoryStoreDirty('schedule.update');
    }

    await cache.invalidatePattern('schedule:*');
    return updated;
  }

  public static async cancel(id: string): Promise<boolean> {
    const res = await this.update(id, { status: 'cancelled' });
    return Boolean(res);
  }
}

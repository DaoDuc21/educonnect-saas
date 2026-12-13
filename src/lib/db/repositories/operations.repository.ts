import { randomBytes } from 'node:crypto';
import { isDbReachable, query } from '../client';
import { getMemoryStore } from '../memoryStore';
import { markMemoryStoreDirty } from '../persistence';
import {
  AdmissionsLead,
  AppNotification,
  AuthUser,
  ChatMessage,
  Conversation,
  CourseRegistration,
  GlobalSearchResult,
  LeadStatus,
  ScheduleEvent,
  TuitionInvoice,
} from '@/types';
import { formatVietnamDateTime, getVietnamDateISO, sanitizeExternalUrl } from '@/lib/utils';
import { ScheduleRepository } from './schedule.repository';
import { UsersRepository } from './users.repository';
import { CourseRepository } from './courses.repository';
import { AcademicRepository } from './academic.repository';
import { validateSmartScheduleConflict } from '@/lib/scheduleValidator';

export class OperationsRepository {
  // =========================================================================
  // NOTIFICATIONS
  // =========================================================================
  public static async listNotifications(user: AuthUser): Promise<AppNotification[]> {
    let list: AppNotification[];
    if (await isDbReachable()) {
      const res = await query(
        `SELECT id, title, message, type, is_read as "isRead", target_role as "targetRole",
                target_user_id as "targetUserId", target_tab as "targetTab",
                action_url as "actionUrl", entity_id as "entityId", created_at as "createdAt"
         FROM app_notifications ORDER BY created_at DESC LIMIT 100`
      );
      list = res.rows.map((r) => ({
        ...r,
        timestamp: r.createdAt ? formatVietnamDateTime(r.createdAt) : 'Vừa xong',
      }));
    } else {
      list = [...getMemoryStore().notifications];
    }

    return list.filter((n) => {
      const roleMatch = Array.isArray(n.targetRole)
        ? n.targetRole.includes(user.role) || n.targetRole.includes('all' as any)
        : n.targetRole === 'all' || n.targetRole === user.role;
      if (!roleMatch) return false;
      if (n.targetUserId && user.role !== 'admin') {
        return n.targetUserId === user.id;
      }
      return true;
    });
  }

  public static async addNotification(
    input: Omit<AppNotification, 'id' | 'timestamp' | 'isRead'>
  ): Promise<AppNotification> {
    const notif: AppNotification = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: 'Vừa xong',
      createdAt: new Date().toISOString(),
      isRead: false,
      ...input,
    };

    if (await isDbReachable()) {
      await query(
        `INSERT INTO app_notifications (id, title, message, type, is_read, target_role, target_user_id, target_tab, action_url, entity_id)
         VALUES ($1,$2,$3,$4,FALSE,$5,$6,$7,$8,$9)`,
        [
          notif.id,
          notif.title,
          notif.message,
          notif.type,
          Array.isArray(notif.targetRole) ? notif.targetRole.join(',') : notif.targetRole,
          notif.targetUserId || null,
          notif.targetTab || null,
          notif.actionUrl || null,
          notif.entityId || null,
        ]
      );
    } else {
      getMemoryStore().notifications.unshift(notif);
      markMemoryStoreDirty('operations.addNotification');
    }
    return notif;
  }

  public static async markNotificationRead(id: string): Promise<void> {
    if (await isDbReachable()) {
      await query(`UPDATE app_notifications SET is_read = TRUE WHERE id = $1`, [id]);
    } else {
      const mem = getMemoryStore();
      mem.notifications = mem.notifications.map((n) => (n.id === id ? { ...n, isRead: true } : n));
      markMemoryStoreDirty('operations.markNotificationRead');
    }
  }

  public static async markAllNotificationsRead(user: AuthUser): Promise<void> {
    const visible = await this.listNotifications(user);
    const ids = visible.map((n) => n.id);
    if (ids.length === 0) return;

    if (await isDbReachable()) {
      await query(`UPDATE app_notifications SET is_read = TRUE WHERE id = ANY($1)`, [ids]);
    } else {
      const set = new Set(ids);
      const mem = getMemoryStore();
      mem.notifications = mem.notifications.map((n) => (set.has(n.id) ? { ...n, isRead: true } : n));
      markMemoryStoreDirty('operations.markAllNotificationsRead');
    }
  }

  public static async deleteNotification(id: string): Promise<void> {
    if (await isDbReachable()) {
      await query(`DELETE FROM app_notifications WHERE id = $1`, [id]);
    } else {
      const mem = getMemoryStore();
      mem.notifications = mem.notifications.filter((n) => n.id !== id);
      markMemoryStoreDirty('operations.deleteNotification');
    }
  }

  // =========================================================================
  // INVOICES (VietQR Verifying -> Super Admin Verified Paid)
  // =========================================================================
  public static async listInvoices(user: AuthUser): Promise<TuitionInvoice[]> {
    let list: TuitionInvoice[];
    if (await isDbReachable()) {
      const res = await query(
        `SELECT id, student_id as "studentId", student_name as "studentName",
                course_name as "courseName", amount::float as amount,
                discount_amount::float as "discountAmount", due_date as "dueDate",
                status, payment_date as "paymentDate", payment_code as "paymentCode",
                sessions_count as "sessionsCount"
         FROM tuition_invoices ORDER BY created_at DESC`
      );
      list = res.rows;
    } else {
      list = [...getMemoryStore().invoices];
    }

    if (user.role === 'student') {
      return list.filter((i) => i.studentId === user.id);
    }
    if (user.role === 'parent') {
      const children = await UsersRepository.listStudents(user.id);
      const childIds = new Set(children.map((c) => c.id));
      return list.filter((i) => childIds.has(i.studentId));
    }
    if (user.role === 'admin' && user.adminRole === 'admissions') {
      return [];
    }
    return list;
  }

  public static async createInvoice(input: Partial<TuitionInvoice>): Promise<TuitionInvoice> {
    const inv: TuitionInvoice = {
      id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      studentId: input.studentId || '',
      studentName: input.studentName || 'Học viên',
      courseName: input.courseName || 'Khóa học',
      amount: Math.max(0, Number(input.amount ?? 0)),
      discountAmount: Math.max(0, Number(input.discountAmount ?? 0)),
      dueDate: input.dueDate || getVietnamDateISO(),
      status: input.status || 'pending',
      paymentDate: input.paymentDate,
      paymentCode: input.paymentCode || `EDU-${Date.now().toString().slice(-6)}`,
      sessionsCount: Math.max(1, Number(input.sessionsCount ?? 8)),
    };

    if (await isDbReachable()) {
      await query(
        `INSERT INTO tuition_invoices (id, student_id, student_name, course_name, amount, discount_amount, due_date, status, payment_date, payment_code, sessions_count)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [
          inv.id, inv.studentId, inv.studentName, inv.courseName, inv.amount,
          inv.discountAmount || 0, inv.dueDate, inv.status, inv.paymentDate || null,
          inv.paymentCode, inv.sessionsCount,
        ]
      );
    } else {
      getMemoryStore().invoices.unshift(inv);
      markMemoryStoreDirty('operations.createInvoice');
    }
    return inv;
  }

  public static async updateInvoiceStatus(
    id: string,
    nextStatus: TuitionInvoice['status'],
    actor: AuthUser
  ): Promise<TuitionInvoice | null> {
    // RBAC checks
    if (nextStatus === 'paid' || nextStatus === 'cancelled') {
      if (actor.role !== 'admin' || actor.adminRole !== 'super_admin') {
        throw new Error('Chỉ Giám đốc Trung tâm (Super Admin) mới có quyền xác nhận đã thu tiền hoặc hủy hóa đơn.');
      }
    }
    if (actor.role === 'admin' && actor.adminRole === 'academic_coordinator') {
      throw new Error('Điều phối Học vụ chỉ có quyền xem đối soát học phí (Read-only).');
    }

    const paymentDate = nextStatus === 'paid' ? getVietnamDateISO() : undefined;

    if (await isDbReachable()) {
      const res = await query(
        `UPDATE tuition_invoices SET status = $2, payment_date = COALESCE($3, payment_date)
         WHERE id = $1
         RETURNING id, student_id as "studentId", student_name as "studentName",
                   course_name as "courseName", amount::float as amount,
                   discount_amount::float as "discountAmount", due_date as "dueDate",
                   status, payment_date as "paymentDate", payment_code as "paymentCode",
                   sessions_count as "sessionsCount"`,
        [id, nextStatus, paymentDate || null]
      );
      return res.rows[0] || null;
    }

    const mem = getMemoryStore();
    const idx = mem.invoices.findIndex((i) => i.id === id);
    if (idx < 0) return null;
    mem.invoices[idx] = {
      ...mem.invoices[idx],
      status: nextStatus,
      paymentDate: paymentDate ?? mem.invoices[idx].paymentDate,
    };
    markMemoryStoreDirty('operations.updateInvoiceStatus');
    return mem.invoices[idx];
  }

  // =========================================================================
  // COURSE REGISTRATIONS (4-Step Flow + Approve/Reject + Auto Schedule)
  // =========================================================================
  public static async listRegistrations(user?: AuthUser): Promise<CourseRegistration[]> {
    let list: CourseRegistration[];
    if (await isDbReachable()) {
      const res = await query(
        `SELECT id, course_id as "courseId", course_title as "courseTitle", subject,
                tutor_name as "tutorName", price::float as price, duration,
                schedule_description as "scheduleDescription", student_id as "studentId",
                student_name as "studentName", student_phone as "studentPhone",
                student_email as "studentEmail", grade, target_goal as "targetGoal",
                selected_schedule as "selectedSchedule", learning_format as "learningFormat",
                confirmed_terms as "confirmedTerms", center_status as "centerStatus",
                approved_at as "approvedAt", approved_by as "approvedBy",
                assigned_room as "assignedRoom", rejection_reason as "rejectionReason",
                payment_status as "paymentStatus", payment_code as "paymentCode",
                paid_at as "paidAt", current_step as "currentStep", created_at as "createdAt"
         FROM course_registrations ORDER BY created_at DESC`
      );
      list = res.rows;
    } else {
      list = [...getMemoryStore().registrations];
    }

    if (user && user.role === 'student') {
      return list.filter((r) => r.studentId === user.id || r.studentEmail === user.email);
    }
    return list;
  }

  public static async createRegistration(input: Partial<CourseRegistration>): Promise<CourseRegistration> {
    const reg: CourseRegistration = {
      id: input.id || `reg-${Date.now()}`,
      courseId: input.courseId || '',
      courseTitle: input.courseTitle || 'Khóa học',
      subject: input.subject || 'math',
      tutorName: input.tutorName || 'Giảng viên',
      tutorAvatar: input.tutorAvatar,
      price: Math.max(0, Number(input.price ?? 0)),
      duration: input.duration || '24 buổi',
      scheduleDescription: input.scheduleDescription || '',
      studentId: input.studentId,
      studentName: (input.studentName || '').trim(),
      studentPhone: (input.studentPhone || '').trim(),
      studentEmail: (input.studentEmail || '').trim().toLowerCase(),
      grade: input.grade || 'Lớp 12',
      targetGoal: input.targetGoal || '',
      selectedSchedule: input.selectedSchedule || input.scheduleDescription || '',
      learningFormat: input.learningFormat || 'online',
      confirmedTerms: Boolean(input.confirmedTerms ?? true),
      centerStatus: 'pending',
      paymentStatus: 'unpaid',
      paymentCode: input.paymentCode || `DK-${Date.now().toString().slice(-6)}`,
      currentStep: 3,
      createdAt: formatVietnamDateTime(new Date()),
    };

    if (await isDbReachable()) {
      await query(
        `INSERT INTO course_registrations (
          id, course_id, course_title, subject, tutor_name, price, duration, schedule_description,
          student_id, student_name, student_phone, student_email, grade, target_goal,
          selected_schedule, learning_format, confirmed_terms, center_status, payment_status,
          payment_code, current_step
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,'pending','unpaid',$18,3)`,
        [
          reg.id, reg.courseId, reg.courseTitle, reg.subject, reg.tutorName, reg.price,
          reg.duration, reg.scheduleDescription, reg.studentId || null, reg.studentName,
          reg.studentPhone, reg.studentEmail, reg.grade, reg.targetGoal,
          reg.selectedSchedule, reg.learningFormat, reg.confirmedTerms, reg.paymentCode,
        ]
      );
    } else {
      getMemoryStore().registrations.unshift(reg);
      markMemoryStoreDirty('operations.createRegistration');
    }
    return reg;
  }

  public static async processRegistrationAction(
    id: string,
    action: 'approve' | 'reject' | 'mark_verifying' | 'confirm_paid',
    actor: AuthUser,
    options?: { assignedRoom?: string; rejectionReason?: string }
  ): Promise<{ registration: CourseRegistration; generatedEvents: ScheduleEvent[] }> {
    const all = await this.listRegistrations();
    const reg = all.find((r) => r.id === id);
    if (!reg) {
      throw new Error('Không tìm thấy đơn đăng ký khóa học.');
    }

    let updated = { ...reg };
    const generatedEvents: ScheduleEvent[] = [];

    if (action === 'approve') {
      updated.centerStatus = 'approved';
      updated.approvedAt = formatVietnamDateTime(new Date());
      updated.approvedBy = `${actor.name} (${actor.title})`;
      updated.assignedRoom = options?.assignedRoom || 'Phòng Học Trực Tuyến (Google Meet)';
      updated.currentStep = 4;
    } else if (action === 'reject') {
      updated.centerStatus = 'rejected';
      updated.rejectionReason = options?.rejectionReason || 'Chưa phù hợp khung giờ xếp lớp.';
    } else if (action === 'mark_verifying') {
      updated.paymentStatus = 'verifying';
      // Create verifying invoice so accountant/super_admin can reconcile
      await this.createInvoice({
        studentId: updated.studentId || '',
        studentName: updated.studentName,
        courseName: updated.courseTitle,
        amount: updated.price,
        dueDate: getVietnamDateISO(),
        status: 'verifying',
        paymentCode: updated.paymentCode,
        sessionsCount: 24,
      });
    } else if (action === 'confirm_paid') {
      if (actor.role !== 'admin' || actor.adminRole !== 'super_admin') {
        throw new Error('Chỉ Super Admin mới có quyền xác nhận đã nhận tiền và kích hoạt khóa học.');
      }
      updated.paymentStatus = 'paid';
      updated.paidAt = formatVietnamDateTime(new Date());
      updated.currentStep = 4;

      // Auto-generate recurring schedule sessions cleanly without conflicts
      const existingEvents = await ScheduleRepository.listAll();
      const classrooms = await ScheduleRepository.listClassrooms();
      const tutors = await UsersRepository.listTutors();
      const matchedTutor = tutors.find((t) => t.name === updated.tutorName) || tutors[0];
      const tutorId = matchedTutor?.id || '';

      const scheduleStr = `${updated.selectedSchedule} ${updated.scheduleDescription}`.toLowerCase();
      const days: number[] = [];
      if (scheduleStr.includes('thứ 2')) days.push(1);
      if (scheduleStr.includes('thứ 3')) days.push(2);
      if (scheduleStr.includes('thứ 4')) days.push(3);
      if (scheduleStr.includes('thứ 5')) days.push(4);
      if (scheduleStr.includes('thứ 6')) days.push(5);
      if (scheduleStr.includes('thứ 7')) days.push(6);
      if (scheduleStr.includes('chủ nhật')) days.push(7);
      const studyDays = days.length > 0 ? days : [2, 5];

      const timeMatch = scheduleStr.match(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/);
      const startTime = timeMatch ? timeMatch[1].padStart(5, '0') : '19:30';
      const endTime = timeMatch ? timeMatch[2].padStart(5, '0') : '21:00';

      const countMatch = (updated.duration || '').match(/(\d+)\s*buổi/i);
      const targetCount = Math.min(12, Math.max(4, countMatch ? parseInt(countMatch[1], 10) : 8));
      const scan = new Date();
      let createdCount = 0;
      let guard = 0;

      while (createdCount < targetCount && guard < 120) {
        guard++;
        const jsDay = scan.getDay();
        const eduDay = jsDay === 0 ? 7 : jsDay;
        if (studyDays.includes(eduDay)) {
          const dateStr = getVietnamDateISO(scan);
          let room = updated.assignedRoom || classrooms[0]?.name || 'Phòng Học Trực Tuyến (Google Meet)';
          const check = validateSmartScheduleConflict(
            {
              dayOfWeek: eduDay,
              dateStr,
              startTime,
              endTime,
              tutorId,
              room,
              studentIds: updated.studentId ? [updated.studentId] : [],
            },
            [...existingEvents, ...generatedEvents],
            classrooms
          );
          if (!check.hasConflict || check.type === 'room') {
            if (check.type === 'room') {
              const onlineRoom = classrooms.find((c) => c.type === 'online');
              room = onlineRoom?.name || 'Phòng Học Trực Tuyến (Google Meet)';
            }
            createdCount++;
            const createdEv = await ScheduleRepository.create({
              courseId: updated.courseId,
              title: `${updated.courseTitle} - Buổi ${createdCount}`,
              subject: updated.subject,
              dayOfWeek: eduDay,
              dateStr,
              startTime,
              endTime,
              tutorId,
              tutorName: updated.tutorName,
              room,
              studentIds: updated.studentId ? [updated.studentId] : [],
              studentNames: [updated.studentName],
              onlineMeetingUrl:
                updated.learningFormat === 'online' || room.includes('Online')
                  ? `https://meet.google.com/edu-${updated.subject}-${createdCount}`
                  : undefined,
            });
            generatedEvents.push(createdEv);
          }
        }
        scan.setDate(scan.getDate() + 1);
      }
    }

    if (await isDbReachable()) {
      await query(
        `UPDATE course_registrations SET
          center_status = $2, approved_at = $3, approved_by = $4, assigned_room = $5,
          rejection_reason = $6, payment_status = $7, paid_at = $8, current_step = $9
         WHERE id = $1`,
        [
          id, updated.centerStatus, updated.approvedAt ? new Date() : null,
          updated.approvedBy || null, updated.assignedRoom || null,
          updated.rejectionReason || null, updated.paymentStatus,
          updated.paidAt ? new Date() : null, updated.currentStep,
        ]
      );
    } else {
      const mem = getMemoryStore();
      mem.registrations = mem.registrations.map((r) => (r.id === id ? updated : r));
      markMemoryStoreDirty('operations.processRegistrationAction');
    }

    return { registration: updated, generatedEvents };
  }

  // =========================================================================
  // ADMISSIONS LEADS & ACCOUNT PROVISIONING
  // =========================================================================
  public static async listLeads(): Promise<AdmissionsLead[]> {
    if (await isDbReachable()) {
      const res = await query(
        `SELECT id, student_name as "studentName", grade, parent_name as "parentName",
                parent_phone as "parentPhone", student_email as "studentEmail",
                desired_course as "desiredCourse", consultant_id as "consultantId",
                consultant_name as "consultantName", status, notes,
                rejection_reason as "rejectionReason",
                TO_CHAR(created_at, 'DD/MM/YYYY') as "createdAt",
                TO_CHAR(requested_at, 'DD/MM/YYYY HH24:MI') as "requestedAt",
                TO_CHAR(provisioned_at, 'DD/MM/YYYY HH24:MI') as "provisionedAt"
         FROM admissions_leads ORDER BY created_at DESC`
      );
      return res.rows;
    }
    return [...getMemoryStore().leads];
  }

  public static async createLead(input: Partial<AdmissionsLead>): Promise<AdmissionsLead> {
    const lead: AdmissionsLead = {
      id: `lead-${Date.now()}`,
      studentName: (input.studentName || '').trim(),
      grade: input.grade || 'Lớp 12',
      parentName: (input.parentName || '').trim(),
      parentPhone: (input.parentPhone || '').trim(),
      studentEmail: (input.studentEmail || '').trim().toLowerCase(),
      desiredCourse: input.desiredCourse || '',
      consultantId: input.consultantId || '',
      consultantName: input.consultantName || 'Ban Tuyển Sinh',
      status: 'consulting',
      notes: input.notes || '',
      createdAt: formatVietnamDateTime(new Date()),
    };

    if (await isDbReachable()) {
      await query(
        `INSERT INTO admissions_leads (id, student_name, grade, parent_name, parent_phone, student_email, desired_course, consultant_id, consultant_name, status, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'consulting',$10)`,
        [
          lead.id, lead.studentName, lead.grade, lead.parentName, lead.parentPhone,
          lead.studentEmail, lead.desiredCourse, lead.consultantId, lead.consultantName, lead.notes,
        ]
      );
    } else {
      getMemoryStore().leads.unshift(lead);
      markMemoryStoreDirty('operations.createLead');
    }
    return lead;
  }

  public static async updateLeadStatus(
    id: string,
    status: LeadStatus,
    rejectionReason?: string
  ): Promise<AdmissionsLead | null> {
    const nowStr = formatVietnamDateTime(new Date());
    if (await isDbReachable()) {
      const res = await query(
        `UPDATE admissions_leads SET
          status = $2,
          rejection_reason = COALESCE($3, rejection_reason),
          requested_at = CASE WHEN $2 = 'pending_provision' THEN NOW() ELSE requested_at END,
          provisioned_at = CASE WHEN $2 = 'provisioned' THEN NOW() ELSE provisioned_at END
         WHERE id = $1
         RETURNING id, student_name as "studentName", grade, parent_name as "parentName",
                   parent_phone as "parentPhone", student_email as "studentEmail",
                   desired_course as "desiredCourse", consultant_id as "consultantId",
                   consultant_name as "consultantName", status, notes, rejection_reason as "rejectionReason"`,
        [id, status, rejectionReason || null]
      );
      return res.rows[0] || null;
    }

    const mem = getMemoryStore();
    const idx = mem.leads.findIndex((l) => l.id === id);
    if (idx < 0) return null;
    mem.leads[idx] = {
      ...mem.leads[idx],
      status,
      rejectionReason: rejectionReason ?? mem.leads[idx].rejectionReason,
      requestedAt: status === 'pending_provision' ? nowStr : mem.leads[idx].requestedAt,
      provisionedAt: status === 'provisioned' ? nowStr : mem.leads[idx].provisionedAt,
    };
    markMemoryStoreDirty('operations.updateLeadStatus');
    return mem.leads[idx];
  }

  public static async approveLeadProvision(
    id: string
  ): Promise<{ lead: AdmissionsLead; generatedPassword: string; studentId: string }> {
    const leads = await this.listLeads();
    const lead = leads.find((l) => l.id === id);
    if (!lead) throw new Error('Không tìm thấy hồ sơ tuyển sinh.');

    const generatedPassword = randomBytes(4).toString('hex'); // 8-char random secure temp password
    const { student } = await UsersRepository.createStudent({
      name: lead.studentName,
      grade: lead.grade,
      parentName: lead.parentName,
      parentPhone: lead.parentPhone,
      email: lead.studentEmail,
      password: generatedPassword,
      enrolledCourses: lead.desiredCourse ? [lead.desiredCourse] : [],
      overallProgress: 0,
      status: 'active',
      tuitionStatus: 'paid',
    });

    const updatedLead = (await this.updateLeadStatus(id, 'provisioned')) || {
      ...lead,
      status: 'provisioned' as const,
    };
    return { lead: updatedLead, generatedPassword, studentId: student.id };
  }

  // =========================================================================
  // CHAT & CONVERSATIONS
  // =========================================================================
  public static async listConversations(user: AuthUser): Promise<{
    conversations: Conversation[];
    messages: ChatMessage[];
  }> {
    let conversations: Conversation[];
    let messages: ChatMessage[];

    if (await isDbReachable()) {
      const cRes = await query(
        `SELECT id, title, type, course_id as "courseId", course_title as "courseTitle",
                participants, last_message as "lastMessage", last_message_time as "lastMessageTime",
                unread_count as "unreadCount", is_pinned as "isPinned", avatar,
                ticket_status as "ticketStatus", pinned_announcement as "pinnedAnnouncement"
         FROM conversations ORDER BY is_pinned DESC, updated_at DESC`
      );
      const mRes = await query(
        `SELECT id, conversation_id as "conversationId", sender_id as "senderId",
                sender_name as "senderName", sender_role as "senderRole",
                sender_avatar as "senderAvatar", content,
                TO_CHAR(created_at, 'HH24:MI') as timestamp,
                attachment_url as "attachmentUrl", attachment_name as "attachmentName",
                is_read as "isRead"
         FROM chat_messages ORDER BY created_at ASC`
      );
      conversations = cRes.rows;
      messages = mRes.rows;
    } else {
      const mem = getMemoryStore();
      conversations = [...mem.conversations];
      messages = [...mem.chatMessages];
    }

    // Super admin sees all; others see conversations they participate in (or support channels)
    const visibleConvs =
      user.role === 'admin' && user.adminRole === 'super_admin'
        ? conversations
        : conversations.filter(
            (c) =>
              c.participants.some((p) => p.userId === user.id) ||
              (user.role === 'admin' && c.type === 'support')
          );

    const visibleIds = new Set(visibleConvs.map((c) => c.id));
    return {
      conversations: visibleConvs,
      messages: messages.filter((m) => visibleIds.has(m.conversationId)),
    };
  }

  public static async createConversation(
    title: string,
    type: Conversation['type'],
    participantIds: string[],
    creator: AuthUser
  ): Promise<Conversation> {
    const mem = getMemoryStore();
    const allAdmins = await UsersRepository.listAdminAccounts();
    const allTutors = await UsersRepository.listTutors();
    const allStudents = await UsersRepository.listStudents();

    const participantsMap = new Map<string, Conversation['participants'][0]>();
    participantsMap.set(creator.id, {
      userId: creator.id,
      name: creator.name,
      role: creator.role,
      avatar: creator.avatar,
      title: creator.title,
    });

    for (const pid of participantIds) {
      if (participantsMap.has(pid)) continue;
      const a = allAdmins.find((x) => x.id === pid);
      if (a) {
        participantsMap.set(pid, { userId: a.id, name: a.name, role: 'admin', avatar: a.avatar, title: a.title });
        continue;
      }
      const t = allTutors.find((x) => x.id === pid);
      if (t) {
        participantsMap.set(pid, { userId: t.id, name: t.name, role: 'tutor', avatar: t.avatar, title: t.subject });
        continue;
      }
      const s = allStudents.find((x) => x.id === pid);
      if (s) {
        participantsMap.set(pid, { userId: s.id, name: s.name, role: 'student', avatar: s.avatar, title: s.grade });
        continue;
      }
      const memU = mem.users.find((x) => x.id === pid);
      if (memU) {
        participantsMap.set(pid, { userId: memU.id, name: memU.name, role: memU.role, avatar: memU.avatar, title: memU.title });
      }
    }

    const conv: Conversation = {
      id: `conv-${Date.now()}`,
      title: title.trim() || 'Kênh trao đổi mới',
      type,
      participants: Array.from(participantsMap.values()),
      lastMessage: 'Kênh liên lạc mới đã sẵn sàng trao đổi.',
      lastMessageTime: 'Vừa xong',
      unreadCount: 0,
      avatar: creator.avatar,
      ticketStatus: type === 'support' ? 'open' : undefined,
    };

    if (await isDbReachable()) {
      await query(
        `INSERT INTO conversations (id, title, type, participants, last_message, last_message_time, unread_count, avatar, ticket_status)
         VALUES ($1,$2,$3,$4,$5,$6,0,$7,$8)`,
        [conv.id, conv.title, conv.type, JSON.stringify(conv.participants), conv.lastMessage, conv.lastMessageTime, conv.avatar, conv.ticketStatus || 'open']
      );
    } else {
      mem.conversations.unshift(conv);
      markMemoryStoreDirty('operations.createConversation');
    }
    return conv;
  }

  public static async sendMessage(
    conversationId: string,
    sender: AuthUser,
    content: string,
    attachmentUrl?: string,
    attachmentName?: string
  ): Promise<ChatMessage> {
    const safeUrl = sanitizeExternalUrl(attachmentUrl);
    const msg: ChatMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      conversationId,
      senderId: sender.id,
      senderName: sender.name,
      senderRole: sender.role,
      senderAvatar: sender.avatar,
      content: content.trim(),
      timestamp: new Date().toLocaleTimeString('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        hour: '2-digit',
        minute: '2-digit',
      }),
      attachmentUrl: safeUrl,
      attachmentName: attachmentName?.trim(),
      isRead: false,
    };

    const preview = msg.content || (msg.attachmentName ? `[Tệp: ${msg.attachmentName}]` : 'Tệp đính kèm');

    if (await isDbReachable()) {
      const existsRes = await query(`SELECT id FROM conversations WHERE id = $1 LIMIT 1`, [conversationId]);
      if (!existsRes.rowCount) {
        throw new Error('Không tìm thấy kênh hội thoại.');
      }
      await query(
        `INSERT INTO chat_messages (id, conversation_id, sender_id, sender_name, sender_role, sender_avatar, content, attachment_url, attachment_name, is_read)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,FALSE)`,
        [msg.id, msg.conversationId, msg.senderId, msg.senderName, msg.senderRole, msg.senderAvatar, msg.content, msg.attachmentUrl || null, msg.attachmentName || null]
      );
      await query(
        `UPDATE conversations SET last_message = $2, last_message_time = 'Vừa xong', updated_at = NOW() WHERE id = $1`,
        [conversationId, preview]
      );
    } else {
      const mem = getMemoryStore();
      if (!mem.conversations.some((c) => c.id === conversationId)) {
        throw new Error('Không tìm thấy kênh hội thoại.');
      }
      mem.chatMessages.push(msg);
      mem.conversations = mem.conversations.map((c) =>
        c.id === conversationId ? { ...c, lastMessage: preview, lastMessageTime: 'Vừa xong' } : c
      );
      markMemoryStoreDirty('operations.sendMessage');
    }
    return msg;
  }

  public static async updateConversation(
    id: string,
    patch: Partial<Conversation>
  ): Promise<Conversation | null> {
    if (await isDbReachable()) {
      const hasPinnedKey = Object.prototype.hasOwnProperty.call(patch, 'pinnedAnnouncement');
      await query(
        `UPDATE conversations SET
          unread_count = COALESCE($2, unread_count),
          ticket_status = COALESCE($3, ticket_status),
          pinned_announcement = CASE WHEN $4::boolean THEN $5::jsonb ELSE pinned_announcement END,
          updated_at = NOW()
         WHERE id = $1`,
        [
          id,
          patch.unreadCount ?? null,
          patch.ticketStatus ?? null,
          hasPinnedKey,
          patch.pinnedAnnouncement ? JSON.stringify(patch.pinnedAnnouncement) : null,
        ]
      );
      const res = await query(`SELECT id, title, type, participants, last_message as "lastMessage", last_message_time as "lastMessageTime", unread_count as "unreadCount", is_pinned as "isPinned", avatar, ticket_status as "ticketStatus", pinned_announcement as "pinnedAnnouncement" FROM conversations WHERE id = $1`, [id]);
      return res.rows[0] || null;
    }

    const mem = getMemoryStore();
    const idx = mem.conversations.findIndex((c) => c.id === id);
    if (idx < 0) return null;
    mem.conversations[idx] = { ...mem.conversations[idx], ...patch };
    markMemoryStoreDirty('operations.updateConversation');
    return mem.conversations[idx];
  }

  // =========================================================================
  // GLOBAL SEARCH (Ctrl+K)
  // =========================================================================
  public static async globalSearch(term: string, user: AuthUser): Promise<GlobalSearchResult[]> {
    const q = term.trim().toLowerCase();
    if (!q) return [];

    const results: GlobalSearchResult[] = [];
    const courses = await CourseRepository.search(q);
    for (const c of courses.slice(0, 4)) {
      results.push({
        id: c.id,
        category: 'course',
        title: c.title,
        subtitle: `${c.tutorName} • ${c.gradeLevel}`,
        href: user.role === 'admin' ? '/admin/courses' : user.role === 'student' ? '/student/courses' : '/',
        badge: 'Khóa học',
      });
    }

    const tutors = await UsersRepository.listTutors();
    for (const t of tutors.filter((x) => x.name.toLowerCase().includes(q) || x.subject.toLowerCase().includes(q)).slice(0, 4)) {
      results.push({
        id: t.id,
        category: 'tutor',
        title: t.name,
        subtitle: t.subject,
        href: user.role === 'admin' ? '/admin/tutors' : '/',
        badge: 'Gia sư',
      });
    }

    if (user.role === 'admin' || user.role === 'tutor') {
      const students = await UsersRepository.listStudents();
      for (const s of students.filter((x) => x.name.toLowerCase().includes(q) || x.grade.toLowerCase().includes(q)).slice(0, 4)) {
        results.push({
          id: s.id,
          category: 'student',
          title: s.name,
          subtitle: `${s.grade} • PH: ${s.parentName}`,
          href: user.role === 'admin' ? '/admin/students' : '/tutor/classes',
          badge: 'Học sinh',
        });
      }
    }

    const events = await ScheduleRepository.listAll();
    for (const ev of events.filter((e) => e.title.toLowerCase().includes(q) || e.room.toLowerCase().includes(q)).slice(0, 4)) {
      results.push({
        id: ev.id,
        category: 'schedule',
        title: ev.title,
        subtitle: `${ev.dateStr} (${ev.startTime}-${ev.endTime}) • ${ev.room}`,
        href: user.role === 'admin' ? '/admin/schedule' : user.role === 'student' ? '/student/schedule' : user.role === 'parent' ? '/parent/schedule' : '/tutor/classes',
        badge: 'Lịch học',
      });
    }

    const resources = await AcademicRepository.listResources();
    for (const r of resources.filter((x) => x.title.toLowerCase().includes(q)).slice(0, 3)) {
      results.push({
        id: r.id,
        category: 'resource',
        title: r.title,
        subtitle: r.courseTitle,
        href: user.role === 'admin' ? '/admin/resources' : user.role === 'tutor' ? '/tutor/resources' : user.role === 'student' ? '/student/resources' : '/parent/resources',
        badge: 'Tài liệu',
      });
    }

    return results;
  }
}

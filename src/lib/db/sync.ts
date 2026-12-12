/**
 * EduConnect SaaS - Hardened Synchronization Engine (Delta Sync & Optimistic Concurrency)
 * Location: src/lib/db/sync.ts
 * Security: Strict Table & Column Allowlists prevent SQL Injection on dynamic payloads.
 */

import { query, transaction } from './client';
import { cache } from './redis';

export interface SyncMutation {
  entityTable: string;
  entityId: string;
  action: 'INSERT' | 'UPDATE' | 'DELETE';
  version: number;
  payload: Record<string, any>;
  clientId?: string;
}

export interface SyncPullRequest {
  sinceTimestamp?: string;
  clientId?: string;
  tables?: string[];
}

export interface SyncPullResponse {
  serverTimestamp: string;
  changes: {
    id: number;
    entityTable: string;
    entityId: string;
    action: 'INSERT' | 'UPDATE' | 'DELETE';
    version: number;
    payload: any;
    createdAt: string;
  }[];
}

export const TABLE_COLUMNS_ALLOWLIST: Record<string, ReadonlySet<string>> = {
  courses: new Set([
    'id', 'branch_id', 'code', 'title', 'subject', 'grade_level', 'tutor_id', 'tutor_name',
    'tutor_avatar', 'tutor_title', 'duration', 'price', 'original_price', 'schedule_description',
    'rating', 'enrolled_count', 'max_students', 'features', 'banner_image', 'commitment_badge',
    'target_audience', 'course_overview', 'description', 'status',
  ]),
  schedule_events: new Set([
    'id', 'branch_id', 'course_id', 'title', 'subject', 'day_of_week', 'date_str',
    'start_time', 'end_time', 'start_hour', 'duration_hours', 'tutor_id', 'tutor_name',
    'tutor_avatar', 'room', 'room_capacity', 'status', 'student_ids', 'student_names',
    'online_meeting_url', 'document_url', 'description', 'whiteboard_data', 'slides_data',
  ]),
  attendance_records: new Set([
    'id', 'session_id', 'student_id', 'student_name', 'student_avatar', 'date',
    'status', 'remarks', 'comprehension_rating', 'homework_score',
  ]),
  tuition_invoices: new Set([
    'id', 'branch_id', 'student_id', 'student_name', 'course_name', 'amount',
    'discount_amount', 'due_date', 'status', 'payment_date', 'payment_code', 'sessions_count',
  ]),
  homework_assignments: new Set([
    'id', 'session_id', 'session_title', 'subject', 'tutor_id', 'tutor_name',
    'tutor_avatar', 'title', 'description', 'attachment_url', 'assigned_date',
    'due_date', 'total_score', 'student_ids',
  ]),
  homework_submissions: new Set([
    'id', 'homework_id', 'student_id', 'student_name', 'student_avatar', 'status',
    'submitted_at', 'submission_text', 'submission_file_url', 'score', 'tutor_feedback',
    'comprehension_rating', 'rubric_scores', 'graded_at', 'graded_by',
  ]),
  quizzes: new Set([
    'id', 'course_id', 'course_title', 'subject', 'tutor_id', 'status', 'max_attempts',
    'title', 'description', 'duration_minutes', 'total_questions', 'passing_score',
    'assigned_date', 'due_date', 'difficulty_breakdown',
  ]),
  quiz_submissions: new Set([
    'id', 'quiz_id', 'quiz_title', 'student_id', 'student_name', 'student_avatar',
    'started_at', 'submitted_at', 'score', 'status', 'answers', 'gap_report',
  ]),
  admissions_leads: new Set([
    'id', 'branch_id', 'student_name', 'grade', 'parent_name', 'parent_phone',
    'student_email', 'desired_course', 'consultant_id', 'consultant_name',
    'status', 'notes', 'rejection_reason', 'requested_at', 'provisioned_at',
  ]),
  course_registrations: new Set([
    'id', 'course_id', 'course_title', 'subject', 'tutor_name', 'price', 'duration',
    'schedule_description', 'student_id', 'student_name', 'student_phone', 'student_email',
    'grade', 'target_goal', 'selected_schedule', 'learning_format', 'confirmed_terms',
    'center_status', 'approved_at', 'approved_by', 'assigned_room', 'rejection_reason',
    'payment_status', 'payment_code', 'paid_at', 'current_step',
  ]),
  app_notifications: new Set([
    'id', 'title', 'message', 'type', 'is_read', 'target_role', 'target_user_id',
    'target_tab', 'action_url', 'entity_id',
  ]),
  chat_messages: new Set([
    'id', 'conversation_id', 'sender_id', 'sender_name', 'sender_role', 'sender_avatar',
    'content', 'attachment_url', 'attachment_name', 'is_read',
  ]),
};

/**
 * Filters payload keys strictly against the table's column allowlist.
 * Throws if an unknown/malicious column key is supplied.
 */
export function filterSafeColumns(tableName: string, payload: Record<string, any>): {
  keys: string[];
  values: any[];
} {
  const allowedCols = TABLE_COLUMNS_ALLOWLIST[tableName];
  if (!allowedCols) {
    throw new Error(`Unsupported sync table: ${tableName}`);
  }
  const keys: string[] = [];
  const values: any[] = [];
  for (const [k, v] of Object.entries(payload || {})) {
    if (!/^[a-z_][a-z0-9_]*$/.test(k) || !allowedCols.has(k)) {
      throw new Error(`Invalid or disallowed column "${k}" for table "${tableName}"`);
    }
    keys.push(k);
    values.push(v);
  }
  return { keys, values };
}

export class SyncEngine {
  public static async recordMutation(
    entityTable: string,
    entityId: string,
    action: 'INSERT' | 'UPDATE' | 'DELETE',
    version: number,
    payload: any,
    clientId?: string
  ): Promise<number> {
    if (!TABLE_COLUMNS_ALLOWLIST[entityTable]) {
      throw new Error(`Unsupported sync table: ${entityTable}`);
    }

    const res = await query(
      `INSERT INTO sync_changelog (entity_table, entity_id, action, version, client_id, payload)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [entityTable, entityId, action, version, clientId || 'system', JSON.stringify(payload)]
    );

    await cache.invalidatePattern(`${entityTable}:*`);
    return res.rows[0].id;
  }

  public static async pullChanges(req: SyncPullRequest): Promise<SyncPullResponse> {
    const since = req.sinceTimestamp ? new Date(req.sinceTimestamp) : new Date(0);
    const tables =
      req.tables && req.tables.length > 0
        ? req.tables.filter((t) => Boolean(TABLE_COLUMNS_ALLOWLIST[t]))
        : null;

    let sql = `
      SELECT id, entity_table, entity_id, action, version, payload, created_at
      FROM sync_changelog
      WHERE created_at > $1
    `;
    const params: any[] = [since];

    if (tables && tables.length > 0) {
      params.push(tables);
      sql += ` AND entity_table = ANY($2)`;
    }

    sql += ` ORDER BY created_at ASC LIMIT 1000`;

    const res = await query(sql, params);
    const nowRes = await query(`SELECT NOW() as ts`);

    return {
      serverTimestamp: nowRes.rows[0].ts,
      changes: res.rows.map((row) => ({
        id: row.id,
        entityTable: row.entity_table,
        entityId: row.entity_id,
        action: row.action,
        version: row.version,
        payload: row.payload,
        createdAt: row.created_at,
      })),
    };
  }

  public static async pushBatch(mutations: SyncMutation[]): Promise<{
    successCount: number;
    conflicts: { entityTable: string; entityId: string; currentVersion: number }[];
  }> {
    const conflicts: { entityTable: string; entityId: string; currentVersion: number }[] = [];
    let successCount = 0;

    await transaction(async (client) => {
      for (const m of mutations) {
        if (!TABLE_COLUMNS_ALLOWLIST[m.entityTable]) {
          continue;
        }

        if (m.action === 'UPDATE') {
          const checkRes = await client.query(
            `SELECT version FROM "${m.entityTable}" WHERE id = $1 FOR UPDATE`,
            [m.entityId]
          );

          if (checkRes.rowCount && checkRes.rows[0].version > m.version) {
            conflicts.push({
              entityTable: m.entityTable,
              entityId: m.entityId,
              currentVersion: checkRes.rows[0].version,
            });
            continue;
          }

          const { keys, values } = filterSafeColumns(m.entityTable, m.payload);
          const updatableKeys = keys.filter((k) => k !== 'id');
          if (updatableKeys.length > 0) {
            const updatableValues = updatableKeys.map((k) => m.payload[k]);
            const setClause = updatableKeys.map((k, idx) => `"${k}" = $${idx + 2}`).join(', ');
            await client.query(
              `UPDATE "${m.entityTable}" SET ${setClause} WHERE id = $1`,
              [m.entityId, ...updatableValues]
            );
          }
        } else if (m.action === 'INSERT') {
          const payloadWithId = { ...m.payload, id: m.payload.id || m.entityId };
          const { keys, values } = filterSafeColumns(m.entityTable, payloadWithId);
          if (keys.length === 0) continue;

          const placeholders = keys.map((_, i) => `$${i + 1}`).join(', ');
          const colNames = keys.map((k) => `"${k}"`).join(', ');
          const updateCols = keys
            .filter((k) => k !== 'id')
            .map((k) => `"${k}" = EXCLUDED."${k}"`)
            .join(', ');

          const conflictSql = updateCols
            ? `ON CONFLICT (id) DO UPDATE SET ${updateCols}`
            : `ON CONFLICT (id) DO NOTHING`;

          await client.query(
            `INSERT INTO "${m.entityTable}" (${colNames}) VALUES (${placeholders}) ${conflictSql}`,
            values
          );
        } else if (m.action === 'DELETE') {
          await client.query(`DELETE FROM "${m.entityTable}" WHERE id = $1`, [m.entityId]);
        }

        await client.query(
          `INSERT INTO sync_changelog (entity_table, entity_id, action, version, client_id, payload)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [m.entityTable, m.entityId, m.action, m.version + 1, m.clientId || 'client', JSON.stringify(m.payload)]
        );

        await cache.invalidatePattern(`${m.entityTable}:*`);
        successCount++;
      }
    });

    return { successCount, conflicts };
  }
}

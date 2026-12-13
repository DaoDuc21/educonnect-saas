/**
 * EduConnect SaaS - Hybrid Local-First + Google Drive Persistence Engine
 * Location: src/lib/db/persistence.ts
 */

import { createHash, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildInitialState,
  enrichStudentsWithUsers,
  enrichTutorsWithUsers,
  getMemoryStore,
  replaceMemoryStoreState,
  resolveBootstrapAdminHash,
  type MemoryDatabaseState,
  type StoredSessionRecord,
} from '@/lib/db/memoryStore';
import { normalizePermissionsMatrix } from '@/lib/auth/permissions';
import {
  callAppsScriptBridge,
  isGDriveConfigured,
  type BridgeBackupItem,
  type BridgeConfig,
} from '@/lib/db/gdriveBridge';
import { cache } from '@/lib/db/redis';

export interface SerializedMemoryDatabaseState {
  users: MemoryDatabaseState['users'];
  sessions: Array<[string, StoredSessionRecord]>;
  revokedSessions: string[];
  revokedUsersBefore: Array<[string, number]>;
  permissions: MemoryDatabaseState['permissions'];
  classrooms: MemoryDatabaseState['classrooms'];
  tutors: MemoryDatabaseState['tutors'];
  tutorAvailability: MemoryDatabaseState['tutorAvailability'];
  students: MemoryDatabaseState['students'];
  courses: MemoryDatabaseState['courses'];
  registrations: MemoryDatabaseState['registrations'];
  events: MemoryDatabaseState['events'];
  attendance: MemoryDatabaseState['attendance'];
  invoices: MemoryDatabaseState['invoices'];
  homework: MemoryDatabaseState['homework'];
  homeworkSubmissions: MemoryDatabaseState['homeworkSubmissions'];
  quizzes: MemoryDatabaseState['quizzes'];
  quizSubmissions: MemoryDatabaseState['quizSubmissions'];
  leads: MemoryDatabaseState['leads'];
  notifications: MemoryDatabaseState['notifications'];
  resources: MemoryDatabaseState['resources'];
  conversations: MemoryDatabaseState['conversations'];
  chatMessages: MemoryDatabaseState['chatMessages'];
}

export interface PersistedDatabaseEnvelope {
  schemaVersion: 1;
  revision: number;
  updatedAt: string;
  sourceInstanceId: string;
  checksumSha256: string;
  state: SerializedMemoryDatabaseState;
}

export interface PersistenceControllerState {
  sourceInstanceId: string;
  hydrated: boolean;
  hydratedSource: 'seed' | 'local' | 'gdrive';
  hydrationPromise: Promise<void> | null;
  revision: number;
  updatedAt: string;
  isDirty: boolean;
  lastMutationReason: string;
  localFilePath: string | null;
  localWriteChain: Promise<void>;
  localTimer: ReturnType<typeof setTimeout> | null;
  driveTimer: ReturnType<typeof setTimeout> | null;
  driveMaxWaitDeadline: number;
  retryTimer: ReturnType<typeof setTimeout> | null;
  driveInFlight: boolean;
  drivePendingResync: boolean;
  consecutiveFailures: number;
  driveStatus: 'disabled' | 'idle' | 'syncing' | 'synced' | 'error';
  lastSyncedRevision: number;
  lastSyncedAt: string | null;
  lastPullAt: string | null;
  lastDriveError: string | null;
  shutdownHookRegistered: boolean;
}

const MAX_REVOKED_SESSIONS = 5000;
const LOCAL_DEBOUNCE_MS = 250;
const DRIVE_MAX_WAIT_MS = 15_000;
const BOOT_DRIVE_READ_TIMEOUT_MS = 8_000;

const globalForPersistence = globalThis as unknown as {
  __educonnectPersistence?: PersistenceControllerState;
  __educonnectSyncHydrateHook?: () => void;
  __educonnectResetRevisionHook?: () => void;
};

function resolveLocalDbPath(): string {
  const custom = (process.env.LOCAL_DB_PATH || '').trim();
  if (custom) {
    return path.isAbsolute(custom) ? custom : path.resolve(process.cwd(), custom);
  }
  return path.join(process.cwd(), 'data', 'educonnect-db.json');
}

function getDriveDebounceMs(): number {
  const parsed = Number(process.env.GDRIVE_SYNC_DEBOUNCE_MS || 3000);
  return Number.isFinite(parsed) && parsed >= 50 ? parsed : 3000;
}

function isPersistenceDisabled(): boolean {
  return (
    process.env.NEXT_PHASE === 'phase-production-build' ||
    process.env.DISABLE_PERSISTENCE === 'true'
  );
}

function getController(): PersistenceControllerState {
  if (!globalForPersistence.__educonnectPersistence) {
    globalForPersistence.__educonnectPersistence = {
      sourceInstanceId: randomUUID(),
      hydrated: false,
      hydratedSource: 'seed',
      hydrationPromise: null,
      revision: 0,
      updatedAt: new Date().toISOString(),
      isDirty: false,
      lastMutationReason: '',
      localFilePath: null,
      localWriteChain: Promise.resolve(),
      localTimer: null,
      driveTimer: null,
      driveMaxWaitDeadline: 0,
      retryTimer: null,
      driveInFlight: false,
      drivePendingResync: false,
      consecutiveFailures: 0,
      driveStatus: isGDriveConfigured() ? 'idle' : 'disabled',
      lastSyncedRevision: 0,
      lastSyncedAt: null,
      lastPullAt: null,
      lastDriveError: null,
      shutdownHookRegistered: false,
    };
  }
  return globalForPersistence.__educonnectPersistence;
}

function registerShutdownHooks(): void {
  const ctrl = getController();
  if (ctrl.shutdownHookRegistered || isPersistenceDisabled()) return;
  ctrl.shutdownHookRegistered = true;

  const onExitSignal = () => {
    try {
      const target = ctrl.localFilePath || resolveLocalDbPath();
      const mem = getMemoryStore();
      const env = buildEnvelope(mem, ctrl.revision, ctrl.updatedAt, ctrl.sourceInstanceId);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      const tmp = `${target}.${process.pid}.shutdown.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(env), 'utf8');
      fs.renameSync(tmp, target);
    } catch {
      // Ignore during emergency exit
    }
  };

  process.once('SIGINT', onExitSignal);
  process.once('SIGTERM', onExitSignal);
}

export function serializeMemoryState(state: MemoryDatabaseState): SerializedMemoryDatabaseState {
  const now = Date.now();
  const activeSessions = Array.from(state.sessions.entries()).filter(
    ([, s]) => s && typeof s.expiresAt === 'number' && s.expiresAt > now
  );
  const revokedList = Array.from(state.revokedSessions);
  const cappedRevoked =
    revokedList.length > MAX_REVOKED_SESSIONS
      ? revokedList.slice(revokedList.length - MAX_REVOKED_SESSIONS)
      : revokedList;

  return {
    users: state.users,
    sessions: activeSessions,
    revokedSessions: cappedRevoked,
    revokedUsersBefore: Array.from(state.revokedUsersBefore.entries()),
    permissions: state.permissions,
    classrooms: state.classrooms,
    tutors: state.tutors,
    tutorAvailability: state.tutorAvailability,
    students: state.students,
    courses: state.courses,
    registrations: state.registrations,
    events: state.events,
    attendance: state.attendance,
    invoices: state.invoices,
    homework: state.homework,
    homeworkSubmissions: state.homeworkSubmissions,
    quizzes: state.quizzes,
    quizSubmissions: state.quizSubmissions,
    leads: state.leads,
    notifications: state.notifications,
    resources: state.resources,
    conversations: state.conversations,
    chatMessages: state.chatMessages,
  };
}

export function deserializeMemoryState(raw: Partial<SerializedMemoryDatabaseState>): MemoryDatabaseState {
  const fallback = buildInitialState();
  const now = Date.now();

  const validSessions = Array.isArray(raw.sessions)
    ? raw.sessions.filter(
        (entry): entry is [string, StoredSessionRecord] =>
          Array.isArray(entry) &&
          typeof entry[0] === 'string' &&
          Boolean(entry[1]) &&
          typeof entry[1].expiresAt === 'number' &&
          entry[1].expiresAt > now
      )
    : [];

  const users = Array.isArray(raw.users) ? raw.users : fallback.users;
  const rawTutors = Array.isArray(raw.tutors) ? raw.tutors : fallback.tutors;
  const rawStudents = Array.isArray(raw.students) ? raw.students : fallback.students;

  return {
    users,
    sessions: new Map(validSessions),
    revokedSessions: new Set(Array.isArray(raw.revokedSessions) ? raw.revokedSessions : []),
    revokedUsersBefore: new Map(
      Array.isArray(raw.revokedUsersBefore) ? raw.revokedUsersBefore : []
    ),
    permissions: normalizePermissionsMatrix(
      Array.isArray(raw.permissions) ? raw.permissions : fallback.permissions
    ),
    classrooms: Array.isArray(raw.classrooms) ? raw.classrooms : fallback.classrooms,
    tutors: enrichTutorsWithUsers(rawTutors, users),
    tutorAvailability: Array.isArray(raw.tutorAvailability)
      ? raw.tutorAvailability
      : fallback.tutorAvailability,
    students: enrichStudentsWithUsers(rawStudents, users),
    courses: Array.isArray(raw.courses) ? raw.courses : fallback.courses,
    registrations: Array.isArray(raw.registrations) ? raw.registrations : fallback.registrations,
    events: Array.isArray(raw.events) ? raw.events : fallback.events,
    attendance: Array.isArray(raw.attendance) ? raw.attendance : fallback.attendance,
    invoices: Array.isArray(raw.invoices) ? raw.invoices : fallback.invoices,
    homework: Array.isArray(raw.homework) ? raw.homework : fallback.homework,
    homeworkSubmissions: Array.isArray(raw.homeworkSubmissions)
      ? raw.homeworkSubmissions
      : fallback.homeworkSubmissions,
    quizzes: Array.isArray(raw.quizzes) ? raw.quizzes : fallback.quizzes,
    quizSubmissions: Array.isArray(raw.quizSubmissions)
      ? raw.quizSubmissions
      : fallback.quizSubmissions,
    leads: Array.isArray(raw.leads) ? raw.leads : fallback.leads,
    notifications: Array.isArray(raw.notifications) ? raw.notifications : fallback.notifications,
    resources: Array.isArray(raw.resources) ? raw.resources : fallback.resources,
    conversations: Array.isArray(raw.conversations) ? raw.conversations : fallback.conversations,
    chatMessages: Array.isArray(raw.chatMessages) ? raw.chatMessages : fallback.chatMessages,
  };
}

function computeStateSha256(serialized: SerializedMemoryDatabaseState): string {
  return createHash('sha256').update(JSON.stringify(serialized), 'utf8').digest('hex');
}

export function buildEnvelope(
  memState: MemoryDatabaseState,
  revision: number,
  updatedAt: string,
  sourceInstanceId: string
): PersistedDatabaseEnvelope {
  const serialized = serializeMemoryState(memState);
  return {
    schemaVersion: 1,
    revision,
    updatedAt,
    sourceInstanceId,
    checksumSha256: computeStateSha256(serialized),
    state: serialized,
  };
}

export function parseAndVerifyEnvelope(rawText: string): PersistedDatabaseEnvelope | null {
  if (!rawText) return null;
  try {
    const parsed = JSON.parse(rawText) as PersistedDatabaseEnvelope;
    if (
      !parsed ||
      parsed.schemaVersion !== 1 ||
      typeof parsed.revision !== 'number' ||
      !parsed.state ||
      typeof parsed.checksumSha256 !== 'string'
    ) {
      return null;
    }
    const expectedHash = computeStateSha256(parsed.state);
    if (expectedHash !== parsed.checksumSha256) {
      console.warn('[Persistence] Checksum mismatch on database snapshot, ignoring corrupted payload.');
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function pickNewerSnapshot(
  local: PersistedDatabaseEnvelope | null,
  drive: PersistedDatabaseEnvelope | null
): 'local' | 'gdrive' | 'none' {
  if (local && !drive) return 'local';
  if (!local && drive) return 'gdrive';
  if (!local && !drive) return 'none';
  if (local && drive) {
    if (drive.revision > local.revision) return 'gdrive';
    if (local.revision > drive.revision) return 'local';
    const driveMs = Date.parse(drive.updatedAt || '');
    const localMs = Date.parse(local.updatedAt || '');
    if (Number.isFinite(driveMs) && Number.isFinite(localMs)) {
      return driveMs > localMs ? 'gdrive' : 'local';
    }
    return 'local';
  }
  return 'none';
}

async function atomicRenameWithRetry(
  tmpPath: string,
  targetPath: string,
  maxAttempts: number = 3,
  delayMs: number = 30
): Promise<void> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await fs.promises.rename(tmpPath, targetPath);
      return;
    } catch (err: any) {
      const transient = err?.code === 'EPERM' || err?.code === 'EACCES';
      if (!transient || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, delayMs * attempt));
    }
  }
}

export async function flushLocalSnapshotNow(): Promise<boolean> {
  if (isPersistenceDisabled()) return false;
  const ctrl = getController();
  const targetPath = ctrl.localFilePath || resolveLocalDbPath();
  ctrl.localFilePath = targetPath;

  const task = ctrl.localWriteChain.then(async () => {
    const mem = getMemoryStore();
    const envelope = buildEnvelope(mem, ctrl.revision, ctrl.updatedAt, ctrl.sourceInstanceId);
    const jsonText = JSON.stringify(envelope);
    await fs.promises.mkdir(path.dirname(targetPath), { recursive: true });
    const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
    try {
      await fs.promises.writeFile(tmpPath, jsonText, 'utf8');
      await atomicRenameWithRetry(tmpPath, targetPath, 3, 30);
    } catch (err) {
      await fs.promises.unlink(tmpPath).catch(() => {});
      throw err;
    }
  });

  ctrl.localWriteChain = task.catch((err) => {
    console.error('[Persistence] Local snapshot write failed:', err);
  });

  await ctrl.localWriteChain;
  return true;
}

function hydrateFromLocalDiskSyncIfNeeded(): void {
  if (isPersistenceDisabled()) return;
  const ctrl = getController();
  if (ctrl.hydrated) return;

  const targetPath = ctrl.localFilePath || resolveLocalDbPath();
  ctrl.localFilePath = targetPath;

  try {
    if (!fs.existsSync(targetPath)) return;
    const rawText = fs.readFileSync(targetPath, 'utf8');
    const env = parseAndVerifyEnvelope(rawText);
    if (!env) return;

    replaceMemoryStoreState(deserializeMemoryState(env.state));
    ctrl.revision = env.revision;
    ctrl.updatedAt = env.updatedAt;
    ctrl.hydratedSource = 'local';
    ctrl.hydrated = true;
  } catch (err) {
    console.warn('[Persistence] Sync local hydration skipped:', err);
  }
}

globalForPersistence.__educonnectSyncHydrateHook = hydrateFromLocalDiskSyncIfNeeded;
globalForPersistence.__educonnectResetRevisionHook = () => {
  const ctrl = getController();
  ctrl.revision += 1;
  ctrl.updatedAt = new Date().toISOString();
  ctrl.isDirty = true;
  ctrl.lastMutationReason = 'memoryStore.reset';
};

function scheduleLocalWrite(): void {
  if (isPersistenceDisabled()) return;
  const ctrl = getController();
  if (ctrl.localTimer) {
    clearTimeout(ctrl.localTimer);
  }
  ctrl.localTimer = setTimeout(() => {
    ctrl.localTimer = null;
    void flushLocalSnapshotNow();
  }, LOCAL_DEBOUNCE_MS);
  ctrl.localTimer.unref?.();
}

function scheduleDriveRetry(overrideConfig?: Partial<BridgeConfig>): void {
  const ctrl = getController();
  if (ctrl.retryTimer) {
    clearTimeout(ctrl.retryTimer);
  }
  const backoff = Math.min(300_000, 5_000 * Math.pow(2, Math.max(0, ctrl.consecutiveFailures - 1)));
  const jitter = Math.floor(Math.random() * 1000);
  ctrl.retryTimer = setTimeout(() => {
    ctrl.retryTimer = null;
    void syncNowToDrive({ config: overrideConfig });
  }, backoff + jitter);
  ctrl.retryTimer.unref?.();
}

export function scheduleDriveSync(overrideConfig?: Partial<BridgeConfig>): void {
  if (isPersistenceDisabled() || process.env.DISABLE_DRIVE_SYNC === 'true') return;
  if (!isGDriveConfigured(overrideConfig)) return;

  const ctrl = getController();
  const debounceMs = getDriveDebounceMs();
  const now = Date.now();

  if (ctrl.driveMaxWaitDeadline === 0) {
    ctrl.driveMaxWaitDeadline = now + DRIVE_MAX_WAIT_MS;
  }

  const remainingToDeadline = Math.max(0, ctrl.driveMaxWaitDeadline - now);
  const waitMs = Math.min(debounceMs, remainingToDeadline);

  if (ctrl.driveTimer) {
    clearTimeout(ctrl.driveTimer);
  }
  ctrl.driveTimer = setTimeout(() => {
    ctrl.driveTimer = null;
    ctrl.driveMaxWaitDeadline = 0;
    void syncNowToDrive({ config: overrideConfig });
  }, waitMs);
  ctrl.driveTimer.unref?.();
}

export async function ensureMemoryStoreHydrated(
  overrideConfig?: Partial<BridgeConfig>
): Promise<void> {
  const ctrl = getController();
  if (isPersistenceDisabled()) {
    ctrl.hydrated = true;
    return;
  }

  registerShutdownHooks();

  if (!ctrl.hydrationPromise) {
    ctrl.hydrationPromise = (async () => {
      const targetPath = ctrl.localFilePath || resolveLocalDbPath();
      ctrl.localFilePath = targetPath;

      let localEnv: PersistedDatabaseEnvelope | null = null;
      try {
        if (fs.existsSync(targetPath)) {
          const localText = await fs.promises.readFile(targetPath, 'utf8');
          localEnv = parseAndVerifyEnvelope(localText);
        }
      } catch (err) {
        console.warn('[Persistence] Failed to read local snapshot:', err);
      }

      let driveEnv: PersistedDatabaseEnvelope | null = null;
      const driveConfigured = isGDriveConfigured(overrideConfig) && process.env.DISABLE_DRIVE_SYNC !== 'true';
      if (driveConfigured) {
        try {
          const res = await callAppsScriptBridge<{
            ok: boolean;
            exists?: boolean;
            payloadText?: string;
            errorCode?: string;
            message?: string;
          }>({
            action: 'read',
            timeoutMs: BOOT_DRIVE_READ_TIMEOUT_MS,
            config: overrideConfig,
          });
          if (res.ok && res.exists && res.payloadText) {
            driveEnv = parseAndVerifyEnvelope(res.payloadText);
            ctrl.lastPullAt = new Date().toISOString();
            ctrl.driveStatus = 'synced';
            ctrl.lastDriveError = null;
          } else if (res.ok && !res.exists) {
            ctrl.driveStatus = 'idle';
            ctrl.lastDriveError = null;
          } else if (!res.ok) {
            ctrl.driveStatus = 'error';
            ctrl.lastDriveError = res.message || res.errorCode || 'Lỗi đọc Google Drive';
          }
        } catch (err: any) {
          ctrl.driveStatus = 'error';
          ctrl.lastDriveError = err?.message || 'Không thể kết nối Google Drive lúc khởi động';
          console.warn('[Persistence] Drive boot read skipped:', ctrl.lastDriveError);
        }
      } else {
        ctrl.driveStatus = 'disabled';
      }

      const winner = pickNewerSnapshot(localEnv, driveEnv);
      if (winner === 'gdrive' && driveEnv) {
        replaceMemoryStoreState(deserializeMemoryState(driveEnv.state));
        ctrl.revision = driveEnv.revision;
        ctrl.updatedAt = driveEnv.updatedAt;
        ctrl.hydratedSource = 'gdrive';
        ctrl.lastSyncedRevision = driveEnv.revision;
        ctrl.isDirty = false;
        ctrl.hydrated = true;
        await flushLocalSnapshotNow();
      } else if (winner === 'local' && localEnv) {
        replaceMemoryStoreState(deserializeMemoryState(localEnv.state));
        ctrl.revision = localEnv.revision;
        ctrl.updatedAt = localEnv.updatedAt;
        ctrl.hydratedSource = 'local';
        ctrl.hydrated = true;
        if (driveConfigured && (!driveEnv || localEnv.revision > driveEnv.revision)) {
          ctrl.isDirty = true;
          scheduleDriveSync(overrideConfig);
        }
      } else {
        getMemoryStore();
        ctrl.hydratedSource = 'seed';
        ctrl.hydrated = true;
        await flushLocalSnapshotNow();
      }

      // Heal empty bootstrap admin hash if admin credentials were added to .env after initial boot
      if (process.env.SEED_DEMO_DATA !== 'true') {
        const mem = getMemoryStore();
        const bootstrapAdmin = mem.users.find((u) => u.id === 'adm-1');
        if (bootstrapAdmin && !bootstrapAdmin.passwordHash) {
          const freshHash = resolveBootstrapAdminHash();
          if (freshHash) {
            bootstrapAdmin.passwordHash = freshHash;
            const envEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
            if (envEmail) bootstrapAdmin.email = envEmail;
            const envName = (process.env.ADMIN_NAME || '').trim();
            if (envName) bootstrapAdmin.name = envName;
            await flushLocalSnapshotNow();
          }
        }
      }
    })();
  }

  try {
    await ctrl.hydrationPromise;
  } catch (err) {
    ctrl.hydrationPromise = null;
    throw err;
  }
}

export function markMemoryStoreDirty(reason: string = 'mutation'): void {
  const ctrl = getController();
  ctrl.revision += 1;
  ctrl.updatedAt = new Date().toISOString();
  ctrl.isDirty = true;
  ctrl.lastMutationReason = reason;
  ctrl.hydrated = true;

  if (ctrl.driveInFlight) {
    ctrl.drivePendingResync = true;
  }

  scheduleLocalWrite();
  scheduleDriveSync();
}

export function mutateMemoryStore<T>(
  reason: string,
  mutator: (mem: MemoryDatabaseState) => T
): T {
  const mem = getMemoryStore();
  const result = mutator(mem);
  markMemoryStoreDirty(reason);
  return result;
}

export async function syncNowToDrive(opts?: {
  force?: boolean;
  config?: Partial<BridgeConfig>;
}): Promise<{
  ok: boolean;
  revision: number;
  updatedAt: string;
  idempotent?: boolean;
  backupFile?: string;
  error?: string;
}> {
  const ctrl = getController();
  if (!isGDriveConfigured(opts?.config)) {
    return {
      ok: false,
      revision: ctrl.revision,
      updatedAt: ctrl.updatedAt,
      error: 'Chưa cấu hình GDRIVE_APPS_SCRIPT_URL hoặc GDRIVE_SYNC_SECRET.',
    };
  }

  if (ctrl.driveTimer) {
    clearTimeout(ctrl.driveTimer);
    ctrl.driveTimer = null;
    ctrl.driveMaxWaitDeadline = 0;
  }
  if (ctrl.retryTimer) {
    clearTimeout(ctrl.retryTimer);
    ctrl.retryTimer = null;
  }

  if (ctrl.driveInFlight) {
    ctrl.drivePendingResync = true;
    return {
      ok: true,
      revision: ctrl.revision,
      updatedAt: ctrl.updatedAt,
      idempotent: true,
    };
  }

  ctrl.driveInFlight = true;
  ctrl.drivePendingResync = false;
  ctrl.driveStatus = 'syncing';

  const targetRevision = ctrl.revision;
  const targetUpdatedAt = ctrl.updatedAt;

  try {
    const mem = getMemoryStore();
    const envelope = buildEnvelope(mem, targetRevision, targetUpdatedAt, ctrl.sourceInstanceId);
    const payloadText = JSON.stringify(envelope);

    await flushLocalSnapshotNow();

    const res = await callAppsScriptBridge<{
      ok: boolean;
      revision?: number;
      updatedAt?: string;
      idempotent?: boolean;
      backupFile?: string;
      errorCode?: string;
      serverRevision?: number;
      message?: string;
    }>({
      action: 'write',
      payloadText,
      force: Boolean(opts?.force),
      timeoutMs: 15_000,
      config: opts?.config,
    });

    if (!res.ok) {
      const msg = res.message || res.errorCode || 'Đồng bộ Google Drive thất bại.';
      ctrl.consecutiveFailures += 1;
      ctrl.driveStatus = 'error';
      ctrl.lastDriveError = msg;
      if (res.errorCode !== 'STALE_REVISION') {
        scheduleDriveRetry(opts?.config);
      }
      return {
        ok: false,
        revision: targetRevision,
        updatedAt: targetUpdatedAt,
        error: msg,
      };
    }

    ctrl.consecutiveFailures = 0;
    ctrl.lastSyncedRevision = Math.max(ctrl.lastSyncedRevision, targetRevision);
    ctrl.lastSyncedAt = new Date().toISOString();
    ctrl.lastDriveError = null;
    ctrl.driveStatus = 'synced';
    if (ctrl.revision <= ctrl.lastSyncedRevision) {
      ctrl.isDirty = false;
    }

    return {
      ok: true,
      revision: targetRevision,
      updatedAt: targetUpdatedAt,
      idempotent: Boolean(res.idempotent),
      backupFile: res.backupFile,
    };
  } catch (err: any) {
    const msg = err?.message || 'Lỗi kết nối Google Apps Script Bridge.';
    ctrl.consecutiveFailures += 1;
    ctrl.driveStatus = 'error';
    ctrl.lastDriveError = msg;
    scheduleDriveRetry(opts?.config);
    return {
      ok: false,
      revision: targetRevision,
      updatedAt: targetUpdatedAt,
      error: msg,
    };
  } finally {
    ctrl.driveInFlight = false;
    if (ctrl.drivePendingResync || (ctrl.revision > ctrl.lastSyncedRevision && ctrl.consecutiveFailures === 0)) {
      ctrl.drivePendingResync = false;
      scheduleDriveSync(opts?.config);
    }
  }
}

async function applyRemoteEnvelope(
  envelope: PersistedDatabaseEnvelope,
  source: 'gdrive',
  preserveSessionId?: string
): Promise<void> {
  const ctrl = getController();
  const currentMem = getMemoryStore();
  const preservedSession = preserveSessionId ? currentMem.sessions.get(preserveSessionId) : undefined;
  const preservedUser = preservedSession
    ? currentMem.users.find((u) => u.id === preservedSession.userId)
    : undefined;

  const nextMem = deserializeMemoryState(envelope.state);

  if (preservedSession) {
    nextMem.sessions.set(preservedSession.id, preservedSession);
    nextMem.revokedSessions.delete(preservedSession.id);
    if (preservedUser && !nextMem.users.some((u) => u.id === preservedUser.id)) {
      nextMem.users.unshift(preservedUser);
    }
  }

  replaceMemoryStoreState(nextMem);
  ctrl.revision = envelope.revision;
  ctrl.updatedAt = envelope.updatedAt || new Date().toISOString();
  ctrl.hydrated = true;
  ctrl.hydratedSource = source;
  ctrl.isDirty = false;
  ctrl.lastSyncedRevision = envelope.revision;
  ctrl.lastPullAt = new Date().toISOString();
  ctrl.driveStatus = 'synced';
  ctrl.lastDriveError = null;

  await cache.invalidatePattern('*');
  await flushLocalSnapshotNow();
}

export async function pullFromDrive(opts?: {
  preserveSessionId?: string;
  config?: Partial<BridgeConfig>;
}): Promise<{
  ok: boolean;
  revision: number;
  updatedAt: string;
  exists?: boolean;
  error?: string;
}> {
  const ctrl = getController();
  if (!isGDriveConfigured(opts?.config)) {
    return {
      ok: false,
      revision: ctrl.revision,
      updatedAt: ctrl.updatedAt,
      error: 'Chưa cấu hình Google Drive Bridge.',
    };
  }

  try {
    const res = await callAppsScriptBridge<{
      ok: boolean;
      exists?: boolean;
      payloadText?: string;
      errorCode?: string;
      message?: string;
    }>({
      action: 'read',
      timeoutMs: 12_000,
      config: opts?.config,
    });

    if (!res.ok) {
      const msg = res.message || res.errorCode || 'Không thể tải dữ liệu từ Google Drive.';
      ctrl.lastDriveError = msg;
      ctrl.driveStatus = 'error';
      return { ok: false, revision: ctrl.revision, updatedAt: ctrl.updatedAt, error: msg };
    }

    if (!res.exists || !res.payloadText) {
      return {
        ok: false,
        exists: false,
        revision: ctrl.revision,
        updatedAt: ctrl.updatedAt,
        error: 'Chưa có tệp educonnect-db.json trên Google Drive.',
      };
    }

    const parsed = parseAndVerifyEnvelope(res.payloadText);
    if (!parsed) {
      return {
        ok: false,
        revision: ctrl.revision,
        updatedAt: ctrl.updatedAt,
        error: 'Dữ liệu trên Google Drive không hợp lệ hoặc bị hỏng checksum SHA-256.',
      };
    }

    await applyRemoteEnvelope(parsed, 'gdrive', opts?.preserveSessionId);
    return {
      ok: true,
      exists: true,
      revision: parsed.revision,
      updatedAt: parsed.updatedAt,
    };
  } catch (err: any) {
    const msg = err?.message || 'Lỗi kết nối Google Drive.';
    ctrl.lastDriveError = msg;
    ctrl.driveStatus = 'error';
    return { ok: false, revision: ctrl.revision, updatedAt: ctrl.updatedAt, error: msg };
  }
}

export async function testDriveConnection(config?: Partial<BridgeConfig>): Promise<{
  ok: boolean;
  latencyMs: number;
  folderName?: string;
  folderId?: string;
  hasPrimaryFile?: boolean;
  remoteRevision?: number | null;
  remoteUpdatedAt?: string | null;
  error?: string;
}> {
  const ctrl = getController();
  if (!isGDriveConfigured(config)) {
    return {
      ok: false,
      latencyMs: 0,
      error: 'Chưa cấu hình GDRIVE_APPS_SCRIPT_URL hoặc GDRIVE_SYNC_SECRET.',
    };
  }

  const start = Date.now();
  try {
    const res = await callAppsScriptBridge<{
      ok: boolean;
      folderName?: string;
      folderId?: string;
      hasPrimaryFile?: boolean;
      revision?: number | null;
      updatedAt?: string | null;
      errorCode?: string;
      message?: string;
    }>({
      action: 'ping',
      timeoutMs: 10_000,
      config,
    });
    const latencyMs = Date.now() - start;
    if (!res.ok) {
      ctrl.lastDriveError = res.message || res.errorCode || 'Ping thất bại';
      ctrl.driveStatus = 'error';
      return { ok: false, latencyMs, error: ctrl.lastDriveError };
    }
    ctrl.lastDriveError = null;
    if (ctrl.driveStatus === 'disabled' || ctrl.driveStatus === 'error') {
      ctrl.driveStatus = 'idle';
    }
    return {
      ok: true,
      latencyMs,
      folderName: res.folderName,
      folderId: res.folderId,
      hasPrimaryFile: res.hasPrimaryFile,
      remoteRevision: res.revision ?? null,
      remoteUpdatedAt: res.updatedAt ?? null,
    };
  } catch (err: any) {
    const msg = err?.message || 'Không thể kết nối Google Apps Script Bridge.';
    ctrl.lastDriveError = msg;
    ctrl.driveStatus = 'error';
    return { ok: false, latencyMs: Date.now() - start, error: msg };
  }
}

export async function listDriveBackups(config?: Partial<BridgeConfig>): Promise<{
  ok: boolean;
  backups: BridgeBackupItem[];
  error?: string;
}> {
  if (!isGDriveConfigured(config)) {
    return { ok: false, backups: [], error: 'Chưa cấu hình Google Drive Bridge.' };
  }
  try {
    const res = await callAppsScriptBridge<{
      ok: boolean;
      backups?: BridgeBackupItem[];
      errorCode?: string;
      message?: string;
    }>({
      action: 'list_backups',
      timeoutMs: 10_000,
      config,
    });
    if (!res.ok) {
      return { ok: false, backups: [], error: res.message || res.errorCode || 'Lỗi lấy danh sách backup.' };
    }
    return { ok: true, backups: Array.isArray(res.backups) ? res.backups : [] };
  } catch (err: any) {
    return { ok: false, backups: [], error: err?.message || 'Lỗi kết nối Google Drive.' };
  }
}

export async function createDriveBackup(config?: Partial<BridgeConfig>): Promise<{
  ok: boolean;
  backup?: BridgeBackupItem;
  error?: string;
}> {
  const ctrl = getController();
  if (!isGDriveConfigured(config)) {
    return { ok: false, error: 'Chưa cấu hình Google Drive Bridge.' };
  }
  try {
    const mem = getMemoryStore();
    const env = buildEnvelope(mem, ctrl.revision, ctrl.updatedAt, ctrl.sourceInstanceId);
    const res = await callAppsScriptBridge<{
      ok: boolean;
      backup?: BridgeBackupItem;
      errorCode?: string;
      message?: string;
    }>({
      action: 'create_backup',
      payloadText: JSON.stringify(env),
      timeoutMs: 15_000,
      config,
    });
    if (!res.ok) {
      return { ok: false, error: res.message || res.errorCode || 'Không thể tạo bản sao lưu.' };
    }
    return { ok: true, backup: res.backup };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Lỗi kết nối Google Drive.' };
  }
}

export async function restoreDriveBackup(
  backupFileId: string,
  opts?: { preserveSessionId?: string; config?: Partial<BridgeConfig> }
): Promise<{
  ok: boolean;
  backupName?: string;
  revision?: number;
  error?: string;
}> {
  const ctrl = getController();
  if (!isGDriveConfigured(opts?.config)) {
    return { ok: false, error: 'Chưa cấu hình Google Drive Bridge.' };
  }
  try {
    // Save a local safety snapshot before replacing current state
    await flushLocalSnapshotNow();

    const res = await callAppsScriptBridge<{
      ok: boolean;
      backupName?: string;
      payloadText?: string;
      errorCode?: string;
      message?: string;
    }>({
      action: 'restore_backup',
      backupFileId,
      timeoutMs: 15_000,
      config: opts?.config,
    });

    if (!res.ok || !res.payloadText) {
      return { ok: false, error: res.message || res.errorCode || 'Không thể khôi phục bản sao lưu.' };
    }

    const parsed = parseAndVerifyEnvelope(res.payloadText);
    if (!parsed) {
      return { ok: false, error: 'Tệp backup không hợp lệ hoặc bị hỏng checksum SHA-256.' };
    }

    // Keep monotonic revision strictly higher than current state so future syncs succeed cleanly
    const targetRev = Math.max(ctrl.revision + 1, parsed.revision + 1);
    const upgradedEnvelope: PersistedDatabaseEnvelope = {
      ...parsed,
      revision: targetRev,
      updatedAt: new Date().toISOString(),
      checksumSha256: computeStateSha256(parsed.state),
    };

    await applyRemoteEnvelope(upgradedEnvelope, 'gdrive', opts?.preserveSessionId);
    // Push restored state as latest primary DB on Drive (force=true)
    await syncNowToDrive({ force: true, config: opts?.config });

    return {
      ok: true,
      backupName: res.backupName,
      revision: targetRev,
    };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Lỗi khôi phục từ Google Drive.' };
  }
}

export function getPersistenceStatus() {
  const ctrl = getController();
  const mem = getMemoryStore();
  const localPath = ctrl.localFilePath || resolveLocalDbPath();
  let localExists = false;
  let localSizeBytes = 0;

  try {
    if (fs.existsSync(localPath)) {
      localExists = true;
      localSizeBytes = fs.statSync(localPath).size;
    }
  } catch {
    // ignore stat errors
  }

  const configured = isGDriveConfigured();

  return {
    mode: configured ? 'local_and_gdrive' : 'local_only',
    hydrated: ctrl.hydrated,
    hydratedSource: ctrl.hydratedSource,
    revision: ctrl.revision,
    updatedAt: ctrl.updatedAt,
    isDirty: ctrl.isDirty,
    lastMutationReason: ctrl.lastMutationReason,
    localFile: path.basename(localPath),
    localExists,
    localSizeBytes,
    driveSync: {
      configured,
      status: configured ? ctrl.driveStatus : 'disabled',
      lastSyncedRevision: ctrl.lastSyncedRevision,
      lastSyncedAt: ctrl.lastSyncedAt,
      lastPullAt: ctrl.lastPullAt,
      consecutiveFailures: ctrl.consecutiveFailures,
      lastError: ctrl.lastDriveError,
    },
    stats: {
      users: mem.users.length,
      students: mem.students.length,
      tutors: mem.tutors.length,
      courses: mem.courses.length,
      registrations: mem.registrations.length,
      events: mem.events.length,
      invoices: mem.invoices.length,
      homework: mem.homework.length,
      quizzes: mem.quizzes.length,
      leads: mem.leads.length,
      resources: mem.resources.length,
      conversations: mem.conversations.length,
      chatMessages: mem.chatMessages.length,
    },
  };
}

export function resetPersistenceControllerForTest(opts?: { localFilePath?: string }): void {
  const ctrl = getController();
  if (ctrl.localTimer) clearTimeout(ctrl.localTimer);
  if (ctrl.driveTimer) clearTimeout(ctrl.driveTimer);
  if (ctrl.retryTimer) clearTimeout(ctrl.retryTimer);

  globalForPersistence.__educonnectPersistence = {
    sourceInstanceId: randomUUID(),
    hydrated: false,
    hydratedSource: 'seed',
    hydrationPromise: null,
    revision: 0,
    updatedAt: new Date().toISOString(),
    isDirty: false,
    lastMutationReason: '',
    localFilePath: opts?.localFilePath ?? null,
    localWriteChain: Promise.resolve(),
    localTimer: null,
    driveTimer: null,
    driveMaxWaitDeadline: 0,
    retryTimer: null,
    driveInFlight: false,
    drivePendingResync: false,
    consecutiveFailures: 0,
    driveStatus: isGDriveConfigured() ? 'idle' : 'disabled',
    lastSyncedRevision: 0,
    lastSyncedAt: null,
    lastPullAt: null,
    lastDriveError: null,
    shutdownHookRegistered: false,
  };
}

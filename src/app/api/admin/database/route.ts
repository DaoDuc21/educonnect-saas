import { NextRequest, NextResponse } from 'next/server';
import { requireAdminRoles } from '@/lib/auth/rbac';
import { SESSION_COOKIE_NAME } from '@/lib/auth/session';
import { verifySessionPayload } from '@/lib/auth/edge-token';
import { isDbReachable } from '@/lib/db/client';
import {
  createDriveBackup,
  getPersistenceStatus,
  listDriveBackups,
  pullFromDrive,
  restoreDriveBackup,
  syncNowToDrive,
  testDriveConnection,
} from '@/lib/db/persistence';

export const dynamic = 'force-dynamic';

async function getRequestSessionId(req: NextRequest): Promise<string | undefined> {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return undefined;
  const payload = await verifySessionPayload(token);
  return payload?.sid;
}

export async function GET(req: NextRequest) {
  const auth = await requireAdminRoles(req, ['super_admin']);
  if (!auth.ok) return auth.response;

  const pgConnected = await isDbReachable();
  const persistence = getPersistenceStatus();

  let backups: any[] = [];
  let backupsError: string | undefined;

  if (persistence.driveSync.configured) {
    const listed = await listDriveBackups();
    if (listed.ok) {
      backups = listed.backups;
    } else {
      backupsError = listed.error;
    }
  }

  return NextResponse.json({
    success: true,
    mode: pgConnected ? 'postgres' : 'memory',
    persistence,
    backups,
    backupsError,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminRoles(req, ['super_admin']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json().catch(() => ({}));
    const action = typeof body?.action === 'string' ? body.action.trim() : '';

    if (!action) {
      return NextResponse.json(
        { success: false, error: 'Thiếu tham số action.' },
        { status: 400 }
      );
    }

    if (action === 'test_connection') {
      const result = await testDriveConnection();
      return NextResponse.json(
        {
          success: result.ok,
          action,
          result,
          persistence: getPersistenceStatus(),
          error: result.ok ? undefined : result.error,
        },
        { status: result.ok ? 200 : 400 }
      );
    }

    if (action === 'sync_now') {
      const result = await syncNowToDrive({ force: Boolean(body?.force) });
      return NextResponse.json(
        {
          success: result.ok,
          action,
          result,
          persistence: getPersistenceStatus(),
          error: result.ok ? undefined : result.error,
        },
        { status: result.ok ? 200 : 400 }
      );
    }

    if (action === 'pull_from_drive') {
      const sid = await getRequestSessionId(req);
      const result = await pullFromDrive({ preserveSessionId: sid });
      return NextResponse.json(
        {
          success: result.ok,
          action,
          result,
          persistence: getPersistenceStatus(),
          error: result.ok ? undefined : result.error,
        },
        { status: result.ok ? 200 : 400 }
      );
    }

    if (action === 'create_backup') {
      const result = await createDriveBackup();
      return NextResponse.json(
        {
          success: result.ok,
          action,
          result,
          persistence: getPersistenceStatus(),
          error: result.ok ? undefined : result.error,
        },
        { status: result.ok ? 200 : 400 }
      );
    }

    if (action === 'restore_backup') {
      const backupFileId = typeof body?.backupFileId === 'string' ? body.backupFileId.trim() : '';
      if (!backupFileId) {
        return NextResponse.json(
          { success: false, error: 'Thiếu backupFileId cần khôi phục.' },
          { status: 400 }
        );
      }
      const sid = await getRequestSessionId(req);
      const result = await restoreDriveBackup(backupFileId, { preserveSessionId: sid });
      return NextResponse.json(
        {
          success: result.ok,
          action,
          result,
          persistence: getPersistenceStatus(),
          error: result.ok ? undefined : result.error,
        },
        { status: result.ok ? 200 : 400 }
      );
    }

    return NextResponse.json(
      { success: false, error: `Action không hợp lệ: ${action}` },
      { status: 400 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi xử lý thao tác cơ sở dữ liệu.' },
      { status: 500 }
    );
  }
}

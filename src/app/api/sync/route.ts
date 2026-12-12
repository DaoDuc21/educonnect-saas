import { NextRequest, NextResponse } from 'next/server';
import { SyncEngine, SyncMutation } from '@/lib/db/sync';
import { requireAdminRoles } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAdminRoles(req, ['super_admin', 'academic_coordinator']);
  if (!auth.ok) return auth.response;

  try {
    const searchParams = req.nextUrl.searchParams;
    const sinceTimestamp = searchParams.get('since') || undefined;
    const tablesParam = searchParams.get('tables');
    const tables = tablesParam ? tablesParam.split(',') : undefined;

    const response = await SyncEngine.pullChanges({
      sinceTimestamp,
      tables,
    });

    return NextResponse.json({
      success: true,
      ...response,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Sync pull failed' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminRoles(req, ['super_admin']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const mutations: SyncMutation[] = Array.isArray(body.mutations) ? body.mutations : [];

    if (mutations.length === 0) {
      return NextResponse.json({ success: true, count: 0, conflicts: [] });
    }

    const result = await SyncEngine.pushBatch(mutations);

    return NextResponse.json({
      success: true,
      appliedCount: result.successCount,
      conflicts: result.conflicts,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Sync push failed' },
      { status: 400 }
    );
  }
}

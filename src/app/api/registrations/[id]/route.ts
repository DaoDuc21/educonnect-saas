import { NextRequest, NextResponse } from 'next/server';
import { OperationsRepository } from '@/lib/db/repositories/operations.repository';
import { requireAuth } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const action = body.action as 'approve' | 'reject' | 'mark_verifying' | 'confirm_paid';

    if ((action === 'approve' || action === 'reject') && auth.user.role !== 'admin') {
      return NextResponse.json(
        { success: false, error: 'Chỉ Ban Học vụ / Admin mới có quyền duyệt hoặc từ chối đơn đăng ký.' },
        { status: 403 }
      );
    }

    const result = await OperationsRepository.processRegistrationAction(
      params.id,
      action,
      auth.user,
      {
        assignedRoom: body.assignedRoom,
        rejectionReason: body.rejectionReason,
      }
    );

    if (action === 'approve') {
      await OperationsRepository.addNotification({
        title: 'Đơn đăng ký khóa học đã được duyệt xếp lớp',
        message: `Đơn đăng ký khóa "${result.registration.courseTitle}" đã được xếp ${result.registration.assignedRoom}. Vui lòng thanh toán học phí (Bước 4).`,
        type: 'registration',
        targetRole: 'student',
        targetUserId: result.registration.studentId,
        targetTab: 'courses',
        entityId: result.registration.id,
      });
    } else if (action === 'reject') {
      await OperationsRepository.addNotification({
        title: 'Đơn đăng ký khóa học bị từ chối',
        message: `Đơn đăng ký "${result.registration.courseTitle}" chưa được duyệt. Lý do: ${result.registration.rejectionReason}`,
        type: 'warning',
        targetRole: 'student',
        targetUserId: result.registration.studentId,
        targetTab: 'courses',
        entityId: result.registration.id,
      });
    } else if (action === 'mark_verifying') {
      await OperationsRepository.addNotification({
        title: 'Yêu cầu đối soát chuyển khoản VietQR',
        message: `${result.registration.studentName} đã báo chuyển khoản mã ${result.registration.paymentCode}. Cần Super Admin xác nhận.`,
        type: 'tuition',
        targetRole: 'admin',
        targetTab: 'tuition',
        entityId: result.registration.id,
      });
    } else if (action === 'confirm_paid') {
      await OperationsRepository.addNotification({
        title: 'Kích hoạt khóa học thành công',
        message: `Chúc mừng bạn đã ghi danh khóa "${result.registration.courseTitle}". ${result.generatedEvents.length} buổi học đã được xếp vào Thời khóa biểu.`,
        type: 'success',
        targetRole: 'student',
        targetUserId: result.registration.studentId,
        targetTab: 'student-schedule',
        entityId: result.generatedEvents[0]?.id,
      });
    }

    return NextResponse.json({ success: true, data: result.registration, generatedEvents: result.generatedEvents });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

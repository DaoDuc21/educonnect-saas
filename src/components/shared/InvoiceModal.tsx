'use client';

import React, { useEffect } from 'react';
import { X, Printer, Download, CheckCircle2, ShieldCheck, Building2 } from 'lucide-react';
import { TuitionInvoice, Student } from '@/types';
import { formatVND, numberToVietnameseWords } from '@/lib/utils';
import { escapeHtml } from '@/lib/exportUtils';
import { useToast } from './ToastNotification';

interface InvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: TuitionInvoice | null;
  student?: Student;
}

const CENTER_INFO = {
  name: 'TRUNG TÂM GIÁO DỤC EDUCONNECT',
  taxCode: '0109887766',
  address: 'Tầng 5, Tòa Nhà Tri Thức, Cầu Giấy, Hà Nội',
  hotline: '1900 8888',
  email: 'hotro@educonnect.vn',
  bankAccount: '88880912345678',
  bankAccountName: 'TRUNG TAM GIA SU EDUCONNECT',
};

function escapeXml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({
  isOpen,
  onClose,
  invoice,
  student,
}) => {
  const { showToast } = useToast();

  const onCloseRef = React.useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  if (!isOpen || !invoice) return null;

  const issueDate = invoice.paymentDate || new Date().toLocaleDateString('vi-VN');
  const invoiceNumber = invoice.paymentCode.replace('HP-', '00');
  const unitPrice = Math.round(invoice.amount / (invoice.sessionsCount || 1));
  const amountInWords = `${numberToVietnameseWords(invoice.amount)}.`;
  const parentDisplayName = student?.parentName || 'Phụ huynh học viên';
  const gradeDisplay = student?.grade || 'Chương trình học cá nhân hóa';

  const qrImageUrl = `https://img.vietqr.io/image/MB-${CENTER_INFO.bankAccount}-compact2.png?amount=${encodeURIComponent(
    String(invoice.amount)
  )}&addInfo=${encodeURIComponent(invoice.paymentCode)}&accountName=${encodeURIComponent(
    CENTER_INFO.bankAccountName
  )}`;

  const handlePrint = () => {
    if (typeof window === 'undefined') return;

    const printWindow = window.open('', '_blank', 'width=900,height=950,top=40,left=120');
    if (!printWindow) {
      showToast('Trình duyệt đã chặn cửa sổ in ấn. Vui lòng cho phép popup để tiếp tục.', 'warning');
      return;
    }

    const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>Hóa Đơn Điện Tử - ${escapeHtml(invoice.paymentCode)}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 24px;
      font-size: 12px;
      line-height: 1.5;
    }
    .no-print {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 16px;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      margin-bottom: 20px;
    }
    .btn {
      padding: 7px 14px;
      border-radius: 8px;
      border: none;
      font-weight: 600;
      cursor: pointer;
      font-size: 12px;
    }
    .btn-primary { background: #0f172a; color: #fff; }
    .btn-secondary { background: #e2e8f0; color: #334155; margin-right: 8px; }
    .header { text-align: center; border-bottom: 1px solid #cbd5e1; padding-bottom: 14px; margin-bottom: 18px; }
    .header h4 { margin: 0; font-size: 11px; text-transform: uppercase; color: #475569; letter-spacing: 0.5px; }
    .header .motto { margin: 2px 0 10px; font-style: italic; color: #475569; font-size: 11px; }
    .header h1 { margin: 0; font-size: 18px; font-weight: 800; text-transform: uppercase; }
    .meta { margin-top: 6px; font-size: 11px; color: #475569; font-family: monospace; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; margin-bottom: 18px; }
    .grid h5 { margin: 0 0 6px; font-size: 11px; text-transform: uppercase; color: #0f172a; }
    .grid p { margin: 2px 0; color: #334155; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; }
    th { background: #f1f5f9; font-weight: 700; font-size: 11px; }
    .text-center { text-align: center; }
    .text-right { text-align: right; }
    .words { padding: 10px 14px; background: #fffbeb; border: 1px solid #fde68a; border-radius: 10px; margin-bottom: 18px; }
    .footer-grid { display: flex; justify-content: space-between; align-items: flex-end; border-top: 1px solid #cbd5e1; padding-top: 16px; }
    .qr-box { display: flex; align-items: center; gap: 12px; }
    .qr-box img { width: 76px; height: 76px; object-fit: contain; border: 1px solid #cbd5e1; border-radius: 8px; padding: 3px; }
    .stamp { text-align: center; padding: 10px 18px; border: 2px dashed #fda4af; background: #fff1f2; border-radius: 12px; color: #9f1239; }
    .legal { margin-top: 18px; font-size: 10.5px; color: #64748b; text-align: center; }
    @media print {
      .no-print { display: none !important; }
      body { padding: 0; }
    }
  </style>
</head>
<body>
  <div class="no-print">
    <span><strong>Xem trước bản in Hóa đơn điện tử</strong></span>
    <div>
      <button class="btn btn-secondary" onclick="window.close()">Đóng</button>
      <button class="btn btn-primary" onclick="window.print()">In / Lưu PDF</button>
    </div>
  </div>
  <div class="header">
    <h4>Cộng Hòa Xã Hội Chủ Nghĩa Việt Nam</h4>
    <p class="motto">Độc lập - Tự do - Hạnh phúc</p>
    <h1>HÓA ĐƠN ĐIỆN TỬ DỊCH VỤ GIÁO DỤC</h1>
    <div class="meta">Ký hiệu: <strong>EC/26E</strong> • Số HĐ: <strong>${escapeHtml(invoiceNumber)}</strong> • Ngày xuất: <strong>${escapeHtml(issueDate)}</strong></div>
  </div>
  <div class="grid">
    <div>
      <h5>Đơn vị cung cấp dịch vụ</h5>
      <p><strong>${escapeHtml(CENTER_INFO.name)}</strong></p>
      <p>Mã số thuế: <strong>${escapeHtml(CENTER_INFO.taxCode)}</strong></p>
      <p>Địa chỉ: ${escapeHtml(CENTER_INFO.address)}</p>
      <p>Hotline: ${escapeHtml(CENTER_INFO.hotline)} • Email: ${escapeHtml(CENTER_INFO.email)}</p>
    </div>
    <div>
      <h5>Thông tin người nộp &amp; học viên</h5>
      <p>Họ tên học viên: <strong>${escapeHtml(invoice.studentName)}</strong></p>
      <p>Phụ huynh nộp: <strong>${escapeHtml(parentDisplayName)}</strong></p>
      <p>Lớp / Trình độ: <strong>${escapeHtml(gradeDisplay)}</strong></p>
      <p>Hình thức TT: <strong>Chuyển khoản VietQR 24/7</strong></p>
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th class="text-center">STT</th>
        <th>Nội dung khóa học / Dịch vụ</th>
        <th class="text-center">Số buổi</th>
        <th class="text-right">Đơn giá</th>
        <th class="text-center">Thuế GTGT</th>
        <th class="text-right">Thành tiền</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td class="text-center">1</td>
        <td><strong>${escapeHtml(invoice.courseName)}</strong></td>
        <td class="text-center">${invoice.sessionsCount} buổi</td>
        <td class="text-right">${escapeHtml(formatVND(unitPrice))}</td>
        <td class="text-center">Không chịu thuế GTGT (Giáo dục)</td>
        <td class="text-right"><strong>${escapeHtml(formatVND(invoice.amount))}</strong></td>
      </tr>
    </tbody>
    <tfoot>
      <tr>
        <td colspan="5" class="text-right"><strong>Tổng cộng tiền thanh toán (Không chịu thuế GTGT - Giáo dục):</strong></td>
        <td class="text-right"><strong>${escapeHtml(formatVND(invoice.amount))}</strong></td>
      </tr>
    </tfoot>
  </table>
  <div class="words">
    Số tiền viết bằng chữ: <strong><em>${escapeHtml(amountInWords)}</em></strong>
  </div>
  <div class="footer-grid">
    <div class="qr-box">
      <img src="${escapeHtml(qrImageUrl)}" alt="VietQR ${escapeHtml(invoice.paymentCode)}" />
      <div>
        <div><strong>Mã VietQR thanh toán / đối soát</strong></div>
        <div>Nội dung: <strong>${escapeHtml(invoice.paymentCode)}</strong></div>
        <div>Tra cứu: hoadondientu.gdt.gov.vn</div>
      </div>
    </div>
    <div class="stamp">
      <div style="font-size: 10px; font-weight: 700;">CHỮ KÝ SỐ HỢP LỆ</div>
      <div style="font-size: 12px; font-weight: 800;">TRUNG TÂM EDUCONNECT</div>
      <div style="font-size: 10px;">Ký ngày: ${escapeHtml(issueDate)}</div>
    </div>
  </div>
  <p class="legal">Hóa đơn điện tử khởi tạo từ máy tính tiền theo Nghị định 123/2020/NĐ-CP &amp; Thông tư 78/2021/TT-BTC.</p>
  <script>
    window.onload = function() {
      setTimeout(function() {
        window.focus();
        window.print();
      }, 300);
    };
  </script>
</body>
</html>`;

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const handleDownloadXml = () => {
    const xmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<HDon>
  <DLHDon>
    <TTChung>
      <PBan>2.0.1</PBan>
      <THDon>Hóa đơn điện tử dịch vụ giáo dục</THDon>
      <KHMSHDon>1</KHMSHDon>
      <KHHDon>EC/26E</KHHDon>
      <SHDon>${escapeXml(invoiceNumber)}</SHDon>
      <NLap>${escapeXml(issueDate)}</NLap>
      <DVTTe>VND</DVTTe>
      <HTTToan>Chuyển khoản VietQR</HTTToan>
      <MaTraCuu>${escapeXml(invoice.paymentCode)}</MaTraCuu>
    </TTChung>
    <NDHDon>
      <NBan>
        <Ten>${escapeXml(CENTER_INFO.name)}</Ten>
        <MST>${escapeXml(CENTER_INFO.taxCode)}</MST>
        <DChi>${escapeXml(CENTER_INFO.address)}</DChi>
        <SDThoai>${escapeXml(CENTER_INFO.hotline)}</SDThoai>
        <DCTDTu>${escapeXml(CENTER_INFO.email)}</DCTDTu>
      </NBan>
      <NMua>
        <Ten>${escapeXml(parentDisplayName)}</Ten>
        <HVTNMHang>${escapeXml(invoice.studentName)}</HVTNMHang>
        <Lop>${escapeXml(gradeDisplay)}</Lop>
      </NMua>
      <DSHHDVu>
        <HHDVu>
          <STT>1</STT>
          <THHDVu>${escapeXml(invoice.courseName)}</THHDVu>
          <DVTinh>Buổi</DVTinh>
          <SLuong>${invoice.sessionsCount}</SLuong>
          <DGia>${unitPrice}</DGia>
          <TSuat>KCT</TSuat>
          <ThTien>${invoice.amount}</ThTien>
        </HHDVu>
      </DSHHDVu>
      <TToan>
        <TgTCThue>${invoice.amount}</TgTCThue>
        <TgTThue>0</TgTThue>
        <TgTTTBSo>${invoice.amount}</TgTTTBSo>
        <TgTTTBChu>${escapeXml(amountInWords)}</TgTTTBChu>
        <GhiChu>Không chịu thuế GTGT (Giáo dục)</GhiChu>
      </TToan>
    </NDHDon>
  </DLHDon>
</HDon>`;

    const blob = new Blob([xmlContent], { type: 'application/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${invoice.paymentCode}.xml`;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    showToast(`Đã xuất tệp dữ liệu hóa đơn điện tử XML (${invoice.paymentCode}.xml) chuẩn Tổng Cục Thuế!`, 'success');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-sm animate-in fade-in overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-2xl rounded-3xl shadow-float overflow-hidden border border-slate-200 flex flex-col my-auto animate-in zoom-in-95 max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Action Bar (hidden when printing) */}
        <div className="p-4 sm:px-6 bg-slate-900 text-white flex items-center justify-between shrink-0 print:hidden">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <h3 className="font-bold text-sm sm:text-base">Hóa Đơn Điện Tử Hợp Lệ</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
              title="In hoặc lưu PDF"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>In / Lưu PDF</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadXml}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-300 text-xs font-semibold transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Tải XML</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Invoice Body */}
        <div className="p-6 sm:p-8 overflow-y-auto space-y-6 text-slate-800 text-xs leading-relaxed bg-white">
          {/* Official National Header */}
          <div className="text-center pb-4 border-b border-slate-200 space-y-1">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Cộng Hòa Xã Hội Chủ Nghĩa Việt Nam
            </h4>
            <p className="text-[11px] font-medium text-slate-600 italic">
              Độc lập - Tự do - Hạnh phúc
            </p>
            <div className="pt-3">
              <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight uppercase">
                HÓA ĐƠN ĐIỆN TỬ DỊCH VỤ GIÁO DỤC
              </h1>
              <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                (Dịch vụ Đào tạo & Bồi dưỡng Văn hóa - Ngoại ngữ • Không chịu thuế GTGT (Giáo dục))
              </p>
              <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-500 font-mono mt-1">
                <span>Ký hiệu (Serial): <strong>EC/26E</strong></span>
                <span>•</span>
                <span>Số HĐ: <strong>{invoiceNumber}</strong></span>
                <span>•</span>
                <span>Ngày xuất: <strong>{issueDate}</strong></span>
              </div>
            </div>
          </div>

          {/* Seller & Buyer Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-slate-900 text-xs mb-1">
                <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                <span>ĐƠN VỊ CUNG CẤP DỊCH VỤ</span>
              </div>
              <p className="font-bold text-slate-900">{CENTER_INFO.name}</p>
              <p className="text-slate-600">Mã số thuế: <strong className="font-mono text-slate-800">{CENTER_INFO.taxCode}</strong></p>
              <p className="text-slate-600">Địa chỉ: {CENTER_INFO.address}</p>
              <p className="text-slate-600">Hotline: {CENTER_INFO.hotline} • Email: {CENTER_INFO.email}</p>
            </div>

            <div className="space-y-1 sm:border-l sm:border-slate-200 sm:pl-4">
              <div className="flex items-center gap-1.5 font-bold text-slate-900 text-xs mb-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>THÔNG TIN NGƯỜI NỘP & HỌC VIÊN</span>
              </div>
              <p className="text-slate-600">
                Họ tên học viên: <strong className="text-slate-900">{invoice.studentName}</strong>
              </p>
              <p className="text-slate-600">
                Phụ huynh nộp: <strong className="text-slate-900">{parentDisplayName}</strong>
              </p>
              <p className="text-slate-600">
                Lớp / Trình độ: <strong>{gradeDisplay}</strong>
              </p>
              <p className="text-slate-600">
                Hình thức TT: <span className="font-semibold text-emerald-700">Chuyển khoản VietQR 24/7</span>
              </p>
            </div>
          </div>

          {/* Line Items Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                <tr>
                  <th className="p-2.5 text-center w-10">STT</th>
                  <th className="p-2.5">Nội dung khóa học / Dịch vụ</th>
                  <th className="p-2.5 text-center">Số buổi</th>
                  <th className="p-2.5 text-right">Đơn giá</th>
                  <th className="p-2.5 text-center">Thuế GTGT</th>
                  <th className="p-2.5 text-right">Thành tiền</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="p-2.5 text-center font-bold text-slate-500">1</td>
                  <td className="p-2.5">
                    <strong className="block text-slate-900">{invoice.courseName}</strong>
                    <span className="text-[11px] text-slate-500">Chương trình chuẩn chất lượng cao, bao gồm giáo trình & phòng học Meet</span>
                  </td>
                  <td className="p-2.5 text-center font-bold text-slate-800">{invoice.sessionsCount} buổi</td>
                  <td className="p-2.5 text-right font-mono text-slate-700">{formatVND(unitPrice)}</td>
                  <td className="p-2.5 text-center text-slate-500">Không chịu thuế GTGT (Giáo dục)</td>
                  <td className="p-2.5 text-right font-bold text-slate-900 font-mono">{formatVND(invoice.amount)}</td>
                </tr>
              </tbody>
              <tfoot className="bg-slate-50 font-bold text-slate-800 border-t border-slate-200">
                <tr>
                  <td colSpan={5} className="p-2.5 text-right">Tổng cộng tiền thanh toán (Không chịu thuế GTGT (Giáo dục)):</td>
                  <td className="p-2.5 text-right text-sm font-black text-slate-900 font-mono">
                    {formatVND(invoice.amount)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Amount In Words */}
          <div className="p-3 bg-amber-50/70 border border-amber-200/80 rounded-xl text-xs text-amber-950">
            <span>Số tiền viết bằng chữ: </span>
            <strong className="italic font-bold">{amountInWords}</strong>
          </div>

          {/* Electronic Signatures & QR Code */}
          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-200 items-end">
            <div className="flex items-center gap-3">
              <div className="w-20 h-20 bg-white rounded-xl border border-slate-300 p-1 flex items-center justify-center shrink-0 overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrImageUrl}
                  alt={`VietQR ${invoice.paymentCode}`}
                  className="w-full h-full object-contain rounded-lg"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(
                      `2|99|${CENTER_INFO.bankAccount}|${CENTER_INFO.bankAccountName}|${invoice.amount}|${invoice.paymentCode}`
                    )}`;
                  }}
                />
              </div>
              <div className="space-y-0.5 text-[10px] text-slate-500">
                <span className="font-bold text-slate-700 block">Tra cứu &amp; thanh toán VietQR</span>
                <span>Quét mã QR hoặc đối soát tại</span>
                <span className="font-mono text-indigo-700 block truncate">hoadondientu.gdt.gov.vn</span>
              </div>
            </div>

            {/* Official Center Digital Stamp */}
            <div className="text-center p-3 rounded-2xl border-2 border-dashed border-rose-300 bg-rose-50/50">
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 block">
                Chữ Ký Số Hợp Lệ
              </span>
              <p className="font-black text-rose-800 text-xs mt-0.5 uppercase">
                TRUNG TÂM EDUCONNECT
              </p>
              <p className="text-[9px] text-rose-600 font-mono mt-0.5">
                Ký ngày: {issueDate}
              </p>
              <span className="inline-block mt-1 text-[8px] bg-rose-600 text-white px-2 py-0.5 rounded-full font-bold uppercase tracking-widest">
                ✓ ĐÃ KÝ ĐIỆN TỬ
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0 print:hidden">
          <p className="text-[11px] text-slate-500">
            Hóa đơn điện tử khởi tạo từ máy tính tiền theo Nghị định 123/2020/NĐ-CP & Thông tư 78/2021/TT-BTC.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-full bg-slate-900 hover:bg-black text-white text-xs font-bold transition-all shadow-soft"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};

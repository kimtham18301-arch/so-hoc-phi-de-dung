import React, { useEffect, useRef, useState } from 'react';
import { toBlob, toPng } from 'html-to-image';
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  MessageCircle,
  PackagePlus,
  Printer,
  QrCode,
  X,
} from 'lucide-react';
import { StudentMonthlyBillingSummary, TeacherProfile } from '../types';
import {
  buildTransferDescription,
  formatMonthLabel,
  formatSessionCount,
  formatShortDate,
  formatVND,
  getTodayISO,
  getWeekdayFromISO,
  VIETNAMESE_BANKS,
  WEEKDAY_LABELS,
} from '../utils/format';
import { generateVietQRDataUrl } from '../utils/vietqr';

export const InvoiceModal: React.FC<{
  invoice: StudentMonthlyBillingSummary;
  profile: TeacherProfile;
  onClose: () => void;
  onOpenBankSettings?: () => void;
  onQuickMarkPaid?: () => void;
}> = ({ invoice, profile, onClose, onOpenBankSettings, onQuickMarkPaid }) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const invoiceRef = useRef<HTMLDivElement | null>(null);

  // Nếu học sinh theo gói buổi đang sắp hết gói (<= 2 buổi) mà chưa âm buổi, tự bật chế độ báo đóng trước gói tiếp theo
  const [includeEarlyPackageRenewal, setIncludeEarlyPackageRenewal] =
    useState<boolean>(() => invoice.isPackageMode && invoice.packageLowWarning);

  const earlyRenewalAmount =
    invoice.isPackageMode &&
    invoice.packagesToRenew === 0 &&
    includeEarlyPackageRenewal
      ? invoice.packageFee
      : 0;

  const effectivePayableAmount =
    invoice.remainingDue + earlyRenewalAmount;

  const qrAmount =
    effectivePayableAmount > 0 ? effectivePayableAmount : invoice.totalBilled;

  const qrPackageSessions = invoice.isPackageMode
    ? invoice.packagesToRenew > 0
      ? invoice.packagesToRenew * invoice.packageSize
      : includeEarlyPackageRenewal
      ? invoice.packageSize
      : undefined
    : undefined;

  useEffect(() => {
    let cancelled = false;
    generateVietQRDataUrl(
      profile,
      qrAmount,
      invoice.student.fullName,
      invoice.month,
      qrPackageSessions
    )
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [
    profile,
    qrAmount,
    invoice.student.fullName,
    invoice.month,
    qrPackageSessions,
  ]);

  const bankDisplayName =
    VIETNAMESE_BANKS.find((b) => b.code === profile.bankCode)?.name ||
    profile.bankCode;

  const transferDesc = buildTransferDescription(
    profile,
    invoice.student.fullName,
    invoice.month,
    qrPackageSessions
  );

  const handleDownloadPng = async () => {
    if (!invoiceRef.current) return;
    try {
      setExportStatus('Đang lưu ảnh phiếu học phí...');
      const dataUrl = await toPng(invoiceRef.current, {
        pixelRatio: 2.5,
        backgroundColor: '#ffffff',
        cacheBust: true,
      });
      const link = document.createElement('a');
      link.download = `Phieu-hoc-phi-${invoice.month}-${invoice.student.fullName.replace(
        /\s+/g,
        '-'
      )}.png`;
      link.href = dataUrl;
      link.click();
      setExportStatus('✅ Đã tải ảnh về máy! Bạn có thể gửi ảnh này qua Zalo.');
      setTimeout(() => setExportStatus(null), 4000);
    } catch {
      setExportStatus('Không tải được tự động, hãy bấm nút "In Giấy" bên cạnh.');
      setTimeout(() => setExportStatus(null), 4000);
    }
  };

  const handleCopyImageToClipboard = async () => {
    if (!invoiceRef.current) return;
    try {
      setExportStatus('Đang chép ảnh phiếu học phí...');
      const blob = await toBlob(invoiceRef.current, {
        pixelRatio: 2.5,
        backgroundColor: '#ffffff',
        cacheBust: true,
      });
      if (blob && navigator.clipboard && 'write' in navigator.clipboard) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setExportStatus(
          '✅ Đã chép Ảnh Phiếu! Mở Zalo phụ huynh bấm Dán (Ctrl+V) là gửi được ngay!'
        );
      } else {
        await handleDownloadPng();
      }
      setTimeout(() => setExportStatus(null), 5000);
    } catch {
      await handleDownloadPng();
    }
  };

  const handleCopyZaloMessage = async () => {
    const lines = [
      invoice.isPackageMode
        ? `📌 THÔNG BÁO CHUYÊN CẦN & HỌC PHÍ KHÓA HỌC`
        : `📌 THÔNG BÁO HỌC PHÍ ${formatMonthLabel(invoice.month).toUpperCase()}`,
      `Kính gửi ${invoice.student.parentName || 'Quý phụ huynh'} (em ${invoice.student.fullName}),`,
      `- Lớp: ${invoice.classGroup.name}`,
      invoice.isPackageMode
        ? `- Tổng buổi đã đăng ký: ${formatSessionCount(invoice.packagePurchasedSessions)} buổi | Đã học: ${formatSessionCount(invoice.packageUsedSessionsTotal)} buổi`
        : `- Điểm danh tháng này: ${invoice.fullCount} buổi đủ${
            invoice.halfCount > 0 ? `, ${invoice.halfCount} nửa buổi` : ''
          }${
            invoice.excusedCount + invoice.unexcusedCount > 0
              ? `, nghỉ ${invoice.excusedCount + invoice.unexcusedCount} buổi`
              : ''
          }`,
      invoice.isPackageMode
        ? `- Quỹ buổi hiện tại: ${
            invoice.packageRemainingSessions < 0
              ? `Đã học vượt ${formatSessionCount(Math.abs(invoice.packageRemainingSessions))} buổi (sẽ trừ tiếp vào gói mới)`
              : `Còn lại ${formatSessionCount(invoice.packageRemainingSessions)} buổi`
          }`
        : `- Học phí tháng: ${formatVND(invoice.sessionTuition)}`,
      qrPackageSessions
        ? `- Đăng ký gói tiếp theo (${qrPackageSessions} buổi): ${formatVND(
            invoice.packagesToRenew > 0
              ? invoice.packageTuitionDue
              : invoice.packageFee
          )}`
        : null,
      invoice.carryOverDebt > 0
        ? `- Nợ cũ chuyển sang: +${formatVND(invoice.carryOverDebt)}`
        : invoice.carryOverDebt < 0
        ? `- Tiền dư cũ trừ đi: -${formatVND(Math.abs(invoice.carryOverDebt))}`
        : null,
      invoice.adjustmentAmount !== 0
        ? `- ${
            invoice.adjustmentNote ||
            (invoice.adjustmentAmount > 0 ? 'Phụ thu tài liệu' : 'Giảm học phí')
          }: ${invoice.adjustmentAmount > 0 ? '+' : '-'}${formatVND(
            Math.abs(invoice.adjustmentAmount)
          )}`
        : null,
      `👉 SỐ TIỀN CẦN ĐÓNG: ${formatVND(effectivePayableAmount)}`,
      profile.bankAccountNo
        ? `\n🏦 Chuyển khoản: ${bankDisplayName}\n- Số TK: ${profile.bankAccountNo} (${profile.bankAccountName})\n- Nội dung: ${transferDesc}`
        : null,
      `Xin cảm ơn Quý phụ huynh!`,
    ]
      .filter(Boolean)
      .join('\n');

    await navigator.clipboard.writeText(lines);
    setExportStatus(
      '✅ Đã chép lời nhắn! Mở Zalo bấm Dán (Ctrl+V) để gửi cho phụ huynh.'
    );
    setTimeout(() => setExportStatus(null), 4500);
  };

  const cleanParentPhone = invoice.student.parentPhone.replace(/\s+/g, '');

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-sm flex items-start justify-center p-2.5 sm:p-6 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-100 rounded-2xl max-w-2xl w-full p-3.5 sm:p-5 shadow-2xl space-y-3.5 my-3"
      >
        {/* Thanh nút bấm hướng dẫn */}
        <div className="bg-white p-3 rounded-xl border border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-bold text-slate-700">
              Bấm nút bên dưới để gửi phiếu cho Phụ huynh:
            </span>
            <button
              onClick={onClose}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
            >
              <X className="w-4 h-4" />
              Đóng
            </button>
          </div>

          {invoice.isPackageMode && invoice.packagesToRenew === 0 && (
            <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-950 cursor-pointer">
              <input
                type="checkbox"
                checked={includeEarlyPackageRenewal}
                onChange={(e) => setIncludeEarlyPackageRenewal(e.target.checked)}
                className="w-4 h-4 accent-indigo-600"
              />
              <span>
                Báo đóng trước gói tiếp theo (+{invoice.packageSize} buổi ={' '}
                {formatVND(invoice.packageFee)}) trên mã QR này
              </span>
            </label>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleCopyImageToClipboard}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-sm transition"
            >
              <Copy className="w-4 h-4" />
              1. Chép Ảnh Phiếu
            </button>

            {cleanParentPhone && (
              <a
                href={`https://zalo.me/${cleanParentPhone}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-bold shadow-sm transition"
              >
                <ExternalLink className="w-4 h-4" />
                2. Mở Zalo Phụ Huynh
              </a>
            )}

            <button
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs sm:text-sm font-bold transition"
            >
              <Download className="w-4 h-4 text-emerald-600" />
              Tải Ảnh
            </button>

            <button
              onClick={handleCopyZaloMessage}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs sm:text-sm font-bold transition"
            >
              <MessageCircle className="w-4 h-4 text-sky-600" />
              Chép Tin Nhắn
            </button>

            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs sm:text-sm font-semibold transition"
            >
              <Printer className="w-4 h-4" />
              In Giấy
            </button>

            {effectivePayableAmount > 0 && onQuickMarkPaid && (
              <button
                onClick={() => {
                  onQuickMarkPaid();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-sm transition ml-auto"
              >
                {invoice.isPackageMode ? (
                  <PackagePlus className="w-4 h-4" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                {invoice.isPackageMode
                  ? `Xác nhận Đã Đóng Gói (+${qrPackageSessions || invoice.packageSize}b)`
                  : 'Đánh dấu Đã Thu Đủ'}
              </button>
            )}
          </div>
        </div>

        {exportStatus && (
          <div className="bg-emerald-800 text-white text-sm font-bold px-4 py-3 rounded-xl shadow">
            {exportStatus}
          </div>
        )}

        {/* Tờ Phiếu Báo Học Phí Sắc Nét */}
        <div
          id="printable-invoice"
          ref={invoiceRef}
          className="bg-white rounded-2xl p-5 sm:p-8 border border-slate-200 shadow-sm space-y-5 text-slate-900"
        >
          {/* Tiêu đề Phiếu */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b-2 border-indigo-600 pb-4">
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-600">
                {profile.centerName || 'Sổ Học Phí Dễ Dùng'}
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-0.5">
                {invoice.isPackageMode
                  ? 'PHIẾU BÁO HỌC PHÍ & THEO DÕI GÓI BUỔI'
                  : `PHIẾU BÁO HỌC PHÍ ${formatMonthLabel(invoice.month).toUpperCase()}`}
              </h2>
              <div className="text-xs sm:text-sm text-slate-600 mt-1">
                Giáo viên: <strong>{profile.teacherName}</strong>
                {profile.phone ? (
                  <>
                    {' '}
                    • ĐT/Zalo: <strong>{profile.phone}</strong>
                  </>
                ) : null}
              </div>
            </div>
            <div className="sm:text-right text-xs text-slate-500">
              <div>Ngày lập: {formatShortDate(getTodayISO())}</div>
              <div className="mt-1 inline-block px-3 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-bold text-xs sm:text-sm">
                {invoice.classGroup.name}
              </div>
            </div>
          </div>

          {/* Thông tin Học sinh & Tóm tắt */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 rounded-xl p-4 border border-slate-200 text-sm">
            <div className="space-y-1">
              <div>
                Học sinh:{' '}
                <strong className="text-slate-900 text-base">
                  {invoice.student.fullName}
                </strong>
              </div>
              <div className="text-slate-600 text-xs sm:text-sm">
                Phụ huynh: <strong>{invoice.student.parentName || 'Quý phụ huynh'}</strong>
                {invoice.student.parentPhone ? ` (${invoice.student.parentPhone})` : ''}
              </div>
            </div>

            {invoice.isPackageMode ? (
              <div className="space-y-1 sm:text-right text-xs sm:text-sm">
                <div>
                  Đã đóng: <strong>{formatSessionCount(invoice.packagePurchasedSessions)} buổi</strong> • Đã học:{' '}
                  <strong>{formatSessionCount(invoice.packageUsedSessionsTotal)} buổi</strong>
                </div>
                <div>
                  Số buổi còn lại:{' '}
                  <strong
                    className={
                      invoice.packageExhausted
                        ? 'text-rose-600 text-base'
                        : invoice.packageLowWarning
                        ? 'text-amber-700 text-base'
                        : 'text-emerald-700 text-base'
                    }
                  >
                    {invoice.packageRemainingSessions < 0
                      ? `Học vượt ${formatSessionCount(
                          Math.abs(invoice.packageRemainingSessions)
                        )} buổi`
                      : `Còn ${formatSessionCount(invoice.packageRemainingSessions)} buổi`}
                  </strong>
                </div>
              </div>
            ) : (
              <div className="space-y-1 sm:text-right text-xs sm:text-sm">
                <div>
                  Số buổi đi học:{' '}
                  <strong className="text-emerald-700 text-base">
                    {invoice.fullCount} buổi đủ
                  </strong>
                  {invoice.halfCount > 0 && (
                    <>
                      {' '}
                      + <strong className="text-amber-700">{invoice.halfCount} nửa buổi</strong>
                    </>
                  )}
                </div>
                <div className="text-slate-600">
                  Nghỉ học:{' '}
                  <strong>{invoice.excusedCount + invoice.unexcusedCount} buổi</strong>
                  {invoice.student.billingMode !== 'fixed_monthly'
                    ? ` • Đơn giá: ${formatVND(invoice.unitFullFee)}/buổi`
                    : ' • Thu trọn gói tháng'}
                </div>
              </div>
            )}
          </div>

          {/* Chi tiết các ngày điểm danh */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Chi tiết điểm danh trong {formatMonthLabel(invoice.month)} (
              {formatSessionCount(invoice.totalSessions)} buổi)
            </h4>
            {invoice.records.length === 0 ? (
              <p className="text-xs text-slate-400 italic">
                Chưa có buổi điểm danh nào trong tháng này.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {invoice.records.map((r) => (
                  <div
                    key={r.id}
                    className={`px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-1 ${
                      r.status === 'full'
                        ? 'bg-emerald-50/60 border-emerald-200 text-emerald-900'
                        : r.status === 'half'
                        ? 'bg-amber-50/70 border-amber-200 text-amber-900'
                        : 'bg-slate-50 border-slate-200 text-slate-500'
                    }`}
                  >
                    <div>
                      <div className="font-bold">
                        {WEEKDAY_LABELS[getWeekdayFromISO(r.date)]},{' '}
                        {r.date.slice(8, 10)}/{r.date.slice(5, 7)}
                      </div>
                      <div className="text-[11px]">
                        {r.status === 'full'
                          ? '✓ Đi học đủ'
                          : r.status === 'half'
                          ? '½ Nửa buổi'
                          : 'Nghỉ học'}
                        {r.paidInline ? ' (Đã đóng lẻ)' : ''}
                      </div>
                    </div>
                    <span className="font-bold">
                      {invoice.isPackageMode
                        ? r.status === 'full'
                          ? '-1b'
                          : r.status === 'half'
                          ? '-0,5b'
                          : '0b'
                        : invoice.student.billingMode === 'fixed_monthly'
                        ? ''
                        : formatVND(r.sessionFee)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Bảng Chốt Tiền & Mã QR Chuyển Khoản */}
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-4 pt-2 items-center">
            <div className="sm:col-span-3 space-y-2 bg-indigo-50/70 rounded-2xl p-4 border border-indigo-100 text-sm">
              {invoice.isPackageMode ? (
                <>
                  <div className="flex justify-between text-slate-700">
                    <span>Mức học phí gói chuẩn ({invoice.packageSize} buổi):</span>
                    <strong>{formatVND(invoice.packageFee)}</strong>
                  </div>

                  {qrPackageSessions && (
                    <div className="flex justify-between text-indigo-900 font-semibold">
                      <span>
                        Đăng ký gói mới (+{qrPackageSessions} buổi):
                      </span>
                      <strong>
                        {formatVND(
                          invoice.packagesToRenew > 0
                            ? invoice.packageTuitionDue
                            : invoice.packageFee
                        )}
                      </strong>
                    </div>
                  )}

                  {qrPackageSessions && invoice.packageRemainingSessions !== 0 && (
                    <div className="text-xs text-slate-600 bg-white/80 rounded-lg px-2.5 py-1.5 border border-indigo-100">
                      {invoice.packageRemainingSessions < 0 ? (
                        <>
                          Đã học vượt{' '}
                          <strong>
                            {formatSessionCount(
                              Math.abs(invoice.packageRemainingSessions)
                            )}{' '}
                            buổi
                          </strong>{' '}
                          → Sau khi đóng gói +{qrPackageSessions} buổi sẽ còn{' '}
                          <strong className="text-emerald-700">
                            {formatSessionCount(
                              qrPackageSessions + invoice.packageRemainingSessions
                            )}{' '}
                            buổi
                          </strong>
                          .
                        </>
                      ) : (
                        <>
                          Cộng nối tiếp{' '}
                          <strong>
                            {formatSessionCount(invoice.packageRemainingSessions)} buổi
                          </strong>{' '}
                          hiện còn → Tổng quỹ mới:{' '}
                          <strong className="text-emerald-700">
                            {formatSessionCount(
                              qrPackageSessions + invoice.packageRemainingSessions
                            )}{' '}
                            buổi
                          </strong>
                          .
                        </>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="flex justify-between text-slate-700">
                  <span>
                    Học phí {formatMonthLabel(invoice.month)} (
                    {formatSessionCount(invoice.totalSessions)} buổi):
                  </span>
                  <strong>{formatVND(invoice.sessionTuition)}</strong>
                </div>
              )}

              {invoice.carryOverDebt > 0 && (
                <div className="flex justify-between text-amber-800">
                  <span>Nợ cũ chuyển sang:</span>
                  <strong>+{formatVND(invoice.carryOverDebt)}</strong>
                </div>
              )}

              {invoice.carryOverDebt < 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Tiền dư cũ trừ đi:</span>
                  <strong>-{formatVND(Math.abs(invoice.carryOverDebt))}</strong>
                </div>
              )}

              {invoice.adjustmentAmount !== 0 && (
                <div
                  className={`flex justify-between ${
                    invoice.adjustmentAmount > 0 ? 'text-slate-700' : 'text-emerald-700'
                  }`}
                >
                  <span>
                    {invoice.adjustmentNote ||
                      (invoice.adjustmentAmount > 0
                        ? 'Cộng sách / tài liệu'
                        : 'Giảm trừ học phí')}
                    :
                  </span>
                  <strong>
                    {invoice.adjustmentAmount > 0 ? '+' : '-'}
                    {formatVND(Math.abs(invoice.adjustmentAmount))}
                  </strong>
                </div>
              )}

              {!invoice.isPackageMode && invoice.totalPaid > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Đã đóng trong tháng:</span>
                  <strong>-{formatVND(invoice.totalPaid)}</strong>
                </div>
              )}

              <div className="border-t border-indigo-200 pt-2.5 flex justify-between items-baseline">
                <span className="text-sm font-extrabold text-indigo-950">
                  CẦN THANH TOÁN:
                </span>
                <span className="text-2xl font-extrabold text-rose-600">
                  {formatVND(effectivePayableAmount)}
                </span>
              </div>

              {profile.bankAccountNo ? (
                <div className="pt-2 border-t border-indigo-100 text-xs text-slate-600 space-y-0.5">
                  <div>
                    Ngân hàng: <strong className="text-slate-900">{bankDisplayName}</strong>
                  </div>
                  <div>
                    Số TK:{' '}
                    <strong className="text-indigo-700 text-sm">
                      {profile.bankAccountNo}
                    </strong>{' '}
                    — <strong>{profile.bankAccountName}</strong>
                  </div>
                  <div>
                    Nội dung CK:{' '}
                    <strong className="text-slate-900">{transferDesc}</strong>
                  </div>
                </div>
              ) : (
                <div className="pt-2 text-xs text-amber-700">
                  Chưa cài số tài khoản ngân hàng.{' '}
                  {onOpenBankSettings && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenBankSettings();
                      }}
                      className="underline font-bold"
                    >
                      Bấm vào đây để cài đặt VietQR
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Cột Mã VietQR */}
            <div className="sm:col-span-2 flex flex-col items-center justify-center bg-white border-2 border-indigo-100 rounded-2xl p-3 text-center">
              {qrDataUrl ? (
                <>
                  <img
                    src={qrDataUrl}
                    alt="Mã VietQR thanh toán học phí"
                    className="w-40 h-40 object-contain"
                  />
                  <span className="text-[11px] font-bold text-indigo-700 mt-1">
                    Quét mã tự điền đúng số tiền
                  </span>
                </>
              ) : (
                <div className="py-8 px-2 text-xs text-slate-400 flex flex-col items-center gap-1.5">
                  <QrCode className="w-8 h-8 text-slate-300" />
                  <span>Cài đặt Số TK ngân hàng để hiện mã QR tự động</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

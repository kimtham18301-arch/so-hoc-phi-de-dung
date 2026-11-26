import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CreditCard,
  Package,
  PackagePlus,
  PlusCircle,
  QrCode,
  Receipt,
  Search,
  Undo2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PaymentMethod, StudentMonthlyBillingSummary } from '../types';
import {
  computeMonthlyStudentSummaries,
  formatDayMonth,
  formatMonthLabel,
  formatSessionCount,
  formatVND,
  getCurrentMonthISO,
  getTodayISO,
  PRESET_PACKAGE_SESSIONS,
} from '../utils/format';
import { AdjustmentModal } from './AdjustmentModal';
import { InvoiceModal } from './InvoiceModal';

export const BillingAndVietQRTab: React.FC<{
  onOpenBankSettings: () => void;
}> = ({ onOpenBankSettings }) => {
  const {
    db,
    canUndo,
    undoLastAction,
    addPayment,
    quickSettleStudentMonth,
    purchaseCoursePackage,
    deletePayment,
    upsertMonthlyAdjustment,
  } = useApp();

  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthISO());
  const [classFilter, setClassFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'unpaid' | 'paid' | 'low_package'
  >('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const [activeStudentId, setActiveStudentId] = useState<string | null>(null);
  const [adjustStudentId, setAdjustStudentId] = useState<string | null>(null);

  // Modal đóng lẻ 1 phần (học sinh theo tháng)
  const [partialModalSummary, setPartialModalSummary] =
    useState<StudentMonthlyBillingSummary | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('transfer');
  const [payNote, setPayNote] = useState('');

  // Modal nạp / gia hạn gói số buổi
  const [pkgModalSummary, setPkgModalSummary] =
    useState<StudentMonthlyBillingSummary | null>(null);
  const [pkgSessionsInput, setPkgSessionsInput] = useState('10');
  const [pkgAmountInput, setPkgAmountInput] = useState('1000000');
  const [pkgMethod, setPkgMethod] = useState<PaymentMethod>('transfer');
  const [pkgNote, setPkgNote] = useState('');

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3200);
  };

  const allMonthSummaries = useMemo(
    () => computeMonthlyStudentSummaries(db, selectedMonth),
    [db, selectedMonth]
  );

  const summaries = useMemo(() => {
    return allMonthSummaries.filter((item) => {
      if (classFilter !== 'all' && item.classGroup.id !== classFilter) return false;
      if (statusFilter === 'unpaid' && item.remainingDue <= 0) return false;
      if (statusFilter === 'paid' && (item.totalBilled === 0 || item.remainingDue > 0))
        return false;
      if (
        statusFilter === 'low_package' &&
        !(item.isPackageMode && (item.packageLowWarning || item.packageExhausted))
      ) {
        return false;
      }
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const match =
          item.student.fullName.toLowerCase().includes(q) ||
          item.student.parentName.toLowerCase().includes(q) ||
          item.student.parentPhone.includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [allMonthSummaries, classFilter, statusFilter, searchTerm]);

  const activeInvoice = useMemo(
    () =>
      activeStudentId
        ? allMonthSummaries.find((s) => s.student.id === activeStudentId) ?? null
        : null,
    [allMonthSummaries, activeStudentId]
  );

  const activeAdjust = useMemo(
    () =>
      adjustStudentId
        ? allMonthSummaries.find((s) => s.student.id === adjustStudentId) ?? null
        : null,
    [allMonthSummaries, adjustStudentId]
  );

  const totals = useMemo(() => {
    let billed = 0;
    let paid = 0;
    let due = 0;
    let unpaidCount = 0;
    let lowPkgCount = 0;
    const classFiltered = allMonthSummaries.filter(
      (s) => classFilter === 'all' || s.classGroup.id === classFilter
    );
    for (const s of classFiltered) {
      billed += s.totalBilled;
      paid += s.totalPaid;
      due += s.remainingDue;
      if (s.remainingDue > 0) unpaidCount++;
      if (s.isPackageMode && (s.packageLowWarning || s.packageExhausted)) {
        lowPkgCount++;
      }
    }
    return { billed, paid, due, unpaidCount, lowPkgCount };
  }, [allMonthSummaries, classFilter]);

  const openPartialPaymentModal = (summary: StudentMonthlyBillingSummary) => {
    setPartialModalSummary(summary);
    setPayAmount(
      String(summary.remainingDue > 0 ? summary.remainingDue : summary.totalBilled)
    );
    setPayMethod('transfer');
    setPayNote(`Đóng học phí ${formatMonthLabel(summary.month)}`);
  };

  const handleConfirmPartialPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partialModalSummary) return;
    const amount = Math.round(Number(payAmount) || 0);
    if (amount <= 0) return;
    addPayment({
      studentId: partialModalSummary.student.id,
      classId: partialModalSummary.classGroup.id,
      month: partialModalSummary.month,
      date: getTodayISO(),
      amount,
      type:
        amount >= partialModalSummary.remainingDue
          ? 'monthly_settlement'
          : 'partial',
      method: payMethod,
      note: payNote.trim() || undefined,
    });
    showNotice(
      `✅ Đã ghi nhận thu ${formatVND(amount)} của ${partialModalSummary.student.fullName}`
    );
    setPartialModalSummary(null);
  };

  const openPackageRenewModal = (summary: StudentMonthlyBillingSummary) => {
    const defaultPkgCount =
      summary.packagesToRenew > 0 ? summary.packagesToRenew : 1;
    const sessions = defaultPkgCount * summary.packageSize;
    const baseFee = defaultPkgCount * summary.packageFee;
    const suggestedTotal =
      summary.remainingDue > 0 ? summary.remainingDue : baseFee;

    setPkgModalSummary(summary);
    setPkgSessionsInput(String(sessions));
    setPkgAmountInput(String(suggestedTotal));
    setPkgMethod('transfer');
    setPkgNote(`Đóng gói khóa học ${sessions} buổi`);
  };

  const handleConfirmPackageRenew = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pkgModalSummary) return;
    const sessions = Math.max(1, Math.round(Number(pkgSessionsInput) || 0));
    const amount = Math.max(0, Math.round(Number(pkgAmountInput) || 0));
    const unitPackageBase = Math.round(
      (sessions / pkgModalSummary.packageSize) * pkgModalSummary.packageFee
    );

    purchaseCoursePackage({
      studentId: pkgModalSummary.student.id,
      classId: pkgModalSummary.classGroup.id,
      month: selectedMonth,
      sessions,
      amount,
      packageBaseAmount: unitPackageBase,
      method: pkgMethod,
      note: pkgNote.trim() || `Đóng gói khóa học ${sessions} buổi`,
    });
    showNotice(
      `✅ Đã cộng +${sessions} buổi (${formatVND(amount)}) cho ${
        pkgModalSummary.student.fullName
      }!`
    );
    setPkgModalSummary(null);
  };

  return (
    <div className="space-y-5">
      {notice && (
        <div className="fixed bottom-20 xl:bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white text-sm font-bold px-5 py-3 rounded-full shadow-xl">
          {notice}
        </div>
      )}

      {/* Thanh tiêu đề & Chọn tháng */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
            Thu Học Phí & Xuất Phiếu Mã QR Gửi Zalo
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Tự động tính học phí theo buổi hoặc theo dõi quỹ buổi của <strong>Gói khóa học</strong> và sinh sẵn mã VietQR.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canUndo && (
            <button
              type="button"
              onClick={() => {
                undoLastAction();
                showNotice('↩️ Đã hoàn tác thao tác vừa làm!');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs sm:text-sm font-bold"
            >
              <Undo2 className="w-4 h-4" />
              Hoàn tác
            </button>
          )}

          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
            className="px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm sm:text-base font-extrabold text-indigo-700"
          />

          <button
            onClick={onOpenBankSettings}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs sm:text-sm font-bold transition"
          >
            <QrCode className="w-4 h-4" />
            STK nhận tiền:{' '}
            {db.profile.bankAccountNo
              ? `${db.profile.bankCode} - ${db.profile.bankAccountNo}`
              : 'Bấm để cài'}
          </button>
        </div>
      </div>

      {/* 4 Ô Tổng Quan Bấm Lọc Nhanh */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`text-left bg-white rounded-2xl border p-4 shadow-sm transition ${
            statusFilter === 'all'
              ? 'border-indigo-500 ring-2 ring-indigo-500/15'
              : 'border-slate-200'
          }`}
        >
          <div className="text-xs font-bold text-slate-500">
            TỔNG PHÁT SINH ({formatMonthLabel(selectedMonth).toUpperCase()})
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            {formatVND(totals.billed)}
          </div>
          <div className="text-xs text-indigo-600 font-semibold mt-1">
            Bấm xem tất cả học sinh
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('paid')}
          className={`text-left rounded-2xl border p-4 shadow-sm bg-gradient-to-br from-emerald-50/70 to-white transition ${
            statusFilter === 'paid'
              ? 'border-emerald-600 ring-2 ring-emerald-500/15'
              : 'border-emerald-200'
          }`}
        >
          <div className="text-xs font-bold text-emerald-700">ĐÃ THU ĐƯỢC</div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1">
            {formatVND(totals.paid)}
          </div>
          <div className="text-xs text-emerald-700 font-semibold mt-1">
            Bấm lọc các em đã đóng kỳ này
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('unpaid')}
          className={`text-left rounded-2xl border p-4 shadow-sm bg-gradient-to-br from-rose-50/70 to-white transition ${
            statusFilter === 'unpaid'
              ? 'border-rose-600 ring-2 ring-rose-500/15'
              : 'border-rose-200'
          }`}
        >
          <div className="text-xs font-bold text-rose-700">
            CÒN CẦN THU ({totals.unpaidCount} EM)
          </div>
          <div className="text-2xl font-extrabold text-rose-600 mt-1">
            {formatVND(totals.due)}
          </div>
          <div className="text-xs text-rose-600 font-semibold mt-1">
            Lọc các em còn nợ / hết gói
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('low_package')}
          className={`text-left rounded-2xl border p-4 shadow-sm bg-gradient-to-br from-amber-50/80 to-white transition ${
            statusFilter === 'low_package'
              ? 'border-amber-600 ring-2 ring-amber-500/15'
              : 'border-amber-200'
          }`}
        >
          <div className="text-xs font-bold text-amber-800">
            SẮP HẾT / HẾT GÓI BUỔI
          </div>
          <div className="text-2xl font-extrabold text-amber-700 mt-1">
            {totals.lowPkgCount} em
          </div>
          <div className="text-xs text-amber-800 font-semibold mt-1">
            Còn ≤ 2 buổi cần nhắc gia hạn
          </div>
        </button>
      </div>

      {/* Bộ lọc Tìm tên & Chọn lớp */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Gõ tên học sinh hoặc SĐT phụ huynh để tìm..."
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-700"
        >
          <option value="all">Tất cả lớp ({db.classes.length})</option>
          {db.classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Danh sách Học sinh */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {summaries.length === 0 ? (
          <div className="p-10 text-center text-sm font-medium text-slate-500">
            Không có học sinh nào trong mục lọc này.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {summaries.map((item, idx) => {
              const isFullyPaid =
                !item.isPackageMode &&
                item.totalBilled > 0 &&
                item.remainingDue === 0;

              return (
                <div
                  key={item.student.id}
                  className="p-4 sm:px-5 hover:bg-slate-50/70 transition flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-slate-900 text-base">
                        {idx + 1}. {item.student.fullName}
                      </span>
                      <span className="px-2.5 py-0.5 bg-indigo-50 text-indigo-700 rounded-lg text-xs font-bold">
                        {item.classGroup.name}
                      </span>

                      {item.isPackageMode ? (
                        item.packageExhausted ? (
                          <span className="px-3 py-0.5 bg-rose-100 text-rose-700 rounded-full text-xs sm:text-sm font-extrabold">
                            {item.packageRemainingSessions < 0
                              ? `🚨 Quá gói ${formatSessionCount(
                                  Math.abs(item.packageRemainingSessions)
                                )} buổi • Cần thu: ${formatVND(item.remainingDue)}`
                              : `🚨 Đã hết gói (0 buổi) • Cần thu: ${formatVND(
                                  item.remainingDue
                                )}`}
                          </span>
                        ) : item.packageLowWarning ? (
                          <span className="px-3 py-0.5 bg-amber-100 text-amber-900 rounded-full text-xs sm:text-sm font-extrabold inline-flex items-center gap-1">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Sắp hết gói: Còn{' '}
                            {formatSessionCount(item.packageRemainingSessions)}/
                            {item.packageSize} buổi
                            {item.remainingDue > 0
                              ? ` • Nợ phụ thu: ${formatVND(item.remainingDue)}`
                              : ''}
                          </span>
                        ) : item.remainingDue > 0 ? (
                          <span className="px-3 py-0.5 bg-rose-100 text-rose-700 rounded-full text-xs sm:text-sm font-extrabold">
                            Còn {formatSessionCount(item.packageRemainingSessions)} buổi •
                            Cần thu: {formatVND(item.remainingDue)}
                          </span>
                        ) : (
                          <span className="px-3 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-xs font-extrabold inline-flex items-center gap-1">
                            <Package className="w-3.5 h-3.5" />
                            Trong gói: Còn{' '}
                            {formatSessionCount(item.packageRemainingSessions)}/
                            {item.packageSize} buổi
                          </span>
                        )
                      ) : isFullyPaid ? (
                        <span className="px-3 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-xs font-extrabold inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Đã thu đủ
                        </span>
                      ) : item.remainingDue > 0 ? (
                        <span className="px-3 py-0.5 bg-rose-100 text-rose-700 rounded-full text-xs sm:text-sm font-extrabold">
                          Cần thu: {formatVND(item.remainingDue)}
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 bg-slate-100 text-slate-500 rounded-full text-xs">
                          Chưa có buổi học
                        </span>
                      )}
                    </div>

                    {/* Diễn giải phép tính */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-slate-600">
                      {item.isPackageMode ? (
                        <>
                          <span>
                            Gói {item.packageSize} buổi:{' '}
                            <strong className="text-slate-900">
                              {formatVND(item.packageFee)}
                            </strong>
                          </span>
                          <span>
                            Đã mua:{' '}
                            <strong className="text-indigo-700">
                              {formatSessionCount(item.packagePurchasedSessions)} buổi
                            </strong>
                          </span>
                          <span>
                            Đã học:{' '}
                            <strong className="text-slate-900">
                              {formatSessionCount(item.packageUsedSessionsTotal)} buổi
                            </strong>{' '}
                            (tháng này {formatSessionCount(item.totalSessions)}b)
                          </span>
                        </>
                      ) : (
                        <span>
                          Đi học:{' '}
                          <strong className="text-slate-900">
                            {formatSessionCount(item.totalSessions)} buổi
                          </strong>{' '}
                          ({formatVND(item.sessionTuition)})
                        </span>
                      )}

                      {item.carryOverDebt > 0 && (
                        <span className="text-amber-800 font-semibold">
                          + Nợ cũ: <strong>{formatVND(item.carryOverDebt)}</strong>
                        </span>
                      )}

                      {item.carryOverDebt < 0 && (
                        <span className="text-emerald-700 font-semibold">
                          - Dư cũ:{' '}
                          <strong>{formatVND(Math.abs(item.carryOverDebt))}</strong>
                        </span>
                      )}

                      {item.adjustmentAmount !== 0 && (
                        <span
                          className={
                            item.adjustmentAmount > 0
                              ? 'text-indigo-700 font-semibold'
                              : 'text-emerald-700 font-semibold'
                          }
                        >
                          {item.adjustmentAmount > 0 ? '+' : '-'}{' '}
                          {item.adjustmentNote || 'Điều chỉnh'}:{' '}
                          <strong>{formatVND(Math.abs(item.adjustmentAmount))}</strong>
                        </span>
                      )}

                      {item.totalPaid > 0 && (
                        <span className="text-emerald-700 font-semibold">
                          Đã đóng tháng này: <strong>{formatVND(item.totalPaid)}</strong>
                        </span>
                      )}
                    </div>

                    {/* Lịch sử khoản đã thu trong tháng */}
                    {item.payments.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {item.payments.map((p) => (
                          <span
                            key={p.id}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800"
                          >
                            Đã thu {formatDayMonth(p.date)}:{' '}
                            <strong>{formatVND(p.amount)}</strong>
                            {p.packageSessions ? ` (+${p.packageSessions}b)` : ''}
                            <button
                              onClick={() => {
                                if (window.confirm('Xoá khoản đã thu này?')) {
                                  deletePayment(p.id);
                                }
                              }}
                              className="text-emerald-600 hover:text-rose-600 ml-0.5"
                              title="Xoá khoản thu này"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Các nút thao tác */}
                  <div className="flex flex-wrap items-center gap-2 self-end lg:self-center shrink-0">
                    <button
                      type="button"
                      onClick={() => setAdjustStudentId(item.student.id)}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      ± Sách / Giảm phí
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveStudentId(item.student.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold shadow-sm transition"
                    >
                      <Receipt className="w-4 h-4" />
                      Phiếu QR Zalo
                    </button>

                    {item.isPackageMode ? (
                      <>
                        {item.remainingDue > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              quickSettleStudentMonth(item, 'transfer');
                              showNotice(
                                item.packagesToRenew > 0
                                  ? `✅ Đã thu gói mới (+${
                                      item.packagesToRenew * item.packageSize
                                    } buổi) của ${item.student.fullName}!`
                                  : `✅ Đã thu đủ ${formatVND(
                                      item.remainingDue
                                    )} của ${item.student.fullName}!`
                              );
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-sm transition"
                          >
                            <Check className="w-4 h-4" />
                            {item.packagesToRenew > 0
                              ? `Thu gói (+${item.packagesToRenew * item.packageSize}b)`
                              : 'Đã thu đủ'}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => openPackageRenewModal(item)}
                          className={`inline-flex items-center gap-1 px-3 py-2.5 rounded-xl text-xs font-bold border transition ${
                            item.packageLowWarning
                              ? 'bg-amber-500 hover:bg-amber-600 text-white border-amber-500 shadow-sm'
                              : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          <PackagePlus className="w-3.5 h-3.5" />
                          Nạp gói buổi
                        </button>
                      </>
                    ) : (
                      item.remainingDue > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              quickSettleStudentMonth(item, 'transfer');
                              showNotice(
                                `✅ Đã thu đủ ${formatVND(item.remainingDue)} của ${
                                  item.student.fullName
                                }!`
                              );
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-sm transition"
                          >
                            <Check className="w-4 h-4" />
                            Đã thu đủ
                          </button>

                          <button
                            type="button"
                            onClick={() => openPartialPaymentModal(item)}
                            className="px-2.5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 text-xs font-semibold transition"
                          >
                            Đóng 1 phần
                          </button>
                        </>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Nạp / Gia hạn Gói số buổi */}
      {pkgModalSummary && (
        <div
          onClick={() => setPkgModalSummary(null)}
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  Nạp / Gia hạn Gói buổi — {pkgModalSummary.student.fullName}
                </h3>
                <p className="text-xs text-slate-500">
                  Hiện đang còn:{' '}
                  <strong>
                    {formatSessionCount(pkgModalSummary.packageRemainingSessions)} buổi
                  </strong>
                </p>
              </div>
              <button
                onClick={() => setPkgModalSummary(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmPackageRenew} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-800 mb-1.5">
                  Số buổi cộng thêm vào quỹ buổi *
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {PRESET_PACKAGE_SESSIONS.map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => {
                        setPkgSessionsInput(String(cnt));
                        const fee = Math.round(
                          (cnt / pkgModalSummary.packageSize) *
                            pkgModalSummary.packageFee
                        );
                        setPkgAmountInput(String(fee));
                        setPkgNote(`Đóng gói khóa học ${cnt} buổi`);
                      }}
                      className={`px-3 py-1 rounded-lg text-xs font-extrabold border ${
                        Number(pkgSessionsInput) === cnt
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      +{cnt} buổi
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min={1}
                  step={1}
                  required
                  value={pkgSessionsInput}
                  onChange={(e) => {
                    setPkgSessionsInput(e.target.value);
                    const cnt = Math.max(1, Number(e.target.value) || 1);
                    const fee = Math.round(
                      (cnt / pkgModalSummary.packageSize) *
                        pkgModalSummary.packageFee
                    );
                    setPkgAmountInput(String(fee));
                  }}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-xl text-base font-extrabold text-indigo-800"
                />
                <div className="text-xs font-semibold text-indigo-700 mt-1">
                  Sau khi nạp, quỹ buổi của em sẽ là:{' '}
                  <strong>
                    {formatSessionCount(
                      pkgModalSummary.packageRemainingSessions +
                        (Number(pkgSessionsInput) || 0)
                    )}{' '}
                    buổi
                  </strong>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-800 mb-1">
                  Số tiền phụ huynh đóng lần này (VNĐ) *
                </label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  required
                  value={pkgAmountInput}
                  onChange={(e) => setPkgAmountInput(e.target.value)}
                  className="w-full px-4 py-3 border border-slate-300 rounded-xl text-lg font-extrabold text-emerald-700"
                />
                <div className="text-xs font-bold text-emerald-700 mt-1">
                  Xác nhận thu: {formatVND(Number(pkgAmountInput) || 0)}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPkgMethod('transfer')}
                  className={`p-3 rounded-xl border-2 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 ${
                    pkgMethod === 'transfer'
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  <CreditCard className="w-4 h-4" />
                  Chuyển khoản
                </button>
                <button
                  type="button"
                  onClick={() => setPkgMethod('cash')}
                  className={`p-3 rounded-xl border-2 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 ${
                    pkgMethod === 'cash'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  💵 Tiền mặt
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Ghi chú
                </label>
                <input
                  type="text"
                  value={pkgNote}
                  onChange={(e) => setPkgNote(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPkgModalSummary(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-sm font-semibold"
                >
                  Huỷ
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm"
                >
                  Lưu & Cộng Buổi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Đóng 1 Phần (Học sinh theo tháng) */}
      {partialModalSummary && (
        <div
          onClick={() => setPartialModalSummary(null)}
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900">
                Thu học phí — {partialModalSummary.student.fullName}
              </h3>
              <button
                onClick={() => setPartialModalSummary(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmPartialPayment} className="space-y-4">
              <div className="bg-slate-50 rounded-xl p-3.5 text-sm space-y-1 border border-slate-200">
                <div className="flex justify-between">
                  <span className="text-slate-600">Tổng cần đóng kỳ này:</span>
                  <strong>{formatVND(partialModalSummary.totalBilled)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Đã đóng trước:</span>
                  <strong className="text-emerald-700">
                    {formatVND(partialModalSummary.totalPaid)}
                  </strong>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-slate-200">
                  <span className="font-bold text-slate-800">Còn lại:</span>
                  <strong className="text-rose-600">
                    {formatVND(partialModalSummary.remainingDue)}
                  </strong>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">
                  Số tiền phụ huynh thực đóng lần này (VNĐ)
                </label>
                <input
                  type="number"
                  required
                  min={1000}
                  step={1000}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full px-4 py-3 border border-slate-300 rounded-xl text-lg font-extrabold text-emerald-700 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
                {Number(payAmount) > 0 && (
                  <div className="text-xs font-bold text-emerald-700 mt-1">
                    Xác nhận số tiền: {formatVND(Number(payAmount))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPayMethod('transfer')}
                  className={`p-3 rounded-xl border-2 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 ${
                    payMethod === 'transfer'
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  <CreditCard className="w-4 h-4" />
                  Chuyển khoản
                </button>
                <button
                  type="button"
                  onClick={() => setPayMethod('cash')}
                  className={`p-3 rounded-xl border-2 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 ${
                    payMethod === 'cash'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  💵 Tiền mặt
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Ghi chú (không bắt buộc)
                </label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPartialModalSummary(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-sm font-semibold"
                >
                  Huỷ
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm"
                >
                  Lưu Khoản Thu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Phiếu QR Zalo */}
      {activeInvoice && (
        <InvoiceModal
          invoice={activeInvoice}
          profile={db.profile}
          onClose={() => setActiveStudentId(null)}
          onOpenBankSettings={onOpenBankSettings}
          onQuickMarkPaid={() => {
            if (
              activeInvoice.isPackageMode &&
              activeInvoice.remainingDue === 0
            ) {
              purchaseCoursePackage({
                studentId: activeInvoice.student.id,
                classId: activeInvoice.classGroup.id,
                month: selectedMonth,
                sessions: activeInvoice.packageSize,
                amount: activeInvoice.packageFee,
                packageBaseAmount: activeInvoice.packageFee,
                method: 'transfer',
                note: `Gia hạn gói khóa học (+${activeInvoice.packageSize} buổi)`,
              });
              showNotice(
                `✅ Đã gia hạn +${activeInvoice.packageSize} buổi cho ${activeInvoice.student.fullName}!`
              );
            } else {
              quickSettleStudentMonth(activeInvoice, 'transfer');
              showNotice(
                `✅ Đã thu đủ của ${activeInvoice.student.fullName}!`
              );
            }
          }}
        />
      )}

      {/* Modal Cộng Tiền Sách / Giảm Học Phí */}
      {activeAdjust && (
        <AdjustmentModal
          summary={activeAdjust}
          onClose={() => setAdjustStudentId(null)}
          onSave={(amount, note) => {
            upsertMonthlyAdjustment({
              studentId: activeAdjust.student.id,
              month: selectedMonth,
              amount,
              note,
            });
            showNotice('✅ Đã lưu khoản cộng/giảm học phí!');
          }}
        />
      )}
    </div>
  );
};

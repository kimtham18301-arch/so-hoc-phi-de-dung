import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coins,
  Eye,
  PackagePlus,
  PlusCircle,
  QrCode,
  Sparkles,
  Table2,
  Undo2,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AttendanceStatus, StudentMonthlyBillingSummary } from '../types';
import {
  computeMonthlyStudentSummaries,
  formatCompactVND,
  formatDayMonth,
  formatMonthLabel,
  formatSessionCount,
  formatShortDate,
  formatVND,
  getClassSessionDatesForSheet,
  getEffectiveStudentFees,
  getTodayISO,
  getWeekdayFromISO,
  shiftMonthISO,
  WEEKDAY_FULL_LABELS,
  WEEKDAY_LABELS,
} from '../utils/format';
import { AdjustmentModal } from './AdjustmentModal';
import { InvoiceModal } from './InvoiceModal';

export const AttendanceTab: React.FC<{
  initialClassId?: string;
  onGoToClasses?: () => void;
  onOpenBankSettings?: () => void;
}> = ({ initialClassId, onGoToClasses, onOpenBankSettings }) => {
  const {
    db,
    canUndo,
    undoLastAction,
    markAttendance,
    clearAttendance,
    cycleAttendanceStatus,
    batchSetDateForClass,
    autoFillMonthSchedule,
    toggleInlineDailyPayment,
    upsertMonthlyAdjustment,
    quickSettleStudentMonth,
    purchaseCoursePackage,
    resetToSampleData,
  } = useApp();

  const todayISO = getTodayISO();
  const [selectedClassId, setSelectedClassId] = useState<string>(
    initialClassId || db.classes[0]?.id || ''
  );

  const [mode, setMode] = useState<'today' | 'sheet'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 1024 ? 'today' : 'sheet'
  );

  const [selectedDate, setSelectedDate] = useState<string>(todayISO);
  const [selectedMonth, setSelectedMonth] = useState<string>(todayISO.slice(0, 7));

  const [invoiceStudentId, setInvoiceStudentId] = useState<string | null>(null);
  const [adjustStudentId, setAdjustStudentId] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  useEffect(() => {
    if (initialClassId && db.classes.some((c) => c.id === initialClassId)) {
      setSelectedClassId(initialClassId);
    } else if (!db.classes.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(db.classes[0]?.id || '');
    }
  }, [initialClassId, db.classes, selectedClassId]);

  const showFeedback = (msg: string) => {
    setFeedbackBanner(msg);
    window.setTimeout(() => setFeedbackBanner(null), 3200);
  };

  const activeClass = useMemo(
    () => db.classes.find((c) => c.id === selectedClassId) || db.classes[0] || null,
    [db.classes, selectedClassId]
  );

  const studentsInClass = useMemo(
    () =>
      activeClass
        ? db.students.filter((s) => s.active && s.classId === activeClass.id)
        : [],
    [db.students, activeClass]
  );

  const attendanceMap = useMemo(() => {
    const map = new Map<string, (typeof db.attendance)[number]>();
    for (const a of db.attendance) {
      if (!activeClass || a.classId === activeClass.id) {
        map.set(`${a.studentId}_${a.date}`, a);
      }
    }
    return map;
  }, [db.attendance, activeClass]);

  const sheetDates = useMemo(() => {
    if (!activeClass) return [];
    const classAtt = db.attendance.filter((a) => a.classId === activeClass.id);
    return getClassSessionDatesForSheet(selectedMonth, activeClass, classAtt);
  }, [activeClass, db.attendance, selectedMonth]);

  const summaries = useMemo(
    () =>
      activeClass
        ? computeMonthlyStudentSummaries(db, selectedMonth, activeClass.id)
        : [],
    [db, selectedMonth, activeClass]
  );

  const summaryByStudentId = useMemo(
    () =>
      new Map<string, StudentMonthlyBillingSummary>(
        summaries.map((s) => [s.student.id, s])
      ),
    [summaries]
  );

  const activeInvoice = invoiceStudentId
    ? summaryByStudentId.get(invoiceStudentId) || null
    : null;
  const activeAdjustSummary = adjustStudentId
    ? summaryByStudentId.get(adjustStudentId) || null
    : null;

  const classTotals = useMemo(() => {
    let billed = 0;
    let paid = 0;
    let due = 0;
    let lowPkgCount = 0;
    for (const s of summaries) {
      billed += s.totalBilled;
      paid += s.totalPaid;
      due += s.remainingDue;
      if (s.packageLowWarning || s.packageExhausted) lowPkgCount++;
    }
    return { billed, paid, due, lowPkgCount };
  }, [summaries]);

  const quickSessionDates = useMemo(() => {
    if (!activeClass) return [todayISO];
    const currentMonthDates = getClassSessionDatesForSheet(
      todayISO.slice(0, 7),
      activeClass,
      db.attendance.filter((a) => a.classId === activeClass.id)
    );
    const merged = Array.from(
      new Set([...currentMonthDates, todayISO, selectedDate])
    ).sort();
    const todayIdx = merged.findIndex((d) => d >= todayISO);
    const start = Math.max(
      0,
      (todayIdx === -1 ? merged.length - 1 : todayIdx) - 3
    );
    return merged.slice(start, start + 6);
  }, [activeClass, db.attendance, todayISO, selectedDate]);

  // Khi tài khoản mới đăng ký chưa có lớp học nào -> Sổ sạch sẽ mang tên chính giáo viên đó!
  if (!activeClass) {
    return (
      <div className="bg-white rounded-2xl border-2 border-dashed border-slate-300 p-8 sm:p-12 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
          <CalendarCheck className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-extrabold text-slate-900">
          Chào mừng {db.profile.teacherName}! Sổ học phí của bạn đã sẵn sàng
        </h2>
        <p className="text-sm sm:text-base text-slate-600 max-w-lg mx-auto">
          Sổ của bạn đang trống sạch sẽ. Hãy tạo Lớp học đầu tiên (hỗ trợ cả thu cuối tháng và thu trước theo gói số buổi), hoặc bấm xem thử bộ dữ liệu mẫu.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          {onGoToClasses && (
            <button
              onClick={onGoToClasses}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-base font-bold shadow-sm transition"
            >
              <PlusCircle className="w-5 h-5" />
              Tạo Lớp Học Đầu Tiên
            </button>
          )}
          <button
            onClick={() => resetToSampleData()}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold transition"
          >
            <Eye className="w-4 h-4 text-indigo-600" />
            Xem thử dữ liệu mẫu
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {feedbackBanner && (
        <div className="fixed bottom-20 xl:bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white text-sm font-bold px-5 py-3 rounded-full shadow-xl">
          {feedbackBanner}
        </div>
      )}

      {/* BƯỚC 1: CHỌN LỚP + NÚT CHUYỂN CHẾ ĐỘ */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1.5">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Đang mở lớp học:
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {db.classes.map((cls) => {
                const active = cls.id === activeClass.id;
                return (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => setSelectedClassId(cls.id)}
                    className={`px-4 py-2.5 rounded-xl text-sm sm:text-base font-bold border-2 transition ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {cls.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start lg:self-end">
            {canUndo && (
              <button
                type="button"
                onClick={() => {
                  undoLastAction();
                  showFeedback('↩️ Đã hoàn tác thao tác vừa bấm!');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs sm:text-sm font-bold transition"
              >
                <Undo2 className="w-4 h-4" />
                Bấm nhầm? Quay lại
              </button>
            )}

            <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setMode('today')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold transition ${
                  mode === 'today'
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <CalendarCheck className="w-4 h-4" />
                Điểm danh Buổi học
              </button>
              <button
                type="button"
                onClick={() => setMode('sheet')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold transition ${
                  mode === 'sheet'
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Table2 className="w-4 h-4" />
                Bảng Tháng & Học Phí
              </button>
            </div>
          </div>
        </div>

        {/* Tóm tắt nhanh của Lớp */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3 border-t border-slate-100 text-center sm:text-left">
          <div className="bg-slate-50 rounded-xl px-3 py-2.5 border border-slate-200/70">
            <div className="text-[11px] sm:text-xs font-semibold text-slate-500">
              Tổng phí ({formatMonthLabel(selectedMonth)})
            </div>
            <div className="text-sm sm:text-lg font-extrabold text-slate-900">
              {formatVND(classTotals.billed)}
            </div>
          </div>
          <div className="bg-emerald-50/70 rounded-xl px-3 py-2.5 border border-emerald-200/70">
            <div className="text-[11px] sm:text-xs font-semibold text-emerald-700">
              Đã thu được
            </div>
            <div className="text-sm sm:text-lg font-extrabold text-emerald-700">
              {formatVND(classTotals.paid)}
            </div>
          </div>
          <div className="bg-rose-50/70 rounded-xl px-3 py-2.5 border border-rose-200/70">
            <div className="text-[11px] sm:text-xs font-semibold text-rose-700">
              Còn chưa đóng
            </div>
            <div className="text-sm sm:text-lg font-extrabold text-rose-600">
              {formatVND(classTotals.due)}
            </div>
          </div>
          <div className="bg-amber-50/70 rounded-xl px-3 py-2.5 border border-amber-200/70">
            <div className="text-[11px] sm:text-xs font-semibold text-amber-800">
              Sắp hết / Hết gói buổi
            </div>
            <div className="text-sm sm:text-lg font-extrabold text-amber-700">
              {classTotals.lowPkgCount} em
            </div>
          </div>
        </div>
      </div>

      {studentsInClass.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center space-y-3">
          <p className="text-base font-bold text-slate-700">
            Lớp "{activeClass.name}" chưa có học sinh nào.
          </p>
          {onGoToClasses && (
            <button
              onClick={onGoToClasses}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold"
            >
              <UserPlus className="w-4 h-4" />
              Thêm danh sách học sinh vào lớp này
            </button>
          )}
        </div>
      ) : mode === 'today' ? (
        /* =====================================================================
           CHẾ ĐỘ 1: ĐIỂM DANH 1 CHẠM THEO BUỔI
           ===================================================================== */
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 sm:p-5 bg-slate-50/80 border-b border-slate-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                  Điểm danh ngày:{' '}
                  <span className="text-indigo-700">
                    {WEEKDAY_FULL_LABELS[getWeekdayFromISO(selectedDate)]},{' '}
                    {formatShortDate(selectedDate)}
                  </span>
                  {selectedDate === todayISO && (
                    <span className="ml-2 px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-xs font-bold">
                      Hôm nay
                    </span>
                  )}
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Mẹo nhanh: Bấm nút xanh <strong>"Cả lớp đi học đủ"</strong>, sau đó em nào nghỉ mới bấm <strong>"Nghỉ"</strong>.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-500">Đổi ngày:</span>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => {
                    if (e.target.value) {
                      setSelectedDate(e.target.value);
                      setSelectedMonth(e.target.value.slice(0, 7));
                    }
                  }}
                  className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm font-bold text-slate-800"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {quickSessionDates.map((d) => {
                const isSel = d === selectedDate;
                const isToday = d === todayISO;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setSelectedDate(d);
                      setSelectedMonth(d.slice(0, 7));
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                      isSel
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {WEEKDAY_LABELS[getWeekdayFromISO(d)]} {formatDayMonth(d)}
                    {isToday ? ' (Hôm nay)' : ''}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  batchSetDateForClass({
                    classId: activeClass.id,
                    date: selectedDate,
                    status: 'full',
                  });
                  showFeedback(
                    `✅ Đã chấm cả lớp (${studentsInClass.length} học sinh) đi học ngày ${formatDayMonth(selectedDate)}!`
                  );
                }}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm sm:text-base font-extrabold shadow-sm transition"
              >
                <CheckCircle2 className="w-5 h-5" />
                Cả lớp đi học đủ ({studentsInClass.length} em)
              </button>

              <button
                type="button"
                onClick={() => {
                  batchSetDateForClass({
                    classId: activeClass.id,
                    date: selectedDate,
                    status: 'clear',
                  });
                  showFeedback(`Đã xoá điểm danh ngày ${formatDayMonth(selectedDate)}`);
                }}
                className="px-3.5 py-3 rounded-xl bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-700 border border-slate-200 text-xs sm:text-sm font-semibold transition"
              >
                Xoá ngày này
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {studentsInClass.map((stu, idx) => {
              const rec = attendanceMap.get(`${stu.id}_${selectedDate}`);
              const { fullFee, halfFee } = getEffectiveStudentFees(stu, activeClass);
              const sum = summaryByStudentId.get(stu.id);

              const setStatus = (st: AttendanceStatus) => {
                if (rec?.status === st) {
                  clearAttendance(stu.id, selectedDate);
                } else {
                  markAttendance({
                    classId: activeClass.id,
                    studentId: stu.id,
                    date: selectedDate,
                    status: st,
                  });
                }
              };

              return (
                <div
                  key={stu.id}
                  className="p-4 sm:px-5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-50/60"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-indigo-50 text-indigo-700 font-extrabold text-sm flex items-center justify-center shrink-0 border border-indigo-200">
                      {idx + 1}
                    </div>
                    <div>
                      <div className="font-extrabold text-slate-900 text-base flex flex-wrap items-center gap-2">
                        <span>{stu.fullName}</span>
                        {sum?.packageLowWarning && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-extrabold inline-flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            Sắp hết gói (Còn {formatSessionCount(sum.packageRemainingSessions)}b)
                          </span>
                        )}
                        {sum?.packageExhausted && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[11px] font-extrabold">
                            {sum.packageRemainingSessions < 0
                              ? `Quá gói ${formatSessionCount(Math.abs(sum.packageRemainingSessions))}b`
                              : 'Đã hết gói (0b)'}
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2 mt-0.5">
                        {sum?.isPackageMode ? (
                          <>
                            <span>
                              Gói {sum.packageSize}b • Còn lại:{' '}
                              <strong
                                className={
                                  sum.packageExhausted
                                    ? 'text-rose-600'
                                    : sum.packageLowWarning
                                    ? 'text-amber-700'
                                    : 'text-emerald-700'
                                }
                              >
                                {formatSessionCount(sum.packageRemainingSessions)} buổi
                              </strong>
                            </span>
                            {sum.remainingDue > 0 && (
                              <>
                                <span>•</span>
                                <span className="text-rose-600 font-bold">
                                  Cần đóng gói mới: {formatVND(sum.remainingDue)}
                                </span>
                              </>
                            )}
                          </>
                        ) : (
                          <>
                            <span>
                              Tháng này:{' '}
                              <strong className="text-slate-700">
                                {formatSessionCount(sum?.totalSessions || 0)} buổi
                              </strong>
                            </span>
                            <span>•</span>
                            <span>
                              Cần thu:{' '}
                              <strong
                                className={
                                  (sum?.remainingDue || 0) > 0
                                    ? 'text-rose-600'
                                    : 'text-emerald-700'
                                }
                              >
                                {formatVND(sum?.remainingDue || 0)}
                              </strong>
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 3 Nút Điểm Danh To Rõ */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setStatus('full')}
                      className={`flex-1 sm:flex-none min-w-[104px] py-2.5 px-3.5 rounded-xl text-sm font-bold border-2 transition ${
                        rec?.status === 'full'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-400'
                      }`}
                    >
                      ✓ Đi học
                      <div className="text-[11px] font-medium opacity-85">
                        {stu.billingMode === 'package'
                          ? '-1 buổi'
                          : stu.billingMode === 'fixed_monthly'
                          ? 'Trọn tháng'
                          : formatCompactVND(fullFee)}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setStatus('half')}
                      className={`flex-1 sm:flex-none min-w-[96px] py-2.5 px-3 rounded-xl text-sm font-bold border-2 transition ${
                        rec?.status === 'half'
                          ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-amber-400'
                      }`}
                    >
                      ½ Nửa buổi
                      <div className="text-[11px] font-medium opacity-85">
                        {stu.billingMode === 'package'
                          ? '-0,5 buổi'
                          : stu.billingMode === 'fixed_monthly'
                          ? 'Trọn tháng'
                          : formatCompactVND(halfFee)}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setStatus('excused')}
                      className={`flex-1 sm:flex-none min-w-[90px] py-2.5 px-3 rounded-xl text-sm font-bold border-2 transition ${
                        rec?.status === 'excused'
                          ? 'bg-slate-700 text-white border-slate-700 shadow-sm'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      Nghỉ
                      <div className="text-[11px] font-medium opacity-85">
                        {stu.billingMode === 'package' ? '0 buổi' : '0đ'}
                      </div>
                    </button>

                    {rec && rec.sessionFee > 0 && (
                      <button
                        type="button"
                        onClick={() => toggleInlineDailyPayment(stu.id, selectedDate)}
                        className={`py-2.5 px-3 rounded-xl text-xs font-bold border-2 inline-flex items-center gap-1 transition ${
                          rec.paidInline
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-400'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-emerald-50'
                        }`}
                        title="Dành cho phụ huynh trả tiền mặt lẻ ngay cuối buổi"
                      >
                        <Coins className="w-3.5 h-3.5" />
                        {rec.paidInline ? 'Đã thu lẻ ✓' : 'Thu lẻ'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* =====================================================================
           CHẾ ĐỘ 2: BẢNG ĐIỂM DANH & TÍNH HỌC PHÍ CẢ THÁNG
           ===================================================================== */
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 sm:px-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-50/70">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedMonth((m) => shiftMonthISO(m, -1))}
                className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700"
                title="Tháng trước"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
                className="px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm sm:text-base font-extrabold text-indigo-700"
              />
              <button
                type="button"
                onClick={() => setSelectedMonth((m) => shiftMonthISO(m, 1))}
                className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700"
                title="Tháng sau"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      `Điền sẵn "Đi học đủ" cho tất cả các buổi lịch chuẩn trong ${formatMonthLabel(
                        selectedMonth
                      )} của lớp "${activeClass.name}"? (Sau đó em nào nghỉ bạn chỉ cần bấm sửa ô đó)`
                    )
                  ) {
                    autoFillMonthSchedule({
                      classId: activeClass.id,
                      month: selectedMonth,
                      mode: 'all_full',
                    });
                    showFeedback(
                      '✅ Đã điền đủ lịch cả tháng! Ai nghỉ bạn chỉ cần bấm vào ô đó.'
                    );
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs sm:text-sm font-bold transition"
              >
                <Sparkles className="w-4 h-4 text-emerald-600" />
                Điền nhanh cả tháng đi đủ
              </button>
            </div>
          </div>

          <div className="px-4 sm:px-5 py-2.5 bg-indigo-50/60 border-b border-indigo-100 text-xs sm:text-sm text-slate-700 flex flex-wrap items-center justify-between gap-2">
            <div>
              💡 <strong>Cách dùng:</strong> Bấm thẳng vào ô để đổi:{' '}
              <span className="inline-block px-2 py-0.5 rounded bg-emerald-600 text-white font-bold text-xs mx-0.5">
                ✓ Đi học
              </span>{' '}
              →{' '}
              <span className="inline-block px-2 py-0.5 rounded bg-amber-500 text-white font-bold text-xs mx-0.5">
                ½ Nửa buổi
              </span>{' '}
              →{' '}
              <span className="inline-block px-2 py-0.5 rounded bg-slate-200 text-slate-700 font-bold text-xs mx-0.5">
                Nghỉ
              </span>
            </div>
            <span className="text-xs text-indigo-700 font-semibold">
              Bấm vào Ngày trên đầu cột để chấm cả lớp đi học ngày đó
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
                  <th className="py-3 px-3 text-left font-extrabold sticky left-0 bg-slate-50 z-10 min-w-[185px] border-r border-slate-200">
                    Học sinh ({studentsInClass.length})
                  </th>

                  {sheetDates.map((d) => {
                    const isToday = d === todayISO;
                    const wd = WEEKDAY_LABELS[getWeekdayFromISO(d)];
                    return (
                      <th
                        key={d}
                        onClick={() => {
                          batchSetDateForClass({
                            classId: activeClass.id,
                            date: d,
                            status: 'full',
                          });
                          showFeedback(
                            `✅ Đã chấm cả lớp đi học ngày ${formatDayMonth(d)}`
                          );
                        }}
                        title={`Bấm để chấm cả lớp đi học ngày ${formatShortDate(d)}`}
                        className={`py-2 px-1.5 text-center cursor-pointer transition min-w-[52px] border-r border-slate-100 hover:bg-indigo-50 ${
                          isToday ? 'bg-indigo-100/80 text-indigo-900' : ''
                        }`}
                      >
                        <div className="text-[11px] font-bold text-slate-500">{wd}</div>
                        <div className="text-xs font-extrabold">{d.slice(8, 10)}</div>
                      </th>
                    );
                  })}

                  <th className="py-3 px-2.5 text-center font-extrabold min-w-[92px] bg-slate-50 border-l border-slate-200">
                    Số buổi / Gói
                  </th>
                  <th className="py-3 px-2.5 text-right font-extrabold min-w-[120px] bg-slate-50">
                    Sách / Nợ cũ
                  </th>
                  <th className="py-3 px-3 text-right font-extrabold min-w-[125px] bg-slate-50">
                    Cần thu
                  </th>
                  <th className="py-3 px-3 text-right font-extrabold min-w-[215px] bg-slate-50">
                    Gửi Zalo & Thu tiền
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200">
                {studentsInClass.map((stu, idx) => {
                  const sum = summaryByStudentId.get(stu.id);
                  const { fullFee, packageSize, packageFee } = getEffectiveStudentFees(
                    stu,
                    activeClass
                  );
                  const isPaidDone =
                    sum &&
                    !sum.isPackageMode &&
                    sum.totalBilled > 0 &&
                    sum.remainingDue === 0;

                  return (
                    <tr key={stu.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-3 sticky left-0 bg-white z-10 border-r border-slate-200">
                        <div className="font-bold text-slate-900 text-sm leading-snug">
                          {idx + 1}. {stu.fullName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {stu.billingMode === 'package'
                            ? `📦 Gói ${packageSize}b (${formatCompactVND(packageFee)})`
                            : stu.billingMode === 'fixed_monthly'
                            ? 'Trọn gói tháng'
                            : `${formatCompactVND(fullFee)}/buổi`}
                          {stu.billingMode === 'daily' ? ' • Thu lẻ' : ''}
                        </div>
                      </td>

                      {sheetDates.map((d) => {
                        const rec = attendanceMap.get(`${stu.id}_${d}`);
                        const isToday = d === todayISO;
                        return (
                          <td
                            key={d}
                            onClick={() =>
                              cycleAttendanceStatus(activeClass.id, stu.id, d)
                            }
                            className={`p-1 text-center border-r border-slate-100 cursor-pointer select-none ${
                              isToday ? 'bg-indigo-50/40' : ''
                            }`}
                            title={`${stu.fullName} - Ngày ${formatShortDate(
                              d
                            )}: Bấm để đổi trạng thái`}
                          >
                            {!rec ? (
                              <div className="w-9 h-9 mx-auto rounded-lg border border-dashed border-slate-200 hover:border-indigo-400 flex items-center justify-center text-slate-300 text-xs">
                                ·
                              </div>
                            ) : rec.status === 'full' ? (
                              <div className="w-9 h-9 mx-auto rounded-lg bg-emerald-600 text-white font-extrabold text-sm flex items-center justify-center shadow-sm">
                                ✓
                              </div>
                            ) : rec.status === 'half' ? (
                              <div className="w-9 h-9 mx-auto rounded-lg bg-amber-500 text-white font-extrabold text-xs flex items-center justify-center shadow-sm">
                                ½
                              </div>
                            ) : (
                              <div className="w-9 h-9 mx-auto rounded-lg bg-slate-200 text-slate-700 font-bold text-[11px] flex items-center justify-center">
                                Nghỉ
                              </div>
                            )}
                          </td>
                        );
                      })}

                      {/* Cột Số buổi + Quỹ gói */}
                      <td className="py-3 px-2 text-center border-l border-slate-200">
                        <div className="font-extrabold text-slate-900">
                          {formatSessionCount(sum?.totalSessions || 0)}b
                        </div>
                        {sum?.isPackageMode ? (
                          <div
                            className={`mt-0.5 inline-block px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                              sum.packageExhausted
                                ? 'bg-rose-100 text-rose-700'
                                : sum.packageLowWarning
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {sum.packageRemainingSessions < 0
                              ? `Âm ${formatSessionCount(
                                  Math.abs(sum.packageRemainingSessions)
                                )}b`
                              : `Còn ${formatSessionCount(
                                  sum.packageRemainingSessions
                                )}b`}
                          </div>
                        ) : (
                          (sum?.excusedCount || 0) + (sum?.unexcusedCount || 0) > 0 && (
                            <div className="text-[11px] text-slate-400">
                              Nghỉ {(sum?.excusedCount || 0) + (sum?.unexcusedCount || 0)}
                            </div>
                          )
                        )}
                      </td>

                      {/* Cột Nợ cũ + Cộng sách / Giảm phí */}
                      <td className="py-3 px-2.5 text-right">
                        <div className="space-y-1">
                          {sum && sum.carryOverDebt > 0 && (
                            <div className="text-[11px] font-bold text-amber-700">
                              Nợ cũ: +{formatCompactVND(sum.carryOverDebt)}
                            </div>
                          )}
                          {sum && sum.carryOverDebt < 0 && (
                            <div className="text-[11px] font-bold text-emerald-700">
                              Dư cũ: -{formatCompactVND(Math.abs(sum.carryOverDebt))}
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => setAdjustStudentId(stu.id)}
                            className={`px-2 py-1 rounded-lg text-xs font-bold border transition ${
                              sum && sum.adjustmentAmount !== 0
                                ? sum.adjustmentAmount > 0
                                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {sum && sum.adjustmentAmount !== 0
                              ? `${sum.adjustmentAmount > 0 ? '+' : ''}${formatCompactVND(
                                  sum.adjustmentAmount
                                )}`
                              : '± Sách/Giảm'}
                          </button>
                        </div>
                      </td>

                      {/* Cột Số tiền Cần thu */}
                      <td className="py-3 px-3 text-right">
                        {sum && sum.remainingDue > 0 ? (
                          <div>
                            <div className="font-extrabold text-rose-600 text-sm sm:text-base">
                              {formatVND(sum.remainingDue)}
                            </div>
                            {sum.isPackageMode && sum.packagesToRenew > 0 && (
                              <div className="text-[10px] font-bold text-rose-600">
                                Gói mới +{sum.packagesToRenew * sum.packageSize}b
                              </div>
                            )}
                          </div>
                        ) : sum?.isPackageMode ? (
                          sum.packageLowWarning ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-amber-100 text-amber-900 text-[11px] font-extrabold">
                              ⚠️ Sắp hết gói
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                              Trong gói ({formatSessionCount(sum.packageRemainingSessions)}b)
                            </span>
                          )
                        ) : isPaidDone ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                            <Check className="w-3.5 h-3.5" />
                            Đã đóng đủ
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">0đ</span>
                        )}
                      </td>

                      {/* Cột Nút Bấm Nhanh: Phiếu QR & 1 Chạm Đã Thu / Gia hạn gói */}
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setInvoiceStudentId(stu.id)}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            Phiếu QR
                          </button>

                          {sum && sum.remainingDue > 0 ? (
                            <button
                              type="button"
                              onClick={() => {
                                quickSettleStudentMonth(sum, 'transfer');
                                showFeedback(
                                  sum.isPackageMode && sum.packagesToRenew > 0
                                    ? `✅ Đã thu gói mới (+${
                                        sum.packagesToRenew * sum.packageSize
                                      } buổi) của ${stu.fullName}!`
                                    : `✅ Đã ghi nhận thu đủ ${formatVND(
                                        sum.remainingDue
                                      )} của ${stu.fullName}!`
                                );
                              }}
                              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition"
                              title="Bấm 1 chạm khi phụ huynh đã chuyển khoản đủ"
                            >
                              <Check className="w-3.5 h-3.5" />
                              {sum.isPackageMode ? `+${sum.packageSize}b` : 'Đã thu'}
                            </button>
                          ) : sum?.isPackageMode && sum.packageLowWarning ? (
                            <button
                              type="button"
                              onClick={() => {
                                purchaseCoursePackage({
                                  studentId: stu.id,
                                  classId: activeClass.id,
                                  month: selectedMonth,
                                  sessions: sum.packageSize,
                                  amount: sum.packageFee,
                                  packageBaseAmount: sum.packageFee,
                                  method: 'transfer',
                                  note: `Gia hạn gói mới (+${sum.packageSize} buổi)`,
                                });
                                showFeedback(
                                  `✅ Đã gia hạn +${sum.packageSize} buổi (${formatVND(
                                    sum.packageFee
                                  )}) cho ${stu.fullName}!`
                                );
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-sm transition"
                              title="Phụ huynh đóng trước gói tiếp theo"
                            >
                              <PackagePlus className="w-3.5 h-3.5" />
                              +{sum.packageSize}b
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeInvoice && (
        <InvoiceModal
          invoice={activeInvoice}
          profile={db.profile}
          onClose={() => setInvoiceStudentId(null)}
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
              showFeedback(
                `✅ Đã gia hạn +${activeInvoice.packageSize} buổi cho ${activeInvoice.student.fullName}!`
              );
            } else {
              quickSettleStudentMonth(activeInvoice, 'transfer');
              showFeedback(
                `✅ Đã ghi nhận thu đủ của ${activeInvoice.student.fullName}!`
              );
            }
          }}
        />
      )}

      {activeAdjustSummary && (
        <AdjustmentModal
          summary={activeAdjustSummary}
          onClose={() => setAdjustStudentId(null)}
          onSave={(amount, note) => {
            upsertMonthlyAdjustment({
              studentId: activeAdjustSummary.student.id,
              month: selectedMonth,
              amount,
              note,
            });
            showFeedback('✅ Đã cập nhật khoản cộng/giảm học phí!');
          }}
        />
      )}
    </div>
  );
};

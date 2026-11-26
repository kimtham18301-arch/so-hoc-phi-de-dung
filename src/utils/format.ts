import {
  AppDatabase,
  AttendanceStatus,
  ClassGroup,
  ExpenseCategory,
  Student,
  StudentMonthlyBillingSummary,
  TeacherProfile,
} from '../types';

export const VIETNAMESE_BANKS = [
  { code: 'MB', name: 'MBBank - Quân Đội' },
  { code: 'VCB', name: 'Vietcombank - Ngoại Thương' },
  { code: 'TCB', name: 'Techcombank - Kỹ Thương' },
  { code: 'ACB', name: 'ACB - Á Châu' },
  { code: 'BIDV', name: 'BIDV - Đầu Tư & Phát Triển' },
  { code: 'CTG', name: 'VietinBank - Công Thương' },
  { code: 'VPB', name: 'VPBank - Việt Nam Thịnh Vượng' },
  { code: 'TPB', name: 'TPBank - Tiên Phong' },
  { code: 'STB', name: 'Sacombank - Sài Gòn Thương Tín' },
  { code: 'VBA', name: 'Agribank - NN & PTNT' },
  { code: 'VIB', name: 'VIB - Quốc Tế' },
  { code: 'HDB', name: 'HDBank - Phát Triển TP.HCM' },
  { code: 'SHB', name: 'SHB - Sài Gòn Hà Nội' },
  { code: 'MSB', name: 'MSB - Hàng Hải' },
  { code: 'OCB', name: 'OCB - Phương Đông' },
];

export const WEEKDAY_LABELS: Record<number, string> = {
  1: 'T2',
  2: 'T3',
  3: 'T4',
  4: 'T5',
  5: 'T6',
  6: 'T7',
  0: 'CN',
};

export const WEEKDAY_FULL_LABELS: Record<number, string> = {
  1: 'Thứ Hai',
  2: 'Thứ Ba',
  3: 'Thứ Tư',
  4: 'Thứ Năm',
  5: 'Thứ Sáu',
  6: 'Thứ Bảy',
  0: 'Chủ Nhật',
};

export const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  printing: 'Photo / In tài liệu',
  rent_utilities: 'Thuê phòng / Điện nước',
  snacks_rewards: 'Bánh kẹo / Quà thưởng',
  supplies: 'Bút phấn / Giáo cụ',
  other: 'Chi phí khác',
};

export const PRESET_PACKAGE_SESSIONS = [8, 10, 12, 16, 20, 24];

export function formatSessionCount(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  if (Number.isInteger(rounded)) return String(rounded);
  return String(rounded).replace('.', ',');
}

export function getSessionUnits(
  status: AttendanceStatus,
  chargeUnexcusedAbsence: boolean
): number {
  switch (status) {
    case 'full':
      return 1;
    case 'half':
      return 0.5;
    case 'excused':
      return 0;
    case 'unexcused':
      return chargeUnexcusedAbsence ? 1 : 0;
  }
}

export function formatVND(amount: number): string {
  const rounded = Math.round(amount);
  const absFormatted = new Intl.NumberFormat('vi-VN').format(Math.abs(rounded));
  return `${rounded < 0 ? '-' : ''}${absFormatted}đ`;
}

export function formatCompactVND(amount: number): string {
  const rounded = Math.round(amount);
  if (rounded === 0) return '0đ';
  const sign = rounded < 0 ? '-' : '';
  const abs = Math.abs(rounded);
  if (abs >= 1_000_000 && abs % 100_000 === 0) {
    const tr = abs / 1_000_000;
    return `${sign}${tr.toString().replace('.', ',')}tr`;
  }
  if (abs % 1000 === 0) {
    return `${sign}${abs / 1000}k`;
  }
  return formatVND(rounded);
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-');
  if (!y || !m || !d) return dateStr;
  return `${d}/${m}/${y}`;
}

export function formatDayMonth(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length < 3) return dateStr;
  return `${parts[2]}/${parts[1]}`;
}

export function formatMonthLabel(monthStr: string): string {
  const [y, m] = monthStr.split('-');
  return `Tháng ${Number(m)}/${y}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthISO(): string {
  return getTodayISO().slice(0, 7);
}

export function getWeekdayFromISO(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

export function formatWeekdays(weekdays: number[]): string {
  const sorted = [...weekdays].sort(
    (a, b) => WEEKDAY_ORDER.indexOf(a) - WEEKDAY_ORDER.indexOf(b)
  );
  return sorted.map((w) => WEEKDAY_LABELS[w]).join(', ');
}

export function removeVietnameseTones(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getEffectiveStudentFees(student: Student, classGroup: ClassGroup) {
  const fullFee = student.customFullFee ?? classGroup.fullSessionFee;
  const halfFee = student.customHalfFee ?? classGroup.halfSessionFee;
  const fixedMonthlyFee =
    student.customFixedMonthlyFee ??
    classGroup.fixedMonthlyFee ??
    classGroup.fullSessionFee * 8;
  const packageSize = Math.max(
    1,
    student.packageSessions ?? classGroup.defaultPackageSessions ?? 10
  );
  const packageFee =
    student.customPackageFee ??
    (student.customFullFee !== undefined
      ? packageSize * fullFee
      : classGroup.defaultPackageFee ?? packageSize * fullFee);

  return {
    fullFee,
    halfFee,
    fixedMonthlyFee,
    packageSize,
    packageFee,
  };
}

export function calculateSessionFee(
  status: AttendanceStatus,
  student: Student,
  classGroup: ClassGroup
): number {
  if (
    student.billingMode === 'fixed_monthly' ||
    student.billingMode === 'package'
  ) {
    return 0;
  }
  const { fullFee, halfFee } = getEffectiveStudentFees(student, classGroup);
  switch (status) {
    case 'full':
      return fullFee;
    case 'half':
      return halfFee;
    case 'excused':
      return 0;
    case 'unexcused':
      return classGroup.chargeUnexcusedAbsence ? fullFee : 0;
  }
}

export function buildTransferDescription(
  profile: TeacherProfile,
  studentName: string,
  monthStr: string,
  packageSessions?: number
): string {
  const prefix = profile.transferPrefix || 'HP';
  const cleanName = removeVietnameseTones(studentName);
  if (packageSessions && packageSessions > 0) {
    return `${prefix} GOI ${packageSessions}B ${cleanName}`.slice(0, 48);
  }
  const [, m] = monthStr.split('-');
  return `${prefix} T${Number(m)} ${cleanName}`.slice(0, 48);
}

function computeSingleMonthBaseCharge(
  student: Student,
  classGroup: ClassGroup,
  monthRecords: { status: AttendanceStatus; sessionFee: number }[],
  adjustmentAmount: number
): { sessionTuition: number; monthBilledOnly: number } {
  const { fixedMonthlyFee } = getEffectiveStudentFees(student, classGroup);
  let sessionTuition = 0;

  if (student.billingMode === 'fixed_monthly') {
    const hasActiveSession = monthRecords.some(
      (r) => r.status === 'full' || r.status === 'half' || r.status === 'unexcused'
    );
    sessionTuition = hasActiveSession ? fixedMonthlyFee : 0;
  } else {
    for (const r of monthRecords) {
      sessionTuition += r.sessionFee;
    }
  }

  const monthBilledOnly = Math.max(0, sessionTuition + adjustmentAmount);
  return { sessionTuition, monthBilledOnly };
}

export function computeMonthlyStudentSummaries(
  db: AppDatabase,
  month: string,
  filterClassId?: string
): StudentMonthlyBillingSummary[] {
  const classMap = new Map(db.classes.map((c) => [c.id, c]));
  const adjustments = db.adjustments || [];
  const summaries: StudentMonthlyBillingSummary[] = [];

  for (const student of db.students) {
    if (!student.active) continue;
    if (filterClassId && filterClassId !== 'all' && student.classId !== filterClassId) {
      continue;
    }
    const classGroup = classMap.get(student.classId);
    if (!classGroup) continue;

    const records = db.attendance
      .filter((a) => a.studentId === student.id && a.date.startsWith(month))
      .sort((a, b) => a.date.localeCompare(b.date));

    const payments = db.payments
      .filter((p) => p.studentId === student.id && p.month === month)
      .sort((a, b) => a.date.localeCompare(b.date));

    const adjRecord = adjustments.find(
      (x) => x.studentId === student.id && x.month === month
    );
    const adjustmentAmount = adjRecord?.amount || 0;
    const adjustmentNote = adjRecord?.note;

    let fullCount = 0;
    let halfCount = 0;
    let excusedCount = 0;
    let unexcusedCount = 0;

    for (const r of records) {
      if (r.status === 'full') fullCount++;
      else if (r.status === 'half') halfCount++;
      else if (r.status === 'excused') excusedCount++;
      else if (r.status === 'unexcused') unexcusedCount++;
    }

    const totalSessions =
      fullCount +
      halfCount * 0.5 +
      (classGroup.chargeUnexcusedAbsence ? unexcusedCount : 0);
    const { fullFee, packageSize, packageFee } = getEffectiveStudentFees(
      student,
      classGroup
    );

    // =========================================================================
    // CHẾ ĐỘ 1: THU HỌC PHÍ THEO GÓI SỐ BUỔI / KHÓA HỌC (ĐÓNG TRƯỚC N BUỔI, TRỪ DẦN)
    // =========================================================================
    if (student.billingMode === 'package') {
      let purchasedSessions = student.initialPrepaidSessions || 0;
      for (const p of db.payments) {
        if (p.studentId === student.id && p.month <= month && (p.packageSessions || 0) > 0) {
          purchasedSessions += p.packageSessions || 0;
        }
      }

      let usedSessionsTotal = 0;
      for (const a of db.attendance) {
        if (a.studentId === student.id && a.date.slice(0, 7) <= month) {
          usedSessionsTotal += getSessionUnits(
            a.status,
            classGroup.chargeUnexcusedAbsence
          );
        }
      }

      const packagePurchasedSessions = Math.round(purchasedSessions * 100) / 100;
      const packageUsedSessionsTotal = Math.round(usedSessionsTotal * 100) / 100;
      const packageRemainingSessions =
        Math.round((packagePurchasedSessions - packageUsedSessionsTotal) * 100) / 100;

      const packageLowWarning =
        packageRemainingSessions > 0 && packageRemainingSessions <= 2;
      const packageExhausted = packageRemainingSessions <= 0;
      const packagesToRenew = packageExhausted
        ? Math.max(1, Math.ceil(Math.abs(packageRemainingSessions) / packageSize))
        : 0;
      const packageTuitionDue = packagesToRenew * packageFee;

      // Phụ thu sách / giảm trừ ngoài gói ở các tháng trước
      let priorAdj = 0;
      for (const adj of adjustments) {
        if (adj.studentId === student.id && adj.month < month) {
          priorAdj += adj.amount;
        }
      }
      let priorExtraPaid = 0;
      for (const p of db.payments) {
        if (p.studentId === student.id && p.month < month) {
          const extra =
            (p.packageSessions || 0) > 0
              ? p.amount - (p.packageBaseAmount ?? p.amount)
              : p.amount;
          priorExtraPaid += extra;
        }
      }
      const carryOverDebt = priorAdj - priorExtraPaid;

      // Trong tháng hiện tại
      let packageBasePaidThisMonth = 0;
      let paidDailyAmount = 0;
      let paidSettlementAmount = 0;
      for (const p of payments) {
        if ((p.packageSessions || 0) > 0) {
          packageBasePaidThisMonth += p.packageBaseAmount ?? p.amount;
        }
        if (p.type === 'daily_single') {
          paidDailyAmount += p.amount;
        } else {
          paidSettlementAmount += p.amount;
        }
      }

      const sessionTuition = packageBasePaidThisMonth + packageTuitionDue;
      const monthBilledOnly = Math.max(0, sessionTuition + adjustmentAmount);
      const totalBilled = Math.max(
        0,
        sessionTuition + adjustmentAmount + carryOverDebt
      );
      const totalPaid = paidDailyAmount + paidSettlementAmount;
      const remainingDue = Math.max(0, totalBilled - totalPaid);

      summaries.push({
        student,
        classGroup,
        month,
        fullCount,
        halfCount,
        excusedCount,
        unexcusedCount,
        totalSessions,
        unitFullFee: fullFee,
        sessionTuition,
        carryOverDebt,
        adjustmentAmount,
        adjustmentNote,
        monthBilledOnly,
        totalBilled,
        paidDailyAmount,
        paidSettlementAmount,
        totalPaid,
        remainingDue,
        records,
        payments,
        isPackageMode: true,
        packageSize,
        packageFee,
        packagePurchasedSessions,
        packageUsedSessionsTotal,
        packageRemainingSessions,
        packageLowWarning,
        packageExhausted,
        packagesToRenew,
        packageTuitionDue,
      });
      continue;
    }

    // =========================================================================
    // CHẾ ĐỘ 2: THEO BUỔI CUỐI THÁNG / TRỌN GÓI THÁNG / THU LẺ BUỔI
    // =========================================================================
    const pastMonthsSet = new Set<string>();
    for (const a of db.attendance) {
      if (a.studentId === student.id && a.date.slice(0, 7) < month) {
        pastMonthsSet.add(a.date.slice(0, 7));
      }
    }
    for (const adj of adjustments) {
      if (adj.studentId === student.id && adj.month < month) {
        pastMonthsSet.add(adj.month);
      }
    }
    for (const p of db.payments) {
      if (p.studentId === student.id && p.month < month) {
        pastMonthsSet.add(p.month);
      }
    }

    let priorCharges = 0;
    let priorPayments = 0;
    for (const pm of pastMonthsSet) {
      const pmRecords = db.attendance.filter(
        (a) => a.studentId === student.id && a.date.startsWith(pm)
      );
      const pmAdj =
        adjustments.find((x) => x.studentId === student.id && x.month === pm)?.amount || 0;
      const { monthBilledOnly } = computeSingleMonthBaseCharge(
        student,
        classGroup,
        pmRecords,
        pmAdj
      );
      priorCharges += monthBilledOnly;
    }
    for (const p of db.payments) {
      if (p.studentId === student.id && p.month < month) {
        priorPayments += p.amount;
      }
    }
    const carryOverDebt = priorCharges - priorPayments;

    const { sessionTuition, monthBilledOnly } = computeSingleMonthBaseCharge(
      student,
      classGroup,
      records,
      adjustmentAmount
    );

    const totalBilled = Math.max(0, sessionTuition + adjustmentAmount + carryOverDebt);

    let paidDailyAmount = 0;
    let paidSettlementAmount = 0;
    for (const p of payments) {
      if (p.type === 'daily_single') {
        paidDailyAmount += p.amount;
      } else {
        paidSettlementAmount += p.amount;
      }
    }

    const totalPaid = paidDailyAmount + paidSettlementAmount;
    const remainingDue = Math.max(0, totalBilled - totalPaid);

    summaries.push({
      student,
      classGroup,
      month,
      fullCount,
      halfCount,
      excusedCount,
      unexcusedCount,
      totalSessions,
      unitFullFee: fullFee,
      sessionTuition,
      carryOverDebt,
      adjustmentAmount,
      adjustmentNote,
      monthBilledOnly,
      totalBilled,
      paidDailyAmount,
      paidSettlementAmount,
      totalPaid,
      remainingDue,
      records,
      payments,
      isPackageMode: false,
      packageSize,
      packageFee,
      packagePurchasedSessions: 0,
      packageUsedSessionsTotal: 0,
      packageRemainingSessions: 0,
      packageLowWarning: false,
      packageExhausted: false,
      packagesToRenew: 0,
      packageTuitionDue: 0,
    });
  }

  return summaries;
}

export function getDatesOfClassInMonth(month: string, weekdays: number[]): string[] {
  const [y, m] = month.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const result: string[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(y, m - 1, d);
    if (weekdays.includes(dt.getDay())) {
      const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      result.push(iso);
    }
  }
  return result;
}

export function getClassSessionDatesForSheet(
  month: string,
  classGroup: ClassGroup,
  attendanceInClass: { date: string }[]
): string[] {
  const scheduled = getDatesOfClassInMonth(month, classGroup.weekdays);
  const set = new Set<string>(scheduled);
  for (const rec of attendanceInClass) {
    if (rec.date.startsWith(month)) {
      set.add(rec.date);
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export const PRESET_TIME_SLOTS = [
  '08:00 - 09:30',
  '14:00 - 15:30',
  '16:00 - 17:30',
  '17:30 - 19:00',
  '18:00 - 19:30',
  '19:30 - 21:00',
];

export const PRESET_FULL_FEES = [50000, 70000, 80000, 100000, 120000, 150000, 200000];
export const PRESET_HALF_FEES = [30000, 40000, 50000, 60000, 75000, 100000];

export function shiftMonthISO(monthStr: string, delta: number): string {
  const [y, m] = monthStr.split('-').map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

export function shiftDateISO(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

export function parseTimeMinutes(timeStr?: string): number {
  if (!timeStr) return 17 * 60 + 30;
  const [h, m] = timeStr.trim().split(':').map(Number);
  return (isNaN(h) ? 17 : h) * 60 + (isNaN(m) ? 30 : m);
}

export function minutesToTimeStr(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 55, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getClassStandardDurationMinutes(timeSlot: string): number {
  const parts = timeSlot.split('-').map((t) => t.trim());
  const startM = parseTimeMinutes(parts[0] || '17:30');
  const endM = parseTimeMinutes(parts[1] || '19:00');
  const diff = endM - startM;
  return diff >= 30 ? diff : 90;
}

export function computeDurationFromTimes(checkIn?: string, checkOut?: string): number {
  if (!checkIn || !checkOut) return 0;
  const diff = parseTimeMinutes(checkOut) - parseTimeMinutes(checkIn);
  return diff > 0 ? diff : 0;
}

export function addMinutesToTime(startTime: string, durationMinutes: number): string {
  return minutesToTimeStr(parseTimeMinutes(startTime) + durationMinutes);
}

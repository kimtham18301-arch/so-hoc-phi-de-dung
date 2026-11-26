import React, {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from 'react';
import {
  AppDatabase,
  AttendanceRecord,
  AttendanceStatus,
  ClassGroup,
  ExpenseRecord,
  LocalTeacherAccount,
  PaymentMethod,
  PaymentRecord,
  Student,
  StudentMonthlyBillingSummary,
  TeacherProfile,
} from '../types';
import { createBlankDatabase, createSampleDatabase } from '../data/seed';
import {
  changeAccountPassword,
  exportAccountBackupJson,
  getActiveAccount,
  loadAccountWorkspace,
  loginLocalAccount,
  parseBackupFileContent,
  registerLocalAccount,
  resetForgottenPassword,
  restoreAccountFromBackupOnLogin,
  saveAccountWorkspace,
  setActiveAccountSession,
  syncAccountProfileMeta,
} from '../services/localAuth';
import {
  calculateSessionFee,
  formatMonthLabel,
  getDatesOfClassInMonth,
  getTodayISO,
} from '../utils/format';

interface AppContextValue {
  currentAccount: LocalTeacherAccount | null;
  db: AppDatabase;

  // Xác thực tài khoản nội bộ trên web (không cần app thứ 3)
  loginAccount: (username: string, password: string) => void;
  registerAccount: (params: {
    displayName: string;
    username: string;
    password: string;
    phone?: string;
    centerName?: string;
  }) => void;
  resetPasswordAccount: (params: {
    username: string;
    verifyText: string;
    newPassword: string;
  }) => void;
  changePassword: (currentPassword: string, newPassword: string) => void;
  logoutAccount: () => void;
  restoreFromLoginBackup: (rawText: string, newPassword: string) => void;

  // Hoàn tác dễ dàng khi bấm nhầm
  canUndo: boolean;
  undoCount: number;
  undoLastAction: () => void;

  // Hồ sơ & Ngân hàng
  updateProfile: (profile: TeacherProfile) => void;

  // Lớp học
  upsertClass: (cls: ClassGroup) => void;
  deleteClass: (classId: string) => void;

  // Học sinh
  upsertStudent: (stu: Student) => void;
  addManyStudents: (classId: string, rawText: string) => number;
  deleteStudent: (studentId: string) => void;

  // Điểm danh 1 chạm
  markAttendance: (params: {
    classId: string;
    studentId: string;
    date: string;
    status: AttendanceStatus;
    customSessionFee?: number;
    note?: string;
  }) => void;
  cycleAttendanceStatus: (classId: string, studentId: string, date: string) => void;
  clearAttendance: (studentId: string, date: string) => void;
  markAllPresentForDate: (classId: string, date: string) => void;
  batchSetDateForClass: (params: {
    classId: string;
    date: string;
    status: AttendanceStatus | 'clear';
  }) => void;
  autoFillMonthSchedule: (params: {
    classId: string;
    month: string;
    mode: 'all_full' | 'clear_month';
  }) => void;
  toggleInlineDailyPayment: (
    studentId: string,
    date: string,
    method?: PaymentMethod
  ) => void;

  // Điều chỉnh Cộng sách / Giảm học phí theo tháng
  upsertMonthlyAdjustment: (params: {
    studentId: string;
    month: string;
    amount: number;
    note?: string;
  }) => void;

  // Thu học phí & Gia hạn Gói số buổi
  addPayment: (payment: Omit<PaymentRecord, 'id'>) => void;
  quickSettleStudentMonth: (
    summary: StudentMonthlyBillingSummary,
    method?: PaymentMethod
  ) => void;
  purchaseCoursePackage: (params: {
    studentId: string;
    classId: string;
    month: string;
    sessions: number;
    amount: number;
    packageBaseAmount?: number;
    method?: PaymentMethod;
    note?: string;
  }) => void;
  deletePayment: (paymentId: string) => void;

  // Chi phí
  addExpense: (expense: Omit<ExpenseRecord, 'id'>) => void;
  deleteExpense: (expenseId: string) => void;

  // Sao lưu / Khôi phục / Dữ liệu mẫu
  exportBackupJsonString: () => string;
  importBackupFileText: (rawText: string) => void;
  resetToSampleData: () => void;
  resetToBlankData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentAccount, setCurrentAccount] = useState<LocalTeacherAccount | null>(
    () => getActiveAccount()
  );

  const [db, setDb] = useState<AppDatabase>(() => {
    const active = getActiveAccount();
    return active ? loadAccountWorkspace(active) : createBlankDatabase();
  });

  const undoStackRef = useRef<AppDatabase[]>([]);
  const [undoCount, setUndoCount] = useState<number>(0);

  const clearUndo = () => {
    undoStackRef.current = [];
    setUndoCount(0);
  };

  const loginAccount = useCallback((username: string, password: string) => {
    const acc = loginLocalAccount(username, password);
    const workspace = loadAccountWorkspace(acc);
    clearUndo();
    setCurrentAccount(acc);
    setDb(workspace);
  }, []);

  const registerAccount = useCallback(
    (params: {
      displayName: string;
      username: string;
      password: string;
      phone?: string;
      centerName?: string;
    }) => {
      const { account, initialDb } = registerLocalAccount(params);
      clearUndo();
      setCurrentAccount(account);
      setDb(initialDb);
    },
    []
  );

  const resetPasswordAccount = useCallback(
    (params: { username: string; verifyText: string; newPassword: string }) => {
      const acc = resetForgottenPassword(params);
      const workspace = loadAccountWorkspace(acc);
      clearUndo();
      setCurrentAccount(acc);
      setDb(workspace);
    },
    []
  );

  const changePassword = useCallback(
    (currentPassword: string, newPassword: string) => {
      if (!currentAccount) return;
      changeAccountPassword({
        accountId: currentAccount.id,
        currentPassword,
        newPassword,
      });
    },
    [currentAccount]
  );

  const logoutAccount = useCallback(() => {
    setActiveAccountSession(null);
    clearUndo();
    setCurrentAccount(null);
  }, []);

  const restoreFromLoginBackup = useCallback(
    (rawText: string, newPassword: string) => {
      const { account, db: restoredDb } = restoreAccountFromBackupOnLogin({
        rawText,
        passwordForNewAccount: newPassword,
      });
      clearUndo();
      setCurrentAccount(account);
      setDb(restoredDb);
    },
    []
  );

  const commitDb = useCallback(
    (updater: (prev: AppDatabase) => AppDatabase) => {
      setDb((prev) => {
        const computed = updater(prev);
        if (computed === prev) return prev;
        undoStackRef.current = [...undoStackRef.current.slice(-39), prev];
        setUndoCount(undoStackRef.current.length);

        const next = {
          ...computed,
          updatedAt: new Date().toISOString(),
        };
        if (currentAccount) {
          saveAccountWorkspace(currentAccount.id, next);
        }
        return next;
      });
    },
    [currentAccount]
  );

  const undoLastAction = useCallback(() => {
    if (undoStackRef.current.length === 0) return;
    const previous = undoStackRef.current[undoStackRef.current.length - 1];
    undoStackRef.current = undoStackRef.current.slice(0, -1);
    setUndoCount(undoStackRef.current.length);

    const restored = {
      ...previous,
      updatedAt: new Date().toISOString(),
    };
    setDb(restored);
    if (currentAccount) {
      saveAccountWorkspace(currentAccount.id, restored);
    }
  }, [currentAccount]);

  const updateProfile = useCallback(
    (profile: TeacherProfile) => {
      commitDb((prev) => ({ ...prev, profile }));
      if (currentAccount) {
        const updatedAcc = syncAccountProfileMeta(currentAccount.id, profile);
        if (updatedAcc) {
          setCurrentAccount(updatedAcc);
        }
      }
    },
    [commitDb, currentAccount]
  );

  const upsertClass = useCallback(
    (cls: ClassGroup) => {
      commitDb((prev) => {
        const exists = prev.classes.some((c) => c.id === cls.id);
        const classes = exists
          ? prev.classes.map((c) => (c.id === cls.id ? cls : c))
          : [...prev.classes, cls];

        const stuMap = new Map(prev.students.map((s) => [s.id, s]));
        const attendance = prev.attendance.map((a) => {
          if (a.classId !== cls.id) return a;
          const stu = stuMap.get(a.studentId);
          if (!stu) return a;
          return {
            ...a,
            sessionFee: calculateSessionFee(a.status, stu, cls),
          };
        });

        return { ...prev, classes, attendance };
      });
    },
    [commitDb]
  );

  const deleteClass = useCallback(
    (classId: string) => {
      commitDb((prev) => ({
        ...prev,
        classes: prev.classes.filter((c) => c.id !== classId),
        students: prev.students.filter((s) => s.classId !== classId),
        attendance: prev.attendance.filter((a) => a.classId !== classId),
        payments: prev.payments.filter((p) => p.classId !== classId),
      }));
    },
    [commitDb]
  );

  const upsertStudent = useCallback(
    (stu: Student) => {
      commitDb((prev) => {
        const exists = prev.students.some((s) => s.id === stu.id);
        const students = exists
          ? prev.students.map((s) => (s.id === stu.id ? stu : s))
          : [...prev.students, stu];

        const cls = prev.classes.find((c) => c.id === stu.classId);
        const attendance = cls
          ? prev.attendance.map((a) =>
              a.studentId === stu.id
                ? {
                    ...a,
                    classId: stu.classId,
                    sessionFee: calculateSessionFee(a.status, stu, cls),
                  }
                : a
            )
          : prev.attendance;

        return { ...prev, students, attendance };
      });
    },
    [commitDb]
  );

  const addManyStudents = useCallback(
    (classId: string, rawText: string): number => {
      const lines = rawText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length === 0) return 0;

      const today = getTodayISO();
      let addedCount = 0;

      commitDb((prev) => {
        const cls = prev.classes.find((c) => c.id === classId);
        const defaultMode = cls?.defaultBillingMode || 'monthly';
        const created: Student[] = [];

        lines.forEach((line, idx) => {
          const cleaned = line.replace(/^\d+[.)\-\s]+/, '').trim();
          if (!cleaned) return;
          const phoneMatch = cleaned.match(/(0\d{8,10})/);
          const phone = phoneMatch ? phoneMatch[1] : '';
          const fullName = cleaned
            .replace(/(0\d{8,10})/, '')
            .replace(/[-–|,;]+$/, '')
            .replace(/\s+/g, ' ')
            .trim();
          if (!fullName) return;

          created.push({
            id: `stu-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
            classId,
            fullName,
            parentName: 'Phụ huynh',
            parentPhone: phone,
            billingMode: defaultMode,
            packageSessions:
              defaultMode === 'package'
                ? cls?.defaultPackageSessions ?? 10
                : undefined,
            customPackageFee:
              defaultMode === 'package' ? cls?.defaultPackageFee : undefined,
            active: true,
            joinedAt: today,
          });
        });

        addedCount = created.length;
        if (created.length === 0) return prev;
        return {
          ...prev,
          students: [...prev.students, ...created],
        };
      });

      return addedCount;
    },
    [commitDb]
  );

  const deleteStudent = useCallback(
    (studentId: string) => {
      commitDb((prev) => ({
        ...prev,
        students: prev.students.filter((s) => s.id !== studentId),
        attendance: prev.attendance.filter((a) => a.studentId !== studentId),
        adjustments: (prev.adjustments || []).filter((x) => x.studentId !== studentId),
        payments: prev.payments.filter((p) => p.studentId !== studentId),
      }));
    },
    [commitDb]
  );

  const markAttendance = useCallback(
    ({
      classId,
      studentId,
      date,
      status,
      customSessionFee,
      note,
    }: {
      classId: string;
      studentId: string;
      date: string;
      status: AttendanceStatus;
      customSessionFee?: number;
      note?: string;
    }) => {
      commitDb((prev) => {
        const cls = prev.classes.find((c) => c.id === classId);
        const stu = prev.students.find((s) => s.id === studentId);
        if (!cls || !stu) return prev;

        const attId = `${studentId}_${date}`;
        const existing = prev.attendance.find((a) => a.id === attId);
        const computedFee =
          customSessionFee !== undefined
            ? customSessionFee
            : calculateSessionFee(status, stu, cls);

        const defaultTimes = cls.timeSlot.split('-').map((t) => t.trim());
        const shouldKeepPaidInline = computedFee > 0 ? Boolean(existing?.paidInline) : false;

        const record: AttendanceRecord = {
          id: attId,
          classId,
          studentId,
          date,
          status,
          checkInTime:
            status === 'full' || status === 'half' ? defaultTimes[0] || '' : '',
          checkOutTime: status === 'full' ? defaultTimes[1] || '' : '',
          sessionFee: computedFee,
          paidInline: shouldKeepPaidInline,
          note: note !== undefined ? note : existing?.note,
        };

        const attendance = existing
          ? prev.attendance.map((a) => (a.id === attId ? record : a))
          : [...prev.attendance, record];

        let payments = prev.payments;
        if (existing?.paidInline) {
          if (computedFee <= 0) {
            payments = payments.filter((p) => p.attendanceId !== attId);
          } else {
            payments = payments.map((p) =>
              p.attendanceId === attId ? { ...p, amount: computedFee } : p
            );
          }
        }

        return { ...prev, attendance, payments };
      });
    },
    [commitDb]
  );

  const clearAttendance = useCallback(
    (studentId: string, date: string) => {
      const attId = `${studentId}_${date}`;
      commitDb((prev) => ({
        ...prev,
        attendance: prev.attendance.filter((a) => a.id !== attId),
        payments: prev.payments.filter((p) => p.attendanceId !== attId),
      }));
    },
    [commitDb]
  );

  const cycleAttendanceStatus = useCallback(
    (classId: string, studentId: string, date: string) => {
      commitDb((prev) => {
        const cls = prev.classes.find((c) => c.id === classId);
        const stu = prev.students.find((s) => s.id === studentId);
        if (!cls || !stu) return prev;

        const attId = `${studentId}_${date}`;
        const existing = prev.attendance.find((a) => a.id === attId);

        let nextStatus: AttendanceStatus | 'clear';
        if (!existing) {
          nextStatus = 'full';
        } else if (existing.status === 'full') {
          nextStatus = 'half';
        } else if (existing.status === 'half') {
          nextStatus = 'excused';
        } else if (existing.status === 'excused' && cls.chargeUnexcusedAbsence) {
          nextStatus = 'unexcused';
        } else {
          nextStatus = 'clear';
        }

        if (nextStatus === 'clear') {
          return {
            ...prev,
            attendance: prev.attendance.filter((a) => a.id !== attId),
            payments: prev.payments.filter((p) => p.attendanceId !== attId),
          };
        }

        const fee = calculateSessionFee(nextStatus, stu, cls);
        const defaultTimes = cls.timeSlot.split('-').map((t) => t.trim());
        const keepPaid = fee > 0 ? Boolean(existing?.paidInline) : false;

        const record: AttendanceRecord = {
          id: attId,
          classId,
          studentId,
          date,
          status: nextStatus,
          checkInTime:
            nextStatus === 'full' || nextStatus === 'half' ? defaultTimes[0] || '' : '',
          checkOutTime: nextStatus === 'full' ? defaultTimes[1] || '' : '',
          sessionFee: fee,
          paidInline: keepPaid,
          note: existing?.note,
        };

        const attendance = existing
          ? prev.attendance.map((a) => (a.id === attId ? record : a))
          : [...prev.attendance, record];

        let payments = prev.payments;
        if (existing?.paidInline) {
          if (fee <= 0) {
            payments = payments.filter((p) => p.attendanceId !== attId);
          } else {
            payments = payments.map((p) =>
              p.attendanceId === attId ? { ...p, amount: fee } : p
            );
          }
        }

        return { ...prev, attendance, payments };
      });
    },
    [commitDb]
  );

  const markAllPresentForDate = useCallback(
    (classId: string, date: string) => {
      commitDb((prev) => {
        const cls = prev.classes.find((c) => c.id === classId);
        if (!cls) return prev;
        const defaultTimes = cls.timeSlot.split('-').map((t) => t.trim());
        const classStudents = prev.students.filter(
          (s) => s.classId === classId && s.active
        );
        const existingMap = new Map(prev.attendance.map((a) => [a.id, a]));

        const updatedAttendance = [...prev.attendance];
        for (const stu of classStudents) {
          const attId = `${stu.id}_${date}`;
          if (!existingMap.has(attId)) {
            updatedAttendance.push({
              id: attId,
              classId,
              studentId: stu.id,
              date,
              status: 'full',
              checkInTime: defaultTimes[0] || '',
              checkOutTime: defaultTimes[1] || '',
              sessionFee: calculateSessionFee('full', stu, cls),
              paidInline: false,
            });
          }
        }
        return { ...prev, attendance: updatedAttendance };
      });
    },
    [commitDb]
  );

  const batchSetDateForClass = useCallback(
    ({
      classId,
      date,
      status,
    }: {
      classId: string;
      date: string;
      status: AttendanceStatus | 'clear';
    }) => {
      commitDb((prev) => {
        const cls = prev.classes.find((c) => c.id === classId);
        if (!cls) return prev;
        const classStudents = prev.students.filter(
          (s) => s.classId === classId && s.active
        );
        const targetIds = new Set(classStudents.map((s) => `${s.id}_${date}`));

        if (status === 'clear') {
          return {
            ...prev,
            attendance: prev.attendance.filter((a) => !targetIds.has(a.id)),
            payments: prev.payments.filter(
              (p) => !p.attendanceId || !targetIds.has(p.attendanceId)
            ),
          };
        }

        const defaultTimes = cls.timeSlot.split('-').map((t) => t.trim());
        const existingMap = new Map(prev.attendance.map((a) => [a.id, a]));
        const nextAttendance = prev.attendance.filter((a) => !targetIds.has(a.id));

        for (const stu of classStudents) {
          const attId = `${stu.id}_${date}`;
          const prevRec = existingMap.get(attId);
          const fee = calculateSessionFee(status, stu, cls);
          nextAttendance.push({
            id: attId,
            classId,
            studentId: stu.id,
            date,
            status,
            checkInTime:
              status === 'full' || status === 'half' ? defaultTimes[0] || '' : '',
            checkOutTime: status === 'full' ? defaultTimes[1] || '' : '',
            sessionFee: fee,
            paidInline: fee > 0 ? Boolean(prevRec?.paidInline) : false,
            note: prevRec?.note,
          });
        }

        return { ...prev, attendance: nextAttendance };
      });
    },
    [commitDb]
  );

  const autoFillMonthSchedule = useCallback(
    ({
      classId,
      month,
      mode,
    }: {
      classId: string;
      month: string;
      mode: 'all_full' | 'clear_month';
    }) => {
      commitDb((prev) => {
        const cls = prev.classes.find((c) => c.id === classId);
        if (!cls) return prev;

        const targetStudents = prev.students.filter(
          (s) => s.classId === classId && s.active
        );
        const targetStudentIds = new Set(targetStudents.map((s) => s.id));

        const keptAttendance = prev.attendance.filter(
          (a) =>
            !(
              a.classId === classId &&
              a.date.startsWith(month) &&
              targetStudentIds.has(a.studentId)
            )
        );
        const removedAttIds = new Set(
          prev.attendance
            .filter(
              (a) =>
                a.classId === classId &&
                a.date.startsWith(month) &&
                targetStudentIds.has(a.studentId)
            )
            .map((a) => a.id)
        );
        const keptPayments = prev.payments.filter(
          (p) => !p.attendanceId || !removedAttIds.has(p.attendanceId)
        );

        if (mode === 'clear_month') {
          return {
            ...prev,
            attendance: keptAttendance,
            payments: keptPayments,
          };
        }

        const scheduledDates = getDatesOfClassInMonth(month, cls.weekdays);
        const defaultTimes = cls.timeSlot.split('-').map((t) => t.trim());
        const generated: AttendanceRecord[] = [];

        targetStudents.forEach((stu) => {
          scheduledDates.forEach((date) => {
            generated.push({
              id: `${stu.id}_${date}`,
              classId,
              studentId: stu.id,
              date,
              status: 'full',
              checkInTime: defaultTimes[0] || '',
              checkOutTime: defaultTimes[1] || '',
              sessionFee: calculateSessionFee('full', stu, cls),
              paidInline: false,
            });
          });
        });

        return {
          ...prev,
          attendance: [...keptAttendance, ...generated],
          payments: keptPayments,
        };
      });
    },
    [commitDb]
  );

  const toggleInlineDailyPayment = useCallback(
    (studentId: string, date: string, method: PaymentMethod = 'cash') => {
      const attId = `${studentId}_${date}`;
      commitDb((prev) => {
        const att = prev.attendance.find((a) => a.id === attId);
        if (!att || att.sessionFee <= 0) return prev;

        const nextPaid = !att.paidInline;
        const attendance = prev.attendance.map((a) =>
          a.id === attId ? { ...a, paidInline: nextPaid } : a
        );

        let payments = prev.payments.filter((p) => p.attendanceId !== attId);
        if (nextPaid) {
          payments = [
            ...payments,
            {
              id: `pay-inline-${attId}-${Date.now()}`,
              studentId: att.studentId,
              classId: att.classId,
              month: att.date.slice(0, 7),
              date: att.date,
              amount: att.sessionFee,
              type: 'daily_single',
              method,
              attendanceId: attId,
              note: `Thu lẻ buổi ${att.date.slice(8, 10)}/${att.date.slice(5, 7)}`,
            },
          ];
        }

        return { ...prev, attendance, payments };
      });
    },
    [commitDb]
  );

  const upsertMonthlyAdjustment = useCallback(
    ({
      studentId,
      month,
      amount,
      note,
    }: {
      studentId: string;
      month: string;
      amount: number;
      note?: string;
    }) => {
      const adjId = `${studentId}_${month}`;
      const rounded = Math.round(amount || 0);
      commitDb((prev) => {
        const current = prev.adjustments || [];
        if (rounded === 0 && !note?.trim()) {
          return {
            ...prev,
            adjustments: current.filter((x) => x.id !== adjId),
          };
        }
        const exists = current.some((x) => x.id === adjId);
        const item = {
          id: adjId,
          studentId,
          month,
          amount: rounded,
          note: note?.trim() || undefined,
        };
        const adjustments = exists
          ? current.map((x) => (x.id === adjId ? item : x))
          : [...current, item];
        return { ...prev, adjustments };
      });
    },
    [commitDb]
  );

  const addPayment = useCallback(
    (payment: Omit<PaymentRecord, 'id'>) => {
      commitDb((prev) => ({
        ...prev,
        payments: [
          ...prev.payments,
          {
            ...payment,
            id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          },
        ],
      }));
    },
    [commitDb]
  );

  const purchaseCoursePackage = useCallback(
    ({
      studentId,
      classId,
      month,
      sessions,
      amount,
      packageBaseAmount,
      method = 'transfer',
      note,
    }: {
      studentId: string;
      classId: string;
      month: string;
      sessions: number;
      amount: number;
      packageBaseAmount?: number;
      method?: PaymentMethod;
      note?: string;
    }) => {
      if (sessions <= 0 || amount < 0) return;
      const today = getTodayISO();
      const payDate = today.startsWith(month) ? today : `${month}-01`;
      commitDb((prev) => ({
        ...prev,
        payments: [
          ...prev.payments,
          {
            id: `pay-pkg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            studentId,
            classId,
            month,
            date: payDate,
            amount: Math.round(amount),
            type: 'package_purchase',
            method,
            packageSessions: sessions,
            packageBaseAmount: Math.round(packageBaseAmount ?? amount),
            note: note?.trim() || `Đóng gói khóa học ${sessions} buổi`,
          },
        ],
      }));
    },
    [commitDb]
  );

  const quickSettleStudentMonth = useCallback(
    (summary: StudentMonthlyBillingSummary, method: PaymentMethod = 'transfer') => {
      if (summary.remainingDue <= 0) return;
      const today = getTodayISO();
      const payDate = today.startsWith(summary.month) ? today : `${summary.month}-28`;

      // Nếu là học sinh hệ Gói số buổi đang hết gói -> Tự động nạp gói mới + tất toán luôn
      if (summary.isPackageMode && summary.packagesToRenew > 0) {
        const addedSessions = summary.packagesToRenew * summary.packageSize;
        commitDb((prev) => ({
          ...prev,
          payments: [
            ...prev.payments,
            {
              id: `pay-pkg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              studentId: summary.student.id,
              classId: summary.classGroup.id,
              month: summary.month,
              date: payDate,
              amount: summary.remainingDue,
              type: 'package_purchase',
              method,
              packageSessions: addedSessions,
              packageBaseAmount: summary.packageTuitionDue,
              note: `Đóng gói khóa mới (+${addedSessions} buổi)`,
            },
          ],
        }));
        return;
      }

      commitDb((prev) => ({
        ...prev,
        payments: [
          ...prev.payments,
          {
            id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            studentId: summary.student.id,
            classId: summary.classGroup.id,
            month: summary.month,
            date: payDate,
            amount: summary.remainingDue,
            type: 'monthly_settlement',
            method,
            note: `Đã thu đủ ${formatMonthLabel(summary.month)}`,
          },
        ],
      }));
    },
    [commitDb]
  );

  const deletePayment = useCallback(
    (paymentId: string) => {
      commitDb((prev) => {
        const target = prev.payments.find((p) => p.id === paymentId);
        const attendance = target?.attendanceId
          ? prev.attendance.map((a) =>
              a.id === target.attendanceId ? { ...a, paidInline: false } : a
            )
          : prev.attendance;
        return {
          ...prev,
          attendance,
          payments: prev.payments.filter((p) => p.id !== paymentId),
        };
      });
    },
    [commitDb]
  );

  const addExpense = useCallback(
    (expense: Omit<ExpenseRecord, 'id'>) => {
      commitDb((prev) => ({
        ...prev,
        expenses: [
          {
            ...expense,
            id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          },
          ...prev.expenses,
        ],
      }));
    },
    [commitDb]
  );

  const deleteExpense = useCallback(
    (expenseId: string) => {
      commitDb((prev) => ({
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== expenseId),
      }));
    },
    [commitDb]
  );

  const exportBackupJsonString = useCallback((): string => {
    if (currentAccount) {
      return exportAccountBackupJson(currentAccount, db);
    }
    return JSON.stringify(db, null, 2);
  }, [currentAccount, db]);

  const importBackupFileText = useCallback(
    (rawText: string) => {
      const { database } = parseBackupFileContent(rawText);
      commitDb(() => database);
      if (currentAccount) {
        const updatedAcc = syncAccountProfileMeta(
          currentAccount.id,
          database.profile
        );
        if (updatedAcc) setCurrentAccount(updatedAcc);
      }
    },
    [commitDb, currentAccount]
  );

  const resetToSampleData = useCallback(() => {
    commitDb((prev) => createSampleDatabase(prev.profile));
  }, [commitDb]);

  const resetToBlankData = useCallback(() => {
    commitDb((prev) => createBlankDatabase(prev.profile));
  }, [commitDb]);

  return (
    <AppContext.Provider
      value={{
        currentAccount,
        db,
        loginAccount,
        registerAccount,
        resetPasswordAccount,
        changePassword,
        logoutAccount,
        restoreFromLoginBackup,
        canUndo: undoCount > 0,
        undoCount,
        undoLastAction,
        updateProfile,
        upsertClass,
        deleteClass,
        upsertStudent,
        addManyStudents,
        deleteStudent,
        markAttendance,
        cycleAttendanceStatus,
        clearAttendance,
        markAllPresentForDate,
        batchSetDateForClass,
        autoFillMonthSchedule,
        toggleInlineDailyPayment,
        upsertMonthlyAdjustment,
        addPayment,
        quickSettleStudentMonth,
        purchaseCoursePackage,
        deletePayment,
        addExpense,
        deleteExpense,
        exportBackupJsonString,
        importBackupFileText,
        resetToSampleData,
        resetToBlankData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

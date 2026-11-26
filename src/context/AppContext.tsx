import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { User } from '@supabase/supabase-js';
import {
  AppDatabase,
  AttendanceRecord,
  AttendanceStatus,
  ClassGroup,
  ExpenseRecord,
  PaymentMethod,
  PaymentRecord,
  Student,
  StudentMonthlyBillingSummary,
  TeacherProfile,
} from '../types';
import { createSampleDatabase } from '../data/seed';
import {
  getSupabaseClient,
  getSupabaseConfig,
  loadLocalDatabase,
  pullCloudDatabase,
  pushCloudDatabase,
  saveLocalDatabase,
} from '../services/supabaseSync';
import {
  calculateSessionFee,
  formatMonthLabel,
  getDatesOfClassInMonth,
  getTodayISO,
} from '../utils/format';

export type SyncState = 'local_only' | 'syncing' | 'synced' | 'error';

interface AppContextValue {
  db: AppDatabase;
  cloudUser: User | null;
  syncState: SyncState;
  syncError: string | null;
  hasSupabaseConfigured: boolean;
  refreshAuthAndCloud: () => Promise<void>;
  forcePushToCloud: () => Promise<void>;
  signOutCloud: () => Promise<void>;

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

  // Thu học phí
  addPayment: (payment: Omit<PaymentRecord, 'id'>) => void;
  quickSettleStudentMonth: (
    summary: StudentMonthlyBillingSummary,
    method?: PaymentMethod
  ) => void;
  deletePayment: (paymentId: string) => void;

  // Chi phí
  addExpense: (expense: Omit<ExpenseRecord, 'id'>) => void;
  deleteExpense: (expenseId: string) => void;

  // Sao lưu / Khôi phục
  resetToSampleData: () => void;
  resetToBlankData: () => void;
  importDatabaseJson: (newDb: AppDatabase) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<AppDatabase>(() => loadLocalDatabase());
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [syncState, setSyncState] = useState<SyncState>('local_only');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [hasSupabaseConfigured, setHasSupabaseConfigured] = useState<boolean>(
    () => Boolean(getSupabaseConfig())
  );

  const syncTimerRef = useRef<number | null>(null);
  const undoStackRef = useRef<AppDatabase[]>([]);
  const [undoCount, setUndoCount] = useState<number>(0);

  const syncToCloudIfNeeded = useCallback(
    (nextDb: AppDatabase) => {
      if (cloudUser && getSupabaseClient()) {
        setSyncState('syncing');
        setSyncError(null);
        if (syncTimerRef.current) {
          window.clearTimeout(syncTimerRef.current);
        }
        syncTimerRef.current = window.setTimeout(async () => {
          try {
            await pushCloudDatabase(cloudUser, nextDb);
            setSyncState('synced');
          } catch (err) {
            setSyncState('error');
            setSyncError(err instanceof Error ? err.message : 'Lỗi đồng bộ đám mây');
          }
        }, 800);
      }
    },
    [cloudUser]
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
        saveLocalDatabase(next);
        syncToCloudIfNeeded(next);
        return next;
      });
    },
    [syncToCloudIfNeeded]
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
    saveLocalDatabase(restored);
    syncToCloudIfNeeded(restored);
  }, [syncToCloudIfNeeded]);

  const refreshAuthAndCloud = useCallback(async () => {
    const cfg = getSupabaseConfig();
    setHasSupabaseConfigured(Boolean(cfg));
    const client = getSupabaseClient();
    if (!client) {
      setCloudUser(null);
      setSyncState('local_only');
      return;
    }

    try {
      const { data } = await client.auth.getUser();
      const user = data.user ?? null;
      setCloudUser(user);
      if (user) {
        setSyncState('syncing');
        setSyncError(null);
        const cloudDb = await pullCloudDatabase(user);
        if (cloudDb) {
          setDb(cloudDb);
          saveLocalDatabase(cloudDb);
        } else {
          const currentLocal = loadLocalDatabase();
          await pushCloudDatabase(user, currentLocal);
        }
        setSyncState('synced');
      } else {
        setSyncState('local_only');
      }
    } catch (err) {
      setSyncState('error');
      setSyncError(err instanceof Error ? err.message : 'Không kết nối được đám mây');
    }
  }, []);

  useEffect(() => {
    refreshAuthAndCloud();
  }, [refreshAuthAndCloud]);

  const forcePushToCloud = useCallback(async () => {
    if (!cloudUser) return;
    setSyncState('syncing');
    setSyncError(null);
    try {
      await pushCloudDatabase(cloudUser, db);
      setSyncState('synced');
    } catch (err) {
      setSyncState('error');
      setSyncError(err instanceof Error ? err.message : 'Lỗi đồng bộ đám mây');
    }
  }, [cloudUser, db]);

  const signOutCloud = useCallback(async () => {
    const client = getSupabaseClient();
    if (client) {
      await client.auth.signOut();
    }
    setCloudUser(null);
    setSyncState('local_only');
    setSyncError(null);
  }, []);

  const updateProfile = useCallback(
    (profile: TeacherProfile) => {
      commitDb((prev) => ({ ...prev, profile }));
    },
    [commitDb]
  );

  const upsertClass = useCallback(
    (cls: ClassGroup) => {
      commitDb((prev) => {
        const exists = prev.classes.some((c) => c.id === cls.id);
        const classes = exists
          ? prev.classes.map((c) => (c.id === cls.id ? cls : c))
          : [...prev.classes, cls];

        // Cập nhật lại học phí các buổi đã chấm nếu giáo viên đổi đơn giá lớp (trừ học sinh giá riêng)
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
                ? { ...a, classId: stu.classId, sessionFee: calculateSessionFee(a.status, stu, cls) }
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
      const created: Student[] = [];

      lines.forEach((line, idx) => {
        // Hỗ trợ gõ: "1. Nguyễn Minh Khang - 0908123456" hoặc chỉ "Nguyễn Minh Khang"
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
          billingMode: 'monthly',
          active: true,
          joinedAt: today,
        });
      });

      if (created.length === 0) return 0;
      commitDb((prev) => ({
        ...prev,
        students: [...prev.students, ...created],
      }));
      return created.length;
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

        // Chu trình 1 chạm siêu dễ nhớ: Trống -> Đi học (✓) -> Nửa buổi (½) -> Nghỉ (P - 0đ) -> [Nghỉ K.Phép nếu lớp có bật] -> Trống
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

  const quickSettleStudentMonth = useCallback(
    (summary: StudentMonthlyBillingSummary, method: PaymentMethod = 'transfer') => {
      if (summary.remainingDue <= 0) return;
      commitDb((prev) => ({
        ...prev,
        payments: [
          ...prev.payments,
          {
            id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            studentId: summary.student.id,
            classId: summary.classGroup.id,
            month: summary.month,
            date: getTodayISO(),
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

  const resetToSampleData = useCallback(() => {
    commitDb(() => createSampleDatabase());
  }, [commitDb]);

  const resetToBlankData = useCallback(() => {
    commitDb((prev) => ({
      profile: prev.profile,
      classes: [],
      students: [],
      attendance: [],
      adjustments: [],
      payments: [],
      expenses: [],
      updatedAt: new Date().toISOString(),
    }));
  }, [commitDb]);

  const importDatabaseJson = useCallback(
    (newDb: AppDatabase) => {
      commitDb(() => newDb);
    },
    [commitDb]
  );

  return (
    <AppContext.Provider
      value={{
        db,
        cloudUser,
        syncState,
        syncError,
        hasSupabaseConfigured,
        refreshAuthAndCloud,
        forcePushToCloud,
        signOutCloud,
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
        deletePayment,
        addExpense,
        deleteExpense,
        resetToSampleData,
        resetToBlankData,
        importDatabaseJson,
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

export type AttendanceStatus = 'full' | 'half' | 'excused' | 'unexcused';

export type BillingMode = 'monthly' | 'fixed_monthly' | 'daily';

export type StudentColor =
  | 'blue'
  | 'emerald'
  | 'violet'
  | 'amber'
  | 'rose'
  | 'cyan'
  | 'fuchsia'
  | 'orange';

export type PaymentType = 'monthly_settlement' | 'daily_single' | 'partial';

export type PaymentMethod = 'transfer' | 'cash';

export type ExpenseCategory =
  | 'printing'
  | 'rent_utilities'
  | 'snacks_rewards'
  | 'supplies'
  | 'other';

export interface ClassGroup {
  id: string;
  name: string;
  subject: string;
  /** 0 = CN, 1 = T2, 2 = T3, 3 = T4, 4 = T5, 5 = T6, 6 = T7 */
  weekdays: number[];
  timeSlot: string;
  fullSessionFee: number;
  halfSessionFee: number;
  fixedMonthlyFee?: number;
  chargeUnexcusedAbsence: boolean;
  color: 'indigo' | 'emerald' | 'amber' | 'rose' | 'cyan';
  defaultAssistantTeacher?: string;
  note?: string;
}

export interface Student {
  id: string;
  classId: string;
  fullName: string;
  nickname?: string;
  parentName: string;
  parentPhone: string;
  billingMode: BillingMode;
  customFullFee?: number;
  customHalfFee?: number;
  customFixedMonthlyFee?: number;
  color?: StudentColor;
  active: boolean;
  joinedAt: string;
  note?: string;
}

export interface AttendanceRecord {
  id: string; // `${studentId}_${date}`
  classId: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  checkInTime?: string;
  checkOutTime?: string;
  durationMinutes?: number;
  sessionFee: number;
  paidInline: boolean;
  note?: string;
}

export interface MonthlyAdjustment {
  id: string; // `${studentId}_${month}`
  studentId: string;
  month: string; // YYYY-MM
  /** Dương (+): cộng thêm tiền sách/tài liệu; Âm (-): giảm học phí/ưu đãi */
  amount: number;
  note?: string;
}

export interface ClassSessionInfo {
  id: string; // `${classId}_${date}`
  classId: string;
  date: string; // YYYY-MM-DD
  assistantTeacher?: string;
  sessionNote?: string;
}

export interface PaymentRecord {
  id: string;
  studentId: string;
  classId: string;
  month: string; // YYYY-MM
  date: string; // YYYY-MM-DD
  amount: number;
  type: PaymentType;
  method: PaymentMethod;
  attendanceId?: string;
  note?: string;
}

export interface ExpenseRecord {
  id: string;
  date: string; // YYYY-MM-DD
  month: string; // YYYY-MM
  category: ExpenseCategory;
  title: string;
  amount: number;
  classId?: string;
  note?: string;
}

export interface TeacherProfile {
  teacherName: string;
  centerName: string;
  phone: string;
  bankCode: string;
  bankAccountNo: string;
  bankAccountName: string;
  transferPrefix: string;
  assistantTeachers?: string[];
}

export interface AppDatabase {
  profile: TeacherProfile;
  classes: ClassGroup[];
  students: Student[];
  attendance: AttendanceRecord[];
  adjustments?: MonthlyAdjustment[];
  classSessions?: ClassSessionInfo[];
  payments: PaymentRecord[];
  expenses: ExpenseRecord[];
  updatedAt: string;
}

export interface StudentMonthlyBillingSummary {
  student: Student;
  classGroup: ClassGroup;
  month: string;
  fullCount: number;
  halfCount: number;
  excusedCount: number;
  unexcusedCount: number;
  totalSessions: number;
  unitFullFee: number;
  sessionTuition: number;
  /** > 0: Nợ cũ tháng trước chuyển sang; < 0: Đóng dư tháng trước trừ bớt */
  carryOverDebt: number;
  /** + Phụ thu tài liệu/sách hoặc - Giảm học phí trong tháng */
  adjustmentAmount: number;
  adjustmentNote?: string;
  /** Phí phát sinh riêng trong tháng này (chưa tính nợ cũ) */
  monthBilledOnly: number;
  /** Tổng cần đóng kỳ này (đã cộng nợ cũ / trừ tiền dư + điều chỉnh) */
  totalBilled: number;
  paidDailyAmount: number;
  paidSettlementAmount: number;
  totalPaid: number;
  remainingDue: number;
  records: AttendanceRecord[];
  payments: PaymentRecord[];
}

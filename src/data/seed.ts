import {
  AppDatabase,
  AttendanceRecord,
  MonthlyAdjustment,
  PaymentRecord,
  TeacherProfile,
} from '../types';
import {
  getCurrentMonthISO,
  getDatesOfClassInMonth,
  getTodayISO,
  removeVietnameseTones,
  shiftMonthISO,
} from '../utils/format';

export function createBlankDatabase(
  profileOverrides?: Partial<TeacherProfile>
): AppDatabase {
  const teacherName = profileOverrides?.teacherName?.trim() || 'Giáo viên';
  const centerName =
    profileOverrides?.centerName?.trim() || `Lớp Học ${teacherName}`;
  const defaultAccountName = removeVietnameseTones(teacherName).toUpperCase();

  return {
    profile: {
      teacherName,
      centerName,
      phone: profileOverrides?.phone?.trim() || '',
      bankCode: profileOverrides?.bankCode || 'MB',
      bankAccountNo: profileOverrides?.bankAccountNo || '',
      bankAccountName: profileOverrides?.bankAccountName || defaultAccountName,
      transferPrefix: profileOverrides?.transferPrefix || 'HP',
    },
    classes: [],
    students: [],
    attendance: [],
    adjustments: [],
    payments: [],
    expenses: [],
    updatedAt: new Date().toISOString(),
  };
}

export function createSampleDatabase(
  profileOverrides?: Partial<TeacherProfile>
): AppDatabase {
  const currentMonth = getCurrentMonthISO();
  const prevMonth = shiftMonthISO(currentMonth, -1);
  const today = getTodayISO();

  const teacherName = profileOverrides?.teacherName?.trim() || 'Giáo viên';
  const centerName =
    profileOverrides?.centerName?.trim() || `Lớp Học ${teacherName}`;

  const classes = [
    {
      id: 'cls-eng-kids',
      name: 'Tiếng Anh Giao Tiếp (Gói 10 buổi)',
      subject: 'Tiếng Anh',
      weekdays: [1, 3, 5],
      timeSlot: '17:30 - 19:00',
      fullSessionFee: 100000,
      halfSessionFee: 50000,
      defaultBillingMode: 'package' as const,
      defaultPackageSessions: 10,
      defaultPackageFee: 1000000,
      chargeUnexcusedAbsence: false,
      color: 'indigo' as const,
      note: 'Thu trước theo gói 10 buổi, điểm danh trừ dần tự động.',
    },
    {
      id: 'cls-math-3',
      name: 'Toán Cơ Bản Lớp 6 (T3 - T5 - T7)',
      subject: 'Toán',
      weekdays: [2, 4, 6],
      timeSlot: '18:00 - 19:30',
      fullSessionFee: 80000,
      halfSessionFee: 40000,
      defaultBillingMode: 'monthly' as const,
      chargeUnexcusedAbsence: false,
      color: 'emerald' as const,
      note: 'Tính theo số buổi thực học cuối tháng thu.',
    },
  ];

  const students = [
    {
      id: 'stu-1',
      classId: 'cls-eng-kids',
      fullName: 'Nguyễn Minh Khang',
      parentName: 'Chị Lan (Mẹ)',
      parentPhone: '0908123456',
      billingMode: 'package' as const,
      packageSessions: 10,
      customPackageFee: 1000000,
      active: true,
      joinedAt: `${prevMonth}-01`,
      note: 'Đang còn 1.5 buổi trong gói -> Hệ thống báo Sắp hết gói',
    },
    {
      id: 'stu-2',
      classId: 'cls-eng-kids',
      fullName: 'Trần Bảo Ngọc',
      parentName: 'Chị Hương (Mẹ)',
      parentPhone: '0919234567',
      billingMode: 'package' as const,
      packageSessions: 10,
      customPackageFee: 1000000,
      active: true,
      joinedAt: `${currentMonth}-01`,
      note: 'Mới đóng gói 10 buổi đầu tháng',
    },
    {
      id: 'stu-3',
      classId: 'cls-eng-kids',
      fullName: 'Lê Hoàng Gia Huy',
      parentName: 'Anh Tuấn (Bố)',
      parentPhone: '0987654321',
      billingMode: 'package' as const,
      packageSessions: 10,
      customPackageFee: 1000000,
      initialPrepaidSessions: 5,
      active: true,
      joinedAt: `${currentMonth}-01`,
      note: 'Đã học vượt 1 buổi qua gói cũ -> Cần đóng gói mới (tự trừ bù)',
    },
    {
      id: 'stu-4',
      classId: 'cls-math-3',
      fullName: 'Phạm Hà My',
      parentName: 'Chị Thảo (Mẹ)',
      parentPhone: '0933445566',
      billingMode: 'monthly' as const,
      active: true,
      joinedAt: `${currentMonth}-01`,
    },
    {
      id: 'stu-5',
      classId: 'cls-math-3',
      fullName: 'Võ Đức Anh',
      parentName: 'Chị Mai (Mẹ)',
      parentPhone: '0977889900',
      billingMode: 'monthly' as const,
      active: true,
      joinedAt: `${currentMonth}-01`,
    },
  ];

  const attendance: AttendanceRecord[] = [];
  const payments: PaymentRecord[] = [];
  const adjustments: MonthlyAdjustment[] = [
    {
      id: `stu-4_${currentMonth}`,
      studentId: 'stu-4',
      month: currentMonth,
      amount: 50000,
      note: 'Tiền photo sách bài tập',
    },
  ];

  // Minh Khang đã đóng 1 gói 10 buổi tháng trước, học hết 8.5 buổi -> còn 1.5 buổi (Cảnh báo Sắp hết gói!)
  payments.push({
    id: 'pay-pkg-stu1',
    studentId: 'stu-1',
    classId: 'cls-eng-kids',
    month: prevMonth,
    date: `${prevMonth}-02`,
    amount: 1000000,
    type: 'package_purchase',
    method: 'transfer',
    packageSessions: 10,
    packageBaseAmount: 1000000,
    note: 'Đóng gói khóa học 10 buổi',
  });

  // Bảo Ngọc mới đóng gói 10 buổi tháng này
  payments.push({
    id: 'pay-pkg-stu2',
    studentId: 'stu-2',
    classId: 'cls-eng-kids',
    month: currentMonth,
    date: `${currentMonth}-01`,
    amount: 1000000,
    type: 'package_purchase',
    method: 'transfer',
    packageSessions: 10,
    packageBaseAmount: 1000000,
    note: 'Đóng gói khóa học 10 buổi',
  });

  const prevEngDates = getDatesOfClassInMonth(prevMonth, [1, 3, 5]).slice(-3);
  prevEngDates.forEach((date) => {
    attendance.push({
      id: `stu-1_${date}`,
      classId: 'cls-eng-kids',
      studentId: 'stu-1',
      date,
      status: 'full',
      sessionFee: 0,
      paidInline: false,
    });
  });

  const engDates = getDatesOfClassInMonth(currentMonth, [1, 3, 5]).filter(
    (d) => d <= today
  );
  const sampleEngDates =
    engDates.length >= 6
      ? engDates.slice(0, 6)
      : getDatesOfClassInMonth(currentMonth, [1, 3, 5]).slice(0, 6);

  sampleEngDates.forEach((date, idx) => {
    // Minh Khang: tháng trước 3 buổi + tháng này 5.5 buổi = 8.5 buổi -> còn 1.5 buổi!
    const khangStatus = idx === 5 ? 'half' : 'full';
    attendance.push({
      id: `stu-1_${date}`,
      classId: 'cls-eng-kids',
      studentId: 'stu-1',
      date,
      status: khangStatus,
      sessionFee: 0,
      paidInline: false,
    });

    // Bảo Ngọc: học 4 buổi, nghỉ 2 buổi -> còn 6 buổi
    const ngocStatus = idx >= 4 ? 'excused' : 'full';
    attendance.push({
      id: `stu-2_${date}`,
      classId: 'cls-eng-kids',
      studentId: 'stu-2',
      date,
      status: ngocStatus,
      sessionFee: 0,
      paidInline: false,
    });

    // Gia Huy: có sẵn 5 buổi đầu kỳ, học 6 buổi -> âm -1 buổi (Quá gói -> Cần đóng gói mới!)
    attendance.push({
      id: `stu-3_${date}`,
      classId: 'cls-eng-kids',
      studentId: 'stu-3',
      date,
      status: 'full',
      sessionFee: 0,
      paidInline: false,
    });
  });

  const mathDates = getDatesOfClassInMonth(currentMonth, [2, 4, 6]).slice(0, 6);
  mathDates.forEach((date) => {
    attendance.push({
      id: `stu-4_${date}`,
      classId: 'cls-math-3',
      studentId: 'stu-4',
      date,
      status: 'full',
      sessionFee: 80000,
      paidInline: false,
    });
    attendance.push({
      id: `stu-5_${date}`,
      classId: 'cls-math-3',
      studentId: 'stu-5',
      date,
      status: 'full',
      sessionFee: 80000,
      paidInline: false,
    });
  });

  payments.push({
    id: 'pay-settle-stu5',
    studentId: 'stu-5',
    classId: 'cls-math-3',
    month: currentMonth,
    date: today,
    amount: mathDates.length * 80000,
    type: 'monthly_settlement',
    method: 'transfer',
    note: 'Phụ huynh chuyển khoản đủ qua QR',
  });

  const expenses = [
    {
      id: 'exp-1',
      date: `${currentMonth}-03`,
      month: currentMonth,
      category: 'printing' as const,
      title: 'Photo đề ôn tập tháng cho 2 lớp',
      amount: 150000,
    },
  ];

  return {
    profile: {
      teacherName,
      centerName,
      phone: profileOverrides?.phone || '',
      bankCode: profileOverrides?.bankCode || 'MB',
      bankAccountNo: profileOverrides?.bankAccountNo || '',
      bankAccountName:
        profileOverrides?.bankAccountName ||
        removeVietnameseTones(teacherName).toUpperCase(),
      transferPrefix: profileOverrides?.transferPrefix || 'HP',
    },
    classes,
    students,
    attendance,
    adjustments,
    payments,
    expenses,
    updatedAt: new Date().toISOString(),
  };
}

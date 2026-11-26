import { AppDatabase, AttendanceRecord, MonthlyAdjustment, PaymentRecord } from '../types';
import {
  getCurrentMonthISO,
  getDatesOfClassInMonth,
  getTodayISO,
  shiftMonthISO,
} from '../utils/format';

export function createSampleDatabase(): AppDatabase {
  const currentMonth = getCurrentMonthISO();
  const prevMonth = shiftMonthISO(currentMonth, -1);
  const today = getTodayISO();

  const classes = [
    {
      id: 'cls-eng-kids',
      name: 'Tiếng Anh Lớp 5 (T2 - T4 - T6)',
      subject: 'Tiếng Anh',
      weekdays: [1, 3, 5],
      timeSlot: '17:30 - 19:00',
      fullSessionFee: 100000,
      halfSessionFee: 50000,
      chargeUnexcusedAbsence: false,
      color: 'indigo' as const,
      note: 'Nghỉ báo trước được trừ tiền học phí.',
    },
    {
      id: 'cls-math-3',
      name: 'Toán Cơ Bản Lớp 6 (T3 - T5 - T7)',
      subject: 'Toán',
      weekdays: [2, 4, 6],
      timeSlot: '18:00 - 19:30',
      fullSessionFee: 80000,
      halfSessionFee: 40000,
      chargeUnexcusedAbsence: false,
      color: 'emerald' as const,
      note: 'Luyện đề cơ bản & bám sát trên lớp.',
    },
  ];

  const students = [
    {
      id: 'stu-1',
      classId: 'cls-eng-kids',
      fullName: 'Nguyễn Minh Khang',
      parentName: 'Chị Lan (Mẹ)',
      parentPhone: '0908123456',
      billingMode: 'monthly' as const,
      active: true,
      joinedAt: `${prevMonth}-01`,
    },
    {
      id: 'stu-2',
      classId: 'cls-eng-kids',
      fullName: 'Trần Bảo Ngọc',
      parentName: 'Chị Hương (Mẹ)',
      parentPhone: '0919234567',
      billingMode: 'monthly' as const,
      active: true,
      joinedAt: `${currentMonth}-01`,
      note: 'Thứ 6 về sớm học đàn tính nửa buổi',
    },
    {
      id: 'stu-3',
      classId: 'cls-eng-kids',
      fullName: 'Lê Hoàng Gia Huy',
      parentName: 'Anh Tuấn (Bố)',
      parentPhone: '0987654321',
      billingMode: 'daily' as const,
      active: true,
      joinedAt: `${currentMonth}-01`,
      note: 'Đóng tiền lẻ từng buổi',
    },
    {
      id: 'stu-4',
      classId: 'cls-eng-kids',
      fullName: 'Phạm Hà My',
      parentName: 'Chị Thảo (Mẹ)',
      parentPhone: '0933445566',
      billingMode: 'monthly' as const,
      customFullFee: 80000,
      customHalfFee: 40000,
      active: true,
      joinedAt: `${currentMonth}-01`,
      note: 'Ưu đãi con đồng nghiệp 80k/buổi',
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
    {
      id: 'stu-6',
      classId: 'cls-math-3',
      fullName: 'Đặng Ngọc Khánh Vy',
      parentName: 'Chị Yến (Mẹ)',
      parentPhone: '0966112233',
      billingMode: 'monthly' as const,
      active: true,
      joinedAt: `${currentMonth}-01`,
    },
  ];

  const attendance: AttendanceRecord[] = [];
  const payments: PaymentRecord[] = [];
  const adjustments: MonthlyAdjustment[] = [
    {
      id: `stu-1_${currentMonth}`,
      studentId: 'stu-1',
      month: currentMonth,
      amount: 50000,
      note: 'Tiền in sách bài tập đầu kỳ',
    },
  ];

  // Tạo 2 buổi nợ cũ tháng trước của bé Bảo Ngọc (200k chưa đóng để minh hoạ gối nợ cũ)
  const prevDates = getDatesOfClassInMonth(prevMonth, [1, 3, 5]).slice(-2);
  prevDates.forEach((date) => {
    attendance.push({
      id: `stu-2_${date}`,
      classId: 'cls-eng-kids',
      studentId: 'stu-2',
      date,
      status: 'full',
      sessionFee: 100000,
      paidInline: false,
    });
  });

  // Dữ liệu điểm danh từ đầu tháng đến hôm nay
  const engDates = getDatesOfClassInMonth(currentMonth, [1, 3, 5]).filter((d) => d <= today);
  engDates.slice(0, 7).forEach((date, idx) => {
    const khangStatus = idx === 3 ? 'excused' : 'full';
    attendance.push({
      id: `stu-1_${date}`,
      classId: 'cls-eng-kids',
      studentId: 'stu-1',
      date,
      status: khangStatus,
      sessionFee: khangStatus === 'full' ? 100000 : 0,
      paidInline: false,
      note: khangStatus === 'excused' ? 'Mẹ xin nghỉ ốm' : undefined,
    });

    const ngocStatus = idx === 2 ? 'half' : idx === 4 ? 'excused' : 'full';
    attendance.push({
      id: `stu-2_${date}`,
      classId: 'cls-eng-kids',
      studentId: 'stu-2',
      date,
      status: ngocStatus,
      sessionFee: ngocStatus === 'full' ? 100000 : ngocStatus === 'half' ? 50000 : 0,
      paidInline: false,
    });

    const huyPaid = idx < 5;
    const attId = `stu-3_${date}`;
    attendance.push({
      id: attId,
      classId: 'cls-eng-kids',
      studentId: 'stu-3',
      date,
      status: 'full',
      sessionFee: 100000,
      paidInline: huyPaid,
    });
    if (huyPaid) {
      payments.push({
        id: `pay-inline-${attId}`,
        studentId: 'stu-3',
        classId: 'cls-eng-kids',
        month: currentMonth,
        date,
        amount: 100000,
        type: 'daily_single',
        method: 'cash',
        attendanceId: attId,
        note: `Thu lẻ ngày ${date.slice(8, 10)}/${date.slice(5, 7)}`,
      });
    }

    attendance.push({
      id: `stu-4_${date}`,
      classId: 'cls-eng-kids',
      studentId: 'stu-4',
      date,
      status: 'full',
      sessionFee: 80000,
      paidInline: false,
    });
  });

  const mathDates = getDatesOfClassInMonth(currentMonth, [2, 4, 6]).filter((d) => d <= today);
  mathDates.slice(0, 6).forEach((date) => {
    attendance.push({
      id: `stu-5_${date}`,
      classId: 'cls-math-3',
      studentId: 'stu-5',
      date,
      status: 'full',
      sessionFee: 80000,
      paidInline: false,
    });
    attendance.push({
      id: `stu-6_${date}`,
      classId: 'cls-math-3',
      studentId: 'stu-6',
      date,
      status: 'full',
      sessionFee: 80000,
      paidInline: false,
    });
  });

  if (mathDates.length > 0) {
    const ducAnhTotal = Math.min(6, mathDates.length) * 80000;
    payments.push({
      id: 'pay-settle-stu5',
      studentId: 'stu-5',
      classId: 'cls-math-3',
      month: currentMonth,
      date: today,
      amount: ducAnhTotal,
      type: 'monthly_settlement',
      method: 'transfer',
      note: 'Phụ huynh chuyển khoản đủ qua QR',
    });
  }

  const expenses = [
    {
      id: 'exp-1',
      date: `${currentMonth}-03`,
      month: currentMonth,
      category: 'printing' as const,
      title: 'Photo đề ôn tập tháng cho 2 lớp',
      amount: 150000,
    },
    {
      id: 'exp-2',
      date: `${currentMonth}-12`,
      month: currentMonth,
      category: 'rent_utilities' as const,
      title: 'Tiền điện điều hoà & nước uống lớp học',
      amount: 300000,
    },
  ];

  return {
    profile: {
      teacherName: 'Cô Minh Thư',
      centerName: 'Lớp Dạy Thêm Cô Minh Thư',
      phone: '0912 345 678',
      bankCode: 'MB',
      bankAccountNo: '0912345678',
      bankAccountName: 'NGUYEN MINH THU',
      transferPrefix: 'HP',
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

import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  PiggyBank,
  Plus,
  ReceiptText,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ExpenseCategory } from '../types';
import {
  computeMonthlyStudentSummaries,
  EXPENSE_CATEGORY_LABELS,
  formatMonthLabel,
  formatShortDate,
  formatVND,
  getCurrentMonthISO,
  getTodayISO,
} from '../utils/format';

const QUICK_EXPENSE_AMOUNTS = [50000, 100000, 150000, 200000, 300000, 500000];

export const CashflowAndExpensesTab: React.FC = () => {
  const { db, addExpense, deleteExpense } = useApp();
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthISO());

  // Form nhập chi phí siêu gọn
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('printing');

  const summaries = useMemo(
    () => computeMonthlyStudentSummaries(db, selectedMonth),
    [db, selectedMonth]
  );

  const monthPayments = useMemo(
    () =>
      db.payments
        .filter((p) => p.month === selectedMonth)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [db.payments, selectedMonth]
  );

  const monthExpenses = useMemo(
    () =>
      db.expenses
        .filter((e) => e.month === selectedMonth || e.date.startsWith(selectedMonth))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [db.expenses, selectedMonth]
  );

  const stats = useMemo(() => {
    const expectedTuition = summaries.reduce((acc, s) => acc + s.totalBilled, 0);
    const collectedTuition = monthPayments.reduce((acc, p) => acc + p.amount, 0);
    const remainingReceivable = summaries.reduce((acc, s) => acc + s.remainingDue, 0);
    const totalExpenses = monthExpenses.reduce((acc, e) => acc + e.amount, 0);
    const netIncome = collectedTuition - totalExpenses;

    return {
      expectedTuition,
      collectedTuition,
      remainingReceivable,
      totalExpenses,
      netIncome,
    };
  }, [summaries, monthPayments, monthExpenses]);

  const classBreakdown = useMemo(() => {
    return db.classes.map((cls) => {
      const clsSummaries = summaries.filter((s) => s.classGroup.id === cls.id);
      const billed = clsSummaries.reduce((a, s) => a + s.totalBilled, 0);
      const paid = clsSummaries.reduce((a, s) => a + s.totalPaid, 0);
      const due = clsSummaries.reduce((a, s) => a + s.remainingDue, 0);
      return { cls, billed, paid, due, studentCount: clsSummaries.length };
    });
  }, [db.classes, summaries]);

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Math.round(Number(expAmount) || 0);
    if (!expTitle.trim() || amount <= 0) return;

    const today = getTodayISO();
    const dateForMonth = today.startsWith(selectedMonth)
      ? today
      : `${selectedMonth}-15`;

    addExpense({
      date: dateForMonth,
      month: selectedMonth,
      category: expCategory,
      title: expTitle.trim(),
      amount,
    });

    setExpTitle('');
    setExpAmount('');
  };

  const studentMap = useMemo(
    () => new Map(db.students.map((s) => [s.id, s])),
    [db.students]
  );

  return (
    <div className="space-y-5">
      {/* Tiêu đề & Chọn tháng */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
            Sổ Thu - Chi & Thu Nhập Thực Nhận
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Tổng hợp số tiền phụ huynh đã đóng, trừ chi phí lớp học (photo, điện nước...) để ra tiền thực nhận.
          </p>
        </div>
        <input
          type="month"
          value={selectedMonth}
          onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
          className="px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm sm:text-base font-extrabold text-indigo-700 self-start sm:self-center"
        />
      </div>

      {/* 4 Ô Tổng kết Tài chính rõ ràng */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>TỔNG CẦN THU KỲ NÀY</span>
            <Wallet className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">
            {formatVND(stats.expectedTuition)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Còn chưa đóng:{' '}
            <strong className="text-rose-600">
              {formatVND(stats.remainingReceivable)}
            </strong>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-emerald-200 p-4 shadow-sm bg-gradient-to-br from-emerald-50/70 to-white">
          <div className="flex items-center justify-between text-xs font-bold text-emerald-700">
            <span>ĐÃ THU VÀO TÚI</span>
            <ArrowUpRight className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-2">
            +{formatVND(stats.collectedTuition)}
          </div>
          <div className="text-xs text-emerald-700 mt-1">
            {monthPayments.length} lượt đóng tiền
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-amber-200 p-4 shadow-sm bg-gradient-to-br from-amber-50/70 to-white">
          <div className="flex items-center justify-between text-xs font-bold text-amber-800">
            <span>CHI PHÍ LỚP HỌC</span>
            <ArrowDownRight className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-extrabold text-amber-700 mt-2">
            -{formatVND(stats.totalExpenses)}
          </div>
          <div className="text-xs text-amber-800 mt-1">
            {monthExpenses.length} khoản chi trong tháng
          </div>
        </div>

        <div className="bg-indigo-600 rounded-2xl p-4 shadow-sm text-white">
          <div className="flex items-center justify-between text-xs font-bold text-indigo-100">
            <span>TIỀN THỰC NHẬN CÒN LẠI</span>
            <PiggyBank className="w-4 h-4 text-indigo-200" />
          </div>
          <div className="text-2xl font-extrabold mt-2">
            {formatVND(stats.netIncome)}
          </div>
          <div className="text-xs text-indigo-100 mt-1">
            = Đã thu ({formatVND(stats.collectedTuition)}) − Chi phí
          </div>
        </div>
      </div>

      {/* Thống kê gọn theo từng Lớp */}
      {classBreakdown.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm">
          <h3 className="text-base font-extrabold text-slate-900 mb-3">
            Tình hình thu tiền theo từng Lớp ({formatMonthLabel(selectedMonth)})
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 text-left font-bold">Lớp học</th>
                  <th className="py-2.5 px-3 text-center font-bold">Sĩ số</th>
                  <th className="py-2.5 px-3 text-right font-bold">Tổng cần thu</th>
                  <th className="py-2.5 px-3 text-right font-bold">Đã thu</th>
                  <th className="py-2.5 px-3 text-right font-bold">Còn nợ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {classBreakdown.map((row) => (
                  <tr key={row.cls.id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-3 font-bold text-slate-900">
                      {row.cls.name}
                    </td>
                    <td className="py-3 px-3 text-center text-slate-600">
                      {row.studentCount} em
                    </td>
                    <td className="py-3 px-3 text-right font-semibold">
                      {formatVND(row.billed)}
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-emerald-700">
                      {formatVND(row.paid)}
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-rose-600">
                      {formatVND(row.due)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2 Cột: Ghi chi phí nhanh + Lịch sử thu tiền */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Cột trái: Ghi chi phí chỉ cần 2 ô */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <ReceiptText className="w-5 h-5 text-amber-600" />
            <h3 className="text-base font-extrabold text-slate-900">
              Ghi Chi Phí Lớp Học (Photo, Điện nước, Quà...)
            </h3>
          </div>

          <form
            onSubmit={handleAddExpense}
            className="bg-amber-50/50 border border-amber-200/80 rounded-xl p-4 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Chi việc gì? *
                </label>
                <input
                  type="text"
                  required
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  placeholder="VD: Photo đề ôn tập, Tiền điện..."
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Loại chi phí
                </label>
                <select
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
                  className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-semibold"
                >
                  {(Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[]).map(
                    (cat) => (
                      <option key={cat} value={cat}>
                        {EXPENSE_CATEGORY_LABELS[cat]}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Số tiền chi (VNĐ) *
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {QUICK_EXPENSE_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setExpAmount(String(amt))}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                      Number(expAmount) === amt
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-amber-400'
                    }`}
                  >
                    {amt / 1000}k
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  required
                  min={1000}
                  step={1000}
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder="Nhập số tiền..."
                  className="flex-1 px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-extrabold text-amber-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold shadow-sm transition shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  Ghi Chi Phí
                </button>
              </div>
            </div>
          </form>

          {/* Danh sách đã chi */}
          <div className="divide-y divide-slate-100">
            {monthExpenses.length === 0 ? (
              <div className="py-6 text-center text-sm text-slate-400">
                Chưa có khoản chi nào trong {formatMonthLabel(selectedMonth)}.
              </div>
            ) : (
              monthExpenses.map((exp) => (
                <div
                  key={exp.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {exp.title}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {EXPENSE_CATEGORY_LABELS[exp.category]} • {formatShortDate(exp.date)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-extrabold text-amber-700">
                      -{formatVND(exp.amount)}
                    </span>
                    <button
                      onClick={() => deleteExpense(exp.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Xoá khoản chi"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Cột phải: Lịch sử phụ huynh đã đóng */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-3">
          <h3 className="text-base font-extrabold text-slate-900">
            Lịch sử Phụ huynh đã đóng ({monthPayments.length})
          </h3>
          <div className="divide-y divide-slate-100 max-h-[440px] overflow-y-auto pr-1">
            {monthPayments.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-400">
                Chưa có khoản thu nào trong tháng này.
              </div>
            ) : (
              monthPayments.map((pay) => {
                const stu = studentMap.get(pay.studentId);
                return (
                  <div
                    key={pay.id}
                    className="py-2.5 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        {stu?.fullName || 'Học sinh'}
                      </div>
                      <div className="text-xs text-slate-500">
                        {formatShortDate(pay.date)} •{' '}
                        {pay.method === 'transfer' ? 'Chuyển khoản' : 'Tiền mặt'}
                        {pay.packageSessions ? ` • Gói +${pay.packageSessions} buổi` : ''}
                      </div>
                    </div>
                    <span className="text-sm font-extrabold text-emerald-700 shrink-0">
                      +{formatVND(pay.amount)}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

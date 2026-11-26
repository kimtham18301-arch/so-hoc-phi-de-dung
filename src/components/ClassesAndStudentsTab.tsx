import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarCheck,
  ChevronDown,
  ClipboardList,
  Clock,
  Edit3,
  Package,
  Phone,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BillingMode, ClassGroup, Student } from '../types';
import {
  formatSessionCount,
  formatVND,
  formatWeekdays,
  getEffectiveStudentFees,
  getTodayISO,
  PRESET_FULL_FEES,
  PRESET_PACKAGE_SESSIONS,
  PRESET_TIME_SLOTS,
  WEEKDAY_LABELS,
  WEEKDAY_ORDER,
} from '../utils/format';

export const ClassesAndStudentsTab: React.FC<{
  onGoToAttendance: (classId: string) => void;
}> = ({ onGoToAttendance }) => {
  const {
    db,
    upsertClass,
    deleteClass,
    upsertStudent,
    addManyStudents,
    deleteStudent,
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('all');
  const [notice, setNotice] = useState<string | null>(null);

  // Form Tạo / Sửa Lớp Học
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassGroup | null>(null);
  const [clsName, setClsName] = useState('');
  const [clsWeekdays, setClsWeekdays] = useState<number[]>([1, 3, 5]);
  const [clsFullFee, setClsFullFee] = useState('100000');
  const [clsHalfFee, setClsHalfFee] = useState('50000');
  const [clsDefaultMode, setClsDefaultMode] = useState<'monthly' | 'package'>(
    'monthly'
  );
  const [clsPkgSessions, setClsPkgSessions] = useState('10');
  const [clsPkgFee, setClsPkgFee] = useState('1000000');
  const [clsTimeSlot, setClsTimeSlot] = useState('17:30 - 19:00');
  const [clsChargeUnexcused, setClsChargeUnexcused] = useState(false);
  const [showAdvancedClass, setShowAdvancedClass] = useState(false);

  // Form Thêm / Sửa 1 Học Sinh
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [stuClassId, setStuClassId] = useState('');
  const [stuFullName, setStuFullName] = useState('');
  const [stuParentName, setStuParentName] = useState('');
  const [stuParentPhone, setStuParentPhone] = useState('');
  const [stuBillingMode, setStuBillingMode] = useState<BillingMode>('monthly');
  const [stuCustomFull, setStuCustomFull] = useState('');
  const [stuCustomFixedMonth, setStuCustomFixedMonth] = useState('');
  const [stuPkgSessions, setStuPkgSessions] = useState('10');
  const [stuCustomPkgFee, setStuCustomPkgFee] = useState('');
  const [stuInitialSessions, setStuInitialSessions] = useState('0');
  const [stuNote, setStuNote] = useState('');

  // Form Dán Nhanh Danh Sách Cả Lớp
  const [bulkModalClassId, setBulkModalClassId] = useState<string | null>(null);
  const [bulkText, setBulkText] = useState('');

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3200);
  };

  const openNewClassModal = () => {
    setEditingClass(null);
    setClsName('');
    setClsWeekdays([1, 3, 5]);
    setClsFullFee('100000');
    setClsHalfFee('50000');
    setClsDefaultMode('monthly');
    setClsPkgSessions('10');
    setClsPkgFee('1000000');
    setClsTimeSlot('17:30 - 19:00');
    setClsChargeUnexcused(false);
    setShowAdvancedClass(false);
    setClassModalOpen(true);
  };

  const openEditClassModal = (cls: ClassGroup) => {
    setEditingClass(cls);
    setClsName(cls.name);
    setClsWeekdays(cls.weekdays);
    setClsFullFee(String(cls.fullSessionFee));
    setClsHalfFee(String(cls.halfSessionFee));
    const isPkg = cls.defaultBillingMode === 'package';
    setClsDefaultMode(isPkg ? 'package' : 'monthly');
    const sessions = cls.defaultPackageSessions ?? 10;
    setClsPkgSessions(String(sessions));
    setClsPkgFee(
      String(cls.defaultPackageFee ?? sessions * cls.fullSessionFee)
    );
    setClsTimeSlot(cls.timeSlot);
    setClsChargeUnexcused(cls.chargeUnexcusedAbsence);
    setShowAdvancedClass(false);
    setClassModalOpen(true);
  };

  const handleSelectFullFeePreset = (fee: number) => {
    setClsFullFee(String(fee));
    const sessions = Math.max(1, Number(clsPkgSessions) || 10);
    setClsPkgFee(String(sessions * fee));
    if (!editingClass) {
      setClsHalfFee(String(Math.round(fee / 2 / 1000) * 1000));
    }
  };

  const handleSaveClass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clsName.trim()) return;
    const full = Math.max(0, Number(clsFullFee) || 0);
    const half =
      clsHalfFee.trim() !== ''
        ? Math.max(0, Number(clsHalfFee) || 0)
        : Math.round(full / 2 / 1000) * 1000;
    const pkgSessions = Math.max(1, Math.round(Number(clsPkgSessions) || 10));
    const pkgFee =
      clsPkgFee.trim() !== ''
        ? Math.max(0, Math.round(Number(clsPkgFee) || 0))
        : pkgSessions * full;

    upsertClass({
      id: editingClass?.id || `cls-${Date.now()}`,
      name: clsName.trim(),
      subject: editingClass?.subject || 'Lớp học thêm',
      weekdays: clsWeekdays.length > 0 ? clsWeekdays : [1, 3, 5],
      timeSlot: clsTimeSlot.trim() || '17:30 - 19:00',
      fullSessionFee: full,
      halfSessionFee: half,
      defaultBillingMode: clsDefaultMode,
      defaultPackageSessions: pkgSessions,
      defaultPackageFee: pkgFee,
      chargeUnexcusedAbsence: clsChargeUnexcused,
      color: editingClass?.color || 'indigo',
    });
    setClassModalOpen(false);
    showNotice('✅ Đã lưu thông tin Lớp học!');
  };

  const toggleWeekday = (day: number) => {
    setClsWeekdays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const applyClassDefaultsToStudentForm = (targetClassId: string) => {
    const cls = db.classes.find((c) => c.id === targetClassId);
    if (!cls) return;
    const mode = cls.defaultBillingMode || 'monthly';
    setStuBillingMode(mode);
    const pkgSize = cls.defaultPackageSessions ?? 10;
    setStuPkgSessions(String(pkgSize));
    setStuCustomPkgFee(
      cls.defaultPackageFee !== undefined
        ? String(cls.defaultPackageFee)
        : String(pkgSize * cls.fullSessionFee)
    );
  };

  const openNewStudentModal = (defaultClassId?: string) => {
    const fallbackClassId = defaultClassId || db.classes[0]?.id || '';
    setEditingStudent(null);
    setStuClassId(fallbackClassId);
    setStuFullName('');
    setStuParentName('');
    setStuParentPhone('');
    setStuCustomFull('');
    setStuCustomFixedMonth('');
    setStuInitialSessions('0');
    setStuNote('');
    applyClassDefaultsToStudentForm(fallbackClassId);
    setStudentModalOpen(true);
  };

  const openEditStudentModal = (stu: Student) => {
    const cls = db.classes.find((c) => c.id === stu.classId);
    const effective = cls ? getEffectiveStudentFees(stu, cls) : null;
    setEditingStudent(stu);
    setStuClassId(stu.classId);
    setStuFullName(stu.fullName);
    setStuParentName(stu.parentName === 'Phụ huynh' ? '' : stu.parentName);
    setStuParentPhone(stu.parentPhone);
    setStuBillingMode(stu.billingMode);
    setStuCustomFull(stu.customFullFee !== undefined ? String(stu.customFullFee) : '');
    setStuCustomFixedMonth(
      stu.customFixedMonthlyFee !== undefined ? String(stu.customFixedMonthlyFee) : ''
    );
    setStuPkgSessions(String(stu.packageSessions ?? effective?.packageSize ?? 10));
    setStuCustomPkgFee(
      stu.customPackageFee !== undefined
        ? String(stu.customPackageFee)
        : effective
        ? String(effective.packageFee)
        : ''
    );
    setStuInitialSessions(String(stu.initialPrepaidSessions ?? 0));
    setStuNote(stu.note || '');
    setStudentModalOpen(true);
  };

  const handleSaveStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stuFullName.trim() || !stuClassId) return;
    const customFull = stuCustomFull.trim() !== '' ? Number(stuCustomFull) : undefined;
    const customHalf =
      customFull !== undefined ? Math.round(customFull / 2 / 1000) * 1000 : undefined;
    const customFixed =
      stuCustomFixedMonth.trim() !== '' ? Number(stuCustomFixedMonth) : undefined;

    const pkgSessions =
      stuBillingMode === 'package'
        ? Math.max(1, Math.round(Number(stuPkgSessions) || 10))
        : undefined;
    const customPackageFee =
      stuBillingMode === 'package' && stuCustomPkgFee.trim() !== ''
        ? Math.max(0, Math.round(Number(stuCustomPkgFee) || 0))
        : undefined;
    const initialPrepaidSessions =
      stuBillingMode === 'package'
        ? Math.round((Number(stuInitialSessions) || 0) * 100) / 100
        : undefined;

    upsertStudent({
      id: editingStudent?.id || `stu-${Date.now()}`,
      classId: stuClassId,
      fullName: stuFullName.trim(),
      parentName: stuParentName.trim() || 'Phụ huynh',
      parentPhone: stuParentPhone.trim(),
      billingMode: stuBillingMode,
      customFullFee: customFull,
      customHalfFee: customHalf,
      customFixedMonthlyFee: customFixed,
      packageSessions: pkgSessions,
      customPackageFee,
      initialPrepaidSessions,
      active: editingStudent?.active ?? true,
      joinedAt: editingStudent?.joinedAt || getTodayISO(),
      note: stuNote.trim() || undefined,
    });
    setStudentModalOpen(false);
    showNotice(`✅ Đã lưu học sinh "${stuFullName.trim()}"!`);
  };

  const handleBulkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkModalClassId || !bulkText.trim()) return;
    const addedCount = addManyStudents(bulkModalClassId, bulkText);
    setBulkModalClassId(null);
    setBulkText('');
    if (addedCount > 0) {
      showNotice(`✅ Đã thêm nhanh ${addedCount} học sinh vào lớp!`);
    }
  };

  const filteredClasses = useMemo(() => {
    if (selectedClassFilter === 'all') return db.classes;
    return db.classes.filter((c) => c.id === selectedClassFilter);
  }, [db.classes, selectedClassFilter]);

  return (
    <div className="space-y-5">
      {notice && (
        <div className="fixed bottom-20 xl:bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white text-sm font-bold px-5 py-3 rounded-full shadow-xl">
          {notice}
        </div>
      )}

      {/* Thanh tiêu đề & Nút tạo mới to rõ */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
            Danh Sách Lớp Học & Học Sinh
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Hỗ trợ thu theo buổi cuối tháng hoặc <strong>Gói số buổi / Khóa học</strong> (đóng trước N buổi, điểm danh trừ dần).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={openNewClassModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            Tạo Lớp Mới
          </button>
          {db.classes.length > 0 && (
            <>
              <button
                onClick={() => openNewStudentModal()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm transition"
              >
                <UserPlus className="w-4 h-4" />
                Thêm 1 Học Sinh
              </button>
              <button
                onClick={() => {
                  setBulkModalClassId(db.classes[0].id);
                  setBulkText('');
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold transition"
              >
                <ClipboardList className="w-4 h-4 text-indigo-600" />
                Dán Danh Sách Nhiều Em
              </button>
            </>
          )}
        </div>
      </div>

      {/* Tìm kiếm */}
      {db.classes.length > 0 && (
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm tên học sinh hoặc SĐT phụ huynh..."
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <select
            value={selectedClassFilter}
            onChange={(e) => setSelectedClassFilter(e.target.value)}
            className="px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-700"
          >
            <option value="all">Tất cả lớp ({db.classes.length} lớp)</option>
            {db.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Khi chưa có lớp */}
      {db.classes.length === 0 && (
        <div className="bg-white rounded-2xl border-2 border-dashed border-slate-300 p-10 text-center space-y-3">
          <BookOpen className="w-12 h-12 text-indigo-500 mx-auto" />
          <h3 className="text-lg font-extrabold text-slate-800">Chưa có lớp học nào</h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Bấm nút bên dưới để tạo lớp học đầu tiên (ví dụ: Toán Lớp 6, Tiếng Anh Giao Tiếp...).
          </p>
          <button
            onClick={openNewClassModal}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700"
          >
            <Plus className="w-4 h-4" />
            Tạo lớp đầu tiên ngay
          </button>
        </div>
      )}

      {/* Danh sách từng Lớp */}
      <div className="space-y-5">
        {filteredClasses.map((cls) => {
          const allInClass = db.students.filter((s) => s.active && s.classId === cls.id);
          const studentsInClass = allInClass.filter((s) => {
            if (!searchTerm.trim()) return true;
            const q = searchTerm.toLowerCase();
            return (
              s.fullName.toLowerCase().includes(q) ||
              s.parentName.toLowerCase().includes(q) ||
              s.parentPhone.includes(q)
            );
          });

          const isClassPkg = cls.defaultBillingMode === 'package';
          const clsPkgCount = cls.defaultPackageSessions ?? 10;
          const clsPkgAmount = cls.defaultPackageFee ?? clsPkgCount * cls.fullSessionFee;

          return (
            <div
              key={cls.id}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
            >
              {/* Đầu thẻ Lớp */}
              <div className="bg-gradient-to-r from-indigo-50/70 to-white p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                      {cls.name}
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800 inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      {allInClass.length} học sinh
                    </span>
                    {isClassPkg && (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 inline-flex items-center gap-1">
                        <Package className="w-3.5 h-3.5" />
                        Gói {clsPkgCount} buổi ({formatVND(clsPkgAmount)})
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-slate-600">
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                      <Clock className="w-4 h-4 text-indigo-500" />
                      Lịch: {formatWeekdays(cls.weekdays)} ({cls.timeSlot})
                    </span>
                    <span>
                      Đơn giá lẻ:{' '}
                      <strong className="text-emerald-700">
                        {formatVND(cls.fullSessionFee)}/buổi
                      </strong>{' '}
                      (Nửa buổi: {formatVND(cls.halfSessionFee)})
                    </span>
                  </div>
                </div>

                {/* Các nút của Lớp */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => onGoToAttendance(cls.id)}
                    className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shadow-sm transition"
                  >
                    <CalendarCheck className="w-4 h-4" />
                    Điểm danh lớp này
                  </button>
                  <button
                    onClick={() => openNewStudentModal(cls.id)}
                    className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs sm:text-sm font-bold inline-flex items-center gap-1 transition"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    + Thêm em
                  </button>
                  <button
                    onClick={() => {
                      setBulkModalClassId(cls.id);
                      setBulkText('');
                    }}
                    className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold inline-flex items-center gap-1 transition"
                    title="Dán nhanh danh sách nhiều học sinh"
                  >
                    <ClipboardList className="w-3.5 h-3.5" />
                    Dán DS
                  </button>
                  <button
                    onClick={() => openEditClassModal(cls)}
                    className="p-2 rounded-xl text-slate-500 hover:text-indigo-600 hover:bg-slate-100 transition"
                    title="Sửa thông tin lớp"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      if (
                        window.confirm(
                          `Xoá lớp "${cls.name}" và danh sách học sinh của lớp này?`
                        )
                      ) {
                        deleteClass(cls.id);
                      }
                    }}
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                    title="Xoá lớp"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Danh sách Học sinh trong lớp */}
              {studentsInClass.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">
                  {searchTerm
                    ? 'Không tìm thấy học sinh khớp từ khoá.'
                    : 'Chưa có học sinh nào. Bấm "+ Thêm em" hoặc "Dán DS" để thêm nhanh.'}
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {studentsInClass.map((stu, index) => {
                    const { fullFee, fixedMonthlyFee, packageSize, packageFee } =
                      getEffectiveStudentFees(stu, cls);
                    const hasCustomFee =
                      stu.customFullFee !== undefined ||
                      stu.customFixedMonthlyFee !== undefined ||
                      stu.customPackageFee !== undefined;

                    return (
                      <div
                        key={stu.id}
                        className="p-3.5 sm:px-5 hover:bg-slate-50/80 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0">
                            {index + 1}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-slate-900 text-base">
                                {stu.fullName}
                              </span>
                              {stu.billingMode === 'package' && (
                                <span className="px-2.5 py-0.5 rounded-md text-xs font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 inline-flex items-center gap-1">
                                  <Package className="w-3 h-3" />
                                  Gói {packageSize} buổi: {formatVND(packageFee)}
                                </span>
                              )}
                              {stu.billingMode === 'daily' && (
                                <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                  Thu lẻ từng buổi
                                </span>
                              )}
                              {stu.billingMode === 'fixed_monthly' && (
                                <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-sky-50 text-sky-800 border border-sky-200">
                                  Trọn gói tháng: {formatVND(fixedMonthlyFee)}
                                </span>
                              )}
                              {hasCustomFee && (
                                <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-purple-50 text-purple-700 inline-flex items-center gap-1">
                                  <Sparkles className="w-3 h-3" />
                                  Học phí riêng
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 mt-0.5">
                              {stu.billingMode === 'monthly' || stu.billingMode === 'daily' ? (
                                <span>
                                  Đơn giá: <strong>{formatVND(fullFee)}/buổi</strong>
                                </span>
                              ) : null}
                              {stu.billingMode === 'package' &&
                                stu.initialPrepaidSessions !== undefined &&
                                stu.initialPrepaidSessions !== 0 && (
                                  <span>
                                    Số buổi đầu kỳ:{' '}
                                    <strong>
                                      {formatSessionCount(stu.initialPrepaidSessions)} buổi
                                    </strong>
                                  </span>
                                )}
                              {stu.parentName && stu.parentName !== 'Phụ huynh' && (
                                <span>PH: {stu.parentName}</span>
                              )}
                              {stu.parentPhone && (
                                <a
                                  href={`https://zalo.me/${stu.parentPhone.replace(/\s+/g, '')}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-semibold"
                                >
                                  <Phone className="w-3 h-3" />
                                  {stu.parentPhone} (Zalo)
                                </a>
                              )}
                              {stu.note && <span>• {stu.note}</span>}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 self-end sm:self-center">
                          <button
                            onClick={() => openEditStudentModal(stu)}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 transition inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Sửa
                          </button>
                          <button
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Xoá học sinh "${stu.fullName}" khỏi lớp?`
                                )
                              ) {
                                deleteStudent(stu.id);
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                            title="Xoá học sinh"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* ================= MODAL TẠO / SỬA LỚP HỌC ================= */}
      {classModalOpen && (
        <div
          onClick={() => setClassModalOpen(false)}
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-xl space-y-4 my-6"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900">
                {editingClass ? 'Sửa thông tin Lớp học' : 'Tạo Lớp học mới'}
              </h3>
              <button
                onClick={() => setClassModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveClass} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-800 mb-1">
                  1. Tên lớp học *
                </label>
                <input
                  type="text"
                  required
                  value={clsName}
                  onChange={(e) => setClsName(e.target.value)}
                  placeholder="Ví dụ: Tiếng Anh Lớp 5 (Nhóm 1)"
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-xl text-base font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-800 mb-1.5">
                  2. Lớp học vào các Thứ nào trong tuần? *
                </label>
                <div className="flex flex-wrap gap-2">
                  {WEEKDAY_ORDER.map((day) => {
                    const active = clsWeekdays.includes(day);
                    return (
                      <button
                        type="button"
                        key={day}
                        onClick={() => toggleWeekday(day)}
                        className={`px-4 py-2.5 rounded-xl text-sm font-extrabold transition border-2 ${
                          active
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {WEEKDAY_LABELS[day]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="bg-emerald-50/50 p-4 rounded-xl border border-emerald-200 space-y-2">
                <label className="block text-sm font-bold text-slate-800">
                  3. Tiền học 1 buổi (VNĐ) *
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_FULL_FEES.map((fee) => (
                    <button
                      key={fee}
                      type="button"
                      onClick={() => handleSelectFullFeePreset(fee)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-extrabold border transition ${
                        Number(clsFullFee) === fee
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-400'
                      }`}
                    >
                      {fee / 1000}k
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  required
                  value={clsFullFee}
                  onChange={(e) => {
                    setClsFullFee(e.target.value);
                    const n = Number(e.target.value) || 0;
                    const sessions = Math.max(1, Number(clsPkgSessions) || 10);
                    setClsPkgFee(String(sessions * n));
                    if (!editingClass) {
                      setClsHalfFee(String(Math.round(n / 2 / 1000) * 1000));
                    }
                  }}
                  className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-lg font-extrabold text-emerald-700"
                />
                <div className="text-xs font-bold text-emerald-800">
                  Đang chọn: {formatVND(Number(clsFullFee) || 0)} / 1 buổi
                </div>
              </div>

              {/* Bước 4: Chọn hình thức thu mặc định của lớp */}
              <div className="space-y-2.5">
                <label className="block text-sm font-bold text-slate-800">
                  4. Cách thu học phí mặc định của lớp này
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setClsDefaultMode('monthly')}
                    className={`p-3 rounded-xl border-2 text-left transition ${
                      clsDefaultMode === 'monthly'
                        ? 'border-indigo-600 bg-indigo-50/70 text-indigo-900'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs sm:text-sm font-extrabold">
                      📅 Theo buổi (Cuối tháng thu)
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Học bao nhiêu buổi cuối tháng nhân tiền
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setClsDefaultMode('package')}
                    className={`p-3 rounded-xl border-2 text-left transition ${
                      clsDefaultMode === 'package'
                        ? 'border-indigo-600 bg-indigo-50/70 text-indigo-900'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs sm:text-sm font-extrabold">
                      📦 Theo gói buổi / Khóa học
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Đóng trước N buổi, điểm danh trừ dần
                    </div>
                  </button>
                </div>

                {clsDefaultMode === 'package' && (
                  <div className="bg-indigo-50/60 border border-indigo-200 rounded-xl p-3.5 space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Số buổi mỗi gói / khóa học *
                      </label>
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {PRESET_PACKAGE_SESSIONS.map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() => {
                              setClsPkgSessions(String(cnt));
                              setClsPkgFee(
                                String(cnt * (Number(clsFullFee) || 0))
                              );
                            }}
                            className={`px-3 py-1 rounded-lg text-xs font-extrabold border ${
                              Number(clsPkgSessions) === cnt
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-white text-slate-700 border-slate-200'
                            }`}
                          >
                            {cnt} buổi
                          </button>
                        ))}
                      </div>
                      <input
                        type="number"
                        min={1}
                        step={1}
                        required
                        value={clsPkgSessions}
                        onChange={(e) => {
                          setClsPkgSessions(e.target.value);
                          const cnt = Math.max(1, Number(e.target.value) || 1);
                          setClsPkgFee(String(cnt * (Number(clsFullFee) || 0)));
                        }}
                        className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm font-extrabold text-indigo-800"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Học phí trọn gói 1 khóa ({clsPkgSessions || 10} buổi) — VNĐ *
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={1000}
                        required
                        value={clsPkgFee}
                        onChange={(e) => setClsPkgFee(e.target.value)}
                        className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-base font-extrabold text-emerald-700"
                      />
                      <div className="text-xs font-semibold text-indigo-800 mt-1">
                        Mức thu 1 khóa: {formatVND(Number(clsPkgFee) || 0)} /{' '}
                        {clsPkgSessions || 10} buổi
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Mục nâng cao thu gọn */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowAdvancedClass((v) => !v)}
                  className="w-full px-4 py-2.5 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-600 flex items-center justify-between"
                >
                  <span>Tuỳ chỉnh thêm: Giờ học, Giá nửa buổi (không bắt buộc)</span>
                  <ChevronDown
                    className={`w-4 h-4 transition ${
                      showAdvancedClass ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {showAdvancedClass && (
                  <div className="p-4 space-y-3 bg-white border-t border-slate-200">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Khung giờ học
                      </label>
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {PRESET_TIME_SLOTS.map((slot) => (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => setClsTimeSlot(slot)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                              clsTimeSlot === slot
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-slate-50 text-slate-600 border-slate-200'
                            }`}
                          >
                            {slot}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        value={clsTimeSlot}
                        onChange={(e) => setClsTimeSlot(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Tiền học Nửa buổi (mặc định bằng nửa cả buổi)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={1000}
                        value={clsHalfFee}
                        onChange={(e) => setClsHalfFee(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-bold text-amber-700"
                      />
                    </div>

                    <label className="flex items-center justify-between gap-2 pt-1 cursor-pointer">
                      <span className="text-xs font-semibold text-slate-700">
                        Nghỉ không xin phép vẫn tính tiền / trừ 1 buổi?
                      </span>
                      <input
                        type="checkbox"
                        checked={clsChargeUnexcused}
                        onChange={(e) => setClsChargeUnexcused(e.target.checked)}
                        className="w-4 h-4 accent-indigo-600"
                      />
                    </label>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setClassModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-sm font-semibold"
                >
                  Huỷ
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-sm"
                >
                  Lưu Lớp Học
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL THÊM / SỬA 1 HỌC SINH ================= */}
      {studentModalOpen && (
        <div
          onClick={() => setStudentModalOpen(false)}
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-xl space-y-4 my-6"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900">
                {editingStudent ? 'Sửa thông tin Học sinh' : 'Thêm Học Sinh Mới'}
              </h3>
              <button
                onClick={() => setStudentModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStudent} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Học lớp *
                </label>
                <select
                  value={stuClassId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setStuClassId(nextId);
                    if (!editingStudent) {
                      applyClassDefaultsToStudentForm(nextId);
                    }
                  }}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-bold text-slate-800"
                >
                  {db.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-800 mb-1">
                  Họ và tên học sinh * (Chỉ bắt buộc ô này)
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={stuFullName}
                  onChange={(e) => setStuFullName(e.target.value)}
                  placeholder="Ví dụ: Nguyễn Minh Khang"
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-xl text-base font-bold focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    SĐT Zalo Phụ huynh (để gửi phiếu)
                  </label>
                  <input
                    type="tel"
                    value={stuParentPhone}
                    onChange={(e) => setStuParentPhone(e.target.value)}
                    placeholder="VD: 0908123456"
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Tên Phụ huynh (tuỳ chọn)
                  </label>
                  <input
                    type="text"
                    value={stuParentName}
                    onChange={(e) => setStuParentName(e.target.value)}
                    placeholder="VD: Chị Lan"
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Cách thu tiền học sinh này
                </label>
                <select
                  value={stuBillingMode}
                  onChange={(e) => {
                    const nextMode = e.target.value as BillingMode;
                    setStuBillingMode(nextMode);
                    if (nextMode === 'package' && !stuCustomPkgFee) {
                      const cls = db.classes.find((c) => c.id === stuClassId);
                      const unit =
                        stuCustomFull.trim() !== ''
                          ? Number(stuCustomFull)
                          : cls?.fullSessionFee || 100000;
                      const sz = Math.max(1, Number(stuPkgSessions) || 10);
                      setStuCustomPkgFee(
                        String(cls?.defaultPackageFee ?? sz * unit)
                      );
                    }
                  }}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold text-slate-800"
                >
                  <option value="package">
                    📦 Thu theo gói số buổi / khóa học (Đóng trước N buổi, trừ dần)
                  </option>
                  <option value="monthly">
                    📅 Tính theo số buổi thực học (Cuối tháng thu)
                  </option>
                  <option value="fixed_monthly">
                    Thu trọn gói cố định theo tháng
                  </option>
                  <option value="daily">Thu tiền lẻ từng buổi học</option>
                </select>
              </div>

              {stuBillingMode === 'package' ? (
                <div className="bg-indigo-50/60 border border-indigo-200 rounded-xl p-3.5 space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Số buổi trong 1 gói / khóa *
                    </label>
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {PRESET_PACKAGE_SESSIONS.map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => {
                            setStuPkgSessions(String(cnt));
                            const cls = db.classes.find((c) => c.id === stuClassId);
                            const unit =
                              stuCustomFull.trim() !== ''
                                ? Number(stuCustomFull)
                                : cls?.fullSessionFee || 100000;
                            setStuCustomPkgFee(String(cnt * unit));
                          }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-extrabold border ${
                            Number(stuPkgSessions) === cnt
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white text-slate-700 border-slate-200'
                          }`}
                        >
                          {cnt} buổi
                        </button>
                      ))}
                    </div>
                    <input
                      type="number"
                      min={1}
                      step={1}
                      required
                      value={stuPkgSessions}
                      onChange={(e) => {
                        setStuPkgSessions(e.target.value);
                        const cnt = Math.max(1, Number(e.target.value) || 1);
                        const cls = db.classes.find((c) => c.id === stuClassId);
                        const unit =
                          stuCustomFull.trim() !== ''
                            ? Number(stuCustomFull)
                            : cls?.fullSessionFee || 100000;
                        setStuCustomPkgFee(String(cnt * unit));
                      }}
                      className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm font-extrabold text-indigo-800"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Học phí 1 gói ({stuPkgSessions || 10} buổi) — VNĐ
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={stuCustomPkgFee}
                      onChange={(e) => setStuCustomPkgFee(e.target.value)}
                      placeholder="VD: 1000000"
                      className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm font-extrabold text-emerald-700"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Số buổi đã đóng sẵn còn lại từ trước (mặc định 0)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={stuInitialSessions}
                      onChange={(e) => setStuInitialSessions(e.target.value)}
                      className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm font-bold text-slate-800"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      💡 Để <strong>0</strong> nếu em mới bắt đầu và cần đóng gói đầu tiên. Nếu đang học dở khóa cũ còn 4 buổi thì nhập <strong>4</strong>.
                    </p>
                  </div>
                </div>
              ) : stuBillingMode === 'fixed_monthly' ? (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Mức học phí trọn gói 1 tháng (VNĐ)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={10000}
                    value={stuCustomFixedMonth}
                    onChange={(e) => setStuCustomFixedMonth(e.target.value)}
                    placeholder="Ví dụ: 800000"
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm font-bold text-indigo-700"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Đơn giá ưu đãi riêng 1 buổi (Bỏ trống nếu lấy giá chung của lớp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={stuCustomFull}
                    onChange={(e) => setStuCustomFull(e.target.value)}
                    placeholder="Bỏ trống = dùng mức phí mặc định của lớp"
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Ghi chú (tuỳ chọn)
                </label>
                <input
                  type="text"
                  value={stuNote}
                  onChange={(e) => setStuNote(e.target.value)}
                  placeholder="VD: Hai anh em học cùng được giảm giá..."
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStudentModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-sm font-semibold"
                >
                  Huỷ
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm"
                >
                  Lưu Học Sinh
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL DÁN NHANH DANH SÁCH CẢ LỚP ================= */}
      {bulkModalClassId && (
        <div
          onClick={() => setBulkModalClassId(null)}
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900">
                Dán nhanh danh sách nhiều học sinh
              </h3>
              <button
                onClick={() => setBulkModalClassId(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleBulkSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Thêm vào lớp:
                </label>
                <select
                  value={bulkModalClassId}
                  onChange={(e) => setBulkModalClassId(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-bold text-slate-800"
                >
                  {db.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}{' '}
                      {c.defaultBillingMode === 'package'
                        ? `(Gói ${c.defaultPackageSessions ?? 10} buổi)`
                        : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-800 mb-1">
                  Gõ hoặc Dán danh sách tên học sinh (mỗi dòng 1 em):
                </label>
                <textarea
                  rows={7}
                  required
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={`Nguyễn Minh Khang - 0908123456\nTrần Bảo Ngọc\nLê Hoàng Gia Huy - 0987654321`}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm leading-relaxed focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
                <p className="text-xs text-slate-500 mt-1">
                  💡 Tự động áp dụng chế độ thu phí mặc định của lớp đã chọn (Theo buổi hoặc Theo gói số buổi) và tách lưu SĐT phụ huynh!
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBulkModalClassId(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-sm font-semibold"
                >
                  Huỷ
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-sm"
                >
                  Thêm tất cả vào lớp
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

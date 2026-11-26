import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarCheck,
  Cloud,
  GraduationCap,
  PiggyBank,
  QrCode,
  Receipt,
  Settings,
} from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { AttendanceTab } from './components/AttendanceTab';
import { BillingAndVietQRTab } from './components/BillingAndVietQRTab';
import { CashflowAndExpensesTab } from './components/CashflowAndExpensesTab';
import { ClassesAndStudentsTab } from './components/ClassesAndStudentsTab';
import { SettingsAndCloudTab } from './components/SettingsAndCloudTab';
import { computeMonthlyStudentSummaries, getCurrentMonthISO } from './utils/format';

type NavTab = 'attendance' | 'billing' | 'classes' | 'cashflow' | 'settings';

const MainShell: React.FC = () => {
  const { db, cloudUser, syncState } = useApp();
  const [activeTab, setActiveTab] = useState<NavTab>('attendance');
  const [attendanceClassId, setAttendanceClassId] = useState<string | undefined>(
    undefined
  );

  // Đếm số học sinh chưa đóng tiền tháng hiện tại để báo nhẹ trên nút "Thu tiền QR"
  const unpaidCountThisMonth = useMemo(() => {
    const list = computeMonthlyStudentSummaries(db, getCurrentMonthISO());
    return list.filter((s) => s.remainingDue > 0).length;
  }, [db]);

  const navItems: {
    id: NavTab;
    label: string;
    shortLabel: string;
    badge?: number;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: 'attendance',
      label: '1. Điểm danh & Bảng tháng',
      shortLabel: 'Điểm danh',
      icon: CalendarCheck,
    },
    {
      id: 'billing',
      label: '2. Thu tiền & Mã QR Zalo',
      shortLabel: 'Thu phí QR',
      badge: unpaidCountThisMonth > 0 ? unpaidCountThisMonth : undefined,
      icon: Receipt,
    },
    {
      id: 'classes',
      label: '3. Lớp & Học sinh',
      shortLabel: 'Lớp & HS',
      icon: BookOpen,
    },
    {
      id: 'cashflow',
      label: '4. Sổ Thu - Chi',
      shortLabel: 'Thu - Chi',
      icon: PiggyBank,
    },
    {
      id: 'settings',
      label: 'Cài đặt Ngân hàng',
      shortLabel: 'Cài đặt',
      icon: Settings,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 pb-24 xl:pb-10">
      {/* Thanh trên cùng chữ rõ, nút bấm thoáng */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 min-h-16 py-2.5 flex items-center justify-between gap-3">
          <div
            onClick={() => setActiveTab('attendance')}
            className="flex items-center gap-3 min-w-0 cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug truncate max-w-[230px] sm:max-w-[320px]">
                Sổ Học Phí Dễ Dùng
              </h1>
              <p className="text-xs text-slate-500 hidden sm:block truncate max-w-[300px]">
                {db.profile.teacherName} • Điểm danh 1 chạm & Gửi QR Zalo
              </p>
            </div>
          </div>

          {/* Menu trên Máy tính */}
          <nav className="hidden xl:flex items-center gap-1 bg-slate-100 p-1 rounded-xl shrink-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-extrabold transition whitespace-nowrap ${
                    isActive
                      ? 'bg-white text-indigo-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-extrabold">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Nút trạng thái STK / Lưu tự động */}
          <button
            onClick={() => setActiveTab('settings')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition shrink-0 ${
              cloudUser
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
            }`}
            title="Cài đặt số tài khoản ngân hàng VietQR"
          >
            {cloudUser ? (
              <>
                <Cloud className="w-3.5 h-3.5 text-emerald-600" />
                <span className="hidden sm:inline">
                  {syncState === 'syncing' ? 'Đang đồng bộ...' : 'Đã lưu đám mây'}
                </span>
              </>
            ) : (
              <>
                <QrCode className="w-3.5 h-3.5 text-indigo-600" />
                <span className="hidden sm:inline">
                  {db.profile.bankAccountNo
                    ? `${db.profile.bankCode}: ${db.profile.bankAccountNo}`
                    : 'Cài STK VietQR'}
                </span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Nội dung chính */}
      <main className="max-w-7xl mx-auto px-3.5 sm:px-6 pt-4 sm:pt-6">
        {activeTab === 'attendance' && (
          <AttendanceTab
            initialClassId={attendanceClassId}
            onGoToClasses={() => setActiveTab('classes')}
            onOpenBankSettings={() => setActiveTab('settings')}
          />
        )}
        {activeTab === 'billing' && (
          <BillingAndVietQRTab
            onOpenBankSettings={() => setActiveTab('settings')}
          />
        )}
        {activeTab === 'classes' && (
          <ClassesAndStudentsTab
            onGoToAttendance={(clsId) => {
              setAttendanceClassId(clsId);
              setActiveTab('attendance');
            }}
          />
        )}
        {activeTab === 'cashflow' && <CashflowAndExpensesTab />}
        {activeTab === 'settings' && <SettingsAndCloudTab />}
      </main>

      {/* Thanh Menu Đáy to rõ trên Điện thoại & Máy tính bảng */}
      <nav className="xl:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 grid grid-cols-5 px-1 py-1.5 shadow-lg">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`relative flex flex-col items-center justify-center py-1 rounded-lg text-[11px] font-bold transition ${
                isActive ? 'text-indigo-600' : 'text-slate-500'
              }`}
            >
              <Icon
                className={`w-5 h-5 mb-0.5 ${
                  isActive ? 'text-indigo-600' : 'text-slate-400'
                }`}
              />
              <span>{item.shortLabel}</span>
              {item.badge !== undefined && (
                <span className="absolute top-0.5 right-3 px-1.5 rounded-full bg-rose-600 text-white text-[9px] font-extrabold">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainShell />
    </AppProvider>
  );
}

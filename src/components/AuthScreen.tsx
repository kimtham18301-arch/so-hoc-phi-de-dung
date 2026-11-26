import React, { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  LogIn,
  ShieldCheck,
  Upload,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { LocalTeacherAccount } from '../types';
import { listLocalAccounts } from '../services/localAuth';

interface AuthScreenProps {
  onLogin: (username: string, password: string) => void;
  onRegister: (params: {
    displayName: string;
    username: string;
    password: string;
    phone?: string;
    centerName?: string;
  }) => void;
  onResetPassword: (params: {
    username: string;
    verifyText: string;
    newPassword: string;
  }) => void;
  onRestoreBackup: (rawText: string, newPassword: string) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onLogin,
  onRegister,
  onResetPassword,
  onRestoreBackup,
}) => {
  const savedAccounts = listLocalAccounts();

  const [tab, setTab] = useState<'login' | 'register' | 'forgot'>(() =>
    savedAccounts.length > 0 ? 'login' : 'register'
  );

  // Đăng nhập
  const [loginUser, setLoginUser] = useState(savedAccounts[0]?.username || '');
  const [loginPass, setLoginPass] = useState('');
  const [showPass, setShowPass] = useState(false);

  // Đăng ký mới
  const [regName, setRegName] = useState('');
  const [regUser, setRegUser] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regCenter, setRegCenter] = useState('');
  const [regPass, setRegPass] = useState('');

  // Quên mật khẩu
  const [forgotUser, setForgotUser] = useState('');
  const [forgotVerify, setForgotVerify] = useState('');
  const [forgotNewPass, setForgotNewPass] = useState('');

  // Khôi phục từ file
  const [restorePass, setRestorePass] = useState('1234');
  const [showRestoreBox, setShowRestoreBox] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      onLogin(loginUser, loginPass);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Đăng nhập không thành công.');
    }
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      onRegister({
        displayName: regName,
        username: regUser,
        password: regPass,
        phone: regPhone,
        centerName: regCenter,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tạo tài khoản.');
    }
  };

  const handleForgotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      onResetPassword({
        username: forgotUser,
        verifyText: forgotVerify,
        newPassword: forgotNewPass,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không đặt lại được mật khẩu.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        onRestoreBackup(String(reader.result || ''), restorePass);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Không đọc được file sao lưu.'
        );
      }
    };
    reader.readAsText(file);
  };

  const selectSavedAccount = (acc: LocalTeacherAccount) => {
    setTab('login');
    setLoginUser(acc.username);
    setLoginPass('');
    setErrorMsg(null);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-emerald-50/60 flex flex-col justify-center py-8 px-4 sm:px-6">
      <div className="max-w-md w-full mx-auto space-y-5">
        {/* Thương hiệu đầu trang */}
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-600/25 mx-auto">
            <GraduationCap className="w-8 h-8" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Sổ Học Phí Dễ Dùng
          </h1>
          <p className="text-sm text-slate-600 max-w-sm mx-auto">
            Điểm danh 1 chạm • Thu phí theo buổi & theo gói khóa học • Xuất phiếu VietQR gửi Zalo
          </p>
        </div>

        {/* Khung Đăng nhập / Đăng ký chính */}
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xl p-5 sm:p-7 space-y-5">
          {/* Chuyển Tab Đăng nhập / Tạo tài khoản */}
          {tab !== 'forgot' && (
            <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1.5 rounded-2xl">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setErrorMsg(null);
                }}
                className={`py-2.5 rounded-xl text-sm font-extrabold flex items-center justify-center gap-1.5 transition ${
                  tab === 'login'
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LogIn className="w-4 h-4" />
                Đăng nhập
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  setErrorMsg(null);
                }}
                className={`py-2.5 rounded-xl text-sm font-extrabold flex items-center justify-center gap-1.5 transition ${
                  tab === 'register'
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserPlus className="w-4 h-4" />
                Tạo tài khoản mới
              </button>
            </div>
          )}

          {/* Thông báo lỗi nếu có */}
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-bold">
              {errorMsg}
            </div>
          )}

          {/* ================= FORM 1: ĐĂNG NHẬP ================= */}
          {tab === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              {savedAccounts.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-slate-500">
                    Tài khoản đã lưu trên máy này (bấm để chọn nhanh):
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {savedAccounts.map((acc) => {
                      const active = loginUser === acc.username;
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => selectSavedAccount(acc)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                            active
                              ? 'bg-indigo-50 border-indigo-500 text-indigo-800'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <UserCheck className="w-3.5 h-3.5 text-indigo-600" />
                          <span>{acc.displayName}</span>
                          <span className="text-slate-400 font-normal">
                            ({acc.username})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-sm font-bold text-slate-800 mb-1">
                  Tên đăng nhập hoặc Số điện thoại *
                </label>
                <input
                  type="text"
                  required
                  value={loginUser}
                  onChange={(e) => setLoginUser(e.target.value)}
                  placeholder="VD: 0912345678 hoặc cotham"
                  className="w-full px-4 py-3 border border-slate-300 rounded-xl text-base font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-sm font-bold text-slate-800">
                    Mật khẩu *
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotUser(loginUser);
                      setTab('forgot');
                      setErrorMsg(null);
                    }}
                    className="text-xs font-bold text-indigo-600 hover:underline"
                  >
                    Quên mật khẩu?
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    value={loginPass}
                    onChange={(e) => setLoginPass(e.target.value)}
                    placeholder="Nhập mật khẩu của bạn..."
                    className="w-full px-4 py-3 pr-11 border border-slate-300 rounded-xl text-base font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                    title={showPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showPass ? (
                      <EyeOff className="w-5 h-5" />
                    ) : (
                      <Eye className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-base font-extrabold shadow-md shadow-indigo-600/20 transition flex items-center justify-center gap-2"
              >
                <LogIn className="w-5 h-5" />
                Mở Sổ Học Phí
              </button>
            </form>
          )}

          {/* ================= FORM 2: TẠO TÀI KHOẢN MỚI ================= */}
          {tab === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-900 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  Mỗi tài khoản có sổ lớp học & học phí riêng biệt hoàn toàn. Tạo mới chỉ mất 10 giây, không cần email hay app thứ 3!
                </span>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-800 mb-1">
                  1. Tên Thầy / Cô dạy *
                </label>
                <input
                  type="text"
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="VD: Cô Kim Thắm, Thầy Minh..."
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-xl text-base font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-800 mb-1">
                  2. Tên đăng nhập hoặc Số điện thoại *
                </label>
                <input
                  type="text"
                  required
                  value={regUser}
                  onChange={(e) => setRegUser(e.target.value)}
                  placeholder="VD: 0912345678 hoặc cotham"
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-xl text-base font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-800 mb-1">
                  3. Mật khẩu (từ 4 ký tự) *
                </label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={4}
                    value={regPass}
                    onChange={(e) => setRegPass(e.target.value)}
                    placeholder="Nhập mật khẩu dễ nhớ..."
                    className="w-full px-4 py-2.5 pr-11 border border-slate-300 rounded-xl text-base font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showPass ? (
                      <EyeOff className="w-5 h-5" />
                    ) : (
                      <Eye className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-0.5">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Tên Lớp / Trung tâm (tuỳ chọn)
                  </label>
                  <input
                    type="text"
                    value={regCenter}
                    onChange={(e) => setRegCenter(e.target.value)}
                    placeholder={
                      regName.trim() ? `Lớp Học ${regName.trim()}` : 'VD: Lớp Toán Cô Thắm'
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    SĐT Zalo in trên phiếu (tuỳ chọn)
                  </label>
                  <input
                    type="tel"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="Tự lấy nếu mục 2 là SĐT"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-base font-extrabold shadow-md shadow-emerald-600/20 transition flex items-center justify-center gap-2"
              >
                <UserPlus className="w-5 h-5" />
                Tạo Tài Khoản & Vào Sổ Ngay
              </button>
            </form>
          )}

          {/* ================= FORM 3: ĐẶT LẠI MẬT KHẨU ================= */}
          {tab === 'forgot' && (
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-indigo-600" />
                  Đặt lại mật khẩu mới
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setTab('login');
                    setErrorMsg(null);
                  }}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800"
                >
                  ← Quay lại Đăng nhập
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Tên đăng nhập của bạn *
                </label>
                <input
                  type="text"
                  required
                  value={forgotUser}
                  onChange={(e) => setForgotUser(e.target.value)}
                  placeholder="Nhập tên đăng nhập..."
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nhập đúng Tên Thầy/Cô hoặc SĐT Zalo lúc đăng ký để xác minh *
                </label>
                <input
                  type="text"
                  required
                  value={forgotVerify}
                  onChange={(e) => setForgotVerify(e.target.value)}
                  placeholder="VD: Cô Kim Thắm hoặc 0912345678"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Mật khẩu mới (từ 4 ký tự) *
                </label>
                <input
                  type="text"
                  required
                  minLength={4}
                  value={forgotNewPass}
                  onChange={(e) => setForgotNewPass(e.target.value)}
                  placeholder="Nhập mật khẩu mới..."
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold"
              >
                Đổi Mật Khẩu & Đăng Nhập Ngay
              </button>
            </form>
          )}
        </div>

        {/* Khôi phục nhanh khi đổi điện thoại / máy tính mới */}
        <div className="bg-white/80 rounded-2xl border border-slate-200 p-4 text-center space-y-2.5">
          <div className="flex items-center justify-center gap-1.5 text-xs text-slate-500 font-medium">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>
              Dữ liệu lưu riêng tư trực tiếp trên trình duyệt của bạn, không qua bên thứ 3.
            </span>
          </div>

          {!showRestoreBox ? (
            <button
              type="button"
              onClick={() => setShowRestoreBox(true)}
              className="text-xs font-bold text-indigo-600 hover:underline inline-flex items-center gap-1"
            >
              <Upload className="w-3.5 h-3.5" />
              Đổi máy mới? Bấm vào đây để nạp lại file sao lưu (.json)
            </button>
          ) : (
            <div className="pt-2 border-t border-slate-200 text-left space-y-2">
              <div className="text-xs font-bold text-slate-700">
                Đặt mật khẩu đăng nhập trên máy này rồi chọn file sao lưu (.json):
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={restorePass}
                  onChange={(e) => setRestorePass(e.target.value)}
                  placeholder="Mật khẩu (VD: 1234)"
                  className="w-36 px-3 py-2 border border-slate-300 rounded-xl text-xs font-bold"
                />
                <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Chọn file .json để khôi phục
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Cloud,
  Download,
  LogIn,
  LogOut,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Upload,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  getSupabaseClient,
  getSupabaseConfig,
  saveSupabaseConfig,
} from '../services/supabaseSync';
import { AppDatabase } from '../types';
import { VIETNAMESE_BANKS } from '../utils/format';
import { generateVietQRDataUrl } from '../utils/vietqr';

export const SettingsAndCloudTab: React.FC = () => {
  const {
    db,
    updateProfile,
    cloudUser,
    syncState,
    syncError,
    hasSupabaseConfigured,
    refreshAuthAndCloud,
    forcePushToCloud,
    signOutCloud,
    resetToSampleData,
    resetToBlankData,
    importDatabaseJson,
  } = useApp();

  // Thông tin Giáo viên & Ngân hàng VietQR
  const [teacherName, setTeacherName] = useState(db.profile.teacherName);
  const [centerName, setCenterName] = useState(db.profile.centerName);
  const [phone, setPhone] = useState(db.profile.phone);
  const [bankCode, setBankCode] = useState(db.profile.bankCode);
  const [bankAccountNo, setBankAccountNo] = useState(db.profile.bankAccountNo);
  const [bankAccountName, setBankAccountName] = useState(db.profile.bankAccountName);
  const [transferPrefix, setTransferPrefix] = useState(db.profile.transferPrefix);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Phần Đồng bộ đám mây (thu gọn cho đỡ rối với người không rành công nghệ)
  const [showCloudSection, setShowCloudSection] = useState<boolean>(
    Boolean(cloudUser)
  );
  const existingCfg = getSupabaseConfig();
  const [sbUrl, setSbUrl] = useState(existingCfg?.url || '');
  const [sbKey, setSbKey] = useState(existingCfg?.anonKey || '');
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      teacherName: teacherName.trim() || 'Giáo viên',
      centerName: centerName.trim() || 'Sổ Học Phí Dễ Dùng',
      phone: phone.trim(),
      bankCode,
      bankAccountNo: bankAccountNo.trim(),
      bankAccountName: bankAccountName.trim().toUpperCase(),
      transferPrefix: transferPrefix.trim() || 'HP',
    });
    setSavedNotice('✅ Đã lưu thông tin Giáo viên & Số tài khoản nhận tiền!');
    setTimeout(() => setSavedNotice(null), 3500);
  };

  const handleSaveSupabaseKeys = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sbUrl.trim() || !sbKey.trim()) {
      saveSupabaseConfig(null);
    } else {
      saveSupabaseConfig({ url: sbUrl.trim(), anonKey: sbKey.trim() });
    }
    await refreshAuthAndCloud();
    setAuthMessage('Đã lưu cấu hình kết nối đám mây!');
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = getSupabaseClient();
    if (!client) {
      setAuthMessage('Vui lòng nhập Supabase URL và Anon Key ở khung bên cạnh trước.');
      return;
    }
    setAuthLoading(true);
    setAuthMessage(null);
    try {
      if (authMode === 'signup') {
        const { error } = await client.auth.signUp({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        setAuthMessage('Đăng ký thành công! Bạn có thể đăng nhập ngay.');
        await refreshAuthAndCloud();
      } else {
        const { error } = await client.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        await refreshAuthAndCloud();
        setAuthMessage('Đăng nhập & đồng bộ thành công!');
      }
    } catch (err) {
      setAuthMessage(err instanceof Error ? err.message : 'Đăng nhập thất bại');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sao-luu-so-hoc-phi-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppDatabase;
        if (parsed && Array.isArray(parsed.classes) && Array.isArray(parsed.students)) {
          importDatabaseJson(parsed);
          alert('Đã khôi phục dữ liệu thành công!');
        } else {
          alert('File sao lưu không đúng định dạng.');
        }
      } catch {
        alert('Không đọc được file sao lưu.');
      }
    };
    reader.readAsText(file);
  };

  const [previewQrUrl, setPreviewQrUrl] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    generateVietQRDataUrl(
      {
        teacherName,
        centerName,
        phone,
        bankCode,
        bankAccountNo,
        bankAccountName,
        transferPrefix,
      },
      500000,
      'Nguyen Minh Khang',
      '2026-11'
    )
      .then((url) => {
        if (!cancelled) setPreviewQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setPreviewQrUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [
    teacherName,
    centerName,
    phone,
    bankCode,
    bankAccountNo,
    bankAccountName,
    transferPrefix,
  ]);

  return (
    <div className="space-y-6">
      {/* KHUNG 1: QUAN TRỌNG NHẤT - SỐ TÀI KHOẢN NGÂN HÀNG VIETQR */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4 mb-5">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <QrCode className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              1. Thông tin Giáo viên & Số Tài Khoản Nhận Học Phí (VietQR)
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Chỉ cần điền 1 lần đầu tiên. Khi xuất phiếu gửi Zalo, mã QR sẽ tự động điền sẵn đúng số tiền của từng em.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <form onSubmit={handleSaveProfile} className="lg:col-span-2 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">
                  Tên Thầy / Cô dạy
                </label>
                <input
                  type="text"
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  placeholder="VD: Cô Kim Thắm"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">
                  Số điện thoại / Zalo của Thầy Cô
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="VD: 0912 345 678"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">
                Tên Lớp hiển thị trên đầu phiếu báo học phí
              </label>
              <input
                type="text"
                value={centerName}
                onChange={(e) => setCenterName(e.target.value)}
                placeholder="VD: Lớp Dạy Thêm Cô Kim Thắm"
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">
                  Ngân hàng nhận học phí
                </label>
                <select
                  value={bankCode}
                  onChange={(e) => setBankCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {VIETNAMESE_BANKS.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.name} ({b.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">
                  Số tài khoản ngân hàng
                </label>
                <input
                  type="text"
                  value={bankAccountNo}
                  onChange={(e) => setBankAccountNo(e.target.value)}
                  placeholder="Nhập đúng số tài khoản..."
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-base font-extrabold text-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-sm font-bold text-slate-700 mb-1">
                  Tên chủ tài khoản (VIẾT HOA KHÔNG DẤU)
                </label>
                <input
                  type="text"
                  value={bankAccountName}
                  onChange={(e) => setBankAccountName(e.target.value.toUpperCase())}
                  placeholder="VD: NGUYEN KIM THAM"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-bold uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">
                  Chữ đầu nội dung CK
                </label>
                <input
                  type="text"
                  value={transferPrefix}
                  onChange={(e) => setTransferPrefix(e.target.value)}
                  placeholder="HP"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold shadow-sm transition"
              >
                <Save className="w-4 h-4" />
                Lưu Thông Tin Ngân Hàng
              </button>
              {savedNotice && (
                <span className="text-sm font-bold text-emerald-700 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" />
                  {savedNotice}
                </span>
              )}
            </div>
          </form>

          {/* Khung xem trước mã QR trực quan */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col items-center text-center">
            <div className="text-xs font-extrabold text-slate-700 mb-2">
              Mã QR mẫu thử (500.000đ)
            </div>
            {previewQrUrl ? (
              <img
                src={previewQrUrl}
                alt="Mã QR mẫu"
                className="w-44 rounded-xl border border-slate-200 bg-white p-1.5"
              />
            ) : (
              <div className="py-10 text-xs text-slate-400">
                Nhập số tài khoản để hiện mã QR
              </div>
            )}
            <p className="text-xs text-slate-500 mt-2">
              Thầy/Cô có thể mở app ngân hàng trên điện thoại quét thử để kiểm tra đúng tên mình chưa.
            </p>
          </div>
        </div>
      </div>

      {/* KHUNG 2: BẮT ĐẦU DÙNG THẬT / SAO LƯU FILE */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
        <div>
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
            2. Bắt đầu nhập lớp thật & Sao lưu an toàn
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Mọi dữ liệu điểm danh và học phí đều tự động lưu ngay trên trình duyệt máy này. Khi đã xem thử xong dữ liệu mẫu, hãy bấm nút màu xanh lá bên dưới để bắt đầu nhập lớp học thật của mình.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => {
              if (
                window.confirm(
                  'Xoá danh sách học sinh mẫu để bắt đầu tạo lớp thật của Thầy/Cô? (Số tài khoản ngân hàng vừa cài vẫn được giữ nguyên)'
                )
              ) {
                resetToBlankData();
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm transition"
          >
            <Sparkles className="w-4 h-4" />
            Bắt đầu dùng thật (Xoá dữ liệu mẫu)
          </button>

          <button
            onClick={handleExportBackup}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-bold transition"
          >
            <Download className="w-4 h-4" />
            Tải file cất giữ dự phòng (.json)
          </button>

          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-bold transition cursor-pointer">
            <Upload className="w-4 h-4" />
            Mở lại file dự phòng
            <input
              type="file"
              accept=".json"
              onChange={handleImportBackup}
              className="hidden"
            />
          </label>

          <button
            onClick={() => {
              if (window.confirm('Nạp lại bộ lớp học mẫu để xem thử?')) {
                resetToSampleData();
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Xem lại dữ liệu mẫu
          </button>
        </div>
      </div>

      {/* KHUNG 3: ĐỒNG BỘ ĐÁM MÂY (THU GỌN ĐỂ KHÔNG LÀM NGƯỜI KHÔNG RÀNH CÔNG NGHỆ BỐI RỐI) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => setShowCloudSection((v) => !v)}
          className="w-full p-5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                3. Đồng bộ giữa Điện thoại & Máy tính (Nâng cao — Không bắt buộc)
              </h3>
              <p className="text-xs text-slate-500">
                Nếu chỉ dùng trên 1 máy thì không cần mở mục này.
              </p>
            </div>
          </div>
          <ChevronDown
            className={`w-5 h-5 text-slate-400 transition ${
              showCloudSection ? 'rotate-180' : ''
            }`}
          />
        </button>

        {showCloudSection && (
          <div className="p-5 sm:p-6 pt-0 border-t border-slate-100 space-y-4">
            {cloudUser ? (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-4">
                <div>
                  <div className="text-sm font-bold text-emerald-900">
                    Đang đồng bộ tài khoản: {cloudUser.email}
                  </div>
                  <div className="text-xs text-emerald-700 mt-0.5">
                    {syncState === 'syncing'
                      ? 'Đang đồng bộ...'
                      : syncState === 'synced'
                      ? 'Đã lưu đám mây an toàn ✓'
                      : syncError || 'Sẵn sàng'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={forcePushToCloud}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Đồng bộ ngay
                  </button>
                  <button
                    onClick={signOutCloud}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Đăng xuất
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-4">
                <form
                  onSubmit={handleAuthSubmit}
                  className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-slate-800">
                      {authMode === 'login' ? 'Đăng nhập đám mây' : 'Tạo tài khoản mới'}
                    </h4>
                    <button
                      type="button"
                      onClick={() =>
                        setAuthMode(authMode === 'login' ? 'signup' : 'login')
                      }
                      className="text-xs font-bold text-indigo-600 hover:underline"
                    >
                      {authMode === 'login' ? 'Chưa có TK? Đăng ký' : 'Đã có TK? Đăng nhập'}
                    </button>
                  </div>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email..."
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mật khẩu (từ 6 ký tự)..."
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm"
                  />
                  <button
                    type="submit"
                    disabled={authLoading || !hasSupabaseConfigured}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold"
                  >
                    {authMode === 'login' ? (
                      <>
                        <LogIn className="w-4 h-4" />
                        Đăng nhập
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-4 h-4" />
                        Đăng ký
                      </>
                    )}
                  </button>
                  {authMessage && (
                    <div className="text-xs font-semibold text-indigo-700 bg-indigo-50 p-2.5 rounded-lg">
                      {authMessage}
                    </div>
                  )}
                </form>

                <form
                  onSubmit={handleSaveSupabaseKeys}
                  className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-3"
                >
                  <h4 className="text-sm font-bold text-slate-800">
                    Khoá kết nối Supabase (Dành cho người cài đặt)
                  </h4>
                  <input
                    type="url"
                    value={sbUrl}
                    onChange={(e) => setSbUrl(e.target.value)}
                    placeholder="Supabase Project URL (https://xxxx.supabase.co)"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs"
                  />
                  <input
                    type="text"
                    value={sbKey}
                    onChange={(e) => setSbKey(e.target.value)}
                    placeholder="Supabase Anon Public Key"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold"
                  >
                    Lưu kết nối
                  </button>
                </form>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

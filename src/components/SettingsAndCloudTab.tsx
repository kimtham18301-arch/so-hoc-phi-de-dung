import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  KeyRound,
  LogOut,
  QrCode,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { VIETNAMESE_BANKS } from '../utils/format';
import { generateVietQRDataUrl } from '../utils/vietqr';

export const SettingsAndCloudTab: React.FC = () => {
  const {
    currentAccount,
    db,
    updateProfile,
    changePassword,
    logoutAccount,
    exportBackupJsonString,
    importBackupFileText,
    resetToSampleData,
    resetToBlankData,
  } = useApp();

  const [teacherName, setTeacherName] = useState(db.profile.teacherName);
  const [centerName, setCenterName] = useState(db.profile.centerName);
  const [phone, setPhone] = useState(db.profile.phone);
  const [bankCode, setBankCode] = useState(db.profile.bankCode);
  const [bankAccountNo, setBankAccountNo] = useState(db.profile.bankAccountNo);
  const [bankAccountName, setBankAccountName] = useState(
    db.profile.bankAccountName
  );
  const [transferPrefix, setTransferPrefix] = useState(db.profile.transferPrefix);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Đổi mật khẩu
  const [showChangePass, setShowChangePass] = useState(false);
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [passMessage, setPassMessage] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  useEffect(() => {
    setTeacherName(db.profile.teacherName);
    setCenterName(db.profile.centerName);
    setPhone(db.profile.phone);
    setBankCode(db.profile.bankCode);
    setBankAccountNo(db.profile.bankAccountNo);
    setBankAccountName(db.profile.bankAccountName);
    setTransferPrefix(db.profile.transferPrefix);
  }, [db.profile]);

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

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    setPassMessage(null);
    try {
      changePassword(oldPass, newPass);
      setOldPass('');
      setNewPass('');
      setPassMessage({
        type: 'ok',
        text: '✅ Đã đổi mật khẩu thành công!',
      });
      setShowChangePass(false);
    } catch (err) {
      setPassMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Đổi mật khẩu thất bại.',
      });
    }
  };

  const handleExportBackup = () => {
    const json = exportBackupJsonString();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = (currentAccount?.username || 'so-hoc-phi').replace(
      /[^a-zA-Z0-9_-]/g,
      '-'
    );
    a.download = `sao-luu-${slug}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        importBackupFileText(String(reader.result || ''));
        alert('✅ Đã khôi phục dữ liệu vào tài khoản hiện tại thành công!');
      } catch (err) {
        alert(
          err instanceof Error
            ? err.message
            : 'Không đọc được file sao lưu (.json).'
        );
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
      1000000,
      'Nguyen Minh Khang',
      '2026-11',
      10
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
      {/* KHUNG 1: SỐ TÀI KHOẢN NGÂN HÀNG VIETQR */}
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
              Thông tin riêng của tài khoản này. Khi xuất phiếu gửi Zalo, mã QR sẽ tự động điền sẵn đúng số tiền của từng em.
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
                Tên Lớp / Trung tâm hiển thị trên đầu phiếu báo học phí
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
                  onChange={(e) =>
                    setBankAccountName(e.target.value.toUpperCase())
                  }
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

          {/* Xem trước mã QR */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col items-center text-center">
            <div className="text-xs font-extrabold text-slate-700 mb-2">
              Mã QR mẫu thử (1.000.000đ - Gói 10 buổi)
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
              Mở app ngân hàng quét thử để kiểm tra đúng tên chủ tài khoản chưa.
            </p>
          </div>
        </div>
      </div>

      {/* KHUNG 2: TÀI KHOẢN ĐANG ĐĂNG NHẬP */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                2. Tài khoản của bạn: {db.profile.teacherName}
              </h3>
              <p className="text-xs sm:text-sm text-slate-500">
                Tên đăng nhập: <strong>{currentAccount?.username}</strong> • Sổ dữ liệu được bảo mật tách riêng cho tài khoản này.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setShowChangePass((v) => !v);
                setPassMessage(null);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-bold transition"
            >
              <KeyRound className="w-4 h-4 text-indigo-600" />
              Đổi mật khẩu
            </button>

            <button
              type="button"
              onClick={() => {
                if (window.confirm('Đăng xuất để chuyển sang tài khoản khác?')) {
                  logoutAccount();
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs sm:text-sm font-bold transition"
            >
              <LogOut className="w-4 h-4" />
              Đăng xuất / Đổi tài khoản
            </button>
          </div>
        </div>

        {passMessage && (
          <div
            className={`p-3 rounded-xl text-xs sm:text-sm font-bold ${
              passMessage.type === 'ok'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-700 border border-rose-200'
            }`}
          >
            {passMessage.text}
          </div>
        )}

        {showChangePass && (
          <form
            onSubmit={handleChangePassword}
            className="bg-slate-50 rounded-xl p-4 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Mật khẩu hiện tại *
              </label>
              <input
                type="password"
                required
                value={oldPass}
                onChange={(e) => setOldPass(e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Mật khẩu mới (từ 4 ký tự) *
              </label>
              <input
                type="password"
                required
                minLength={4}
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold"
            >
              Lưu mật khẩu mới
            </button>
          </form>
        )}
      </div>

      {/* KHUNG 3: SAO LƯU CHUYỂN MÁY & DỮ LIỆU MẪU */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
              3. Sao lưu chuyển máy (.json) & Xem thử dữ liệu mẫu
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Dữ liệu được lưu tự động trên thiết bị này mà không cần qua ứng dụng thứ 3. Khi đổi điện thoại/máy tính mới, chỉ cần tải file sao lưu về rồi mở lại trên máy mới.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleExportBackup}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold shadow-sm transition"
          >
            <Download className="w-4 h-4" />
            Tải file sao lưu về máy (.json)
          </button>

          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-bold transition cursor-pointer">
            <Upload className="w-4 h-4 text-indigo-600" />
            Khôi phục từ file sao lưu
            <input
              type="file"
              accept=".json"
              onChange={handleImportBackup}
              className="hidden"
            />
          </label>

          <button
            onClick={() => {
              if (
                window.confirm(
                  'Nạp bộ lớp học mẫu (có sẵn lớp Gói 10 buổi & lớp Theo tháng) để xem thử cách hoạt động? (Thông tin ngân hàng của bạn vẫn được giữ nguyên)'
                )
              ) {
                resetToSampleData();
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs sm:text-sm font-bold transition"
          >
            <Eye className="w-4 h-4" />
            Xem thử dữ liệu mẫu
          </button>

          <button
            onClick={() => {
              if (
                window.confirm(
                  'Xoá toàn bộ lớp học hiện tại để làm mới sổ trắng sạch sẽ? (Tên & Số tài khoản ngân hàng của bạn vẫn được giữ nguyên)'
                )
              ) {
                resetToBlankData();
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Làm mới sổ trống
          </button>
        </div>
      </div>
    </div>
  );
};

import { AppDatabase, LocalTeacherAccount, TeacherProfile } from '../types';
import { createBlankDatabase } from '../data/seed';

const ACCOUNTS_STORAGE_KEY = 'shptm_accounts_v2';
const ACTIVE_SESSION_KEY = 'shptm_active_session_v2';
const WORKSPACE_PREFIX = 'shptm_workspace_v2_';

export interface AccountBackupBundle {
  version: 2;
  exportedAt: string;
  accountMeta: {
    username: string;
    displayName: string;
    centerName: string;
    phone: string;
  };
  database: AppDatabase;
}

/**
 * Chuẩn hoá tên đăng nhập: không phân biệt hoa thường;
 * nếu là số điện thoại thì bỏ khoảng trắng/dấu chấm gạch để dễ đăng nhập.
 */
export function normalizeUsername(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  const digitsOnly = trimmed.replace(/[\s.\-()]/g, '');
  if (/^\+?\d{8,13}$/.test(digitsOnly)) {
    return digitsOnly;
  }
  return trimmed.replace(/\s+/g, '');
}

/**
 * Băm mật khẩu đồng bộ (chạy tốt trên cả HTTPS GitHub Pages lẫn HTTP mạng nội bộ điện thoại)
 */
export function hashPasswordSync(password: string, usernameSalt: string): string {
  const input = `shptm_salt_2026::${normalizeUsername(usernameSalt)}::${password}`;
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const hex1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const hex2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `v2_${hex1}${hex2}`;
}

export function listLocalAccounts(): LocalTeacherAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LocalTeacherAccount[];
    if (Array.isArray(parsed)) {
      return parsed.sort((a, b) =>
        (b.lastLoginAt || '').localeCompare(a.lastLoginAt || '')
      );
    }
  } catch {
    // ignore
  }
  return [];
}

function saveAccountsList(accounts: LocalTeacherAccount[]): void {
  localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
}

export function getActiveAccount(): LocalTeacherAccount | null {
  try {
    const accountId = localStorage.getItem(ACTIVE_SESSION_KEY);
    if (!accountId) return null;
    const accounts = listLocalAccounts();
    return accounts.find((a) => a.id === accountId) || null;
  } catch {
    return null;
  }
}

export function setActiveAccountSession(accountId: string | null): void {
  if (!accountId) {
    localStorage.removeItem(ACTIVE_SESSION_KEY);
  } else {
    localStorage.setItem(ACTIVE_SESSION_KEY, accountId);
  }
}

export function loadAccountWorkspace(account: LocalTeacherAccount): AppDatabase {
  const key = `${WORKSPACE_PREFIX}${account.id}`;
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as AppDatabase;
      if (parsed && Array.isArray(parsed.classes) && Array.isArray(parsed.students)) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }

  const blank = createBlankDatabase({
    teacherName: account.displayName,
    centerName: account.centerName || `Lớp Học ${account.displayName}`,
    phone: account.phone,
  });
  saveAccountWorkspace(account.id, blank);
  return blank;
}

export function saveAccountWorkspace(accountId: string, db: AppDatabase): void {
  try {
    localStorage.setItem(`${WORKSPACE_PREFIX}${accountId}`, JSON.stringify(db));
  } catch (err) {
    console.error('Không thể lưu dữ liệu tài khoản:', err);
  }
}

export function registerLocalAccount(params: {
  displayName: string;
  username: string;
  password: string;
  phone?: string;
  centerName?: string;
}): { account: LocalTeacherAccount; initialDb: AppDatabase } {
  const cleanName = params.displayName.trim();
  const cleanUser = normalizeUsername(params.username);
  const cleanPass = params.password;

  if (!cleanName) {
    throw new Error('Vui lòng nhập Tên Thầy / Cô.');
  }
  if (cleanUser.length < 3) {
    throw new Error('Tên đăng nhập hoặc SĐT cần ít nhất 3 ký tự.');
  }
  if (cleanPass.length < 4) {
    throw new Error('Mật khẩu cần từ 4 ký tự trở lên.');
  }

  const accounts = listLocalAccounts();
  if (accounts.some((a) => a.username === cleanUser)) {
    throw new Error('Tên đăng nhập / SĐT này đã tồn tại trên máy. Hãy chuyển sang mục Đăng nhập!');
  }

  // Nếu người dùng dùng chính SĐT làm tên đăng nhập thì tự điền luôn SĐT Zalo
  const autoPhone =
    params.phone?.trim() || (/^0\d{8,10}$/.test(cleanUser) ? cleanUser : '');
  const resolvedCenter =
    params.centerName?.trim() || `Lớp Học ${cleanName}`;
  const now = new Date().toISOString();

  const newAccount: LocalTeacherAccount = {
    id: `acc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    username: cleanUser,
    displayName: cleanName,
    centerName: resolvedCenter,
    phone: autoPhone,
    passwordHash: hashPasswordSync(cleanPass, cleanUser),
    createdAt: now,
    lastLoginAt: now,
  };

  const initialDb = createBlankDatabase({
    teacherName: cleanName,
    centerName: resolvedCenter,
    phone: autoPhone,
  });

  saveAccountsList([newAccount, ...accounts]);
  saveAccountWorkspace(newAccount.id, initialDb);
  setActiveAccountSession(newAccount.id);

  return { account: newAccount, initialDb };
}

export function loginLocalAccount(
  username: string,
  password: string
): LocalTeacherAccount {
  const cleanUser = normalizeUsername(username);
  if (!cleanUser || !password) {
    throw new Error('Vui lòng nhập đầy đủ Tên đăng nhập và Mật khẩu.');
  }

  const accounts = listLocalAccounts();
  const found = accounts.find((a) => a.username === cleanUser);
  if (!found) {
    throw new Error(
      'Chưa có tài khoản này trên thiết bị. Nếu mới dùng lần đầu, hãy bấm "Tạo tài khoản mới"!'
    );
  }

  const expectedHash = hashPasswordSync(password, cleanUser);
  if (found.passwordHash !== expectedHash) {
    throw new Error('Mật khẩu chưa đúng. Vui lòng kiểm tra lại!');
  }

  const updated: LocalTeacherAccount = {
    ...found,
    lastLoginAt: new Date().toISOString(),
  };
  saveAccountsList(accounts.map((a) => (a.id === found.id ? updated : a)));
  setActiveAccountSession(updated.id);
  return updated;
}

export function resetForgottenPassword(params: {
  username: string;
  verifyText: string;
  newPassword: string;
}): LocalTeacherAccount {
  const cleanUser = normalizeUsername(params.username);
  const verify = params.verifyText.trim().toLowerCase();
  if (params.newPassword.length < 4) {
    throw new Error('Mật khẩu mới cần ít nhất 4 ký tự.');
  }

  const accounts = listLocalAccounts();
  const found = accounts.find((a) => a.username === cleanUser);
  if (!found) {
    throw new Error('Không tìm thấy tên đăng nhập này trên thiết bị.');
  }

  const phoneClean = found.phone.replace(/[\s.\-()]/g, '').toLowerCase();
  const verifyCleanPhone = verify.replace(/[\s.\-()]/g, '');
  const matchesPhone = Boolean(phoneClean && phoneClean === verifyCleanPhone);
  const matchesName = found.displayName.trim().toLowerCase() === verify;

  if (!matchesPhone && !matchesName) {
    throw new Error(
      'Thông tin xác nhận (SĐT Zalo hoặc Họ tên Thầy/Cô lúc đăng ký) chưa khớp.'
    );
  }

  const updated: LocalTeacherAccount = {
    ...found,
    passwordHash: hashPasswordSync(params.newPassword, cleanUser),
    lastLoginAt: new Date().toISOString(),
  };
  saveAccountsList(accounts.map((a) => (a.id === found.id ? updated : a)));
  setActiveAccountSession(updated.id);
  return updated;
}

export function changeAccountPassword(params: {
  accountId: string;
  currentPassword: string;
  newPassword: string;
}): void {
  if (params.newPassword.length < 4) {
    throw new Error('Mật khẩu mới cần từ 4 ký tự trở lên.');
  }
  const accounts = listLocalAccounts();
  const found = accounts.find((a) => a.id === params.accountId);
  if (!found) throw new Error('Không tìm thấy tài khoản.');

  if (hashPasswordSync(params.currentPassword, found.username) !== found.passwordHash) {
    throw new Error('Mật khẩu hiện tại không đúng.');
  }

  const updated: LocalTeacherAccount = {
    ...found,
    passwordHash: hashPasswordSync(params.newPassword, found.username),
  };
  saveAccountsList(accounts.map((a) => (a.id === found.id ? updated : a)));
}

export function syncAccountProfileMeta(
  accountId: string,
  profile: TeacherProfile
): LocalTeacherAccount | null {
  const accounts = listLocalAccounts();
  const found = accounts.find((a) => a.id === accountId);
  if (!found) return null;

  const updated: LocalTeacherAccount = {
    ...found,
    displayName: profile.teacherName || found.displayName,
    centerName: profile.centerName || found.centerName,
    phone: profile.phone ?? found.phone,
  };
  saveAccountsList(accounts.map((a) => (a.id === accountId ? updated : a)));
  return updated;
}

export function exportAccountBackupJson(
  account: LocalTeacherAccount,
  db: AppDatabase
): string {
  const bundle: AccountBackupBundle = {
    version: 2,
    exportedAt: new Date().toISOString(),
    accountMeta: {
      username: account.username,
      displayName: db.profile.teacherName || account.displayName,
      centerName: db.profile.centerName || account.centerName,
      phone: db.profile.phone || account.phone,
    },
    database: db,
  };
  return JSON.stringify(bundle, null, 2);
}

export function parseBackupFileContent(rawText: string): {
  database: AppDatabase;
  accountMeta?: AccountBackupBundle['accountMeta'];
} {
  const parsed = JSON.parse(rawText);
  if (
    parsed &&
    parsed.version === 2 &&
    parsed.database &&
    Array.isArray(parsed.database.classes) &&
    Array.isArray(parsed.database.students)
  ) {
    return {
      database: parsed.database as AppDatabase,
      accountMeta: parsed.accountMeta,
    };
  }
  if (parsed && Array.isArray(parsed.classes) && Array.isArray(parsed.students)) {
    return {
      database: parsed as AppDatabase,
    };
  }
  throw new Error('File sao lưu không đúng định dạng của Sổ Học Phí.');
}

export function restoreAccountFromBackupOnLogin(params: {
  rawText: string;
  passwordForNewAccount: string;
}): { account: LocalTeacherAccount; db: AppDatabase } {
  const { database, accountMeta } = parseBackupFileContent(params.rawText);
  const rawUser =
    accountMeta?.username ||
    database.profile.phone ||
    database.profile.teacherName ||
    `gv${Date.now().toString().slice(-4)}`;
  const cleanUser = normalizeUsername(rawUser);
  const displayName =
    accountMeta?.displayName || database.profile.teacherName || 'Giáo viên';
  const centerName =
    accountMeta?.centerName || database.profile.centerName || `Lớp Học ${displayName}`;
  const phone = accountMeta?.phone || database.profile.phone || '';

  const pass = params.passwordForNewAccount.trim() || '1234';
  if (pass.length < 4) {
    throw new Error('Mật khẩu đặt cho tài khoản khôi phục cần ít nhất 4 ký tự.');
  }

  const accounts = listLocalAccounts();
  const existing = accounts.find((a) => a.username === cleanUser);
  const now = new Date().toISOString();

  let targetAccount: LocalTeacherAccount;
  if (existing) {
    targetAccount = {
      ...existing,
      displayName,
      centerName,
      phone,
      passwordHash: hashPasswordSync(pass, cleanUser),
      lastLoginAt: now,
    };
    saveAccountsList(accounts.map((a) => (a.id === existing.id ? targetAccount : a)));
  } else {
    targetAccount = {
      id: `acc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      username: cleanUser,
      displayName,
      centerName,
      phone,
      passwordHash: hashPasswordSync(pass, cleanUser),
      createdAt: now,
      lastLoginAt: now,
    };
    saveAccountsList([targetAccount, ...accounts]);
  }

  saveAccountWorkspace(targetAccount.id, database);
  setActiveAccountSession(targetAccount.id);
  return { account: targetAccount, db: database };
}

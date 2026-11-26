import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import { AppDatabase } from '../types';
import { createSampleDatabase } from '../data/seed';

const LOCAL_DB_KEY = 'shptm_app_database_v1';
const SUPABASE_CFG_KEY = 'shptm_supabase_config_v1';

export interface SupabaseConnectionConfig {
  url: string;
  anonKey: string;
}

let cachedClient: SupabaseClient | null = null;
let cachedConfigKey = '';

export function getSupabaseConfig(): SupabaseConnectionConfig | null {
  const envUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
  if (envUrl && envKey) {
    return { url: envUrl, anonKey: envKey };
  }
  try {
    const raw = localStorage.getItem(SUPABASE_CFG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SupabaseConnectionConfig;
    if (parsed.url?.trim() && parsed.anonKey?.trim()) {
      return { url: parsed.url.trim(), anonKey: parsed.anonKey.trim() };
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveSupabaseConfig(cfg: SupabaseConnectionConfig | null) {
  if (!cfg || !cfg.url.trim() || !cfg.anonKey.trim()) {
    localStorage.removeItem(SUPABASE_CFG_KEY);
  } else {
    localStorage.setItem(
      SUPABASE_CFG_KEY,
      JSON.stringify({ url: cfg.url.trim(), anonKey: cfg.anonKey.trim() })
    );
  }
  cachedClient = null;
  cachedConfigKey = '';
}

export function getSupabaseClient(): SupabaseClient | null {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  const key = `${cfg.url}|${cfg.anonKey}`;
  if (!cachedClient || cachedConfigKey !== key) {
    cachedClient = createClient(cfg.url, cfg.anonKey);
    cachedConfigKey = key;
  }
  return cachedClient;
}

export function loadLocalDatabase(): AppDatabase {
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppDatabase;
      if (parsed && Array.isArray(parsed.classes) && Array.isArray(parsed.students)) {
        return parsed;
      }
    }
  } catch {
    // fallback to sample
  }
  const sample = createSampleDatabase();
  saveLocalDatabase(sample);
  return sample;
}

export function saveLocalDatabase(db: AppDatabase) {
  try {
    localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db));
  } catch (e) {
    console.error('Lỗi lưu dữ liệu cục bộ:', e);
  }
}

export async function pullCloudDatabase(user: User): Promise<AppDatabase | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const { data, error } = await client
    .from('teacher_workspaces')
    .select('payload, updated_at')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (data && data.payload && Array.isArray((data.payload as AppDatabase).classes)) {
    return data.payload as AppDatabase;
  }
  return null;
}

export async function pushCloudDatabase(user: User, db: AppDatabase): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;

  const { error } = await client.from('teacher_workspaces').upsert(
    {
      user_id: user.id,
      email: user.email ?? '',
      payload: db,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    throw new Error(error.message);
  }
}

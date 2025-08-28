import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import 'react-native-url-polyfill/auto';

// ⬇️ BURAYI KENDİ PROJE BİLGİLERİNLE DOLDUR
const SUPABASE_URL = 'https://jacqsktvobeztfauazct.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImphY3Fza3R2b2JlenRmYXVhemN0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTYzNjUyNDIsImV4cCI6MjA3MTk0MTI0Mn0.AREhqTIqVToUW3CZqWb-nKNn6OKCHUnkdPxZQjliAr0';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    storage: AsyncStorage,           // RN'de şart
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});

// Anon oturum yoksa aç; açamazsa HATA ver (UI'da görebilelim)
export async function ensureAnonAuth() {
  const { data: { session } } = await supabase.auth.getSession();
  if (session) return session;

  const { data, error } = await supabase.auth.signInAnonymously();
  if (error || !data?.session) {
    throw new Error(error?.message ??
      'Anonymous sign-in başarısız. Supabase > Auth > Providers > Anonymous = ON olmalı.');
  }
  return data.session;
}

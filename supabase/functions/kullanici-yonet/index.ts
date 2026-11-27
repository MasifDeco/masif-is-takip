// MASİF DEKORASYON – İŞ TAKİP | Kullanıcı yönetimi (Supabase Edge Function: kullanici-yonet)
// Yalnızca "yonetici" rolündeki giriş yapmış kullanıcılar çağırabilir.
// Gizli servis anahtarı yalnızca Supabase sunucusunda kalır; tarayıcıya gönderilmez.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (govde: unknown, durum = 200) =>
  new Response(JSON.stringify(govde), { status: durum, headers: { ...cors, 'Content-Type': 'application/json' } });
const ROLLER = ['yonetici', 'editor', 'izleyici'];

function ceviri(m: string) {
  if (/already been registered|already exists/i.test(m)) return 'Bu e-posta adresiyle kayıtlı bir kullanıcı zaten var.';
  if (/password/i.test(m)) return 'Şifre yeterince güçlü değil (en az 8 karakter, harf ve rakam kullanın).';
  if (/email/i.test(m)) return 'E-posta adresi geçersiz.';
  return m;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ hata: 'Geçersiz istek' }, 405);
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    let servis = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    if (!servis) { try { servis = Object.values(JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}'))[0] as string ?? ''; } catch { /* yok */ } }
    if (!servis) return json({ hata: 'Sunucu anahtarı bulunamadı.' }, 500);
    const yetki = req.headers.get('Authorization') ?? '';
    const jwt = yetki.replace(/^Bearer\s+/i, '');
    const admin = createClient(url, servis, { auth: { persistSession: false, autoRefreshToken: false } });

    // Çağıran kim ve yönetici mi?
    const { data: kim, error: kimHata } = await admin.auth.getUser(jwt);
    if (kimHata || !kim?.user) return json({ hata: 'Oturum bulunamadı; yeniden giriş yapın.' }, 401);
    const { data: profil } = await admin.from('profiller').select('rol, aktif').eq('id', kim.user.id).single();
    if (!profil || profil.rol !== 'yonetici' || !profil.aktif) return json({ hata: 'Bu işlem için yönetici olmalısınız.' }, 403);

    const b = await req.json();
    if (b.islem === 'ekle') {
      const email = String(b.email || '').trim().toLowerCase();
      const ad = String(b.ad_soyad || '').trim().slice(0, 80);
      const sifre = String(b.sifre || '');
      const rol = String(b.rol || '');
      if (!/^\S+@\S+\.\S+$/.test(email)) return json({ hata: 'E-posta adresi geçersiz.' }, 400);
      if (sifre.length < 8) return json({ hata: 'Şifre en az 8 karakter olmalı.' }, 400);
      if (!ROLLER.includes(rol)) return json({ hata: 'Geçersiz yetki.' }, 400);
      const { data, error } = await admin.auth.admin.createUser({ email, password: sifre, email_confirm: true, user_metadata: { ad_soyad: ad } });
      if (error) return json({ hata: ceviri(error.message) }, 400);
      const { error: e2 } = await admin.from('profiller').update({ rol, ad_soyad: ad }).eq('id', data.user.id);
      if (e2) return json({ hata: e2.message }, 500);
      return json({ ok: true, id: data.user.id });
    }

    const id = String(b.id || '');
    if (!id) return json({ hata: 'Kullanıcı belirtilmedi.' }, 400);
    if (id === kim.user.id) return json({ hata: 'Bu işlemi kendi hesabınız için yapamazsınız.' }, 400);

    if (b.islem === 'sifre') {
      const sifre = String(b.sifre || '');
      if (sifre.length < 8) return json({ hata: 'Şifre en az 8 karakter olmalı.' }, 400);
      const { error } = await admin.auth.admin.updateUserById(id, { password: sifre });
      if (error) return json({ hata: ceviri(error.message) }, 400);
      return json({ ok: true });
    }
    if (b.islem === 'durum') {
      const aktif = !!b.aktif;
      const { error } = await admin.auth.admin.updateUserById(id, { ban_duration: aktif ? 'none' : '876000h' });
      if (error) return json({ hata: error.message }, 400);
      const { error: e2 } = await admin.from('profiller').update({ aktif }).eq('id', id);
      if (e2) return json({ hata: e2.message }, 500);
      return json({ ok: true });
    }
    return json({ hata: 'Bilinmeyen işlem.' }, 400);
  } catch (e) {
    return json({ hata: String((e as Error)?.message || e) }, 500);
  }
});

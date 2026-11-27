// MASİF DEKORASYON – İŞ TAKİP | Ana uygulama
import * as H from './hesap.js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const SURUM = '1.0.0';
const SB_CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
const XLSX_CDN = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs';
const TABLOLAR = ['projeler', 'taseronlar', 'islemler', 'profiller'];

/* ---------- yardımcılar ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const P = n => `<span class="num">${esc(H.para(n))}</span>`;
const bugun = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const zamanTR = z => { if (!z) return ''; const d = new Date(z); return d.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' ' + d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }); };
const ROLLER = { yonetici: 'Yönetici', editor: 'Kayıt ekleme ve düzenleme', izleyici: 'Sadece görüntüleme', bekliyor: 'Onay bekliyor' };
const TUR_RENK = { Gelir: '--green', Tahsilat: '--teal', Gider: '--red', 'Planlanan Alacak': '--orange', 'Şahsi Ödeme İadesi': '--purple' };
const DURUM_RENK = { devam: '--blue', tamamlandi: '--green', arsiv: '--mut' };
const IKON = {
  panel: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z',
  projeler: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  raporlar: 'M6 3h9l4 4v14H6zM9 12h7M9 16h7M9 8h3',
  kullanicilar: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4-6.3',
  gunluk: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
  ayarlar: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1',
  arti: 'M12 5v14M5 12h14', menu: 'M4 6h16M4 12h16M4 18h16', cikis: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
};
const ikon = (ad, cls = 'ikon') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IKON[ad]}"/></svg>`;

/* ---------- durum ---------- */
const S = {
  oturum: null, profil: null, projeler: [], taseronlar: [], islemler: [], profiller: [],
  projeSekme: 'devam', f: {}, rapor: { tur: 'gelir-gider', proje: '', taseron: '', bas: '', bit: '' },
};
let sb = null;
const yazabilir = () => ['yonetici', 'editor'].includes(S.profil?.rol);
const yonetici = () => S.profil?.rol === 'yonetici';
const kisiAd = id => { const p = S.profiller.find(x => x.id === id); return p ? (p.ad_soyad || p.email) : ''; };
const projeBul = id => S.projeler.find(p => p.id === id);
const tasBul = id => S.taseronlar.find(t => t.id === id);
const sirali = L => [...L].sort((a, b) => (b.tarih || '').localeCompare(a.tarih || '') || String(b.olusturma || '').localeCompare(String(a.olusturma || '')));
const fv = (anahtar, vars = '') => S.f[anahtar] ?? vars;

function hataMetni(e) {
  const m = String(e?.message || e || '');
  if (/row-level security|permission denied/i.test(m)) return 'Bu işlem için yetkiniz yok.';
  if (/foreign key|violates foreign key/i.test(m) || e?.code === '23503') return 'Bu kayda bağlı başka kayıtlar var; önce onları değiştirin.';
  if (/Failed to fetch|NetworkError|network/i.test(m)) return 'İnternet bağlantısı yok veya sunucuya ulaşılamıyor.';
  if (/Invalid login credentials/i.test(m)) return 'E-posta veya şifre hatalı.';
  if (/Email not confirmed/i.test(m)) return 'E-posta adresi onaylanmamış.';
  return m || 'Beklenmeyen bir hata oluştu.';
}

/* ---------- veri ---------- */
async function getir(tablo) {
  let out = [], bas = 0;
  for (;;) {
    const { data, error } = await sb.from(tablo).select('*').order('id').range(bas, bas + 999);
    if (error) throw error;
    out = out.concat(data || []);
    if (!data || data.length < 1000) break;
    bas += 1000;
  }
  return out;
}
async function hepsiniYukle() {
  const sonuc = await Promise.all(TABLOLAR.map(getir));
  TABLOLAR.forEach((t, i) => { S[t] = sonuc[i]; });
  S.projeler.sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
  S.taseronlar.sort((a, b) => (a.sira || 0) - (b.sira || 0) || a.ad.localeCompare(b.ad, 'tr'));
}
const bekleyen = new Set(); let yenileZam = null, kanal = null;
function yenilePlanla(t) { bekleyen.add(t); clearTimeout(yenileZam); yenileZam = setTimeout(yenile, 350); }
async function yenile() {
  const T = [...bekleyen].filter(t => TABLOLAR.includes(t)); bekleyen.clear();
  if (!T.length || !S.profil) return;
  try {
    await Promise.all(T.map(async t => { S[t] = await getir(t); }));
    S.projeler.sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
    S.taseronlar.sort((a, b) => (a.sira || 0) - (b.sira || 0) || a.ad.localeCompare(b.ad, 'tr'));
    if (T.includes('profiller')) {
      const ben = S.profiller.find(p => p.id === S.oturum.user.id);
      if (!ben || !ben.aktif || ben.rol === 'bekliyor') { S.profil = ben; return bekleEkrani(); }
      const rolDegisti = ben.rol !== S.profil.rol; S.profil = ben;
      if (rolDegisti) return iskelet();
    }
    ciz();
  } catch (e) { toast(hataMetni(e)); }
}
function canliBaslat() {
  if (kanal) return;
  kanal = sb.channel('masif-degisiklik')
    .on('postgres_changes', { event: '*', schema: 'public' }, p => yenilePlanla(p.table))
    .subscribe();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && S.profil) TABLOLAR.forEach(yenilePlanla);
  });
}
async function yaz(tablo, veri, id) {
  const q = id ? sb.from(tablo).update(veri).eq('id', id) : sb.from(tablo).insert(veri);
  const { error } = await q;
  if (error) throw error;
  bekleyen.add(tablo); await yenile();
}
async function kaldir(tablo, id) {
  const { error } = await sb.from(tablo).delete().eq('id', id);
  if (error) throw error;
  bekleyen.add(tablo); await yenile();
}

/* ---------- başlangıç ---------- */
const kok = $('#kok');
const acilisKapat = () => { const a = $('#acilis'); if (a) setTimeout(() => a.remove(), 250); };

async function basla() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    kok.innerHTML = `<div class="giris"><form><h1>Kurulum tamamlanmadı</h1><p>js/config.js dosyasına Supabase adresi ve anahtarı yazılmalı.</p></form></div>`;
    return acilisKapat();
  }
  try {
    if (window.__SB_FAKE__) sb = window.__SB_FAKE__;
    else { const { createClient } = await import(SB_CDN); sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } }); }
  } catch (e) {
    kok.innerHTML = `<div class="giris"><form><h1>Bağlantı kurulamadı</h1><p>İnternet bağlantınızı kontrol edip sayfayı yenileyin.</p><button class="btn ana" type="button" onclick="location.reload()">Yenile</button></form></div>`;
    return acilisKapat();
  }
  sb.auth.onAuthStateChange((olay, oturum) => {
    if (olay === 'SIGNED_OUT') { S.oturum = null; S.profil = null; girisEkrani(); }
    else if (oturum) S.oturum = oturum;
  });
  const { data } = await sb.auth.getSession();
  if (data?.session) await oturumAc(data.session); else girisEkrani();
  acilisKapat();
}

function girisEkrani(mesaj = '') {
  kapatPencere();
  kok.innerHTML = `<div class="giris"><form id="gForm" novalidate>
    <div class="marka"><svg><use href="#logo"/></svg><h1>MASİF DEKORASYON<small>İŞ TAKİP</small></h1></div>
    <label class="alan">E-posta<input id="gEmail" type="email" autocomplete="username" required></label>
    <label class="alan">Şifre<input id="gSifre" type="password" autocomplete="current-password" required></label>
    <div class="hata" id="gHata">${esc(mesaj)}</div>
    <button class="btn ana" type="submit" id="gBtn">Giriş yap</button>
    <p style="font-size:13px;color:var(--mut);margin:0">Hesabınızı yöneticiniz oluşturur. Şifrenizi unuttuysanız yöneticinize başvurun.</p>
  </form></div>`;
  $('#gForm').onsubmit = async e => {
    e.preventDefault();
    const btn = $('#gBtn'); btn.disabled = true; btn.textContent = 'Giriş yapılıyor…'; $('#gHata').textContent = '';
    const { data, error } = await sb.auth.signInWithPassword({ email: $('#gEmail').value.trim(), password: $('#gSifre').value });
    if (error) { $('#gHata').textContent = hataMetni(error); btn.disabled = false; btn.textContent = 'Giriş yap'; return; }
    await oturumAc(data.session);
  };
  setTimeout(() => $('#gEmail')?.focus(), 50);
}

function bekleEkrani() {
  kapatPencere();
  const p = S.profil;
  kok.innerHTML = `<div class="giris"><form><div class="marka"><svg><use href="#logo"/></svg><h1>MASİF DEKORASYON<small>İŞ TAKİP</small></h1></div>
    <p>${p && !p.aktif ? 'Hesabınız devre dışı bırakılmış.' : 'Hesabınız henüz yetkilendirilmedi.'} Lütfen yöneticinize başvurun.</p>
    <p style="color:var(--mut);font-size:14px">${esc(S.oturum?.user?.email)}</p>
    <button class="btn" type="button" id="bCikis">Çıkış yap</button></form></div>`;
  $('#bCikis').onclick = () => sb.auth.signOut();
}

async function oturumAc(oturum) {
  S.oturum = oturum;
  try {
    const { data: p, error } = await sb.from('profiller').select('*').eq('id', oturum.user.id).maybeSingle();
    if (error) throw error;
    S.profil = p;
    if (!p || !p.aktif || p.rol === 'bekliyor') return bekleEkrani();
    await hepsiniYukle();
  } catch (e) { return girisEkrani(hataMetni(e)); }
  canliBaslat();
  iskelet();
}

/* ---------- iskelet ve yönlendirme ---------- */
const MENU = () => [
  ['', 'Genel Panel', 'panel'], ['projeler', 'Projeler', 'projeler'], ['raporlar', 'Raporlar', 'raporlar'],
  ...(yonetici() ? [['kullanicilar', 'Kullanıcılar', 'kullanicilar'], ['gunluk', 'İşlem Günlüğü', 'gunluk']] : []),
  ['ayarlar', 'Ayarlar', 'ayarlar'],
];
function iskelet() {
  kok.innerHTML = `<div class="uyg">
    <aside class="yan"><a class="marka2" href="#/"><svg><use href="#logo"/></svg><span><b>MASİF DEKORASYON</b><small>İŞ TAKİP</small></span></a>
      <nav id="yanMenu">${MENU().map(([h, ad, i]) => `<a href="#/${h}" data-r="${h}">${ikon(i)}${ad}</a>`).join('')}</nav>
      <div class="alt-bilgi"><div>${esc(S.profil.ad_soyad || S.profil.email)}</div><div>${esc(ROLLER[S.profil.rol])}</div><button id="yCikis">Çıkış yap</button></div></aside>
    <div class="ic">
      <header class="ust"><span class="mobil-marka"><svg><use href="#logo"/></svg></span><h1 id="baslik"></h1><span id="ustSag" class="dugmeler"></span></header>
      <main id="ana"></main>
    </div>
    <nav class="alt" id="altMenu">
      <a href="#/" data-r="">${ikon('panel')}Panel</a><a href="#/projeler" data-r="projeler">${ikon('projeler')}Projeler</a>
      ${yazabilir() ? `<button class="arti" id="altArti" aria-label="Yeni kayıt"><span>${ikon('arti')}</span>Kayıt</button>` : ''}
      <a href="#/raporlar" data-r="raporlar">${ikon('raporlar')}Raporlar</a><button id="altMenuBtn">${ikon('menu')}Menü</button>
    </nav></div>`;
  $('#yCikis').onclick = cikisYap;
  $('#altMenuBtn').onclick = mobilMenu;
  if ($('#altArti')) $('#altArti').onclick = () => openIslem(null, { proje_id: aktifProjeId() });
  ciz();
}
function cikisYap() { kapatPencere(); sb.auth.signOut(); }
function mobilMenu() {
  acPencere(`<h2>Menü</h2><div class="liste">${MENU().map(([h, ad, i]) => `<a class="sat" style="grid-template-columns:auto 1fr" href="#/${h}" data-kapat>${ikon(i)}<span class="acik2">${ad}</span></a>`).join('')}
    <button class="sat" style="grid-template-columns:auto 1fr" id="mCikis">${ikon('cikis')}<span class="acik2">Çıkış yap</span></button></div>
    <p style="color:var(--mut);font-size:13px;margin-top:12px">${esc(S.profil.ad_soyad || S.profil.email)} · ${esc(ROLLER[S.profil.rol])}</p>`);
  $('#mCikis').onclick = cikisYap;
  for (const a of document.querySelectorAll('[data-kapat]')) a.addEventListener('click', kapatPencere);
}
const rota = () => location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
const aktifProjeId = () => { const r = rota(); return r[0] === 'p' ? r[1] : (S.sonProje && projeBul(S.sonProje) ? S.sonProje : ''); };
addEventListener('hashchange', () => { if (S.profil && $('#ana')) { window.scrollTo(0, 0); ciz(); } });

function ciz() {
  const ana = $('#ana'); if (!ana) return;
  const akt = document.activeElement, odakId = ana.contains(akt) ? akt.id : null;
  const secim = odakId && 'selectionStart' in akt ? [akt.selectionStart, akt.selectionEnd] : null;
  const r = rota(), ilk = r[0] || '';
  for (const a of document.querySelectorAll('#yanMenu a, #altMenu a')) a.classList.toggle('on', a.dataset.r === (ilk === 'p' ? 'projeler' : ilk));
  $('#ustSag').innerHTML = '';
  try {
    if (ilk === '') panel(ana);
    else if (ilk === 'projeler') projelerSayfa(ana);
    else if (ilk === 'p' && projeBul(r[1])) { S.sonProje = r[1]; projeSayfa(ana, projeBul(r[1]), r[2] || 'ozet'); }
    else if (ilk === 'raporlar') { baslik('Raporlar'); raporPaneli(ana, null); }
    else if (ilk === 'kullanicilar' && yonetici()) kullanicilarSayfa(ana);
    else if (ilk === 'gunluk' && yonetici()) gunlukSayfa(ana);
    else if (ilk === 'ayarlar') ayarlarSayfa(ana);
    else { baslik('Bulunamadı'); ana.innerHTML = `<div class="bos">Aradığınız sayfa veya proje bulunamadı. <a href="#/">Genel panele dön</a></div>`; }
  } catch (e) { console.error(e); ana.innerHTML = `<div class="bos">Sayfa gösterilirken hata oluştu: ${esc(e.message)}</div>`; }
  ana.querySelector('.sekmeler .on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  if (odakId) { const el = document.getElementById(odakId); if (el) { el.focus(); if (secim) try { el.setSelectionRange(...secim); } catch { } } }
}
const baslik = t => { $('#baslik').textContent = t; document.title = t + ' · MASİF İş Takip'; };

/* ---------- ortak bileşenler ---------- */
const kpi = (etiket, deger, renk, alt = '') => `<div class="k" style="--c:var(${renk})"><b>${etiket}</b><span>${esc(H.para(deger))}</span>${alt ? `<em>${alt}</em>` : ''}</div>`;
const kpiSayi = (etiket, deger, renk, alt = '') => `<div class="k" style="--c:var(${renk})"><b>${etiket}</b><span>${esc(deger)}</span>${alt ? `<em>${alt}</em>` : ''}</div>`;
const durumCip = d => `<span class="durum" style="--c:var(${DURUM_RENK[d]})">${esc(H.DURUMLAR[d])}</span>`;
function islemSatir(i, projeGoster = false) {
  const renk = TUR_RENK[i.tur] || '--mut', t = tasBul(i.taseron_id), p = projeBul(i.proje_id);
  const isaret = i.tur === 'Gider' || i.tur === 'Şahsi Ödeme İadesi' ? '−' : i.tur === 'Planlanan Alacak' ? '' : '+';
  const kaynak = i.tur === 'Gider' ? `<span class="cip" style="--c:var(${H.sahsiMi(i) ? '--purple' : '--teal'})">${esc(i.odeme_kaynagi)}</span>` : '';
  return `<button class="sat" data-islem="${esc(i.id)}" style="--c:var(${renk})"><span class="nokta"></span><span class="acik2">${esc(i.aciklama)}</span>
    <span class="tut num">${isaret}${esc(H.para(i.tutar))}</span>
    <span class="meta"><span>${esc(H.tarihTR(i.tarih))}</span><span class="cip" style="--c:var(${renk})">${esc(i.tur)}</span>
    ${projeGoster && p ? `<span class="cip" style="--c:var(--goldk)">${esc(p.ad)}</span>` : ''}${t ? `<span class="cip" style="--c:var(--blue)">${esc(t.ad)}</span>` : ''}
    ${i.kategori ? `<span>${esc(i.kategori)}</span>` : ''}${kaynak}${i.odeyen ? `<span>· ${esc(i.odeyen)}</span>` : ''}</span></button>`;
}
function islemListesi(L, projeGoster = false, bosMetin = 'Kayıt yok.') {
  return `<div class="liste">${L.map(i => islemSatir(i, projeGoster)).join('') || `<div class="bos">${bosMetin}</div>`}</div>`;
}
function listeBagla(kap) {
  kap.querySelectorAll('[data-islem]').forEach(b => b.onclick = () => { const i = S.islemler.find(x => x.id === b.dataset.islem); if (i) openIslem(i); });
}
const cubukSatir = (ad, deger, oran, renk, sag) => `<div class="satir-bar"><div class="ust2"><b>${esc(ad)}</b><span class="num">${sag ?? esc(H.para(deger))}</span></div><div class="cubuk" style="--c:var(${renk})"><div style="width:${Math.max(0, Math.min(100, oran * 100))}%"></div></div></div>`;
function akisCubugu(o) {
  const a = Math.max(o.alinan, 1), w = v => Math.max(0, v) / a * 100;
  return `<div class="akis" role="img" aria-label="Alınan paranın dağılımı"><div style="width:${w(o.kasaGider)}%;background:#4fd1c5"></div><div style="width:${w(o.iade)}%;background:#c9a2f2"></div><div style="width:${w(o.elde)}%;background:#c5a04a"></div></div>
  <div class="lej"><span><i style="background:#4fd1c5"></i>Kasadan ödenen ${P(o.kasaGider)}</span><span><i style="background:#c9a2f2"></i>Şahsi iade ${P(o.iade)}</span><span><i style="background:#c5a04a"></i>Elde kalan ${P(o.elde)}</span></div>`;
}

/* ---------- genel panel ---------- */
function panel(ana) {
  baslik('Genel Panel');
  const g = H.genelOzet(S.projeler, S.islemler, S.taseronlar);
  const top = f => g.satirlar.reduce((a, x) => a + f(x.o), 0);
  const akis = { alinan: g.alinan, kasaGider: top(o => o.kasaGider), iade: top(o => o.iade), elde: g.elde };
  const maxKar = Math.max(1, ...g.satirlar.map(x => Math.abs(x.o.kar)), ...g.satirlar.map(x => Math.abs(x.o.tahminiKar)));
  const aktifler = g.satirlar.filter(x => x.proje.durum === 'devam');
  ana.innerHTML = `
  <section class="hero"><div><div class="lbl">Kasada elde kalan gerçek para · tüm projeler</div><div class="buyuk">${esc(H.para(g.elde))}</div>
    <div class="acik">Toplam alınan − proje kasasından ödenen giderler − şahsi ödeme iadeleri</div></div>
    <div>${akisCubugu(akis)}<div class="lbl">Sözleşmelerin ${esc(H.yuzde(g.sozlesme ? g.alinan / g.sozlesme : 0))} kadarı tahsil edildi</div>
    <div class="cubuk" style="margin-top:6px;--c:#c5a04a"><div style="width:${g.sozlesme ? Math.min(100, g.alinan / g.sozlesme * 100) : 0}%"></div></div></div></section>
  <div class="kpis">
    ${kpiSayi('Toplam proje', g.projeSayisi, '--goldk', `${g.tamamlanan} tamamlandı`)}${kpiSayi('Aktif projeler', g.aktif, '--blue', 'Devam eden')}
    ${kpi('Toplam sözleşme bedeli', g.sozlesme, '--goldk')}${kpi('Toplam alınan para', g.alinan, '--green')}
    ${kpi('Kalan müşteri alacağı', g.musteriKalan, '--orange')}${kpi('Toplam gider', g.gider, '--red')}
    ${kpi('Toplam taşeron borcu', g.taseronBorcu, '--red', 'Anlaşılan fiyattan kalan')}${kpi('Toplam şahsi ödeme', g.sahsi, '--purple')}
    ${kpi('Şahsi ödemelerden kalan alacak', g.sahsiKalan, '--purple', 'Şahsi ödeme − iade')}${kpi('Kasada elde kalan', g.elde, '--teal')}
    ${kpi('Gerçekleşen kâr / zarar', g.kar, g.kar < 0 ? '--red' : '--green', 'Alınan − gider')}${kpi('Tahmini kâr / zarar', g.tahminiKar, g.tahminiKar < 0 ? '--red' : '--green', 'Sözleşme − gider − taşeron borcu')}
  </div>
  <div class="iki">
    <section class="kart"><h2>Proje bazında kâr ve zarar</h2>
      ${g.satirlar.map(({ proje: p, o }) => `<a href="#/p/${esc(p.id)}" style="text-decoration:none;display:block">
        <div class="satir-bar"><div class="ust2"><b>${esc(p.ad)} ${durumCip(p.durum)}</b><span class="num" style="color:var(${o.kar < 0 ? '--red' : '--green'})">${esc(H.para(o.kar))}</span></div>
        <div class="cubuk" style="--c:var(${o.kar < 0 ? '--red' : '--green'})"><div style="width:${Math.abs(o.kar) / maxKar * 100}%"></div></div>
        <div style="font-size:12.5px;color:var(--mut);margin-top:3px">Tahmini: ${P(o.tahminiKar)} · Alınan ${P(o.alinan)} · Gider ${P(o.gider)}</div></div></a>`).join('') || '<div class="bos">Henüz proje yok.</div>'}
      <p style="font-size:12.5px;color:var(--mut);margin:6px 0 0">Gerçekleşen = alınan − gider. Tahmini = sözleşme − gider − kalan taşeron borcu. Arşivdeki projeler toplamlara dahil değildir.</p>
    </section>
    <section class="kart"><h2>Devam eden projeler</h2>
      <div class="projeler" style="grid-template-columns:minmax(0,1fr)">${aktifler.map(({ proje, o }) => projeKart(proje, o)).join('') || '<div class="bos">Devam eden proje yok.</div>'}</div>
      ${yazabilir() ? `<div class="dugmeler" style="margin-top:12px"><button class="btn altin" id="pYeni">${ikon('arti')}Yeni proje</button></div>` : ''}
    </section>
  </div>`;
  if ($('#pYeni')) $('#pYeni').onclick = () => openProje();
}
function projeKart(p, o) {
  return `<a class="pk" href="#/p/${esc(p.id)}"><div class="dugmeler" style="justify-content:space-between"><h3>${esc(p.ad)}</h3>${durumCip(p.durum)}</div>
  <div class="alt-yazi">${esc([p.musteri, p.adres].filter(Boolean).join(' · ') || 'Müşteri bilgisi girilmemiş')}</div>
  <dl><dt>Sözleşme</dt><dd>${P(o.sozlesme)}</dd><dt>Alınan</dt><dd style="color:var(--green)">${P(o.alinan)}</dd>
  <dt>Kalan alacak</dt><dd style="color:var(--orange)">${P(o.musteriKalan)}</dd><dt>Elde kalan</dt><dd style="color:var(--teal)">${P(o.elde)}</dd>
  <dt>Kâr / zarar</dt><dd style="color:var(${o.kar < 0 ? '--red' : '--green'})">${P(o.kar)}</dd></dl>
  <div class="cubuk"><div style="width:${Math.min(100, o.tahsilOrani * 100)}%"></div></div><div style="font-size:12.5px;color:var(--mut);margin-top:4px">Tahsilat ${esc(H.yuzde(o.tahsilOrani))}</div></a>`;
}

/* ---------- projeler ---------- */
function projelerSayfa(ana) {
  baslik('Projeler');
  const sek = S.projeSekme, say = d => S.projeler.filter(p => d === 'hepsi' || p.durum === d).length;
  const L = S.projeler.filter(p => sek === 'hepsi' || p.durum === sek);
  ana.innerHTML = `<div class="dugmeler" style="margin-bottom:12px"><div class="sekmeler" style="margin:0">${[['devam', 'Devam eden'], ['tamamlandi', 'Tamamlanan'], ['arsiv', 'Arşiv'], ['hepsi', 'Tümü']].map(([k, ad]) => `<button data-s="${k}" class="${sek === k ? 'on' : ''}">${ad} (${say(k)})</button>`).join('')}</div>
    ${yazabilir() ? `<button class="btn altin sag" id="pYeni">${ikon('arti')}Yeni proje</button>` : ''}</div>
    <div class="projeler">${L.map(p => projeKart(p, H.projeOzet(p, S.islemler, S.taseronlar))).join('') || '<div class="bos">Bu bölümde proje yok.</div>'}</div>`;
  ana.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { S.projeSekme = b.dataset.s; ciz(); });
  if ($('#pYeni')) $('#pYeni').onclick = () => openProje();
}

const BOLUMLER = [['ozet', 'Özet'], ['hareketler', 'Gelir-Gider'], ['tahsilat', 'Müşteri Tahsilatları'], ['taseronlar', 'Taşeronlar'], ['taseron-odemeleri', 'Taşeron Ödemeleri'], ['giderler', 'Malzeme ve Diğer Giderler'], ['sahsi', 'Şahsi Ödemeler'], ['raporlar', 'Raporlar']];
function projeSayfa(ana, p, bolum) {
  baslik(p.ad);
  const secenek = S.projeler.filter(x => x.durum !== 'arsiv' || x.id === p.id);
  $('#ustSag').innerHTML = `<label class="alan" style="font-weight:600"><span class="gizli" style="position:absolute;left:-9999px">Proje değiştir</span>
    <select id="projeGecis" aria-label="Proje değiştir">${secenek.map(x => `<option value="${esc(x.id)}" ${x.id === p.id ? 'selected' : ''}>${esc(x.ad)}</option>`).join('')}</select></label>`;
  $('#projeGecis').onchange = e => { location.hash = `#/p/${encodeURIComponent(e.target.value)}/${bolum}`; };
  const o = H.projeOzet(p, S.islemler, S.taseronlar);
  ana.innerHTML = `<div class="dugmeler" style="margin-bottom:10px">${durumCip(p.durum)}<span style="color:var(--mut);font-size:14px">${esc([p.musteri, p.adres].filter(Boolean).join(' · '))}${p.baslangic ? ' · Başlangıç ' + esc(H.tarihTR(p.baslangic)) : ''}${p.bitis ? ' · Bitiş ' + esc(H.tarihTR(p.bitis)) : ''}</span>
    ${yazabilir() ? `<button class="btn sag" id="pDuz">Projeyi düzenle</button><button class="btn" id="pArsiv">${p.durum === 'arsiv' ? 'Arşivden çıkar' : 'Arşivle'}</button>` : ''}</div>
    <nav class="sekmeler">${BOLUMLER.map(([k, ad]) => `<a href="#/p/${esc(p.id)}/${k}" class="${k === bolum ? 'on' : ''}">${ad}</a>`).join('')}</nav><div id="bolum"></div>`;
  if ($('#pDuz')) {
    $('#pDuz').onclick = () => openProje(p);
    $('#pArsiv').onclick = async () => {
      try { await yaz('projeler', { durum: p.durum === 'arsiv' ? 'devam' : 'arsiv' }, p.id); toast(p.durum === 'arsiv' ? 'Proje arşivden çıkarıldı' : 'Proje arşivlendi'); } catch (e) { toast(hataMetni(e)); }
    };
  }
  const kap = $('#bolum');
  const I = sirali(S.islemler.filter(i => i.proje_id === p.id));
  ({ ozet: bOzet, hareketler: bHareketler, tahsilat: bTahsilat, taseronlar: bTaseronlar, 'taseron-odemeleri': bTasOdeme, giderler: bGiderler, sahsi: bSahsi, raporlar: (k) => raporPaneli(k, p.id) }[bolum] || bOzet)(kap, p, o, I);
  listeBagla(kap);
}
const yeniDugme = (id, metin) => yazabilir() ? `<button class="btn altin" id="${id}">${ikon('arti')}${metin}</button>` : '';

function bOzet(kap, p, o, I) {
  const maxKat = Math.max(1, ...o.kategoriler.map(x => x.tutar));
  const tasL = o.taseronlar.filter(t => !t.fiyatYok);
  kap.innerHTML = `<section class="hero"><div><div class="lbl">Proje kasasında elde kalan</div><div class="buyuk">${esc(H.para(o.elde))}</div>
    <div class="acik">Alınan ${esc(H.para(o.alinan))} − kasadan ödenen ${esc(H.para(o.kasaGider))} − iade ${esc(H.para(o.iade))}</div></div>
    <div>${akisCubugu(o)}<div class="lbl">Sözleşme bedelinin ${esc(H.yuzde(o.tahsilOrani))} tahsil edildi · ${esc(H.para(o.sozlesme))}</div>
    <div class="cubuk" style="margin-top:6px;--c:#c5a04a"><div style="width:${Math.min(100, o.tahsilOrani * 100)}%"></div></div></div></section>
  <div class="kpis">${kpi('Sözleşme bedeli', o.sozlesme, '--goldk')}${kpi('Toplam alınan', o.alinan, '--green', 'Gelir + tahsilat')}${kpi('Kalan müşteri alacağı', o.musteriKalan, '--orange')}
    ${kpi('Toplam gider', o.gider, '--red', 'Kasadan + şahsi')}${kpi('Proje kasasından ödenen', o.kasaGider, '--teal')}${kpi('Toplam şahsi ödemeler', o.sahsi, '--purple')}
    ${kpi('Şahsi ödemelerden kalan alacak', o.sahsiKalan, '--purple', 'Şahsi ödeme − iade')}${kpi('Taşeron borcu', o.taseronBorcu, '--red')}
    ${kpi('Gerçekleşen kâr / zarar', o.kar, o.kar < 0 ? '--red' : '--green', 'Alınan − gider')}${kpi('Tahmini kâr / zarar', o.tahminiKar, o.tahminiKar < 0 ? '--red' : '--green', 'Sözleşme − gider − taşeron borcu')}
    ${o.planlanan ? kpi('Planlanan alacak', o.planlanan, '--orange') : ''}</div>
  <div class="iki"><section><div class="dugmeler" style="justify-content:space-between;margin-bottom:10px"><h2 style="font-size:21px">Son hareketler</h2>${yeniDugme('oYeni', 'Yeni kayıt')}</div>
    ${islemListesi(I.slice(0, 8), false, 'Henüz kayıt yok.')}<div style="margin-top:8px"><a href="#/p/${esc(p.id)}/hareketler">Tüm hareketler (${I.length}) →</a></div></section>
  <section class="kart"><h2>Gider dağılımı</h2>${o.kategoriler.map(k => cubukSatir(k.ad, k.tutar, k.tutar / maxKat, '--red')).join('') || '<div class="bos">Gider yok.</div>'}
    <h2 style="margin-top:18px">Taşeron ödemeleri</h2>${tasL.map(t => cubukSatir(t.ad, t.odenen, t.yuzde, '--teal', `${esc(H.para(t.odenen))} / ${esc(H.para(t.anlasilan))}`)).join('') || '<div class="bos" style="padding:8px">Anlaşılan fiyatı girilmiş taşeron yok.</div>'}</section></div>`;
  if ($('#oYeni')) $('#oYeni').onclick = () => openIslem(null, { proje_id: p.id });
}

function filtreUygula(L, on) {
  const tur = fv(on + 'Tur'), kay = fv(on + 'Kay'), bas = fv(on + 'Bas'), bit = fv(on + 'Bit'), ara = fv(on + 'Ara').toLocaleLowerCase('tr');
  return H.tarihFiltre(L, bas, bit).filter(i => (!tur || i.tur === tur) && (!kay || (kay === 'sahsi' ? H.sahsiMi(i) : i.odeme_kaynagi === kay))
    && (!ara || [i.aciklama, i.kategori, i.odeyen, tasBul(i.taseron_id)?.ad].join(' ').toLocaleLowerCase('tr').includes(ara)));
}
function filtreAlanlari(on, turlar = true, kaynak = true) {
  return `<div class="filtre">
    ${turlar ? `<label class="alan">Tür<select id="${on}Tur"><option value="">Tümü</option>${H.TURLER.map(t => `<option ${fv(on + 'Tur') === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>` : ''}
    ${kaynak ? `<label class="alan">Ödeme kaynağı<select id="${on}Kay"><option value="">Tümü</option><option value="sahsi" ${fv(on + 'Kay') === 'sahsi' ? 'selected' : ''}>Tüm şahsi kaynaklar</option>${H.KAYNAKLAR.map(k => `<option ${fv(on + 'Kay') === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label>` : ''}
    <label class="alan">Başlangıç<input type="date" id="${on}Bas" value="${esc(fv(on + 'Bas'))}"></label>
    <label class="alan">Bitiş<input type="date" id="${on}Bit" value="${esc(fv(on + 'Bit'))}"></label>
    <label class="alan">Ara<input type="search" id="${on}Ara" value="${esc(fv(on + 'Ara'))}" placeholder="Açıklama, taşeron, kişi"></label></div>`;
}
function filtreBagla(kap, on) {
  ['Tur', 'Kay', 'Bas', 'Bit', 'Ara'].forEach(s => { const el = kap.querySelector('#' + on + s); if (el) el[s === 'Ara' ? 'oninput' : 'onchange'] = () => { S.f[on + s] = el.value; ciz(); }; });
}
function toplamSatiri(L) {
  const g = L.filter(H.girisMi).reduce((a, i) => a + Math.round(i.tutar * 100), 0) / 100;
  const c = L.filter(i => i.tur === 'Gider').reduce((a, i) => a + Math.round(i.tutar * 100), 0) / 100;
  return `<div class="toplam"><span>${L.length} kayıt</span><span>Giriş ${P(g)} · Gider ${P(c)}</span></div>`;
}
function bHareketler(kap, p, o, I) {
  const L = filtreUygula(I, 'h');
  kap.innerHTML = `<div class="dugmeler" style="margin-bottom:10px"><h2 style="font-size:21px">Gelir-gider hareketleri</h2><span class="sag">${yeniDugme('hYeni', 'Yeni kayıt')}</span></div>
    ${filtreAlanlari('h')}${islemListesi(L, false, 'Bu filtreye uyan kayıt yok.')}${toplamSatiri(L)}`;
  filtreBagla(kap, 'h');
  if ($('#hYeni')) $('#hYeni').onclick = () => openIslem(null, { proje_id: p.id });
}
function bTahsilat(kap, p, o, I) {
  const L = I.filter(i => H.girisMi(i) || i.tur === 'Planlanan Alacak');
  kap.innerHTML = `<div class="kpis">${kpi('Sözleşme bedeli', o.sozlesme, '--goldk')}${kpi('Tahsil edilen', o.alinan, '--green', `Tahsilat ${esc(H.para(o.tahsilat))} · Gelir ${esc(H.para(o.gelir))}`)}${kpi('Kalan müşteri alacağı', o.musteriKalan, '--orange')}${kpi('Planlanan alacak', o.planlanan, '--orange', 'Henüz tahsil edilmemiş plan')}</div>
    ${cubukSatir('Tahsilat oranı', 0, o.tahsilOrani, '--green', esc(H.yuzde(o.tahsilOrani)))}
    <div class="dugmeler" style="margin:14px 0 10px"><h2 style="font-size:21px">Müşteri tahsilatları</h2><span class="sag">${yeniDugme('tYeni', 'Tahsilat ekle')}</span></div>${islemListesi(L, false, 'Henüz tahsilat yok.')}`;
  if ($('#tYeni')) $('#tYeni').onclick = () => openIslem(null, { proje_id: p.id, tur: 'Tahsilat' });
}
function bTaseronlar(kap, p, o) {
  kap.innerHTML = `<div class="dugmeler" style="margin-bottom:10px"><h2 style="font-size:21px">Taşeronlar</h2><span class="sag">${yeniDugme('tsYeni', 'Taşeron ekle')}</span></div>
  <div class="kpis">${kpi('Taşeronlara ödenen', o.taseronOdenen, '--green')}${kpi('Toplam taşeron borcu', o.taseronBorcu, '--red')}${kpi('Taşeron seçilmemiş giderler', o.taseronsuzGider, '--mut')}</div>
  <div class="projeler">${o.taseronlar.map(t => `<button class="pk" data-tas="${esc(t.id)}"><h3>${esc(t.ad)}</h3><div class="alt-yazi">${esc(t.is_tanimi || 'İş tanımı girilmemiş')}${t.telefon ? ' · ' + esc(t.telefon) : ''}</div>
    <dl><dt>Anlaşılan fiyat</dt><dd>${t.fiyatYok ? '—' : P(t.anlasilan)}</dd>${t.belirlenen ? `<dt>Belirlenen fiyat</dt><dd>${P(t.belirlenen)}</dd>` : ''}${t.butce ? `<dt>Ayrılan bütçe</dt><dd>${P(t.butce)}</dd>` : ''}
    <dt>Ödenen</dt><dd style="color:var(--green)">${P(t.odenen)}</dd>${t.sahsiOdenen ? `<dt>· şahsi ödenen</dt><dd style="color:var(--purple)">${P(t.sahsiOdenen)}</dd>` : ''}<dt>Kalan borç</dt><dd style="color:var(${t.kalan < 0 ? '--red' : '--ink'})">${P(t.kalan)}</dd></dl>
    <div class="cubuk" style="--c:var(--teal)"><div style="width:${t.yuzde ? Math.min(100, t.yuzde * 100) : 0}%"></div></div>
    <div style="font-size:12.5px;margin-top:4px;color:var(${t.fiyatYok ? '--red' : '--mut'})">${t.fiyatYok ? 'Anlaşılan fiyat girilmemiş; kalan borç eksi görünür' : esc(H.yuzde(t.yuzde)) + ' ödendi · ekstre için dokunun'}</div></button>`).join('') || '<div class="bos">Bu projede taşeron yok.</div>'}</div>`;
  kap.querySelectorAll('[data-tas]').forEach(b => b.onclick = () => openTaseron(tasBul(b.dataset.tas)));
  if ($('#tsYeni')) $('#tsYeni').onclick = () => openTaseron(null, p.id);
}
function bTasOdeme(kap, p, o, I) {
  const sec = fv('toTas');
  const L = filtreUygula(I.filter(i => i.tur === 'Gider' && i.taseron_id && (!sec || i.taseron_id === sec)), 'to');
  kap.innerHTML = `<div class="dugmeler" style="margin-bottom:10px"><h2 style="font-size:21px">Taşeron ödeme hareketleri</h2><span class="sag">${yeniDugme('toYeni', 'Taşeron ödemesi')}</span></div>
    <div class="filtre"><label class="alan">Taşeron<select id="toTas"><option value="">Tüm taşeronlar</option>${o.taseronlar.map(t => `<option value="${esc(t.id)}" ${sec === t.id ? 'selected' : ''}>${esc(t.ad)}</option>`).join('')}</select></label></div>
    ${filtreAlanlari('to', false)}${islemListesi(L, false, 'Taşeron ödemesi yok.')}${toplamSatiri(L)}`;
  $('#toTas').onchange = e => { S.f.toTas = e.target.value; ciz(); };
  filtreBagla(kap, 'to');
  if ($('#toYeni')) $('#toYeni').onclick = () => openIslem(null, { proje_id: p.id, tur: 'Gider', kategori: 'Taşeron ödemesi', taseron_id: sec });
}
function bGiderler(kap, p, o, I) {
  const kat = fv('gKat');
  const tum = I.filter(i => i.tur === 'Gider' && i.kategori !== 'Taşeron ödemesi');
  const L = filtreUygula(tum.filter(i => !kat || (i.kategori || 'Belirtilmemiş') === kat), 'g');
  const katlar = o.kategoriler.filter(k => k.ad !== 'Taşeron ödemesi'), mx = Math.max(1, ...katlar.map(k => k.tutar));
  kap.innerHTML = `<div class="dugmeler" style="margin-bottom:10px"><h2 style="font-size:21px">Malzeme ve diğer giderler</h2><span class="sag">${yeniDugme('gYeni', 'Gider ekle')}</span></div>
    <div class="iki"><div><div class="filtre"><label class="alan">Kategori<select id="gKat"><option value="">Tümü</option>${[...H.KATEGORILER.filter(k => k !== 'Taşeron ödemesi'), 'Belirtilmemiş'].map(k => `<option ${kat === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label></div>
    ${filtreAlanlari('g', false)}${islemListesi(L, false, 'Gider yok.')}${toplamSatiri(L)}</div>
    <section class="kart"><h2>Kategorilere göre</h2>${katlar.map(k => cubukSatir(k.ad, k.tutar, k.tutar / mx, '--red')).join('') || '<div class="bos">Gider yok.</div>'}
    <p style="font-size:12.5px;color:var(--mut)">"Taşeron ödemesi" kategorisindeki kayıtlar Taşeron Ödemeleri bölümünde listelenir.</p></section></div>`;
  $('#gKat').onchange = e => { S.f.gKat = e.target.value; ciz(); };
  filtreBagla(kap, 'g');
  if ($('#gYeni')) $('#gYeni').onclick = () => openIslem(null, { proje_id: p.id, tur: 'Gider', kategori: 'Malzeme' });
}
function bSahsi(kap, p, o, I) {
  const L = filtreUygula(I.filter(i => H.sahsiMi(i) || i.tur === 'Şahsi Ödeme İadesi'), 's');
  kap.innerHTML = `<div class="kpis">${kpi('Toplam şahsi ödemeler', o.sahsi, '--purple')}${kpi('Kasadan yapılan iadeler', o.iade, '--teal')}${kpi('Şahsi ödemelerden kalan alacak', o.sahsiKalan, '--orange')}</div>
  <div class="bilgi">Şahsi kart, nakit veya banka hesabından yapılan ödemeler giderlere ve taşeron borcuna işlenir ama proje kasasını azaltmaz. Kasadan iade yapılınca hem kasa hem şahsi alacak azalır; gider ikinci kez yazılmaz.</div>
  <h2 style="font-size:21px;margin-bottom:8px">Kişi bazında şahsi alacak</h2>
  <div class="tablo-kap"><table><thead><tr><th>Kişi</th><th class="n">Şahsi ödenen</th><th class="n">İade alınan</th><th class="n">Kalan alacak</th>${yazabilir() ? '<th></th>' : ''}</tr></thead>
  <tbody>${o.kisiler.map(k => `<tr><td>${esc(k.ad)}</td><td class="n">${esc(H.para(k.odenen))}</td><td class="n">${esc(H.para(k.iade))}</td><td class="n" style="font-weight:700">${esc(H.para(k.kalan))}</td>${yazabilir() ? `<td>${k.kalan > 0 ? `<button class="btn" data-iade="${esc(k.ad)}" data-tutar="${k.kalan}">İade kaydet</button>` : ''}</td>` : ''}</tr>`).join('') || `<tr><td colspan="5" class="bos">Şahsi ödeme yok.</td></tr>`}</tbody></table></div>
  <div class="dugmeler" style="margin:16px 0 10px"><h2 style="font-size:21px">Şahsi ödeme hareketleri</h2><span class="sag dugmeler">${yeniDugme('sYeni', 'Şahsi ödeme')}${yeniDugme('sIade', 'İade kaydet')}</span></div>
  ${filtreAlanlari('s', false, false)}${islemListesi(L, false, 'Şahsi ödeme yok.')}`;
  filtreBagla(kap, 's');
  if ($('#sYeni')) {
    $('#sYeni').onclick = () => openIslem(null, { proje_id: p.id, tur: 'Gider', odeme_kaynagi: 'Şahsi Kredi Kartı' });
    $('#sIade').onclick = () => openIslem(null, { proje_id: p.id, tur: 'Şahsi Ödeme İadesi' });
    kap.querySelectorAll('[data-iade]').forEach(b => b.onclick = () => openIslem(null, { proje_id: p.id, tur: 'Şahsi Ödeme İadesi', odeyen: b.dataset.iade === 'Belirtilmemiş' ? '' : b.dataset.iade, tutar: Number(b.dataset.tutar), aciklama: 'Şahsi ödeme iadesi' }));
  }
}

/* ---------- pencereler ---------- */
const perde = $('#perde'), pencere = $('#pencere');
let oncekiOdak = null;
function acPencere(html) { oncekiOdak = document.activeElement; pencere.innerHTML = html; perde.hidden = false; setTimeout(() => (pencere.querySelector('[autofocus]') || pencere.querySelector('input,select,button'))?.focus(), 30); }
function kapatPencere() { perde.hidden = true; pencere.innerHTML = ''; oncekiOdak?.focus?.(); }
perde.addEventListener('click', e => { if (e.target === perde) kapatPencere(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !perde.hidden) kapatPencere(); });
let toastZam;
function toast(metin, geriAl) {
  const t = $('#toast'); t.innerHTML = `<span>${esc(metin)}</span>${geriAl ? '<button id="geriAl">Geri al</button>' : ''}`; t.hidden = false;
  if (geriAl) $('#geriAl').onclick = () => { t.hidden = true; geriAl(); };
  clearTimeout(toastZam); toastZam = setTimeout(() => t.hidden = true, geriAl ? 7000 : 3500);
}
const secenekler = (L, sec) => L.map(([v, ad]) => `<option value="${esc(v)}" ${v === sec ? 'selected' : ''}>${esc(ad)}</option>`).join('');
const paraAlan = v => (v === '' || v == null || v === 0) ? '' : esc(new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v));
const kimBilgi = x => x?.id ? `<p style="font-size:12.5px;color:var(--mut);margin:0">Ekleyen: ${esc(kisiAd(x.olusturan) || 'Sistem aktarımı')} · ${esc(zamanTR(x.olusturma))}${x.guncelleyen ? `<br>Son değiştiren: ${esc(kisiAd(x.guncelleyen))} · ${esc(zamanTR(x.guncelleme))}` : ''}</p>` : '';
function odeyenListesi() {
  return [...new Set([...S.profiller.map(p => p.ad_soyad).filter(Boolean), ...S.islemler.map(i => i.odeyen).filter(Boolean)])].sort((a, b) => a.localeCompare(b, 'tr'));
}

function openIslem(x, v = {}) {
  const yeni = !x, ro = !yazabilir();
  const d = x || { proje_id: v.proje_id || '', tarih: bugun(), tur: v.tur || 'Gider', aciklama: v.aciklama || '', tutar: v.tutar ?? '', kategori: v.kategori || '', taseron_id: v.taseron_id || '', odeme_kaynagi: v.odeme_kaynagi || 'Proje Kasası', odeyen: v.odeyen ?? '' };
  const projeL = S.projeler.filter(p => p.durum !== 'arsiv' || p.id === d.proje_id);
  const dis = ro ? 'disabled' : '';
  acPencere(`<h2>${yeni ? 'Yeni kayıt' : ro ? 'Kayıt' : 'Kaydı düzenle'}</h2><form class="f" id="fI" novalidate>
    <label>Proje<select id="iProje" ${dis} required><option value="">Proje seçin</option>${secenekler(projeL.map(p => [p.id, p.ad]), d.proje_id)}</select></label>
    <div class="iki-alan"><label>Tür<select id="iTur" ${dis}>${secenekler(H.TURLER.map(t => [t, t]), d.tur)}</select></label>
    <label>Tarih<input id="iTarih" type="date" value="${esc(d.tarih)}" ${dis} required></label></div>
    <label>Açıklama<input id="iAcik" value="${esc(d.aciklama)}" maxlength="250" ${dis} required autofocus></label>
    <label>Tutar (₺)<input id="iTutar" inputmode="decimal" value="${paraAlan(d.tutar)}" placeholder="Örn. 12.500,00" ${dis} required></label>
    <div id="gAlan" class="f">
      <div class="iki-alan"><label>Kategori<select id="iKat" ${dis}><option value="">Belirtilmemiş</option>${secenekler(H.KATEGORILER.map(k => [k, k]), d.kategori)}</select></label>
      <label>Taşeron<select id="iTas" ${dis}></select></label></div>
      <label>Ödeme kaynağı<select id="iKay" ${dis}>${secenekler(H.KAYNAKLAR.map(k => [k, k]), d.odeme_kaynagi || 'Proje Kasası')}</select></label>
    </div>
    <label id="oAlan"><span id="oEtiket">Şahsi ödemeyi yapan kişi</span><input id="iOdeyen" list="odeyenler" value="${esc(d.odeyen)}" maxlength="80" ${dis} placeholder="Ad soyad">
      <datalist id="odeyenler">${odeyenListesi().map(n => `<option value="${esc(n)}">`).join('')}</datalist></label>
    <div class="hata" id="iHata"></div>${kimBilgi(x)}
    <div class="dugmeler">${ro ? '' : '<button class="btn ana" type="submit">Kaydet</button>'}<button class="btn" type="button" id="iVaz">${ro ? 'Kapat' : 'Vazgeç'}</button>
    ${!yeni && !ro ? '<button class="btn kirmizi sag" type="button" id="iSil">Sil</button>' : ''}</div></form>`);
  const tasDoldur = () => { const pid = $('#iProje').value; const sec = $('#iTas').value || d.taseron_id; $('#iTas').innerHTML = `<option value="">Taşeron yok</option>` + secenekler(S.taseronlar.filter(t => t.proje_id === pid).map(t => [t.id, t.ad]), sec); };
  const esle = () => {
    const tur = $('#iTur').value, gider = tur === 'Gider', sahsi = gider && $('#iKay').value.startsWith('Şahsi'), iade = tur === 'Şahsi Ödeme İadesi';
    $('#gAlan').hidden = !gider; $('#oAlan').hidden = !(sahsi || iade);
    $('#oEtiket').textContent = iade ? 'İade edilen kişi (parayı geri alan)' : 'Şahsi ödemeyi yapan kişi';
    if ((sahsi || iade) && !$('#iOdeyen').value && yeni) $('#iOdeyen').value = S.profil.ad_soyad || '';
  };
  tasDoldur(); esle();
  $('#iProje').onchange = tasDoldur; $('#iTur').onchange = esle; $('#iKay').onchange = esle;
  $('#iTas').onchange = () => { if ($('#iTas').value && !$('#iKat').value) $('#iKat').value = 'Taşeron ödemesi'; };
  $('#iVaz').onclick = kapatPencere;
  if ($('#iSil')) $('#iSil').onclick = async e => {
    const b = e.currentTarget; if (!b.dataset.onay) { b.dataset.onay = 1; b.textContent = 'Emin misiniz? Sil'; return; }
    const eski = { ...x }; ['olusturan', 'olusturma', 'guncelleyen', 'guncelleme'].forEach(k => delete eski[k]);
    try { await kaldir('islemler', x.id); kapatPencere(); toast('Kayıt silindi', async () => { try { await yaz('islemler', eski); toast('Kayıt geri alındı'); } catch (er) { toast(hataMetni(er)); } }); }
    catch (er) { $('#iHata').textContent = hataMetni(er); }
  };
  $('#fI').onsubmit = async e => {
    e.preventDefault();
    const tur = $('#iTur').value, gider = tur === 'Gider', tutar = H.sayiOku($('#iTutar').value);
    const kay = gider ? $('#iKay').value : null, sahsi = gider && kay.startsWith('Şahsi'), iade = tur === 'Şahsi Ödeme İadesi';
    const veri = { proje_id: $('#iProje').value, tur, tarih: $('#iTarih').value, aciklama: $('#iAcik').value.trim(), tutar,
      kategori: gider ? $('#iKat').value : '', taseron_id: gider ? ($('#iTas').value || null) : null, odeme_kaynagi: kay, odeyen: (sahsi || iade) ? $('#iOdeyen').value.trim() : '' };
    const hata = !veri.proje_id ? 'Proje seçin.' : !veri.tarih ? 'Tarih girin.' : !veri.aciklama ? 'Açıklama girin.' : !(tutar > 0) ? 'Tutarı sayı olarak girin (örn. 12.500,00).' : (sahsi || iade) && !veri.odeyen ? (iade ? 'İadeyi alan kişiyi yazın.' : 'Şahsi ödemeyi yapan kişiyi yazın.') : '';
    if (hata) return $('#iHata').textContent = hata;
    const btn = e.submitter; if (btn) btn.disabled = true;
    try { await yaz('islemler', veri, x?.id); kapatPencere(); toast(yeni ? 'Kayıt eklendi' : 'Kayıt güncellendi'); }
    catch (er) { $('#iHata').textContent = hataMetni(er); if (btn) btn.disabled = false; }
  };
}

function openProje(p) {
  const yeni = !p; const d = p || { ad: '', musteri: '', adres: '', sozlesme_bedeli: '', baslangic: bugun(), bitis: '', durum: 'devam', notlar: '' };
  acPencere(`<h2>${yeni ? 'Yeni proje' : 'Projeyi düzenle'}</h2><form class="f" id="fP" novalidate>
    <label>Proje adı<input id="pAd" value="${esc(d.ad)}" maxlength="120" required autofocus></label>
    <div class="iki-alan"><label>Müşteri<input id="pMus" value="${esc(d.musteri)}" maxlength="120"></label><label>Sözleşme bedeli (₺)<input id="pSoz" inputmode="decimal" value="${paraAlan(d.sozlesme_bedeli)}" placeholder="0,00"></label></div>
    <label>Adres<input id="pAdr" value="${esc(d.adres)}" maxlength="250"></label>
    <div class="iki-alan"><label>Başlangıç<input id="pBas" type="date" value="${esc(d.baslangic || '')}"></label><label>Bitiş<input id="pBit" type="date" value="${esc(d.bitis || '')}"></label></div>
    <label>Durum<select id="pDur">${secenekler(Object.entries(H.DURUMLAR), d.durum)}</select></label>
    <label>Notlar<textarea id="pNot" maxlength="2000">${esc(d.notlar)}</textarea></label>
    <div class="hata" id="pHata"></div>${kimBilgi(p)}
    <div class="dugmeler"><button class="btn ana" type="submit">Kaydet</button><button class="btn" type="button" id="pVaz">Vazgeç</button>
    ${!yeni && yonetici() ? '<button class="btn kirmizi sag" type="button" id="pSil">Projeyi sil</button>' : ''}</div></form>`);
  $('#pVaz').onclick = kapatPencere;
  if ($('#pSil')) $('#pSil').onclick = async e => {
    const b = e.currentTarget, n = S.islemler.filter(i => i.proje_id === p.id).length;
    if (!b.dataset.onay) { b.dataset.onay = 1; b.textContent = `Emin misiniz? ${n} kayıt da silinecek`; $('#pHata').textContent = 'Silme geri alınamaz. Projeyi saklamak için "Arşivle" seçeneğini kullanabilirsiniz.'; return; }
    try { await kaldir('projeler', p.id); kapatPencere(); location.hash = '#/projeler'; toast('Proje silindi'); TABLOLAR.forEach(yenilePlanla); } catch (er) { $('#pHata').textContent = hataMetni(er); }
  };
  $('#fP').onsubmit = async e => {
    e.preventDefault();
    const soz = $('#pSoz').value.trim() ? H.sayiOku($('#pSoz').value) : 0;
    const veri = { ad: $('#pAd').value.trim(), musteri: $('#pMus').value.trim(), adres: $('#pAdr').value.trim(), sozlesme_bedeli: soz, baslangic: $('#pBas').value || null, bitis: $('#pBit').value || null, durum: $('#pDur').value, notlar: $('#pNot').value };
    if (!veri.ad) return $('#pHata').textContent = 'Proje adı girin.';
    if (!(soz >= 0)) return $('#pHata').textContent = 'Sözleşme bedelini sayı olarak girin.';
    try {
      if (yeni) {
        const { data, error } = await sb.from('projeler').insert(veri).select('id').single(); if (error) throw error;
        bekleyen.add('projeler'); await yenile(); kapatPencere(); toast('Proje oluşturuldu'); location.hash = `#/p/${data.id}`;
      } else { await yaz('projeler', veri, p.id); kapatPencere(); toast('Proje güncellendi'); }
    } catch (er) { $('#pHata').textContent = hataMetni(er); }
  };
}

function openTaseron(t, projeId) {
  const yeni = !t, ro = !yazabilir(), dis = ro ? 'disabled' : '';
  const d = t || { proje_id: projeId, ad: '', is_tanimi: '', telefon: '', anlasilan_fiyat: '', belirlenen_fiyat: '', ayrilan_butce: '' };
  const ek = yeni ? [] : H.taseronEkstre(t, S.islemler);
  const odenen = ek.length ? ek[ek.length - 1].kumulatif : 0;
  acPencere(`<h2>${yeni ? 'Yeni taşeron' : esc(t.ad)}</h2>
  ${yeni ? '' : `<div class="kpis">${kpi('Anlaşılan', Number(t.anlasilan_fiyat), '--blue')}${kpi('Ödenen', odenen, '--green')}${kpi('Kalan borç', Number(t.anlasilan_fiyat) - odenen, '--red')}</div>
  <div class="dugmeler" style="margin-bottom:8px"><h2 style="font-size:19px;margin:0">Hesap ekstresi</h2>${ro ? '' : '<button class="btn altin sag" type="button" id="tOde">' + ikon('arti') + 'Ödeme ekle</button>'}<button class="btn" type="button" id="tRap">Rapor</button></div>
  <div class="tablo-kap"><table><thead><tr><th>Tarih</th><th>Açıklama</th><th class="n">Tutar</th><th class="n">Kümülatif</th><th class="n">Kalan</th></tr></thead><tbody>
  ${ek.map(i => `<tr data-islem="${esc(i.id)}" style="cursor:pointer"><td class="num">${esc(H.tarihTR(i.tarih))}</td><td>${esc(i.aciklama)}<br><span class="cip" style="--c:var(${H.sahsiMi(i) ? '--purple' : '--teal'})">${esc(i.odeme_kaynagi)}</span>${i.odeyen ? ' <span style="font-size:12px;color:var(--mut)">' + esc(i.odeyen) + '</span>' : ''}</td><td class="n">${esc(H.para(i.tutar))}</td><td class="n">${esc(H.para(i.kumulatif))}</td><td class="n">${esc(H.para(i.kalan))}</td></tr>`).join('') || '<tr><td colspan="5" class="bos">Henüz ödeme yok.</td></tr>'}
  </tbody></table></div><h2 style="font-size:19px;margin:18px 0 10px">Taşeron bilgileri</h2>`}
  <form class="f" id="fT" novalidate>
    <label>Taşeron adı<input id="tAd" value="${esc(d.ad)}" maxlength="120" ${dis} required></label>
    <div class="iki-alan"><label>Yapılan iş<input id="tIs" value="${esc(d.is_tanimi)}" maxlength="200" ${dis}></label><label>Telefon<input id="tTel" type="tel" value="${esc(d.telefon)}" maxlength="30" ${dis}></label></div>
    <div class="iki-alan"><label>Anlaşılan fiyat (₺)<input id="tAn" inputmode="decimal" value="${paraAlan(d.anlasilan_fiyat)}" ${dis}></label><label>Belirlenen fiyat (₺)<input id="tBe" inputmode="decimal" value="${paraAlan(d.belirlenen_fiyat)}" ${dis}></label></div>
    <label>Ayrılan bütçe (₺)<input id="tBu" inputmode="decimal" value="${paraAlan(d.ayrilan_butce)}" ${dis}></label>
    <div class="hata" id="tHata"></div>${kimBilgi(t)}
    <div class="dugmeler">${ro ? '' : '<button class="btn ana" type="submit">Kaydet</button>'}<button class="btn" type="button" id="tVaz">Kapat</button>
    ${!yeni && !ro ? '<button class="btn kirmizi sag" type="button" id="tSil">Sil</button>' : ''}</div></form>`);
  pencere.querySelectorAll('[data-islem]').forEach(r => r.onclick = () => openIslem(S.islemler.find(i => i.id === r.dataset.islem)));
  $('#tVaz').onclick = kapatPencere;
  if ($('#tOde')) $('#tOde').onclick = () => openIslem(null, { proje_id: t.proje_id, tur: 'Gider', kategori: 'Taşeron ödemesi', taseron_id: t.id });
  if ($('#tRap')) $('#tRap').onclick = () => { kapatPencere(); S.rapor = { ...S.rapor, tur: 'taseron', taseron: t.id }; location.hash = `#/p/${t.proje_id}/raporlar`; };
  if ($('#tSil')) $('#tSil').onclick = async e => {
    if (ek.length) return $('#tHata').textContent = 'Bu taşerona bağlı ödemeler var. Önce o kayıtlarda taşeronu değiştirin veya kayıtları silin.';
    const b = e.currentTarget; if (!b.dataset.onay) { b.dataset.onay = 1; b.textContent = 'Emin misiniz? Sil'; return; }
    try { await kaldir('taseronlar', t.id); kapatPencere(); toast('Taşeron silindi'); } catch (er) { $('#tHata').textContent = hataMetni(er); }
  };
  $('#fT').onsubmit = async e => {
    e.preventDefault();
    const n = id => $(id).value.trim() ? H.sayiOku($(id).value) : 0;
    const veri = { proje_id: d.proje_id, ad: $('#tAd').value.trim(), is_tanimi: $('#tIs').value.trim(), telefon: $('#tTel').value.trim(), anlasilan_fiyat: n('#tAn'), belirlenen_fiyat: n('#tBe'), ayrilan_butce: n('#tBu') };
    if (!veri.ad) return $('#tHata').textContent = 'Taşeron adı girin.';
    if ([veri.anlasilan_fiyat, veri.belirlenen_fiyat, veri.ayrilan_butce].some(v => !(v >= 0))) return $('#tHata').textContent = 'Tutarları sayı olarak girin.';
    if (yeni) veri.sira = S.taseronlar.filter(x => x.proje_id === d.proje_id).length + 1;
    try { await yaz('taseronlar', veri, t?.id); kapatPencere(); toast('Taşeron kaydedildi'); } catch (er) { $('#tHata').textContent = hataMetni(er); }
  };
}

/* ---------- raporlar ---------- */
const RAPOR_TURLERI = [['genel', 'Tüm projeler özet raporu'], ['gelir-gider', 'Proje gelir-gider raporu'], ['taseron', 'Taşeron hesap ekstresi'], ['sahsi', 'Şahsi ödeme raporu']];
function raporPaneli(kap, sabitProje) {
  const R = S.rapor;
  if (sabitProje) { R.proje = sabitProje; if (R.tur === 'genel') R.tur = 'gelir-gider'; }
  if (R.proje && !projeBul(R.proje)) R.proje = '';
  if (!sabitProje && !R.proje && R.tur !== 'genel' && R.tur !== 'sahsi') R.proje = S.projeler.find(p => p.durum === 'devam')?.id || S.projeler[0]?.id || '';
  const turler = sabitProje ? RAPOR_TURLERI.filter(t => t[0] !== 'genel') : RAPOR_TURLERI;
  const projeGerekli = R.tur === 'gelir-gider' || R.tur === 'taseron';
  kap.innerHTML = `<section class="kart" style="margin-bottom:16px"><div class="filtre">
    <label class="alan">Rapor<select id="rTur">${secenekler(turler, R.tur)}</select></label>
    ${!sabitProje && R.tur !== 'genel' ? `<label class="alan">Proje<select id="rProje">${projeGerekli ? '' : '<option value="">Tüm projeler</option>'}${secenekler(S.projeler.map(p => [p.id, p.ad + (p.durum === 'arsiv' ? ' (arşiv)' : '')]), R.proje)}</select></label>` : ''}
    ${R.tur === 'taseron' ? `<label class="alan">Taşeron<select id="rTas"><option value="">Tüm taşeronlar</option>${secenekler(S.taseronlar.filter(t => t.proje_id === R.proje).map(t => [t.id, t.ad]), R.taseron)}</select></label>` : ''}
    <label class="alan">Başlangıç<input type="date" id="rBas" value="${esc(R.bas)}"></label><label class="alan">Bitiş<input type="date" id="rBit" value="${esc(R.bit)}"></label></div>
    <div class="dugmeler"><button class="btn ana" id="rXls">Excel'e aktar</button><button class="btn" id="rPdf">PDF al / yazdır</button>
    <span style="font-size:13px;color:var(--mut)">Tarih boş bırakılırsa tüm kayıtlar raporlanır.</span></div></section><div class="rapor" id="rGoster"></div>`;
  const deg = (k, el) => { el.onchange = () => { R[k] = el.value; if (k === 'tur' || k === 'proje') R.taseron = ''; ciz(); }; };
  deg('tur', $('#rTur')); if ($('#rProje')) deg('proje', $('#rProje')); if ($('#rTas')) deg('taseron', $('#rTas')); deg('bas', $('#rBas')); deg('bit', $('#rBit'));
  if (projeGerekli && !R.proje) { $('#rGoster').innerHTML = '<div class="bos">Önce bir proje oluşturun.</div>'; return; }
  const rap = raporOlustur(R);
  $('#rGoster').innerHTML = raporHtml(rap);
  $('#rXls').onclick = () => excelAktar(rap).catch(e => toast('Excel oluşturulamadı: ' + hataMetni(e)));
  $('#rPdf').onclick = () => pdfAl(rap);
}
function raporOlustur(R) {
  const donem = R.bas || R.bit ? `${R.bas ? H.tarihTR(R.bas) : 'Başlangıç'} – ${R.bit ? H.tarihTR(R.bit) : 'Bugün'}` : 'Tüm dönem';
  const Ifil = H.tarihFiltre(S.islemler, R.bas, R.bit);
  const p = projeBul(R.proje);
  const kol = (ad, tip = 'metin') => ({ ad, tip });
  const kvOzet = o => [['Sözleşme bedeli', o.sozlesme], ['Toplam alınan', o.alinan], ['Kalan müşteri alacağı', o.musteriKalan], ['Toplam gider', o.gider], ['Proje kasasından ödenen', o.kasaGider], ['Şahsi ödemeler', o.sahsi], ['Şahsi ödeme iadeleri', o.iade], ['Şahsi ödemelerden kalan alacak', o.sahsiKalan], ['Kasada elde kalan', o.elde], ['Taşeron borcu', o.taseronBorcu], ['Gerçekleşen kâr / zarar', o.kar], ['Tahmini kâr / zarar', o.tahminiKar]];
  if (R.tur === 'genel') {
    const g = H.genelOzet(S.projeler, Ifil, S.taseronlar, true);
    const satir = g.satirlar.map(({ proje: x, o }) => [x.ad, H.DURUMLAR[x.durum], o.sozlesme, o.alinan, o.musteriKalan, o.gider, o.taseronBorcu, o.sahsiKalan, o.elde, o.kar]);
    const top = i => satir.reduce((a, r) => a + Math.round(r[i] * 100), 0) / 100;
    return { baslik: 'Tüm Projeler Özet Raporu', alt: donem, bolumler: [
      { baslik: 'Genel durum', kv: [['Proje sayısı', g.projeSayisi, 'sayi'], ['Aktif proje', g.aktif, 'sayi'], ...kvOzet({ ...g, kasaGider: g.gider - g.sahsi, iade: g.sahsi - g.sahsiKalan })] },
      { baslik: 'Projeler', kolonlar: [kol('Proje'), kol('Durum'), kol('Sözleşme', 'para'), kol('Alınan', 'para'), kol('Kalan alacak', 'para'), kol('Gider', 'para'), kol('Taşeron borcu', 'para'), kol('Şahsi kalan', 'para'), kol('Elde kalan', 'para'), kol('Kâr / zarar', 'para')],
        satirlar: satir, toplam: ['TOPLAM', '', ...[2, 3, 4, 5, 6, 7, 8, 9].map(top)] }] };
  }
  if (R.tur === 'gelir-gider') {
    const o = H.projeOzet(p, Ifil, S.taseronlar);
    const L = sirali(Ifil.filter(i => i.proje_id === p.id)).reverse();
    return { baslik: `${p.ad} – Gelir-Gider Raporu`, alt: donem, bolumler: [
      { baslik: 'Özet', kv: kvOzet(o) },
      { baslik: 'Hareketler', kolonlar: [kol('Tarih', 'tarih'), kol('Tür'), kol('Açıklama'), kol('Kategori'), kol('Taşeron'), kol('Ödeme kaynağı'), kol('Ödeyen / iade alan'), kol('Giriş', 'para'), kol('Çıkış', 'para')],
        satirlar: L.map(i => [i.tarih, i.tur, i.aciklama, i.kategori, tasBul(i.taseron_id)?.ad || '', i.odeme_kaynagi || '', i.odeyen, H.girisMi(i) ? Number(i.tutar) : '', (i.tur === 'Gider' || i.tur === 'Şahsi Ödeme İadesi') ? Number(i.tutar) : '']),
        toplam: ['TOPLAM', '', '', '', '', '', '', o.alinan, o.gider + o.iade] },
      { baslik: 'Gider kategorileri', kolonlar: [kol('Kategori'), kol('Tutar', 'para')], satirlar: o.kategoriler.map(k => [k.ad, k.tutar]), toplam: ['TOPLAM', o.gider] }] };
  }
  if (R.tur === 'taseron') {
    const T = S.taseronlar.filter(t => t.proje_id === p.id && (!R.taseron || t.id === R.taseron));
    const o = H.projeOzet(p, S.islemler, S.taseronlar);
    const bolumler = [];
    if (!R.taseron) bolumler.push({ baslik: 'Taşeron özeti', kolonlar: [kol('Taşeron'), kol('Yapılan iş'), kol('Anlaşılan', 'para'), kol('Belirlenen', 'para'), kol('Ödenen', 'para'), kol('Kalan borç', 'para')],
      satirlar: o.taseronlar.map(t => [t.ad, t.is_tanimi, t.anlasilan, t.belirlenen, t.odenen, t.kalan]), toplam: ['TOPLAM', '', ...[2, 3, 4, 5].map(i => o.taseronlar.reduce((a, t) => a + [0, 0, t.anlasilan, t.belirlenen, t.odenen, t.kalan][i], 0))] });
    for (const t of T) {
      const ek = H.tarihFiltre(H.taseronEkstre(t, S.islemler), R.bas, R.bit), ot = o.taseronlar.find(x => x.id === t.id);
      bolumler.push({ baslik: `Ekstre: ${t.ad}`, kv: [['Anlaşılan fiyat', ot.anlasilan], ['Belirlenen fiyat', ot.belirlenen], ['Toplam ödenen', ot.odenen], ['Kalan borç', ot.kalan]],
        kolonlar: [kol('Tarih', 'tarih'), kol('Açıklama'), kol('Ödeme kaynağı'), kol('Ödeyen'), kol('Tutar', 'para'), kol('Kümülatif', 'para'), kol('Kalan', 'para')],
        satirlar: ek.map(i => [i.tarih, i.aciklama, i.odeme_kaynagi, i.odeyen, Number(i.tutar), i.kumulatif, i.kalan]) });
    }
    return { baslik: `${p.ad} – Taşeron Hesap Ekstresi`, alt: donem, bolumler };
  }
  // şahsi
  const projeler = p ? [p] : S.projeler;
  const L = sirali(Ifil.filter(i => projeler.some(x => x.id === i.proje_id) && (H.sahsiMi(i) || i.tur === 'Şahsi Ödeme İadesi'))).reverse();
  const kisi = {};
  for (const i of L) { const ad = i.odeyen || 'Belirtilmemiş'; const k = kisi[ad] || (kisi[ad] = [0, 0]); k[i.tur === 'Gider' ? 0 : 1] += Math.round(i.tutar * 100); }
  const ks = Object.entries(kisi).map(([ad, [o, d]]) => [ad, o / 100, d / 100, (o - d) / 100]);
  return { baslik: `${p ? p.ad + ' – ' : ''}Şahsi Ödeme Raporu`, alt: donem + (p ? '' : ' · Tüm projeler'), bolumler: [
    { baslik: 'Kişi bazında', kolonlar: [kol('Kişi'), kol('Şahsi ödenen', 'para'), kol('İade alınan', 'para'), kol('Kalan alacak', 'para')], satirlar: ks, toplam: ['TOPLAM', ...[1, 2, 3].map(i => ks.reduce((a, r) => a + Math.round(r[i] * 100), 0) / 100)] },
    { baslik: 'Hareketler', kolonlar: [kol('Tarih', 'tarih'), ...(p ? [] : [kol('Proje')]), kol('Tür'), kol('Açıklama'), kol('Ödeme kaynağı'), kol('Kişi'), kol('Taşeron'), kol('Tutar', 'para')],
      satirlar: L.map(i => [i.tarih, ...(p ? [] : [projeBul(i.proje_id)?.ad || '']), i.tur === 'Gider' ? 'Şahsi ödeme' : 'İade', i.aciklama, i.odeme_kaynagi || 'Proje Kasası', i.odeyen, tasBul(i.taseron_id)?.ad || '', Number(i.tutar)]) }] };
}
function hucre(v, tip) {
  if (v === '' || v == null) return '';
  if (tip === 'para') return esc(H.para(v)); if (tip === 'tarih') return esc(H.tarihTR(v)); return esc(v);
}
function raporHtml(r) {
  return `<div class="baslik"><h1>${esc(r.baslik)}</h1><div style="color:var(--mut);font-size:14px">${esc(r.alt)}</div></div>` + r.bolumler.map(b => `<h2>${esc(b.baslik)}</h2>
  ${b.kv ? `<div class="kv">${b.kv.map(([k, v, t]) => `<div><span>${esc(k)}</span><b class="num">${t === 'sayi' ? esc(v) : esc(H.para(v))}</b></div>`).join('')}</div>` : ''}
  ${b.kolonlar ? `<div class="tablo-kap" style="margin-top:8px"><table><thead><tr>${b.kolonlar.map(c => `<th class="${c.tip === 'para' ? 'n' : ''}">${esc(c.ad)}</th>`).join('')}</tr></thead>
  <tbody>${b.satirlar.map(s => `<tr>${s.map((v, i) => `<td class="${b.kolonlar[i].tip === 'para' || b.kolonlar[i].tip === 'tarih' ? 'n' : ''}">${hucre(v, b.kolonlar[i].tip)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${b.kolonlar.length}" class="bos">Kayıt yok.</td></tr>`}</tbody>
  ${b.toplam ? `<tfoot><tr>${b.toplam.map((v, i) => `<td class="${b.kolonlar[i].tip === 'para' ? 'n' : ''}">${hucre(v, b.kolonlar[i].tip)}</td>`).join('')}</tr></tfoot>` : ''}</table></div>` : ''}`).join('');
}
const dosyaAdi = s => s.replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, '_').slice(0, 80);
function indir(blob, ad) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = ad; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
async function excelAktar(r) {
  toast('Excel hazırlanıyor…');
  const X = await import(XLSX_CDN);
  const wb = X.utils.book_new(), adlar = new Set();
  const tarihDeger = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  for (const b of r.bolumler) {
    const aoa = [[r.baslik], [r.alt], []], bicim = [];
    if (b.kv) { for (const [k, v, t] of b.kv) { aoa.push([k, v]); if (t !== 'sayi') bicim.push([aoa.length - 1, 1, 'para']); } aoa.push([]); }
    if (b.kolonlar) {
      aoa.push(b.kolonlar.map(c => c.ad));
      for (const s of [...b.satirlar, ...(b.toplam ? [b.toplam] : [])]) {
        aoa.push(s.map((v, i) => b.kolonlar[i].tip === 'tarih' && v ? tarihDeger(v) : v));
        s.forEach((v, i) => { const t = b.kolonlar[i].tip; if ((t === 'para' || t === 'tarih') && v !== '') bicim.push([aoa.length - 1, i, t]); });
      }
    }
    const ws = X.utils.aoa_to_sheet(aoa, { cellDates: true });
    for (const [rr, c, t] of bicim) { const ref = X.utils.encode_cell({ r: rr, c }); if (ws[ref]) ws[ref].z = t === 'para' ? '#,##0.00 "₺"' : 'dd.mm.yyyy'; }
    ws['!cols'] = (b.kolonlar || [{}, {}]).map((c, i) => ({ wch: c.tip === 'para' ? 16 : c.tip === 'tarih' ? 12 : i === 0 ? 30 : 22 }));
    let ad = b.baslik.replace(/[\[\]:*?/\\]/g, '').slice(0, 28) || 'Sayfa'; let n = 2; while (adlar.has(ad)) ad = ad.slice(0, 26) + ' ' + n++; adlar.add(ad);
    X.utils.book_append_sheet(wb, ws, ad);
  }
  const veri = X.write(wb, { bookType: 'xlsx', type: 'array' });
  indir(new Blob([veri], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), dosyaAdi(r.baslik) + '_' + bugun() + '.xlsx');
}
function pdfAl(r) {
  const y = $('#yazdir');
  y.innerHTML = `<div class="rapor"><div style="display:flex;align-items:center;gap:12px;margin-bottom:8px"><svg width="44" height="44"><use href="#logo"/></svg><div><b style="font-family:'DM Serif Display',serif;font-size:18px">MASİF DEKORASYON</b><br><span style="font-size:11px;letter-spacing:.15em">İŞ TAKİP</span></div>
  <div style="margin-left:auto;font-size:10pt;text-align:right">Oluşturma: ${esc(zamanTR(new Date()))}<br>${esc(S.profil.ad_soyad || S.profil.email)}</div></div>${raporHtml(r)}</div>`;
  document.body.classList.add('yazdiriliyor');
  const bitir = () => { document.body.classList.remove('yazdiriliyor'); removeEventListener('afterprint', bitir); };
  addEventListener('afterprint', bitir);
  setTimeout(() => { window.print(); setTimeout(bitir, 1500); }, 100);
}

/* ---------- kullanıcılar (yönetici) ---------- */
function kullanicilarSayfa(ana) {
  baslik('Kullanıcılar');
  const L = [...S.profiller].sort((a, b) => (a.ad_soyad || a.email).localeCompare(b.ad_soyad || b.email, 'tr'));
  ana.innerHTML = `<div class="dugmeler" style="margin-bottom:12px"><p style="margin:0;color:var(--mut);font-size:14px">Rolü değiştirmek için listeden seçin; değişiklik hemen kaydedilir.</p><button class="btn altin sag" id="kYeni">${ikon('arti')}Yeni kullanıcı</button></div>
  <div class="tablo-kap"><table class="stack"><thead><tr><th>Ad soyad</th><th>E-posta</th><th>Yetki</th><th>Durum</th><th></th></tr></thead><tbody>
  ${L.map(u => { const ben = u.id === S.profil.id; return `<tr><td><b>${esc(u.ad_soyad || '—')}</b>${ben ? ' <span class="cip" style="--c:var(--goldk)">Siz</span>' : ''}</td><td>${esc(u.email)}</td>
    <td><select data-rol="${esc(u.id)}" ${ben ? 'disabled' : ''} aria-label="Yetki">${secenekler(Object.entries(ROLLER), u.rol)}</select></td>
    <td>${u.aktif ? '<span class="cip" style="--c:var(--green)">Aktif</span>' : '<span class="cip" style="--c:var(--red)">Devre dışı</span>'}</td>
    <td class="dugmeler">${ben ? '' : `<button class="btn" data-sifre="${esc(u.id)}">Şifre belirle</button><button class="btn" data-durum="${esc(u.id)}">${u.aktif ? 'Devre dışı bırak' : 'Etkinleştir'}</button>`}</td></tr>`; }).join('')}</tbody></table></div>
  <div class="bilgi" style="margin-top:14px"><b>Yetkiler:</b> Yönetici her şeyi yapar ve kullanıcıları yönetir. Kayıt yetkilisi kayıt ekler, düzenler, siler (proje silemez). Sadece görüntüleme yetkilisi hiçbir şeyi değiştiremez. Kimin ne yaptığını <a href="#/gunluk">İşlem Günlüğü</a>nde görebilirsiniz.</div>`;
  $('#kYeni').onclick = yeniKullanici;
  ana.querySelectorAll('[data-rol]').forEach(s => s.onchange = async () => {
    try { await yaz('profiller', { rol: s.value }, s.dataset.rol); toast('Yetki güncellendi'); } catch (e) { toast(hataMetni(e)); ciz(); }
  });
  ana.querySelectorAll('[data-sifre]').forEach(b => b.onclick = () => sifreBelirle(S.profiller.find(u => u.id === b.dataset.sifre)));
  ana.querySelectorAll('[data-durum]').forEach(b => b.onclick = async () => {
    const u = S.profiller.find(x => x.id === b.dataset.durum);
    if (!b.dataset.onay) { b.dataset.onay = 1; b.textContent = 'Emin misiniz?'; return; }
    try { await fonksiyon({ islem: 'durum', id: u.id, aktif: !u.aktif }); bekleyen.add('profiller'); await yenile(); toast(u.aktif ? 'Kullanıcı devre dışı bırakıldı' : 'Kullanıcı etkinleştirildi'); } catch (e) { toast(hataMetni(e)); }
  });
}
async function fonksiyon(govde) {
  const { data, error } = await sb.functions.invoke('kullanici-yonet', { body: govde });
  if (error) {
    let m = ''; try { m = (await error.context?.json?.())?.hata || ''; } catch { }
    if (!m && /Failed to send|not found|404/i.test(error.message)) m = 'Kullanıcı yönetim servisi henüz kurulmamış (Supabase Edge Function: kullanici-yonet).';
    throw new Error(m || error.message);
  }
  if (data?.hata) throw new Error(data.hata);
  return data;
}
const sifreUret = () => { const c = 'ABCDEFGHJKLMNPRSTUVYZabcdefghijkmnprstuvyz23456789'; const a = crypto.getRandomValues(new Uint32Array(10)); return [...a].map(x => c[x % c.length]).join('') + '!7'; };
function yeniKullanici() {
  acPencere(`<h2>Yeni kullanıcı</h2><form class="f" id="fK" novalidate>
    <label>Ad soyad<input id="kAd" maxlength="80" required autofocus></label>
    <label>E-posta<input id="kEmail" type="email" required></label>
    <label>Geçici şifre<div class="dugmeler" style="flex-wrap:nowrap"><input id="kSifre" value="${sifreUret()}" minlength="8" required><button class="btn" type="button" id="kUret">Yeni</button></div></label>
    <label>Yetki<select id="kRol">${secenekler(Object.entries(ROLLER).filter(([k]) => k !== 'bekliyor'), 'editor')}</select></label>
    <p style="font-size:13px;color:var(--mut);margin:0">Kullanıcıya e-posta adresini ve bu geçici şifreyi iletin. Giriş yaptıktan sonra Ayarlar'dan şifresini değiştirebilir.</p>
    <div class="hata" id="kHata"></div><div class="dugmeler"><button class="btn ana" type="submit">Kullanıcıyı oluştur</button><button class="btn" type="button" id="kVaz">Vazgeç</button></div></form>`);
  $('#kVaz').onclick = kapatPencere; $('#kUret').onclick = () => $('#kSifre').value = sifreUret();
  $('#fK').onsubmit = async e => {
    e.preventDefault();
    const v = { islem: 'ekle', ad_soyad: $('#kAd').value.trim(), email: $('#kEmail').value.trim(), sifre: $('#kSifre').value, rol: $('#kRol').value };
    if (!v.ad_soyad || !/^\S+@\S+\.\S+$/.test(v.email)) return $('#kHata').textContent = 'Ad soyad ve geçerli bir e-posta girin.';
    if (v.sifre.length < 8) return $('#kHata').textContent = 'Şifre en az 8 karakter olmalı.';
    const b = e.submitter; if (b) b.disabled = true;
    try {
      await fonksiyon(v); bekleyen.add('profiller'); await yenile();
      acPencere(`<h2>Kullanıcı oluşturuldu</h2><p>Aşağıdaki bilgileri <b>${esc(v.ad_soyad)}</b> ile paylaşın:</p><div class="kart" style="font-size:15px"><div>Uygulama: <b>${esc(location.origin + location.pathname)}</b></div><div>E-posta: <b>${esc(v.email)}</b></div><div>Geçici şifre: <b>${esc(v.sifre)}</b></div><div>Yetki: <b>${esc(ROLLER[v.rol])}</b></div></div>
        <div class="dugmeler" style="margin-top:12px"><button class="btn ana" id="kKop">Bilgileri kopyala</button><button class="btn" id="kTam">Tamam</button></div>`);
      $('#kTam').onclick = kapatPencere;
      $('#kKop').onclick = async () => { try { await navigator.clipboard.writeText(`MASİF İş Takip\nAdres: ${location.origin + location.pathname}\nE-posta: ${v.email}\nGeçici şifre: ${v.sifre}`); toast('Kopyalandı'); } catch { toast('Kopyalanamadı; bilgileri elle not alın.'); } };
    } catch (er) { $('#kHata').textContent = hataMetni(er); if (b) b.disabled = false; }
  };
}
function sifreBelirle(u) {
  acPencere(`<h2>Şifre belirle</h2><p>${esc(u.ad_soyad || u.email)} için yeni şifre:</p><form class="f" id="fS" novalidate>
    <div class="dugmeler" style="flex-wrap:nowrap"><input id="sYeni" value="${sifreUret()}" minlength="8" aria-label="Yeni şifre"><button class="btn" type="button" id="sUret">Yeni</button></div>
    <div class="hata" id="sHata"></div><div class="dugmeler"><button class="btn ana" type="submit">Kaydet</button><button class="btn" type="button" id="sVaz">Vazgeç</button></div></form>`);
  $('#sVaz').onclick = kapatPencere; $('#sUret').onclick = () => $('#sYeni').value = sifreUret();
  $('#fS').onsubmit = async e => {
    e.preventDefault(); const s = $('#sYeni').value; if (s.length < 8) return $('#sHata').textContent = 'En az 8 karakter.';
    try { await fonksiyon({ islem: 'sifre', id: u.id, sifre: s }); kapatPencere(); toast('Şifre güncellendi; kullanıcıya iletin: ' + s); } catch (er) { $('#sHata').textContent = hataMetni(er); }
  };
}

/* ---------- işlem günlüğü (yönetici) ---------- */
const TABLO_AD = { projeler: 'Proje', taseronlar: 'Taşeron', islemler: 'Kayıt', profiller: 'Kullanıcı' };
const ALAN_AD = { tutar: 'Tutar', tarih: 'Tarih', aciklama: 'Açıklama', tur: 'Tür', kategori: 'Kategori', taseron_id: 'Taşeron', odeme_kaynagi: 'Ödeme kaynağı', odeyen: 'Ödeyen', ad: 'Ad', durum: 'Durum', sozlesme_bedeli: 'Sözleşme', anlasilan_fiyat: 'Anlaşılan fiyat', belirlenen_fiyat: 'Belirlenen fiyat', ayrilan_butce: 'Ayrılan bütçe', rol: 'Yetki', aktif: 'Aktif', musteri: 'Müşteri', adres: 'Adres', is_tanimi: 'İş', telefon: 'Telefon', ad_soyad: 'Ad soyad', notlar: 'Notlar', baslangic: 'Başlangıç', bitis: 'Bitiş', proje_id: 'Proje' };
async function gunlukSayfa(ana) {
  baslik('İşlem Günlüğü');
  const pf = fv('gunProje'), kf = fv('gunKisi');
  ana.innerHTML = `<div class="filtre"><label class="alan">Proje<select id="gunProje"><option value="">Tümü</option>${secenekler(S.projeler.map(p => [p.id, p.ad]), pf)}</select></label>
    <label class="alan">Kullanıcı<select id="gunKisi"><option value="">Tümü</option>${secenekler(S.profiller.map(u => [u.id, u.ad_soyad || u.email]), kf)}</select></label></div><div id="gunListe" class="bos">Yükleniyor…</div>`;
  $('#gunProje').onchange = e => { S.f.gunProje = e.target.value; ciz(); };
  $('#gunKisi').onchange = e => { S.f.gunKisi = e.target.value; ciz(); };
  let q = sb.from('islem_gunlugu').select('*').order('zaman', { ascending: false }).limit(300);
  if (pf) q = q.eq('proje_id', pf); if (kf) q = q.eq('kullanici', kf);
  const { data, error } = await q;
  const kap = $('#gunListe'); if (!kap) return;
  if (error) { kap.textContent = hataMetni(error); return; }
  const ozet = g => { const k = g.yeni || g.eski || {}; if (g.tablo === 'islemler') return `${k.tur || ''}: ${k.aciklama || ''} · ${H.para(k.tutar)} · ${H.tarihTR(k.tarih)}`; if (g.tablo === 'profiller') return `${k.ad_soyad || k.email || ''}`; return k.ad || ''; };
  const fark = g => { if (g.islem !== 'Güncelleme' || !g.eski || !g.yeni) return ''; return Object.keys(ALAN_AD).filter(a => JSON.stringify(g.eski[a]) !== JSON.stringify(g.yeni[a]) && a in g.yeni)
    .map(a => { const f = v => a === 'taseron_id' ? (tasBul(v)?.ad || '—') : a === 'proje_id' ? (projeBul(v)?.ad || '—') : /tutar|bedeli|fiyat|butce/.test(a) ? H.para(v) : a === 'tarih' ? H.tarihTR(v) : a === 'rol' ? ROLLER[v] : (v === true ? 'Evet' : v === false ? 'Hayır' : (v ?? '—')); return `${ALAN_AD[a]}: ${f(g.eski[a])} → ${f(g.yeni[a])}`; }).join(' · '); };
  const renk = { Ekleme: '--green', Güncelleme: '--blue', Silme: '--red' };
  kap.className = ''; kap.innerHTML = `<div class="liste">${(data || []).map(g => `<div class="sat" style="cursor:default;--c:var(${renk[g.islem]})"><span class="nokta"></span>
    <span class="acik2">${esc(g.kullanici_ad || 'Sistem')} · ${esc(TABLO_AD[g.tablo] || g.tablo)} ${esc(g.islem.toLocaleLowerCase('tr'))}</span><span class="tut" style="font-size:12.5px;color:var(--mut);font-weight:600">${esc(zamanTR(g.zaman))}</span>
    <span class="meta"><span>${esc(ozet(g))}</span>${projeBul(g.proje_id) && g.tablo !== 'projeler' ? `<span class="cip" style="--c:var(--goldk)">${esc(projeBul(g.proje_id).ad)}</span>` : ''}${fark(g) ? `<span style="color:var(--ink)">${esc(fark(g))}</span>` : ''}</span></div>`).join('') || '<div class="bos">Kayıt yok.</div>'}</div>
    <p style="font-size:12.5px;color:var(--mut)">Son 300 işlem gösterilir.</p>`;
}

/* ---------- ayarlar ---------- */
function ayarlarSayfa(ana) {
  baslik('Ayarlar');
  ana.innerHTML = `<div class="iki"><div>
    <section class="kart" style="margin-bottom:16px"><h2>Profilim</h2><form class="f" id="fProf" novalidate>
      <label>Ad soyad<input id="aAd" value="${esc(S.profil.ad_soyad)}" maxlength="80"></label>
      <p style="margin:0;font-size:14px;color:var(--mut)">${esc(S.profil.email)} · ${esc(ROLLER[S.profil.rol])}</p>
      <div class="dugmeler"><button class="btn ana" type="submit">Kaydet</button></div></form></section>
    <section class="kart" style="margin-bottom:16px"><h2>Şifre değiştir</h2><form class="f" id="fSif" novalidate>
      <label>Yeni şifre<input id="aS1" type="password" autocomplete="new-password" minlength="8"></label>
      <label>Yeni şifre (tekrar)<input id="aS2" type="password" autocomplete="new-password"></label>
      <div class="hata" id="aSH"></div><div class="dugmeler"><button class="btn ana" type="submit">Şifreyi değiştir</button></div></form></section></div>
    <div>${yonetici() ? `<section class="kart" style="margin-bottom:16px"><h2>Yedekleme ve geri yükleme</h2>
      <p style="font-size:14px">Tüm projeler, taşeronlar ve kayıtlar tek bir dosyaya indirilir. Dosyayı bilgisayarınızda veya Google Drive'da saklayın.</p>
      <div class="dugmeler"><button class="btn ana" id="yIndir">Yedeği indir</button><label class="btn">Yedekten geri yükle<input type="file" id="yYukle" accept="application/json,.json" hidden></label></div>
      <p style="font-size:12.5px;color:var(--mut)">Geri yükleme mevcut kayıtları silmez; yedekteki kayıtları ekler veya yedekteki hâline getirir.</p></section>` : ''}
    <section class="kart"><h2>Telefona uygulama olarak ekleme</h2>
      <p style="font-size:14px;margin-top:0"><b>iPhone (Safari):</b> Alttaki Paylaş düğmesi → <b>Ana Ekrana Ekle</b>.<br><b>Android (Chrome):</b> Sağ üstteki üç nokta → <b>Uygulamayı yükle</b> veya <b>Ana ekrana ekle</b>.</p>
      <div class="dugmeler"><button class="btn" id="aCik">${ikon('cikis')}Çıkış yap</button><span style="font-size:12.5px;color:var(--mut)" class="sag">Sürüm ${SURUM}</span></div></section></div></div>`;
  $('#aCik').onclick = cikisYap;
  $('#fProf').onsubmit = async e => { e.preventDefault(); try { await yaz('profiller', { ad_soyad: $('#aAd').value.trim() }, S.profil.id); S.profil = S.profiller.find(p => p.id === S.profil.id) || S.profil; toast('Profil kaydedildi'); } catch (er) { toast(hataMetni(er)); } };
  $('#fSif').onsubmit = async e => {
    e.preventDefault(); const a = $('#aS1').value, b = $('#aS2').value;
    if (a.length < 8) return $('#aSH').textContent = 'Şifre en az 8 karakter olmalı.'; if (a !== b) return $('#aSH').textContent = 'Şifreler aynı değil.';
    const { error } = await sb.auth.updateUser({ password: a });
    if (error) return $('#aSH').textContent = hataMetni(error);
    $('#aS1').value = $('#aS2').value = ''; $('#aSH').textContent = ''; toast('Şifreniz değiştirildi');
  };
  if ($('#yIndir')) {
    $('#yIndir').onclick = () => {
      const yedek = { uygulama: 'MASİF DEKORASYON İş Takip', surum: 1, tarih: new Date().toISOString(), projeler: S.projeler, taseronlar: S.taseronlar, islemler: S.islemler };
      indir(new Blob([JSON.stringify(yedek, null, 1)], { type: 'application/json' }), `MASIF_yedek_${bugun()}.json`); toast('Yedek indirildi');
    };
    $('#yYukle').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) yedekOku(f); };
  }
}
const KOLONLAR = {
  projeler: ['id', 'ad', 'musteri', 'adres', 'sozlesme_bedeli', 'baslangic', 'bitis', 'durum', 'notlar'],
  taseronlar: ['id', 'proje_id', 'ad', 'is_tanimi', 'telefon', 'anlasilan_fiyat', 'belirlenen_fiyat', 'ayrilan_butce', 'sira'],
  islemler: ['id', 'proje_id', 'tarih', 'aciklama', 'tur', 'kategori', 'tutar', 'taseron_id', 'odeme_kaynagi', 'odeyen'],
};
async function yedekOku(dosya) {
  let y; try { y = JSON.parse(await dosya.text()); } catch { return toast('Dosya okunamadı; geçerli bir yedek dosyası seçin.'); }
  if (!y || !['projeler', 'taseronlar', 'islemler'].every(k => Array.isArray(y[k]))) return toast('Bu dosya bir MASİF yedeği değil.');
  acPencere(`<h2>Yedekten geri yükle</h2><p>Yedek tarihi: <b>${esc(zamanTR(y.tarih))}</b></p>
    <div class="kv"><div><span>Proje</span><b>${y.projeler.length}</b></div><div><span>Taşeron</span><b>${y.taseronlar.length}</b></div><div><span>Kayıt</span><b>${y.islemler.length}</b></div></div>
    <p style="font-size:14px">Yedekteki kayıtlar eklenecek; aynı kayıt sistemde varsa yedekteki hâline döndürülecek. Yedekte olmayan kayıtlar silinmez.</p>
    <div class="hata" id="yHata"></div><div class="dugmeler"><button class="btn ana" id="yOnay">Geri yükle</button><button class="btn" id="yVaz">Vazgeç</button></div>`);
  $('#yVaz').onclick = kapatPencere;
  $('#yOnay').onclick = async e => {
    e.target.disabled = true; e.target.textContent = 'Yükleniyor…';
    try {
      for (const t of ['projeler', 'taseronlar', 'islemler']) {
        const satirlar = y[t].map(r => Object.fromEntries(KOLONLAR[t].filter(k => k in r).map(k => [k, r[k]])));
        for (let i = 0; i < satirlar.length; i += 400) { const { error } = await sb.from(t).upsert(satirlar.slice(i, i + 400)); if (error) throw error; }
        bekleyen.add(t);
      }
      await yenile(); kapatPencere(); toast('Yedek geri yüklendi');
    } catch (er) { $('#yHata').textContent = hataMetni(er); e.target.disabled = false; e.target.textContent = 'Tekrar dene'; }
  };
}

basla();

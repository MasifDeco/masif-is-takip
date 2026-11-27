// MASİF DEKORASYON – İŞ TAKİP | Finansal hesaplamalar (Excel mantığıyla aynı)
// Tutarlar kuruş cinsinden toplanır; kayan nokta yuvarlama hatası oluşmaz.

export const TURLER = ['Gider', 'Tahsilat', 'Gelir', 'Planlanan Alacak', 'Şahsi Ödeme İadesi'];
export const KAYNAKLAR = ['Proje Kasası', 'Şahsi Kredi Kartı', 'Şahsi Banka Hesabı', 'Şahsi Nakit'];
export const KATEGORILER = ['Taşeron ödemesi', 'Malzeme', 'İşçilik / Yevmiye', 'Nakliye', 'Ulaşım', 'Yemek / İkram', 'Diğer'];
export const DURUMLAR = { devam: 'Devam ediyor', tamamlandi: 'Tamamlandı', arsiv: 'Arşivde' };

const k = v => Math.round((Number(v) || 0) * 100);
const tl = kurus => kurus / 100;
export const sahsiMi = i => i.tur === 'Gider' && String(i.odeme_kaynagi || '').startsWith('Şahsi');
export const girisMi = i => i.tur === 'Gelir' || i.tur === 'Tahsilat';

function topla(liste, kosul) {
  let s = 0;
  for (const i of liste) if (kosul(i)) s += k(i.tutar);
  return s;
}

export function tarihFiltre(islemler, bas, bit) {
  return islemler.filter(i => (!bas || i.tarih >= bas) && (!bit || i.tarih <= bit));
}

// Bir projenin özet hesabı
export function projeOzet(proje, islemler, taseronlar) {
  const I = islemler.filter(i => i.proje_id === proje.id);
  const T = taseronlar.filter(t => t.proje_id === proje.id);
  const alinan = topla(I, girisMi);
  const tahsilat = topla(I, i => i.tur === 'Tahsilat');
  const gelir = topla(I, i => i.tur === 'Gelir');
  const gider = topla(I, i => i.tur === 'Gider');
  const sahsi = topla(I, sahsiMi);
  const kasaGider = gider - sahsi;
  const iade = topla(I, i => i.tur === 'Şahsi Ödeme İadesi');
  const planlanan = topla(I, i => i.tur === 'Planlanan Alacak');
  const sozlesme = k(proje.sozlesme_bedeli);

  const tas = T.map(t => {
    const odenen = topla(I, i => i.tur === 'Gider' && i.taseron_id === t.id);
    const sahsiOdenen = topla(I, i => sahsiMi(i) && i.taseron_id === t.id);
    const anlasilan = k(t.anlasilan_fiyat);
    const kalan = anlasilan - odenen;
    return {
      id: t.id, ad: t.ad, is_tanimi: t.is_tanimi, telefon: t.telefon,
      anlasilan: tl(anlasilan), belirlenen: Number(t.belirlenen_fiyat) || 0, butce: Number(t.ayrilan_butce) || 0,
      odenen: tl(odenen), sahsiOdenen: tl(sahsiOdenen), kalan: tl(kalan),
      yuzde: anlasilan ? odenen / anlasilan : null,
      fiyatYok: anlasilan === 0,
    };
  });
  const taseronOdenen = tas.reduce((a, t) => a + k(t.odenen), 0);
  const taseronBorcu = tas.reduce((a, t) => a + Math.max(0, k(t.kalan)), 0);

  const kategoriler = {};
  for (const i of I) if (i.tur === 'Gider') {
    const ad = i.kategori || 'Belirtilmemiş';
    kategoriler[ad] = (kategoriler[ad] || 0) + k(i.tutar);
  }

  const kisiler = {};
  for (const i of I) {
    if (!(sahsiMi(i) || i.tur === 'Şahsi Ödeme İadesi')) continue;
    const ad = (i.odeyen || '').trim() || 'Belirtilmemiş';
    const x = kisiler[ad] || (kisiler[ad] = { odenen: 0, iade: 0 });
    if (i.tur === 'Şahsi Ödeme İadesi') x.iade += k(i.tutar); else x.odenen += k(i.tutar);
  }

  return {
    alinan: tl(alinan), tahsilat: tl(tahsilat), gelir: tl(gelir),
    gider: tl(gider), sahsi: tl(sahsi), kasaGider: tl(kasaGider), iade: tl(iade),
    elde: tl(alinan - kasaGider - iade),             // ELDE KALAN = alınan − kasadan giderler − iadeler
    musteriKalan: tl(sozlesme - alinan),             // KALAN ALACAK = sözleşme − alınan
    sahsiKalan: tl(sahsi - iade),                    // ŞAHSİ ÖDEMELERDEN KALAN ALACAK
    planlanan: tl(planlanan), sozlesme: tl(sozlesme),
    taseronlar: tas, taseronOdenen: tl(taseronOdenen), taseronBorcu: tl(taseronBorcu),
    taseronsuzGider: tl(gider - taseronOdenen),
    kar: tl(alinan - gider),                          // gerçekleşen kâr/zarar
    tahminiKar: tl(sozlesme - gider - taseronBorcu),  // iş bitince beklenen kâr/zarar
    tahsilOrani: sozlesme ? alinan / sozlesme : 0,
    kategoriler: Object.entries(kategoriler).map(([ad, v]) => ({ ad, tutar: tl(v) })).sort((a, b) => b.tutar - a.tutar),
    kisiler: Object.entries(kisiler).map(([ad, v]) => ({ ad, odenen: tl(v.odenen), iade: tl(v.iade), kalan: tl(v.odenen - v.iade) })),
    kayitSayisi: I.length,
  };
}

// Tüm projelerin toplamı (arşivdekiler dahil edilmez, istenirse dahil=true)
export function genelOzet(projeler, islemler, taseronlar, dahilArsiv = false) {
  const P = projeler.filter(p => dahilArsiv || p.durum !== 'arsiv');
  const satirlar = P.map(p => ({ proje: p, o: projeOzet(p, islemler, taseronlar) }));
  const s = f => tl(satirlar.reduce((a, x) => a + k(f(x.o)), 0));
  return {
    projeSayisi: P.length,
    aktif: P.filter(p => p.durum === 'devam').length,
    tamamlanan: P.filter(p => p.durum === 'tamamlandi').length,
    sozlesme: s(o => o.sozlesme), alinan: s(o => o.alinan), musteriKalan: s(o => o.musteriKalan),
    gider: s(o => o.gider), taseronBorcu: s(o => o.taseronBorcu), sahsi: s(o => o.sahsi),
    sahsiKalan: s(o => o.sahsiKalan), elde: s(o => o.elde), kar: s(o => o.kar), tahminiKar: s(o => o.tahminiKar),
    satirlar,
  };
}

// Taşeron ekstresi: tarih sırasıyla ödemeler, kümülatif ve kalan
export function taseronEkstre(taseron, islemler) {
  const L = islemler.filter(i => i.tur === 'Gider' && i.taseron_id === taseron.id)
    .sort((a, b) => a.tarih.localeCompare(b.tarih) || String(a.olusturma || '').localeCompare(String(b.olusturma || '')));
  let kum = 0;
  const anl = k(taseron.anlasilan_fiyat);
  return L.map(i => { kum += k(i.tutar); return { ...i, kumulatif: tl(kum), kalan: tl(anl - kum) }; });
}

// Türkçe biçimler
const NF = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const para = n => NF.format(Number(n) || 0) + ' ₺';
export const tarihTR = d => d ? String(d).slice(0, 10).split('-').reverse().join('.') : '';
export const yuzde = x => x == null ? '—' : '%' + new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 }).format(x * 100);
// "12.500,50" / "12500.5" / "12.500" → 12500.5
export function sayiOku(v) {
  let s = String(v ?? '').trim().replace(/\s|₺|TL/gi, '');
  if (!s) return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}

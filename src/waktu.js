// Waktu dan pemahaman kalimat bahasa Indonesia, tanpa AI dan tanpa internet.
export const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const POLA_BULAN = 'jan(?:uari)?|feb(?:ruari)?|mar(?:et)?|apr(?:il)?|mei|juni?|juli?|agu(?:stus)?|agt|sept?(?:ember)?|okt(?:ober)?|nov(?:ember)?|des(?:ember)?';
const nomorBulan = s => ({ jan: 0, feb: 1, mar: 2, apr: 3, mei: 4, jun: 5, jul: 6, agu: 7, agt: 7, sep: 8, okt: 9, nov: 10, des: 11 })[s.slice(0, 3)];
const dua = n => String(n).padStart(2, '0');

export const awalHari = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
export const geser = (t, n) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime(); };
export const awalMinggu = t => geser(t, -((new Date(t).getDay() + 6) % 7)); // Senin = hari pertama
export const awalBulan = (t, n = 0) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth() + n, 1).getTime(); };

export const jam = t => { const d = new Date(t); return `${dua(d.getHours())}.${dua(d.getMinutes())}`; };
export const tanggal = t => { const d = new Date(t); return `${d.getDate()} ${BULAN[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`; };
export const hariTanggal = t => `${HARI[new Date(t).getDay()]}, ${tanggal(t)}`;
export const hariKe = t => (new Date(t).getDay() + 6) % 7 + 1;
export const mingguKe = t => { const d = new Date(t), satu = new Date(d.getFullYear(), d.getMonth(), 1); return Math.ceil((d.getDate() + (satu.getDay() + 6) % 7) / 7); };
export const lengkap = t => `${hariTanggal(t)} (minggu ke-${mingguKe(t)} ${BULAN[new Date(t).getMonth()]}, hari ke-${hariKe(t)})`;
export const lama = ms => { const m = Math.round(ms / 6e4); return m < 1 ? '<1 mnt' : m < 60 ? `${m} mnt` : `${Math.floor(m / 60)} jam${m % 60 ? ` ${m % 60} mnt` : ''}`; };

const rentang = (a, b, judul) => ({ a, b, judul });
const satuHari = (a, judul) => rentang(a, geser(a, 1), judul ? `${judul}, ${lengkap(a)}` : lengkap(a));
const tanggalSah = (y, m, d) => { const x = new Date(y, m, d); return x.getMonth() === m && x.getDate() === d ? x.getTime() : null; };

// Mengembalikan { a, b, judul } dengan a <= t < b; null kalau kalimat tidak menyebut waktu; { salah } kalau tanggalnya tidak ada.
export function periode(teks, kini = Date.now()) {
  const s = teks.toLowerCase(), h = awalHari(kini), th = new Date(kini).getFullYear(); let m;
  // tanpa tahun berarti yang terakhir sudah terjadi
  const tahun = (y, bl, d = 1) => y ? +y : new Date(th, bl, d) > kini ? th - 1 : th;
  if ((m = s.match(/(\d{1,3})\s*(hari|minggu|bulan)\s*(?:terakhir|belakangan)/)) && +m[1] > 0) {
    const n = +m[1], a = m[2] === 'hari' ? geser(h, 1 - n) : m[2] === 'minggu' ? geser(h, 1 - 7 * n) : new Date(th, new Date(h).getMonth() - n, new Date(h).getDate() + 1).getTime();
    return rentang(a, geser(h, 1), `${n} ${m[2]} terakhir`);
  }
  if ((m = s.match(new RegExp(`minggu\\s*(?:ke)\\s*-?\\s*(\\d)(?:\\s*(?:di\\s*)?(?:bulan\\s*)?(${POLA_BULAN}|ini|lalu)\\b)?(?:\\s*(20\\d\\d))?`)))) {
    const n = +m[1], lalu = m[2] === 'lalu', bl = !m[2] || m[2] === 'ini' ? new Date(kini).getMonth() : lalu ? new Date(awalBulan(kini, -1)).getMonth() : nomorBulan(m[2]);
    const y = lalu ? new Date(awalBulan(kini, -1)).getFullYear() : tahun(m[3], bl), satu = new Date(y, bl, 1).getTime(), akhir = new Date(y, bl + 1, 1).getTime(), mulai = geser(awalMinggu(satu), (n - 1) * 7);
    if (n < 1 || mulai >= akhir) return { salah: `${BULAN[bl]} ${y} tidak punya minggu ke-${n}.` };
    const a = Math.max(satu, mulai), b = Math.min(akhir, geser(mulai, 7));
    return rentang(a, b, `Minggu ke-${n} ${BULAN[bl]} ${y} (${tanggal(a)} - ${tanggal(b - 1)})`);
  }
  if (/hari ini|malam ini|tadi|siang ini|pagi ini|sore ini/.test(s)) return satuHari(h, 'Hari ini');
  if (/minggu (lalu|kemarin)|pekan lalu/.test(s) && !/hari minggu/.test(s)) { const b = awalMinggu(kini), a = geser(b, -7); return rentang(a, b, `Minggu lalu (${tanggal(a)} - ${tanggal(b - 1)})`); }
  if (/bulan (lalu|kemarin)/.test(s)) { const a = awalBulan(kini, -1); return rentang(a, awalBulan(kini), `${BULAN[new Date(a).getMonth()]} ${new Date(a).getFullYear()}`); }
  if (/tahun (lalu|kemarin)/.test(s)) return rentang(new Date(th - 1, 0, 1).getTime(), new Date(th, 0, 1).getTime(), `Tahun ${th - 1}`);
  if (/kemarin lusa|kemaren lusa/.test(s)) return satuHari(geser(h, -2), '2 hari lalu');
  if (/kemar[ie]n|semalam/.test(s)) return satuHari(geser(h, -1), 'Kemarin');
  if (/(minggu|pekan) ini/.test(s) && !/hari minggu/.test(s)) { const a = awalMinggu(kini); return rentang(a, geser(a, 7), `Minggu ini (${tanggal(a)} - ${tanggal(geser(a, 6))})`); }
  if (/bulan ini/.test(s)) return rentang(awalBulan(kini), awalBulan(kini, 1), `${BULAN[new Date(kini).getMonth()]} ${th}`);
  if (/tahun ini/.test(s)) return rentang(new Date(th, 0, 1).getTime(), new Date(th + 1, 0, 1).getTime(), `Tahun ${th}`);
  if ((m = s.match(new RegExp(`\\b(\\d{1,2})\\s*(${POLA_BULAN})\\b(?:\\s*(20\\d\\d))?`)))) { const bl = nomorBulan(m[2]), a = tanggalSah(tahun(m[3], bl, +m[1]), bl, +m[1]); return a === null ? { salah: `Tanggal ${m[1]} ${BULAN[bl]} tidak ada.` } : satuHari(a); }
  if ((m = s.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](20\d\d))?\b/))) { const bl = +m[2] - 1, a = bl >= 0 && bl < 12 ? tanggalSah(tahun(m[3], bl, +m[1]), bl, +m[1]) : null; return a === null ? { salah: `Tanggal ${m[0]} tidak ada. Tulis hari/bulan, misalnya 20/12.` } : satuHari(a); }
  if ((m = s.match(/\b(?:tanggal|tgl)\s*(\d{1,2})\b/))) { let a = tanggalSah(th, new Date(kini).getMonth(), +m[1]); if (a === null || a > kini) a = tanggalSah(th, new Date(kini).getMonth() - 1 + (new Date(kini).getMonth() ? 0 : 12), +m[1]); if (a > kini) a = tanggalSah(th - 1, 11, +m[1]); return a === null ? { salah: `Tanggal ${m[1]} tidak ada di bulan itu.` } : satuHari(a); }
  if ((m = s.match(/\b(senin|selasa|rabu|kamis|jum'?at|sabtu|hari minggu|hari ahad)\b/))) { const n = /minggu|ahad/.test(m[1]) ? 0 : HARI.findIndex(x => x.toLowerCase() === m[1].replace("'", '')); let mundur = (new Date(kini).getDay() - n + 7) % 7; if (!mundur && /lalu/.test(s)) mundur = 7; return satuHari(geser(h, -mundur)); }
  if ((m = s.match(new RegExp(`\\b(${POLA_BULAN})\\b(?:\\s*(20\\d\\d))?`)))) { const bl = nomorBulan(m[1]), y = tahun(m[2], bl); return rentang(new Date(y, bl, 1).getTime(), new Date(y, bl + 1, 1).getTime(), `${BULAN[bl]} ${y}`); }
  if ((m = s.match(/\b(20\d\d)\b/))) return rentang(new Date(+m[1], 0, 1).getTime(), new Date(+m[1] + 1, 0, 1).getTime(), `Tahun ${m[1]}`);
  return null;
}

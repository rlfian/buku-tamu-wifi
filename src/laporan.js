// Menyusun jawaban dari riwayat. Semua teks keluar dalam format HTML Telegram.
import { BATAS } from './simpan.js';
import { periode, awalHari, awalMinggu, awalBulan, geser, jam, tanggal, hariTanggal, lengkap, lama, mingguKe, hariKe, HARI, BULAN } from './waktu.js';
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const sebut = p => p.label || `Belum dikenal #${p.perangkat ?? p.no}${p.host ? ` (${p.host})` : ''}`;

// Beberapa perangkat milik satu orang digabung, supaya HP + laptop tidak dihitung dua kunjungan.
export function kunjunganOrang(s, a, b) {
  const per = new Map();
  for (const k of s.kunjungan(a, b)) {
    const n = sebut(k), l = per.get(n.toLowerCase()) ?? per.set(n.toLowerCase(), []).get(n.toLowerCase()), u = l.at(-1);
    if (u && k.mulai - u.akhir <= BATAS) { u.akhir = Math.max(u.akhir, k.akhir); } else l.push({ nama: n, mulai: k.mulai, akhir: k.akhir, kira: k.kira });
  }
  return [...per.values()].flat().sort((x, y) => x.mulai - y.mulai);
}
const hariHadir = (k, a, b) => { const h = []; for (let t = awalHari(Math.max(k.mulai, a)); t < b && t <= k.akhir; t = geser(t, 1)) h.push(t); return h; };
export function hitung(l, a, b) {
  const per = new Map(); let total = 0;
  for (const k of l) { const o = per.get(k.nama.toLowerCase()) ?? per.set(k.nama.toLowerCase(), { nama: k.nama, hari: new Set(), kali: 0, ms: 0 }).get(k.nama.toLowerCase()); hariHadir(k, a, b).forEach(h => o.hari.add(h)); o.kali++; o.ms += Math.max(0, Math.min(k.akhir, b) - Math.max(k.mulai, a)); }
  const r = [...per.values()].map(o => ({ ...o, hari: o.hari.size })); for (const o of r) total += o.hari;
  return r.map(o => ({ ...o, persen: total ? o.hari / total * 100 : 0 })).sort((x, y) => y.hari - x.hari || y.kali - x.kali || y.ms - x.ms);
}
const persen = n => `${n.toFixed(1).replace('.', ',').replace(',0', '')}%`;
const barisOrang = (o, i) => `${i + 1}. <b>${esc(o.nama)}</b> - ${persen(o.persen)}\n    ${o.hari} hari, ${o.kali} kunjungan, ${lama(o.ms)}`;
const masih = (k, kini) => kini - k.akhir <= BATAS;
const barisKunjungan = (k, kini) => `• <b>${esc(k.nama)}</b> ${k.kira ? '±' : ''}${jam(k.mulai)} - ${masih(k, kini) ? 'masih di sini' : (awalHari(k.akhir) !== awalHari(k.mulai) ? `${tanggal(k.akhir)} ` : '') + jam(k.akhir)} (${lama(k.akhir - k.mulai)})`;
export function catatanPantau(s, a, b, kini = Date.now()) {
  const p = s.pantau(), B = Math.min(b, kini); if (!p.length) return '\n\n<i>Pencatatan belum dimulai.</i>';
  const A = Math.max(a, p[0].mulai); if (B <= p[0].mulai) return `\n\n<i>Pencatatan baru dimulai ${hariTanggal(p[0].mulai)} ${jam(p[0].mulai)}.</i>`;
  const ada = p.reduce((n, x) => n + Math.max(0, Math.min(x.akhir, B) - Math.max(x.mulai, A)), 0), bolong = B - A - ada;
  return (a < p[0].mulai ? `\n\n<i>Pencatatan dimulai ${hariTanggal(p[0].mulai)} ${jam(p[0].mulai)}.</i>` : '') + (bolong > BATAS ? `\n\n<i>Program tidak memantau selama ${lama(bolong)} di rentang ini, jadi bisa ada tamu yang terlewat.</i>` : '');
}
function daftar(l, kini) { const per = new Map(); for (const k of l) { const h = awalHari(k.mulai); (per.get(h) ?? per.set(h, []).get(h)).push(k); } return [...per].map(([h, x]) => `<b>${lengkap(h)}</b>\n${x.map(k => barisKunjungan(k, kini)).join('\n')}`).join('\n\n'); }

export function laporan(s, r, kini = Date.now(), orang) {
  let l = kunjunganOrang(s, r.a, r.b); if (orang) l = l.filter(k => k.nama.toLowerCase() === orang.toLowerCase());
  const j = `📋 <b>${esc(orang ? `${orang} - ${r.judul}` : r.judul)}</b>`; if (!l.length) return `${j}\n\nTidak ada ${orang ? 'kunjungan' : 'tamu'} yang tercatat.${catatanPantau(s, r.a, r.b, kini)}`;
  const h = hitung(l, r.a, r.b); return `${j}\n\nTotal: ${orang ? '' : `${h.length} orang, `}${h.reduce((n, o) => n + o.kali, 0)} kunjungan${orang ? `, ${h[0].hari} hari, ${lama(h[0].ms)}` : ''}\n\n${daftar(l, kini)}${catatanPantau(s, r.a, r.b, kini)}`;
}
export function peringkat(s, r, kini = Date.now()) { const h = hitung(kunjunganOrang(s, r.a, r.b), r.a, r.b);
  return `🏆 <b>Paling sering datang</b>\n${esc(r.judul)}\n\n${h.length ? h.map(barisOrang).join('\n') + '\n\n<i>Persen = bagian dari seluruh hari kehadiran tamu.</i>' : 'Belum ada tamu yang tercatat.'}${catatanPantau(s, r.a, r.b, kini)}`; }
export function rekap(s, r, satuan, kini = Date.now()) {
  const l = kunjunganOrang(s, r.a, r.b), p = s.pantau()[0]?.mulai ?? kini, b = Math.min(r.b, kini + 1), o = [], mulai = { hari: awalHari, minggu: awalMinggu, bulan: awalBulan }[satuan], lanjut = { hari: t => geser(t, 1), minggu: t => geser(t, 7), bulan: t => awalBulan(t, 1) }[satuan];
  const awal = Math.max(r.a, Math.min(l[0]?.mulai ?? p, p));
  for (let t = mulai(awal); t < b; t = lanjut(t)) { const A = Math.max(t, r.a), B = Math.min(lanjut(t), r.b), h = hitung(l.filter(k => k.akhir >= A && k.mulai < B), A, B), n = satuan === 'hari' ? hariTanggal(t) : satuan === 'bulan' ? `${BULAN[new Date(t).getMonth()]} ${new Date(t).getFullYear()}` : `${tanggal(t)} - ${tanggal(geser(t, 6))}`;
    o.push(`• <b>${n}</b>: ${h.length} orang, ${h.reduce((x, y) => x + y.kali, 0)} kunjungan${h[0] ? `, terbanyak ${esc(h[0].nama)}` : ''}`); }
  return `📊 <b>Total per ${satuan}</b>\n${esc(r.judul)}\n\n${o.join('\n') || 'Belum ada data.'}${catatanPantau(s, r.a, r.b, kini)}`;
}
export function sekarang(s, kini = Date.now()) { const u = s.pantau().at(-1); if (!u || kini - u.akhir > 5 * 6e4) return '⚠️ Router sedang tidak terbaca, jadi saya tidak tahu siapa yang ada sekarang.';
  const l = kunjunganOrang(s, kini - BATAS, kini + 1); return `📍 <b>Tamu sekarang</b> (${jam(kini)})\n\n${l.length ? l.map(k => barisKunjungan(k, kini)).join('\n') : 'Tidak ada tamu yang tersambung.'}`; }
export function csv(s) { const q = v => `"${String(/^[=+\-@\t]/.test(v) ? `'${v}` : v).replaceAll('"', '""')}"`, wkt = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${jam(t).replace('.', ':')}`; };
  return '\ufeff' + ['Nama;Hari;Datang;Terakhir terlihat;Durasi (menit);Minggu ke;Hari ke;Jam datang perkiraan', ...kunjunganOrang(s, 0, Number.MAX_SAFE_INTEGER).map(k => [q(k.nama), HARI[new Date(k.mulai).getDay()], wkt(k.mulai), wkt(k.akhir), Math.round((k.akhir - k.mulai) / 6e4), mingguKe(k.mulai), hariKe(k.mulai), k.kira ? 'ya' : 'tidak'].join(';'))].join('\r\n'); }

export const BANTUAN = `👋 <b>Buku Tamu WiFi</b>\nTanya saja dengan kalimat biasa, misalnya:\n\n• siapa yang datang hari ini?\n• tamu tanggal 20 desember\n• minggu ke 3 desember\n• total per bulan / per minggu / per hari\n• siapa paling sering bulan ini?\n• kapan Andi datang?\n• siapa yang ada sekarang?\n\n<b>Perintah</b>\n/log - semua catatan, terlama ke terbaru\n/perangkat - tandai penghuni atau tamu\n/nama 3 Andi - beri nama perangkat nomor 3`;
export function jawab(s, teks, kini = Date.now()) {
  const t = teks.toLowerCase(), p = periode(t, kini); if (p?.salah) return p.salah;
  const r = p ?? { a: 0, b: geser(awalHari(kini), 1), judul: 'Semua catatan' };
  const orang = [...new Set(s.perangkat().filter(x => x.jenis !== 'penghuni' && x.label).map(x => x.label))].sort((a, b) => b.length - a.length).find(n => new RegExp(`(^|[^\\p{L}\\p{N}])${n.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}\\p{N}])`, 'u').test(t));
  if (orang) return laporan(s, r, kini, orang);
  const per = t.match(/(?:per|tiap|setiap)[ -]*(hari|minggu|bulan)/)?.[1] ?? (/harian|harinya/.test(t) ? 'hari' : /mingguan|minggunya/.test(t) ? 'minggu' : /bulanan|bulannya/.test(t) ? 'bulan' : null);
  if (per) return rekap(s, r, per, kini);
  if (/sering|perse|peringkat|ranking|terbanyak|rajin/.test(t)) return peringkat(s, r, kini);
  if (/sekarang|saat ini|masih (di|ada)/.test(t)) return sekarang(s, kini);
  if (p) return laporan(s, r, kini);
  if (/total|jumlah|berapa/.test(t)) return peringkat(s, r, kini);
  if (/semua|log|riwayat|siapa saja/.test(t)) return laporan(s, r, kini);
  return BANTUAN;
}

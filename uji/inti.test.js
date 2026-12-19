import test from 'node:test'; import assert from 'node:assert/strict'; import http from 'node:http';
import { Simpan } from '../src/simpan.js'; import { periode, mingguKe, hariKe, lengkap } from '../src/waktu.js'; import { jawab, kunjunganOrang, hitung, csv, sekarang } from '../src/laporan.js'; import { Bot, potong } from '../src/bot.js';
const T = (y, b, h, j = 0, m = 0) => new Date(y, b - 1, h, j, m).getTime(), KINI = T(2026, 12, 20, 15), mnt = 6e4;
const A = { mac: 'aa:aa:aa:aa:aa:01', host: 'Galaxy', sejak: 0 }, B = { mac: 'aa:aa:aa:aa:aa:02', host: '<b>x', sejak: 0 };
const hadir = (s, daftar, a, b) => { for (let t = a; t <= b; t += 5 * mnt) s.catat(daftar, t); };
function contoh() { const s = new Simpan(':memory:'); hadir(s, [A], T(2026, 12, 14, 9), T(2026, 12, 14, 10)); hadir(s, [A, B], T(2026, 12, 15, 9), T(2026, 12, 15, 11)); hadir(s, [A], T(2026, 12, 20, 14), KINI); s.nama(1, 'Andi'); s.jenis(1, 'tamu'); return s; }

test('periode dikenali dari kalimat', () => {
  const cek = (t, a, b) => { const p = periode(t, KINI); assert.deepEqual([new Date(p.a).toString(), new Date(p.b).toString()], [new Date(a).toString(), new Date(b).toString()], t); };
  cek('siapa hari ini', T(2026, 12, 20), T(2026, 12, 21)); cek('kemarin', T(2026, 12, 19), T(2026, 12, 20)); cek('minggu ini', T(2026, 12, 14), T(2026, 12, 21)); cek('minggu lalu', T(2026, 12, 7), T(2026, 12, 14));
  cek('bulan ini', T(2026, 12, 1), T(2027, 1, 1)); cek('bulan lalu', T(2026, 11, 1), T(2026, 12, 1)); cek('tanggal 5 januari 2027', T(2027, 1, 5), T(2027, 1, 6)); cek('25 des', T(2025, 12, 25), T(2025, 12, 26)); cek('tanggal 25', T(2026, 11, 25), T(2026, 11, 26));
  cek('minggu ke 3 desember', T(2026, 12, 14), T(2026, 12, 21)); cek('minggu ke-1 desember', T(2026, 12, 1), T(2026, 12, 7)); cek('minggu ke 2 bulan lalu', T(2026, 11, 2), T(2026, 11, 9)); cek('hari senin', T(2026, 12, 14), T(2026, 12, 15)); cek('hari minggu lalu', T(2026, 12, 13), T(2026, 12, 14)); cek('7 hari terakhir', T(2026, 12, 14), T(2026, 12, 21)); cek('20/12', T(2026, 12, 20), T(2026, 12, 21));
  assert.equal(periode('siapa paling sering', KINI), null); assert.ok(periode('31 februari', KINI).salah); assert.ok(periode('minggu ke 9 desember', KINI).salah);
  assert.equal(mingguKe(KINI), 3); assert.equal(hariKe(KINI), 7); assert.equal(lengkap(KINI), 'Minggu, 20 Des 2026 (minggu ke-3 Desember, hari ke-7)');
});
test('putus sebentar tetap satu kunjungan, lama jadi dua', () => { const s = new Simpan(':memory:'), t = T(2026, 12, 1, 8); for (const m of [0, 14, 40]) s.catat([A], t + m * mnt); assert.equal(kunjunganOrang(s, 0, KINI).length, 2); });
test('jam datang dari router dipakai hati-hati', () => { const s = new Simpan(':memory:'), t = T(2026, 12, 1, 8); s.catat([{ ...A, sejak: 3600 }], t); let k = kunjunganOrang(s, 0, KINI); assert.equal(k[0].mulai, t - 36e5); assert.equal(k[0].kira, 1); s.catat([{ ...A, sejak: 7200 }], t + 60 * mnt); k = kunjunganOrang(s, 0, KINI); assert.equal(k[1].mulai, t + 60 * mnt); });
test('penghuni tidak dicatat dan riwayatnya hilang', () => { const s = contoh(); s.jenis(1, 'penghuni'); s.catat([A], KINI + mnt); assert.equal(s.satu('SELECT count(*) n FROM kunjungan WHERE perangkat=1').n, 0); assert.doesNotMatch(jawab(s, 'semua log', KINI), /Andi/); });
test('peringkat, persen, dan total', () => { const s = contoh(), h = hitung(kunjunganOrang(s, 0, KINI + 1), 0, KINI + 1); assert.deepEqual(h.map(o => [o.hari, o.kali, o.persen]), [[3, 3, 75], [1, 1, 25]]);
  assert.match(jawab(s, 'siapa paling sering dan persentasenya?', KINI), /Andi<\/b> - 75%/); assert.match(jawab(s, 'total setiap bulannya', KINI), /Desember 2026<\/b>: 2 orang, 4 kunjungan/); assert.match(jawab(s, 'total per hari', KINI), /Rabu, 16 Des 2026<\/b>: 0 orang/); assert.match(jawab(s, 'kapan andi datang', KINI), /3 kunjungan, 3 hari/); assert.match(jawab(s, 'hari selasa', KINI), /2 orang/); });
test('HP dan laptop satu orang digabung', () => { const s = contoh(); s.nama(2, 'andi'); assert.equal(hitung(kunjunganOrang(s, 0, KINI + 1), 0, KINI + 1).length, 1); });
test('celah pemantauan dan router mati diberitahukan', () => { const s = contoh(); assert.match(jawab(s, 'minggu ini', KINI), /tidak memantau selama/); assert.match(sekarang(s, KINI), /Andi/); assert.match(sekarang(s, KINI + 60 * mnt), /tidak terbaca/); });
test('nama perangkat tidak bisa menyisipkan HTML atau rumus', () => { const s = contoh(); assert.match(jawab(s, 'semua log', KINI), /&lt;b&gt;x/); s.nama(1, '=1+1'); assert.match(csv(s), /"'=1\+1"/); });
test('pesan panjang dipotong tanpa kehilangan isi', () => { const t = Array.from({ length: 900 }, (_, i) => `baris ${i}`).join('\n'), p = potong(t); assert.ok(p.length > 1 && p.every(x => x.length <= 3900)); assert.equal(p.join('\n'), t); });
test('bot: pemilik, tombol, log, dan laporan harian', async () => {
  const k = [], srv = http.createServer((q, r) => { const b = []; q.on('data', d => b.push(d)); q.on('end', () => { const t = Buffer.concat(b).toString(); k.push([q.url.split('/').pop(), q.headers['content-type'].includes('json') ? JSON.parse(t) : t]); r.end('{"ok":true,"result":[]}'); }); }); await new Promise(r => srv.listen(0, '127.0.0.1', r));
  try {
    const s = contoh(), b = new Bot(s, 'X', { api: `http://127.0.0.1:${srv.address().port}`, kode: 'rahasia' }), pesan = (id, text) => b.tangani({ message: { text, from: { id }, chat: { id, type: 'private' } } });
    await pesan(9, '/start salah'); assert.equal(k.length, 0); await pesan(7, '/start rahasia'); assert.equal(b.pemilik, '7'); assert.ok(k.every(x => x[1].chat_id === '7'));
    k.length = 0; await pesan(9, 'hari ini'); await pesan(9, '/start rahasia'); await b.tangani({ callback_query: { id: '1', from: { id: 9 }, data: 'penghuni:1' } }); assert.equal(k.length, 0); assert.equal(s.perangkat(1).jenis, 'tamu');
    await b.tangani({ callback_query: { id: '1', from: { id: 7 }, data: 'penghuni:2', message: { message_id: 5 } } }); assert.equal(s.perangkat(2).jenis, 'penghuni'); await pesan(7, '/nama 1 Budi'); assert.equal(s.perangkat(1).label, 'Budi');
    k.length = 0; await pesan(7, '/log'); assert.deepEqual(k.map(x => x[0]), ['sendMessage', 'sendDocument']); assert.match(k[1][1], /Budi/);
    k.length = 0; await b.harian(T(2026, 12, 20, 6)); const n = k.length; assert.equal(n, 5); await b.harian(T(2026, 12, 20, 6, 30)); assert.equal(k.length, n); await b.harian(T(2026, 12, 20, 7)); assert.equal(k.length, n + 1); assert.match(k.at(-1)[1].text, /Sabtu, 19 Des/);
  } finally { srv.close(); srv.closeAllConnections(); }
});

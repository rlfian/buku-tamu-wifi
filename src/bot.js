// Bot Telegram tanpa pustaka. Hanya menjawab satu pemilik, yang terdaftar lewat tautan berkode rahasia.
import { jawab, laporan, csv, sekarang, peringkat, rekap, sebut, esc, BANTUAN } from './laporan.js';
import { awalHari, geser, periode, lengkap } from './waktu.js';
const TOMBOL = { keyboard: [['Hari ini', 'Kemarin', 'Sekarang'], ['Minggu ini', 'Bulan ini'], ['Total per minggu', 'Total per bulan'], ['Paling sering', 'Semua log']], resize_keyboard: true, is_persistent: true };

export function potong(teks, n = 3900) { const o = []; let k = ''; for (const b of teks.split('\n')) { if (k && k.length + b.length + 1 > n) { o.push(k); k = b; } else k = k ? `${k}\n${b}` : b; } if (k) o.push(k); return o; }

export class Bot {
  constructor(simpan, token, { api = 'https://api.telegram.org', kode, jamLaporan = '07.00' } = {}) {
    this.s = simpan; this.token = token; this.api = api; this.kode = kode; this.geser = 0;
    const m = /^(\d{1,2})[.:](\d{2})$/.exec(jamLaporan.trim()); this.jam = m && +m[1] < 24 && +m[2] < 60 ? [+m[1], +m[2]] : [7, 0];
  }
  get pemilik() { return this.s.atur('pemilik'); }
  async panggil(metode, isi, tunggu = 20000) {
    const form = isi instanceof FormData;
    let j; try { const r = await fetch(`${this.api}/bot${this.token}/${metode}`, { method: 'POST', body: form ? isi : JSON.stringify(isi ?? {}), ...(!form && { headers: { 'content-type': 'application/json' } }), signal: AbortSignal.timeout(tunggu) }); j = await r.json(); }
    catch { throw Object.assign(new Error(`Telegram tidak terjangkau (${metode})`), { kode: 0 }); } // pesan asli bisa memuat token
    if (!j.ok) throw Object.assign(new Error(`${metode}: ${j.description}`), { kode: j.error_code, tunggu: j.parameters?.retry_after }); return j.result;
  }
  async kirim(teks, tambahan) { const p = potong(teks); for (let i = 0; i < p.length; i++) await this.panggil('sendMessage', { chat_id: this.pemilik, text: p[i], parse_mode: 'HTML', ...(i === p.length - 1 && tambahan) }); }
  kartu(p) { return { text: `📱 <b>#${p.no} ${esc(p.label || p.host || 'Tanpa nama')}</b>\nStatus: ${{ baru: 'belum ditandai', tamu: 'tamu', penghuni: 'penghuni (tidak dicatat)' }[p.jenis]}`, parse_mode: 'HTML', reply_markup: { inline_keyboard: [[{ text: '🏠 Penghuni', callback_data: `penghuni:${p.no}` }, { text: '👤 Tamu', callback_data: `tamu:${p.no}` }]] } }; }
  async kirimKartu(p) { await this.panggil('sendMessage', { chat_id: this.pemilik, ...this.kartu(p) }); this.s.jalan('UPDATE perangkat SET dikabari=1 WHERE no=?', p.no); }
  async kirimLog() {
    const f = new FormData(); f.set('chat_id', this.pemilik); f.set('caption', 'Semua catatan, dari yang terlama sampai terbaru. Bisa dibuka di Excel.'); f.set('document', new Blob([csv(this.s)], { type: 'text/csv' }), 'buku-tamu-wifi.csv');
    await this.panggil('sendDocument', f, 60000);
  }

  async tangani(u) {
    const q = u.callback_query;
    if (q) {
      if (String(q.from.id) !== this.pemilik) return;
      const [jenis, no] = String(q.data).split(':'), p = this.s.perangkat(+no); if (!p || !['tamu', 'penghuni'].includes(jenis)) return this.panggil('answerCallbackQuery', { callback_query_id: q.id });
      this.s.jenis(p.no, jenis); await this.panggil('answerCallbackQuery', { callback_query_id: q.id, text: jenis === 'penghuni' ? 'Tidak akan dicatat' : 'Dicatat sebagai tamu' });
      if (q.message) await this.panggil('editMessageText', { chat_id: this.pemilik, message_id: q.message.message_id, ...this.kartu(this.s.perangkat(p.no)) }).catch(() => {}); // gagal kalau isinya tidak berubah
      if (jenis === 'tamu' && !p.label) await this.kirim(`Beri nama dengan mengetik:\n<code>/nama ${p.no} Andi</code>`);
      return;
    }
    const m = u.message; if (!m?.text || m.chat.type !== 'private') return; const t = m.text.trim();
    if (!this.pemilik) { if (t !== `/start ${this.kode}`) return; this.s.atur('pemilik', m.from.id); await this.kirim(BANTUAN, { reply_markup: TOMBOL }); return this.daftarPerangkat(); }
    if (String(m.from.id) !== this.pemilik) return;
    const c = /^\/(\w+)(?:@\w+)?\s*([\s\S]*)$/.exec(t);
    if (c) {
      const [, p, isi] = c;
      if (p === 'perangkat') return this.daftarPerangkat(true);
      if (p === 'log') { await this.kirim(jawab(this.s, 'semua log')); return this.kirimLog(); }
      if (p === 'nama') { const n = /^#?(\d+)\s+(.{1,40})$/.exec(isi.trim()), d = n && this.s.perangkat(+n[1]); if (!d) return this.kirim('Contoh: <code>/nama 3 Andi</code>. Nomornya ada di /perangkat.'); this.s.nama(d.no, n[2].trim()); if (d.jenis === 'baru') this.s.jenis(d.no, 'tamu'); return this.kirim(`✅ Perangkat #${d.no} sekarang bernama <b>${esc(n[2].trim())}</b>${d.jenis === 'penghuni' ? ' (penghuni, tidak dicatat)' : ' dan dicatat sebagai tamu'}.`); }
      return this.kirim(BANTUAN, { reply_markup: TOMBOL });
    }
    if (/^semua log$/i.test(t)) { await this.kirim(jawab(this.s, t)); return this.kirimLog(); }
    return this.kirim(jawab(this.s, t), { reply_markup: TOMBOL });
  }
  async daftarPerangkat(semua) { const l = this.s.perangkat().filter(p => semua || p.jenis === 'baru'); if (!l.length) return this.kirim('Belum ada perangkat yang terbaca.'); await this.kirim('Tandai setiap perangkat. Penghuni tidak akan dicatat, dan catatan yang sempat terekam dihapus.'); for (const p of l) await this.kirimKartu(p); }
  async kabari() { if (this.pemilik) for (const p of this.s.perangkat()) if (p.jenis === 'baru' && !p.dikabari) await this.kirimKartu(p); }

  // Setiap pagi: laporan lengkap hari kemarin. Kalau komputer mati, hari yang terlewat (maksimal 7) dikirim menyusul.
  async harian(kini = Date.now()) {
    if (!this.pemilik) return; const h = awalHari(kini), d = new Date(h); d.setHours(...this.jam);
    const batas = kini >= d.getTime() ? geser(h, -1) : geser(h, -2), dari = this.s.atur('laporan'), pertama = this.s.pantau()[0]?.mulai; if (!pertama) return;
    for (let t = Math.max(dari ? geser(+dari, 1) : awalHari(pertama), geser(batas, -6)); t <= batas; t = geser(t, 1)) { await this.kirim(`☀️ Laporan harian\n${laporan(this.s, { a: t, b: geser(t, 1), judul: lengkap(t) }, kini)}`); this.s.atur('laporan', t); }
  }
  async putaran() {
    const l = await this.panggil('getUpdates', { offset: this.geser, timeout: 25, allowed_updates: ['message', 'callback_query'] }, 35000);
    for (const u of l) { this.geser = u.update_id + 1; try { await this.tangani(u); } catch (e) { console.error(e.message); } }
  }
}

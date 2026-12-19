// Riwayat kunjungan di SQLite bawaan Node. Tidak ada yang dihapus otomatis.
import { DatabaseSync } from 'node:sqlite';
export const BATAS = 15 * 6e4; // menghilang lebih lama dari ini = pergi
export class Simpan {
  constructor(berkas) {
    const d = this.d = new DatabaseSync(berkas);
    d.exec(`PRAGMA journal_mode=WAL; PRAGMA secure_delete=ON;
      CREATE TABLE IF NOT EXISTS perangkat(no INTEGER PRIMARY KEY, mac TEXT UNIQUE NOT NULL, host TEXT, label TEXT, jenis TEXT NOT NULL DEFAULT 'baru', pertama INT, dikabari INT DEFAULT 0);
      CREATE TABLE IF NOT EXISTS kunjungan(no INTEGER PRIMARY KEY, perangkat INT NOT NULL, mulai INT NOT NULL, akhir INT NOT NULL, kira INT DEFAULT 0);
      CREATE INDEX IF NOT EXISTS ik ON kunjungan(perangkat, akhir);
      CREATE TABLE IF NOT EXISTS pantau(no INTEGER PRIMARY KEY, mulai INT, akhir INT);
      CREATE TABLE IF NOT EXISTS atur(k TEXT PRIMARY KEY, v TEXT);`);
  }
  satu(s, ...a) { return this.d.prepare(s).get(...a); }
  semua(s, ...a) { return this.d.prepare(s).all(...a); }
  jalan(s, ...a) { return this.d.prepare(s).run(...a); }
  atur(k, v) { if (v === undefined) return this.satu('SELECT v FROM atur WHERE k=?', k)?.v; this.jalan('INSERT OR REPLACE INTO atur VALUES(?,?)', k, String(v)); }
  perangkat(no) { return no === undefined ? this.semua('SELECT * FROM perangkat ORDER BY no') : this.satu('SELECT * FROM perangkat WHERE no=?', no); }
  catat(daftar, t = Date.now()) {
    this.d.exec('BEGIN');
    try {
      const p = this.satu('SELECT * FROM pantau ORDER BY no DESC LIMIT 1');
      if (p && t - p.akhir <= BATAS) this.jalan('UPDATE pantau SET akhir=? WHERE no=?', t, p.no); else this.jalan('INSERT INTO pantau(mulai,akhir) VALUES(?,?)', t, t);
      for (const x of daftar) {
        this.jalan('INSERT OR IGNORE INTO perangkat(mac,host,pertama) VALUES(?,?,?)', x.mac, x.host, t);
        const o = this.satu('SELECT * FROM perangkat WHERE mac=?', x.mac);
        if (x.host && x.host !== o.host) this.jalan('UPDATE perangkat SET host=? WHERE no=?', x.host, o.no);
        if (o.jenis === 'penghuni') continue;
        const k = this.satu('SELECT * FROM kunjungan WHERE perangkat=? ORDER BY akhir DESC LIMIT 1', o.no);
        if (k && t - k.akhir <= BATAS) { this.jalan('UPDATE kunjungan SET akhir=? WHERE no=?', t, k.no); continue; }
        // Router menghitung "sejak" dari pemberian alamat IP, jadi hanya dipakai kalau masuk akal, dan ditandai perkiraan.
        const a = t - x.sejak * 1000, pakai = x.sejak > 0 && a > (k?.akhir ?? 0);
        this.jalan('INSERT INTO kunjungan(perangkat,mulai,akhir,kira) VALUES(?,?,?,?)', o.no, pakai ? a : t, t, pakai && t - a > 5 * 6e4 ? 1 : 0);
      }
      this.d.exec('COMMIT');
    } catch (e) { this.d.exec('ROLLBACK'); throw e; }
  }
  // Penghuni tidak dicatat: riwayat yang sempat terekam ikut dihapus.
  jenis(no, jenis) { this.jalan('UPDATE perangkat SET jenis=? WHERE no=?', jenis, no); if (jenis === 'penghuni') this.jalan('DELETE FROM kunjungan WHERE perangkat=?', no); }
  nama(no, label) { this.jalan('UPDATE perangkat SET label=? WHERE no=?', label, no); }
  kunjungan(a, b) { return this.semua(`SELECT k.*, p.host, p.label FROM kunjungan k JOIN perangkat p ON p.no=k.perangkat WHERE p.jenis<>'penghuni' AND k.akhir>=? AND k.mulai<? ORDER BY k.mulai, k.no`, a, b); }
  pantau() { return this.semua('SELECT * FROM pantau ORDER BY mulai'); }
}

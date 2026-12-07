# Tarkam Cup — Sepak Bola Kampung 5v5

[![Tarkam Cup — Make the best soccer game](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/museshiro/best-soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/museshiro/best-soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

[Lihat bounty di make.fun](https://make.fun/bounty/best-soccer-game-20261207-1600)

**Tarkam Cup** adalah game sepak bola 2D top-down yang dimainkan offline di
desktop Chrome, tanpa network request dan tanpa aset unduhan: lapangan,
pemain, bola, penonton, dan suara semuanya digambar / disintesis oleh kode.

## Ceritanya

Final turnamen antar-kampung di Stadion Kampung Nusantara. **Elang Tarkam**
(merah) melawan **Komodo Rimba** (hijau) — 5 lawan 5, dua menit, satu piala.
Kamu kapten Elang, No. 10 Joko. Penonton kampung memenuhi tribun, dan setiap
gol disambut sorakan + hujan konfeti.

## Cara main

| Kontrol | Fungsi |
|---|---|
| WASD / Panah | Gerakkan pemain yang kamu kendalikan (lingkar kuning + panah) |
| Shift | Sprint — menguras stamina (batang hijau di bawah pemain), pulih saat jalan |
| Spasi | Umpan ke depan; otomatis jadi **tembakan** saat di sepertiga akhir |
| Klik mouse | Umpan ke arah kursor; klik dekat gawang = tembak ke arah itu |
| P / Esc | Jeda |
| H | Layar bantuan |
| M | Suara on/off |
| R / Enter | Main lagi setelah full-time |

Ganti pemain otomatis: pemain Elang terdekat bola yang kamu kendalikan.
Aturan arcade: bola memantul di garis lapangan, gol dihitung saat bola
melewati garis gawang di dalam mulut gawang. Kickoff ulang setelah gol,
jam 2 menit hitung mundur, peluit panjang = full-time + layar hasil.

## Fitur

- Lapangan bergaris lengkap (kotak penalti, lingkaran tengah, titik penalti,
  busur, sepak pojok), dua gawang dengan jaring, tribun penonton animasi.
- AI lawan: kejar bola, pressing, jaga formasi, tembak saat dekat gawang;
  kiper mengikuti bola dan menutup tembakan; rekan setim lari mendukung.
- Passing, shooting (bola melambung + jejak tendangan), stamina sprint,
  partikel gol, goyang kamera kecil saat gol.
- Suara sintetis WebAudio: peluit kick-off / gol / full-time, bunyi tendangan,
  dan sorakan penonton saat gol. Tanpa file audio.
- Papan skor + jam di HUD atas, statistik tembakan & umpan, layar judul,
  jeda, bantuan, dan full-time dengan tombol main lagi.
- Mode screenshot deterministik: `?shot=start&seed=1` (judul),
  `?shot=play&seed=1` (aksi dekat gawang), `?shot=end&seed=1` (full-time).

## Struktur kode

- `game/index.html` — halaman game (canvas 1280×720).
- `game/src/config.js` — konstanta: lapangan, tim, kecepatan, stamina.
- `game/src/random.js` — RNG deterministik (mulberry32) untuk seed shot.
- `game/src/audio.js` — semua suara sintetis WebAudio.
- `game/src/input.js` — keyboard + mouse dalam koordinat canvas.
- `game/src/world.js` — simulasi: pemain, fisika bola, AI, gol, kickoff.
- `game/src/render.js` — semua gambar: lapangan, pemain, bola, HUD, layar.
- `game/src/shots.js` — pose adegan deterministik untuk screenshot.
- `game/src/main.js` — loop game, alur layar, shortcut global.
- `main.ts` — menyalin `game/` + `screenshots/` ke output dan menulis
  `dossier.json` via `vendor/makefun-game.ts`.

## Screenshot

Tiga screenshot asli dari kode game ini (1280×720, diambil dengan headless
Chromium dari `?shot=start|play|end&seed=1`):

- `screenshots/1-start.jpg` — layar judul (cover).
- `screenshots/2-play.jpg` — aksi di kotak penalti Komodo, skor 1-0.
- `screenshots/3-end.jpg` — layar full-time, Elang menang 2-1.

## Menjalankan lokal

```sh
# mainkan gamenya
python3 -m http.server 8080 --directory game
# lalu buka http://localhost:8080/ di Chrome

# bangun dossier
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Lisensi: MIT (`LICENSE`).

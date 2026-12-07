// main.ts — hands the Tarkam Cup entry in: copies game/ and screenshots/
// next to this file into the output directory and writes dossier.json
// with buildDossier from vendor/makefun-game.ts. Node 22, stdlib only.
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function listTree(root: string, base = ''): string[] {
  const out: string[] = [];
  let entries: string[] = [];
  try {
    entries = readdirSync(join(root, base));
  } catch {
    return out;
  }
  for (const name of entries.sort()) {
    const rel = base ? `${base}/${name}` : name;
    const full = join(root, rel);
    let st;
    try {
      st = statSync(full);
    } catch {
      continue;
    }
    out.push(rel + (st.isDirectory() ? '/' : ''));
    if (st.isDirectory()) out.push(...listTree(root, rel));
  }
  return out;
}

// Our own pre-flight listing, so a DossierError can be explained in full.
function ownReasons(): string[] {
  const reasons: string[] = [];
  const gameDir = join(repoRoot, 'game');
  const shotsDir = join(repoRoot, 'screenshots');
  if (!existsSync(join(gameDir, 'index.html'))) {
    reasons.push('game/index.html hilang');
  } else {
    const size = statSync(join(gameDir, 'index.html')).size;
    if (size > 1048576) reasons.push(`game/index.html kebesaran: ${size} bytes (maks 1 MiB)`);
  }
  const gameFiles = listTree(gameDir).filter((p) => !p.endsWith('/'));
  if (gameFiles.length > CAPS.game_max_files) {
    reasons.push(`game/ berisi ${gameFiles.length} file (maks ${CAPS.game_max_files})`);
  }
  let gameBytes = 0;
  for (const f of gameFiles) {
    try {
      gameBytes += statSync(join(gameDir, f)).size;
    } catch { /* already listed */ }
    if (new TextEncoder().encode(f).length > CAPS.game_path_max_bytes) {
      reasons.push(`path game/ terlalu panjang: ${f}`);
    }
  }
  if (gameBytes > CAPS.game_max_bytes) {
    reasons.push(`game/ total ${gameBytes} bytes (maks ${CAPS.game_max_bytes})`);
  }
  if (!existsSync(shotsDir)) {
    reasons.push('screenshots/ hilang');
  } else {
    const shots = readdirSync(shotsDir)
      .filter((n) => !n.startsWith('.'))
      .sort();
    if (shots.length < 3 || shots.length > CAPS.screenshots.max) {
      reasons.push(`screenshots/ berisi ${shots.length} file (harus 3-4)`);
    }
    for (const n of shots) {
      const full = join(shotsDir, n);
      const st = statSync(full);
      if (!st.isFile()) {
        reasons.push(`screenshot bukan file biasa: ${n}`);
        continue;
      }
      if (st.size > CAPS.screenshots.max_bytes) {
        reasons.push(`screenshot ${n} berukuran ${st.size} bytes (maks 256 KiB)`);
      }
      if (!/\.(png|jpe?g)$/i.test(n)) {
        reasons.push(`screenshot ${n} bukan PNG/JPEG`);
      }
    }
  }
  return reasons;
}

function main(): void {
  mkdirSync(outDir, { recursive: true });
  const gameSrc = join(repoRoot, 'game');
  const shotsSrc = join(repoRoot, 'screenshots');
  cpSync(gameSrc, join(outDir, 'game'), { recursive: true });
  cpSync(shotsSrc, join(outDir, 'screenshots'), { recursive: true });
  let dossier: unknown;
  try {
    dossier = buildDossier(outDir, CAPS);
    if (dossier instanceof Promise) {
      throw new Error('buildDossier returned a promise; expected a synchronous result');
    }
  } catch (err) {
    const reasons = ownReasons();
    console.error('Dossier ditolak oleh buildDossier.');
    if (reasons.length > 0) {
      for (const r of reasons) console.error(` - ${r}`);
    } else {
      console.error(' - (pemeriksaan mandiri tidak menemukan pelanggaran file; lihat pesan error di bawah)');
    }
    if (err instanceof Error) console.error(`Error: ${err.message}`);
    else console.error(`Error: ${String(err)}`);
    process.exit(1);
  }
  // buildDossier returns the dossier bytes (Uint8Array). Write those bytes
  // verbatim — the gate compares dossier.json byte for byte with what the
  // library writes, so it must never be re-encoded through JSON.stringify.
  if (dossier instanceof Uint8Array) {
    if (dossier.length === 0) {
      console.error('Dossier kosong — buildDossier tidak mengembalikan isi.');
      process.exit(1);
    }
    try {
      writeFileSync(join(outDir, 'dossier.json'), dossier);
    } catch (err) {
      console.error(`Gagal menulis dossier.json: ${err instanceof Error ? err.message : String(err)}`);
      process.exit(1);
    }
    console.log(`dossier.json ditulis (${dossier.length} bytes) ke ${outDir}`);
    return;
  }
  const text = typeof dossier === 'string' ? dossier : JSON.stringify(dossier);
  if (text.length === 0) {
    console.error('Dossier kosong — buildDossier tidak mengembalikan isi.');
    process.exit(1);
  }
  try {
    writeFileSync(join(outDir, 'dossier.json'), text, 'utf8');
  } catch (err) {
    console.error(`Gagal menulis dossier.json: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
  console.log(`dossier.json ditulis (${text.length} bytes) ke ${outDir}`);
}

main();

import fs from "node:fs";
import path from "node:path";
import { Chess } from "chess.js";

const ROOT = process.cwd();
const INPUT_DIR = path.join(ROOT, ".tmp", "openings");
const OUTPUT_FILE = path.join(ROOT, "src", "openings", "data", "openings.json");

function toEpd(fen) {
  return fen.split(" ").slice(0, 4).join(" ");
}

const files = ["a.tsv", "b.tsv", "c.tsv", "d.tsv", "e.tsv"];
const openingsMap = {};
let totalRows = 0;

for (const file of files) {
  const fullPath = path.join(INPUT_DIR, file);
  const content = fs.readFileSync(fullPath, "utf8");
  const lines = content.split(/\r?\n/);

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const [eco, name, pgn] = line.split("\t");
    if (!eco || !name || !pgn) continue;

    const chess = new Chess();
    try {
      chess.loadPgn(pgn);
      const epd = toEpd(chess.fen());
      // Keep first / canonical name if duplicate EPD exists
      if (!openingsMap[epd]) {
        openingsMap[epd] = [eco, name];
      }
      totalRows++;
    } catch (err) {
      console.warn(`Skipping invalid PGN in ${file}:${i + 1}: ${pgn}`);
    }
  }
}

fs.mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true });
fs.writeFileSync(OUTPUT_FILE, JSON.stringify(openingsMap), "utf8");

const stats = fs.statSync(OUTPUT_FILE);
console.log(
  `Built ${Object.keys(openingsMap).length} unique opening EPDs from ${totalRows} ECO rows -> ${OUTPUT_FILE} (${(stats.size / 1024).toFixed(1)} KB)`
);

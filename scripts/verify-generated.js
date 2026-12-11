#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { fmtId, humanDate } from './lib/format.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];

function readJson(relPath) {
  return JSON.parse(readFileSync(path.join(ROOT, relPath), 'utf8'));
}

function check(condition, message) {
  if (!condition) errors.push(message);
}

const debt = readJson('data/debt.json');
const latestDebt = debt.debt_series.at(-1);
const state = readJson('public/state.json');
const externalDebt = readJson('data/external-debt.json');
const publishedExternalDebt = readJson('public/external-debt.json');
const { generated_at: generatedAt, ...publishedExternalData } = publishedExternalDebt;

check(state.official_date === latestDebt.date, `public/state.json has official_date ${state.official_date}; expected ${latestDebt.date}`);
check(state.baseline === latestDebt.debt_idr, `public/state.json has baseline ${state.baseline}; expected ${latestDebt.debt_idr}`);
check(
  JSON.stringify(publishedExternalData) === JSON.stringify(externalDebt),
  'public/external-debt.json does not match data/external-debt.json',
);

const officialFigure = `Rp ${fmtId(BigInt(latestDebt.debt_idr) / 1_000_000_000_000n)} triliun`;
const pages = [
  {
    path: 'public/index.html',
    officialLine: `Angka resmi terakhir: ${officialFigure} (${humanDate(latestDebt.date, 'id')}, Kemenkeu)`,
  },
  {
    path: 'public/en/index.html',
    officialLine: `Last official figure: ${officialFigure} (${humanDate(latestDebt.date, 'en')}, Ministry of Finance)`,
  },
];

for (const page of pages) {
  const html = readFileSync(path.join(ROOT, page.path), 'utf8');
  check(
    html.includes(`<div class="official-line">${page.officialLine}</div>`),
    `${page.path} does not contain the latest official line: ${page.officialLine}`,
  );
}

if (errors.length) {
  for (const error of errors) console.error(`[verify-generated] ERROR: ${error}`);
  console.error('[verify-generated] Run `npm run build`, review the generated diff, and commit it with the source data.');
  process.exit(1);
}

console.log(`[verify-generated] OK — generated output matches ${latestDebt.date} and ${externalDebt.series.at(-1).date}; built at ${generatedAt}`);

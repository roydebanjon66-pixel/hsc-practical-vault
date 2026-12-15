#!/usr/bin/env node
'use strict';

/**
 * Generates 200 unique, funny single-use promo codes formatted as ROY-<FUNNYWORD>-<XXXX>
 * using a cryptographically secure random source (excluding ambiguous 0, O, 1, I in suffixes),
 * inserts them into Supabase `promo_codes`, and saves:
 *   - 200-promo-codes.csv  (open in Excel / Google Sheets to track buyers)
 *   - 200-promo-codes.txt  (plain copy-paste list)
 *
 * Usage:
 *   npm run generate-codes
 *   node scripts/generate-codes.js --dry-run
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

try {
  require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
} catch {
  // dotenv optional if env vars are already set
}

const TOTAL_CODES = 200;
const PREFIX = 'ROY';
// Excludes 0, O, 1, I from random suffixes so buyers never misread characters
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// Funny, relatable HSC science & student culture words (3–6 chars)
const FUNNY_WORDS = [
  'GPA5', 'CHAI', 'MAGGI', 'VIVA', 'KHATA', 'NOOB', 'BRUH', 'GOAT',
  'SLAY', 'RIZZ', 'PANIC', 'SLEEP', 'BRAIN', 'NERD', 'MEME', 'LABRAT',
  'TEARS', 'APLUS', 'BOSS', 'GENIUS', 'CRAM', 'PRO27', 'ATOM', 'ACID',
  'OHMS', 'VOLT', 'MOLAR', 'PRAC', 'SINE', 'COSX', 'ROOT', 'CELL',
  'HTML', 'LOOP', 'BYTE', 'PING', 'WIFI', 'LENS', 'FLASK', 'SALT',
  'GRAPH', 'CONIC', 'LOGIC', 'CODE', 'SQL27', 'BUET', 'DMC27', 'HERO',
  'EPIC', 'FIRE', 'COOL', 'ZOOM', 'KING', 'GURU', 'ZERO', 'PASS',
  'LUCK', 'HOPE', 'YOLO', 'FLEX', 'SUS', 'BOMB', 'MIND', 'MEGA'
];

function randomBlock(length) {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += ALPHABET[crypto.randomInt(0, ALPHABET.length)];
  }
  return out;
}

function generateSingleCode(index) {
  const word = FUNNY_WORDS[index % FUNNY_WORDS.length];
  return `${PREFIX}-${word}-${randomBlock(4)}`;
}

function generateUniqueCodes(count, existingSet = new Set()) {
  const generated = [];
  const seen = new Set(existingSet);
  let i = 0;

  while (generated.length < count) {
    const code = generateSingleCode(i);
    i += 1;
    if (!seen.has(code)) {
      seen.add(code);
      generated.push(code);
    }
  }

  return generated;
}

function exportLocalFiles(codes) {
  const rootDir = path.resolve(__dirname, '..');
  const csvPath = path.join(rootDir, '200-promo-codes.csv');
  const txtPath = path.join(rootDir, '200-promo-codes.txt');

  const csvLines = [
    'number,code,distributed,buyer_name_or_notes',
    ...codes.map((code, idx) => `${idx + 1},${code},false,`)
  ];

  const txtLines = [
    '# HSC 2027 SCIENCE PRACTICAL VAULT — 200 FUNNY SINGLE-USE PROMO CODES',
    `# Generated: ${new Date().toISOString()}`,
    '# Give 1 code to each buyer. Each code works only once!',
    '',
    ...codes
  ];

  fs.writeFileSync(csvPath, csvLines.join('\n') + '\n', 'utf8');
  fs.writeFileSync(txtPath, txtLines.join('\n') + '\n', 'utf8');
  return { csvPath, txtPath };
}

async function main() {
  const isDryRun = process.argv.includes('--dry-run');

  if (isDryRun) {
    const codes = generateUniqueCodes(TOTAL_CODES);
    const { csvPath, txtPath } = exportLocalFiles(codes);
    console.log(`[DRY RUN] Generated ${codes.length} funny promo codes locally:`);
    console.log(`  - ${csvPath}`);
    console.log(`  - ${txtPath}`);
    console.log('  Sample codes:', codes.slice(0, 6).join(', '));
    return;
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    console.error('ERROR: Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env');
    process.exit(1);
  }

  const { createClient } = require('@supabase/supabase-js');
  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  console.log('Fetching existing codes from Supabase...');
  const { data: existingRows, error: fetchError } = await supabase
    .from('promo_codes')
    .select('code');

  if (fetchError) {
    console.error('Failed to query promo_codes:', fetchError.message);
    process.exit(1);
  }

  const existingSet = new Set((existingRows || []).map((r) => r.code));
  const codes = generateUniqueCodes(TOTAL_CODES, existingSet);
  const rowsToInsert = codes.map((code) => ({ code, is_used: false }));

  console.log(`Inserting ${codes.length} funny codes into Supabase promo_codes...`);
  const { error: insertError } = await supabase.from('promo_codes').insert(rowsToInsert);

  if (insertError) {
    console.error('Failed to insert promo codes:', insertError.message);
    process.exit(1);
  }

  const { csvPath, txtPath } = exportLocalFiles(codes);
  console.log(`SUCCESS! Inserted ${codes.length} funny codes into Supabase and saved:`);
  console.log(`  - ${csvPath}`);
  console.log(`  - ${txtPath}`);
  console.log('  Sample codes:', codes.slice(0, 6).join(', '));
}

main().catch((err) => {
  console.error('Unexpected error:', err);
  process.exit(1);
});

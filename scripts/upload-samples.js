#!/usr/bin/env node
'use strict';

/**
 * Uploads all files from `local-content/` into the private Supabase Storage bucket
 * (`SUPABASE_STORAGE_BUCKET`, default `practicals-private`) preserving the path layout:
 *   <subject>/<practical>/text/01.jpg
 *   <subject>/<practical>/figures/fig01.jpg
 *
 * Usage:
 *   npm run upload-samples
 */

const fs = require('fs');
const path = require('path');

try {
  require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
} catch {
  // dotenv optional
}

const CONTENT_DIR = path.resolve(__dirname, '..', 'local-content');

function walkFiles(dir, baseDir = dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, baseDir));
    } else if (entry.isFile()) {
      const rel = path.relative(baseDir, full).replace(/\\/g, '/');
      results.push({ full, rel });
    }
  }
  return results;
}

async function main() {
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'practicals-private';

  if (!supabaseUrl || !serviceKey) {
    console.error('ERROR: Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env');
    process.exit(1);
  }

  const files = walkFiles(CONTENT_DIR);
  if (!files.length) {
    console.error(`No files found under ${CONTENT_DIR}`);
    process.exit(1);
  }

  const { createClient } = require('@supabase/supabase-js');
  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  console.log(`Uploading ${files.length} files to private bucket "${bucket}"...`);

  const CONCURRENCY = 6;
  let uploadedCount = 0;

  for (let i = 0; i < files.length; i += CONCURRENCY) {
    const batch = files.slice(i, i + CONCURRENCY);
    await Promise.all(
      batch.map(async (file) => {
        const buffer = fs.readFileSync(file.full);
        const ext = path.extname(file.full).toLowerCase();
        const contentType = ext === '.png' ? 'image/png' : 'image/jpeg';

        const { error } = await supabase.storage
          .from(bucket)
          .upload(file.rel, buffer, {
            contentType,
            upsert: true
          });

        if (error) {
          throw new Error(`FAILED ${file.rel}: ${error.message}`);
        }
        uploadedCount += 1;
      })
    );
    console.log(`  progress: ${uploadedCount}/${files.length}`);
  }

  console.log(`All ${uploadedCount} files uploaded to private Supabase Storage!`);
}

main().catch((err) => {
  console.error('Unexpected error:', err);
  process.exit(1);
});

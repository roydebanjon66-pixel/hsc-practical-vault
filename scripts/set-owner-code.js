#!/usr/bin/env node
'use strict';

/**
 * Registers (or updates) a permanent multi-device owner master code in Supabase.
 * Owner codes never expire, never burn on use, and work across unlimited devices.
 * Keep your chosen code private — never commit it into docs/ or git!
 *
 * Usage:
 *   node scripts/set-owner-code.js ROY-XXXX-XXXX
 */

const path = require('path');

try {
  require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
} catch {
  // dotenv optional
}

async function main() {
  const rawCode = process.argv[2];
  if (!rawCode) {
    console.error('Usage: node scripts/set-owner-code.js ROY-XXXX-XXXX');
    process.exit(1);
  }

  const normalizedCode = rawCode.trim().toUpperCase();
  if (!/^ROY-[A-Z0-9]{3,6}-[A-Z0-9]{4}$/.test(normalizedCode)) {
    console.error('Code must match the slot format ROY-<3..6 CHARS>-<4 CHARS>.');
    process.exit(1);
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

  const { data, error } = await supabase
    .from('promo_codes')
    .upsert(
      {
        code: normalizedCode,
        is_owner: true,
        is_used: false,
        used_at: null,
        session_token_hash: null,
        buyer_name: null,
        device_hash: null,
        reclaim_count: 0
      },
      { onConflict: 'code' }
    )
    .select('id, code, is_owner')
    .single();

  if (error) {
    console.error('Failed to save owner code:', error.message);
    process.exit(1);
  }

  console.log(`OWNER CODE ACTIVE: ${data.code} (is_owner=${data.is_owner})`);
}

main().catch((err) => {
  console.error('Unexpected error:', err);
  process.exit(1);
});

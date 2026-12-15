#!/usr/bin/env node
'use strict';

/**
 * Reissues access to a buyer who cleared their browser or switched devices.
 * Resets is_used = false, used_at = null, session_token_hash = null,
 * buyer_name = null, and device_hash = null, immediately invalidating old sessions.
 *
 * Usage:
 *   npm run reset-code -- ROY-GPA5-XXXX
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
    console.error('Usage: node scripts/reset-code.js ROY-XXXX-XXXX');
    process.exit(1);
  }

  const normalizedCode = rawCode.trim().toUpperCase();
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
    .update({
      is_used: false,
      used_at: null,
      session_token_hash: null,
      buyer_name: null,
      device_hash: null,
      reclaim_count: 0
    })
    .eq('code', normalizedCode)
    .select('id, code, is_used')
    .maybeSingle();

  if (error) {
    console.error('Failed to reset promo code:', error.message);
    process.exit(1);
  }

  if (!data) {
    console.error(`Code not found: ${normalizedCode}`);
    process.exit(1);
  }

  console.log(`RESET OK: ${data.code} is now unused (is_used=${data.is_used}); old token & device lock cleared.`);
}

main().catch((err) => {
  console.error('Unexpected error:', err);
  process.exit(1);
});

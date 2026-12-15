import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

export const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, apikey, X-Device-Id'
};

export function jsonResponse(data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, max-age=0',
      ...extraHeaders
    }
  });
}

export function getSupabaseAdmin() {
  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!url || !serviceKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY secret.');
  }

  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

export function createRawToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function sha256Hex(value: string): Promise<string> {
  const encoded = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function getClientIp(req: Request): string {
  const xff = req.headers.get('x-forwarded-for');
  if (xff && xff.trim()) {
    return xff.split(',')[0].trim().slice(0, 64);
  }
  const cfIp = req.headers.get('cf-connecting-ip') || req.headers.get('x-real-ip');
  if (cfIp && cfIp.trim()) {
    return cfIp.trim().slice(0, 64);
  }
  return 'unknown';
}

export function extractToken(req: Request, body: Record<string, unknown> = {}): string {
  const auth = req.headers.get('authorization') || '';
  if (auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return String(body.token || '').trim();
}

export function extractDeviceId(req: Request, body: Record<string, unknown> = {}): string {
  const headerId = req.headers.get('x-device-id') || '';
  return String(headerId || body.deviceId || '').trim();
}

export async function verifySessionToken(
  supabase: ReturnType<typeof getSupabaseAdmin>,
  token: string,
  deviceId: string
) {
  const cleanToken = String(token || '').trim();
  const cleanDevice = String(deviceId || '').trim();
  if (!cleanToken || cleanToken.length < 32 || cleanToken.length > 160) {
    return { valid: false, mismatch: false };
  }

  const tokenHash = await sha256Hex(cleanToken);
  const { data, error } = await supabase
    .from('promo_codes')
    .select('id, code, used_at, buyer_name, device_hash')
    .eq('session_token_hash', tokenHash)
    .eq('is_used', true)
    .maybeSingle();

  if (error || !data) {
    const { data: ownerData, error: ownerErr } = await supabase
      .from('owner_sessions')
      .select('token_hash, code_last4, buyer_name, created_at')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (ownerErr || !ownerData) {
      return { valid: false, mismatch: false };
    }

    return {
      valid: true,
      mismatch: false,
      isOwner: true,
      id: ownerData.token_hash,
      code: '',
      codeLast4: String(ownerData.code_last4 || 'OWNR'),
      buyerName: String(ownerData.buyer_name || 'ROY'),
      usedAt: ownerData.created_at
    };
  }

  // Enforce silent device lock if device_hash was bound on claim
  if (data.device_hash) {
    if (!cleanDevice) {
      return { valid: false, mismatch: true };
    }
    const incomingDeviceHash = await sha256Hex(cleanDevice);
    if (incomingDeviceHash !== data.device_hash) {
      return { valid: false, mismatch: true };
    }
  }

  return {
    valid: true,
    mismatch: false,
    id: data.id,
    code: data.code,
    codeLast4: String(data.code).slice(-4),
    buyerName: String(data.buyer_name || 'STUDENT'),
    usedAt: data.used_at
  };
}

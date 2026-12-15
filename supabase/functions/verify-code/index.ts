import {
  corsHeaders,
  createRawToken,
  extractDeviceId,
  getClientIp,
  getSupabaseAdmin,
  jsonResponse,
  sha256Hex
} from '../_shared/vault.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ success: false, message: 'METHOD NOT ALLOWED' }, 405);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ success: false, message: 'INVALID REQUEST PAYLOAD' }, 400);
  }

  const normalizedCode = String(body?.code || '').trim().toUpperCase();
  const buyerName = String(body?.buyerName || '').replace(/\s+/g, ' ').trim();
  const deviceId = extractDeviceId(req, body);

  if (buyerName.length < 2 || buyerName.length > 40) {
    return jsonResponse({ success: false, message: 'PLEASE ENTER YOUR NAME (2-40 CHARS)!' }, 400);
  }

  if (!normalizedCode || normalizedCode.length > 32) {
    return jsonResponse({ success: false, message: 'INVALID PROMO CODE!' }, 400);
  }

  if (!deviceId || deviceId.length < 8) {
    return jsonResponse({ success: false, message: 'DEVICE SIGNATURE MISSING!' }, 400);
  }

  try {
    const supabase = getSupabaseAdmin();
    const clientIp = getClientIp(req);

    // 1. DB-backed IP rate limiting
    const { data: limitRows, error: limitError } = await supabase.rpc('check_promo_rate_limit', {
      p_ip: clientIp,
      p_max_attempts: 10,
      p_window_seconds: 600
    });

    if (limitError) {
      console.error('Rate limit RPC error:', limitError);
      return jsonResponse({ success: false, message: 'AUTH SERVICE ERROR!' }, 500);
    }

    const rateStatus = Array.isArray(limitRows) ? limitRows[0] : limitRows;
    if (rateStatus && rateStatus.allowed === false) {
      return jsonResponse(
        {
          success: false,
          message: `TOO MANY ATTEMPTS! RETRY IN ${Math.ceil((rateStatus.retry_after_seconds || 60) / 60)} MIN.`
        },
        429,
        { 'Retry-After': String(rateStatus.retry_after_seconds || 600) }
      );
    }

    // 2. Generate 32-byte token + hash both token and device signature
    const rawToken = createRawToken();
    const tokenHash = await sha256Hex(rawToken);
    const deviceHash = await sha256Hex(deviceId);

    // 3. Atomic single-use claim binding code -> token_hash, buyer_name, device_hash
    const { data: claimRows, error: claimError } = await supabase.rpc('claim_promo_code', {
      p_code: normalizedCode,
      p_token_hash: tokenHash,
      p_buyer_name: buyerName,
      p_device_hash: deviceHash
    });

    if (claimError) {
      console.error('Claim RPC error:', claimError);
      return jsonResponse({ success: false, message: 'SERVER ERROR VERIFYING CODE!' }, 500);
    }

    const result = Array.isArray(claimRows) ? claimRows[0] : claimRows;
    if (result?.status === 'OWNER' && result.claimed_code) {
      return jsonResponse({
        success: true,
        isOwner: true,
        reclaimed: false,
        token: rawToken,
        codeLast4: String(result.claimed_code).slice(-4),
        buyerName: String(result.claimed_buyer_name || buyerName),
        message: 'OWNER ACCESS GRANTED! PERMANENT UNLOCK.'
      });
    }

    if ((result?.status === 'CLAIMED' || result?.status === 'RECLAIMED') && result.claimed_code) {
      const reclaimsUsed = Number(result.reclaims_used || 0);
      const isReclaim = result.status === 'RECLAIMED';
      return jsonResponse({
        success: true,
        reclaimed: isReclaim,
        switchesRemaining: Math.max(0, 3 - reclaimsUsed),
        token: rawToken,
        codeLast4: String(result.claimed_code).slice(-4),
        buyerName: String(result.claimed_buyer_name || buyerName),
        message: isReclaim
          ? 'WELCOME BACK! PREVIOUS SESSION CLOSED.'
          : 'ACCESS GRANTED! VAULT UNLOCKED.'
      });
    }

    if (result?.status === 'SWITCH_LIMIT') {
      return jsonResponse(
        { success: false, message: 'MAX DEVICE SWITCHES REACHED! CONTACT ROY.' },
        409
      );
    }

    if (result?.status === 'ALREADY_USED') {
      return jsonResponse(
        { success: false, message: 'CODE ALREADY USED! USE ORIGINAL NAME TO RE-LOGIN.' },
        409
      );
    }

    return jsonResponse({ success: false, message: 'INVALID PROMO CODE!' }, 404);
  } catch (err) {
    console.error('verify-code error:', err);
    return jsonResponse({ success: false, message: 'VAULT AUTH SERVICE UNAVAILABLE' }, 500);
  }
});

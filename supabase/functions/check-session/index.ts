import {
  corsHeaders,
  extractDeviceId,
  extractToken,
  getSupabaseAdmin,
  jsonResponse,
  verifySessionToken
} from '../_shared/vault.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== 'POST' && req.method !== 'GET') {
    return jsonResponse({ success: false, valid: false, message: 'METHOD NOT ALLOWED' }, 405);
  }

  let body: Record<string, unknown> = {};
  if (req.method === 'POST') {
    try {
      body = await req.json();
    } catch {
      return jsonResponse({ success: false, valid: false, message: 'INVALID REQUEST PAYLOAD' }, 400);
    }
  }

  const token = extractToken(req, body);
  const deviceId = extractDeviceId(req, body);
  if (!token) {
    return jsonResponse({ success: false, valid: false, message: 'NO ACTIVE SESSION TOKEN' }, 401);
  }

  try {
    const supabase = getSupabaseAdmin();
    const session = await verifySessionToken(supabase, token, deviceId);

    if (!session.valid) {
      return jsonResponse(
        {
          success: false,
          valid: false,
          message: session.mismatch
            ? 'DEVICE MISMATCH! RE-ENTER YOUR NAME & CODE TO SWITCH.'
            : 'SESSION MOVED OR EXPIRED! RE-ENTER YOUR NAME & CODE.'
        },
        401
      );
    }

    return jsonResponse({
      success: true,
      valid: true,
      codeLast4: session.codeLast4,
      buyerName: session.buyerName,
      unlockedAt: session.usedAt
    });
  } catch (err) {
    console.error('check-session error:', err);
    return jsonResponse({ success: false, valid: false, message: 'SESSION SERVICE UNAVAILABLE' }, 500);
  }
});

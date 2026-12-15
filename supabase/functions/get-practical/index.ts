import { getPracticalPaths } from '../_shared/manifest.ts';
import {
  corsHeaders,
  extractDeviceId,
  extractToken,
  getSupabaseAdmin,
  jsonResponse,
  verifySessionToken
} from '../_shared/vault.ts';

const SIGNED_URL_TTL_SECONDS = 300; // 5 minutes

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== 'POST' && req.method !== 'GET') {
    return jsonResponse({ success: false, message: 'METHOD NOT ALLOWED' }, 405);
  }

  let body: Record<string, unknown> = {};
  if (req.method === 'POST') {
    try {
      body = await req.json();
    } catch {
      return jsonResponse({ success: false, message: 'INVALID REQUEST PAYLOAD' }, 400);
    }
  }

  const token = extractToken(req, body);
  const deviceId = extractDeviceId(req, body);
  const url = new URL(req.url);
  const subject = String(body.subject || url.searchParams.get('subject') || '').trim();
  const paper = String(body.paper || url.searchParams.get('paper') || '').trim();
  const practicalId = String(body.practicalId || url.searchParams.get('practicalId') || '').trim();

  if (!subject || !paper || !practicalId) {
    return jsonResponse({ success: false, message: 'MISSING SUBJECT, PAPER, OR PRACTICAL ID' }, 400);
  }

  const pathSpec = getPracticalPaths(subject, paper, practicalId);
  if (!pathSpec) {
    return jsonResponse({ success: false, message: 'PRACTICAL NOT FOUND' }, 404);
  }

  try {
    const supabase = getSupabaseAdmin();
    const session = await verifySessionToken(supabase, token, deviceId);

    if (!session.valid) {
      return jsonResponse(
        {
          success: false,
          message: session.mismatch
            ? 'DEVICE MISMATCH! RE-ENTER YOUR NAME & CODE TO SWITCH.'
            : 'SESSION MOVED OR EXPIRED! RE-ENTER YOUR NAME & CODE.'
        },
        401
      );
    }

    const bucketName = Deno.env.get('SUPABASE_STORAGE_BUCKET') || 'practicals-private';
    const allPaths = [...pathSpec.textPaths, ...pathSpec.figurePaths];

    const { data: signedList, error: signError } = await supabase.storage
      .from(bucketName)
      .createSignedUrls(allPaths, SIGNED_URL_TTL_SECONDS);

    if (signError || !Array.isArray(signedList)) {
      console.error('Supabase createSignedUrls error:', signError);
      return jsonResponse({ success: false, message: 'FAILED TO SIGN PRACTICAL URLS' }, 500);
    }

    const signedByPath = new Map<string, string>();
    for (const entry of signedList) {
      if (entry?.path && entry?.signedUrl) {
        signedByPath.set(entry.path, entry.signedUrl);
      }
    }

    return jsonResponse({
      success: true,
      expiresInSeconds: SIGNED_URL_TTL_SECONDS,
      expiresAt: Date.now() + SIGNED_URL_TTL_SECONDS * 1000,
      codeLast4: session.codeLast4,
      buyerName: session.buyerName,
      textUrls: pathSpec.textPaths.map((p) => ({ path: p, url: signedByPath.get(p) || null })),
      figureUrls: pathSpec.figurePaths.map((p) => ({ path: p, url: signedByPath.get(p) || null }))
    });
  } catch (err) {
    console.error('get-practical error:', err);
    return jsonResponse({ success: false, message: 'STORAGE SERVICE UNAVAILABLE' }, 500);
  }
});

# HSC 2027 Science Practical Vault (Zero-Budget: GitHub Pages + Supabase)

Static HTML5/CSS3/Vanilla JS web app hosted on **GitHub Pages** (`docs/`) powered by **Supabase** (Postgres, RLS, private Storage bucket `practicals-private`, and 3 Deno Edge Functions).

## Folder Structure
- `docs/` — GitHub Pages static site (`index.html`, `style.css`, `config.js`, `practicals-data.js`, `viva-data.js`, `app.js`). Zero paid images here.
- `supabase/` — `config.toml` and Edge Functions (`verify-code`, `check-session`, `get-practical`, `_shared/`).
- `supabase-schema.sql` — Tables (`promo_codes`, `rate_limits`), RLS, atomic RPCs (`claim_promo_code`, `check_promo_rate_limit`), and private bucket setup.
- `scripts/` — Local Node.js admin tools (`generate-codes.js`, `reset-code.js`, `upload-samples.js`, `dev-preview.js`).
- `local-content/` — Git-ignored local practical JPGs (`<subject>/<practical>/text|figures/*.jpg`).

## Local Preview
```bash
npm run preview
# Open http://localhost:3000 and use demo code: ROY-DEMO-2027
```

## Setup & Deployment (Free Tier)
1. **Supabase SQL:** Create a free Supabase project and run `supabase-schema.sql` in **SQL Editor**.
2. **Edge Functions:** Install Supabase CLI (`npm i -g supabase` or `npx supabase`), run `supabase login`, `supabase link --project-ref <YOUR_REF>`, then deploy:
   ```bash
   npx supabase functions deploy verify-code --no-verify-jwt
   npx supabase functions deploy check-session --no-verify-jwt
   npx supabase functions deploy get-practical --no-verify-jwt
   ```
3. **Upload Private Content:** Place your real scans in `local-content/` and run `npm install`, configure `.env`, then run `npm run upload-samples` (or upload via Supabase Storage UI into `practicals-private`).
4. **Generate 200 Codes:** Run `npm run generate-codes` to insert 200 `ROY-XXXX-XXXX` codes into Supabase and save `200-promo-codes.csv` locally.
5. **Reissue Lost Access:** Run `npm run reset-code -- ROY-XXXX-XXXX`.
6. **GitHub Pages:** Set `supabaseUrl` in `docs/config.js`, push to GitHub, then open **Settings → Pages → Deploy from a branch (`main` / `/docs`)**.

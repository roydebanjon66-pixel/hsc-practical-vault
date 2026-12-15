/**
 * Public frontend configuration for GitHub Pages + Supabase Edge Functions.
 * Safe to commit to GitHub — NEVER put SUPABASE_SERVICE_ROLE_KEY here!
 */
window.VAULT_CONFIG = {
  // Your Supabase Project URL (automatically bypassed on localhost so local preview keeps working)
  supabaseUrl: 'https://ssetqbkxfuimnxhcmnkz.supabase.co',

  // Optional Supabase anon key (safe public key)
  supabaseAnonKey: '',

  // Controlled Download Toggle:
  // Keep false initially; switch to true later to show the Download button in Lightbox.
  // Note: disabling UI downloads is only a deterrent and cannot prevent screenshots.
  downloadsEnabled: false
};

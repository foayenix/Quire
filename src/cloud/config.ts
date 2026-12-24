export const cloud =
  import.meta.env.VITE_TOKASI_BILLING === 'enabled' &&
  !!import.meta.env.VITE_SUPABASE_URL &&
  !!import.meta.env.VITE_SUPABASE_ANON_KEY &&
  !window.tokasiDesktop
export const desktop = cloud && import.meta.env.VITE_TOKASI_DESKTOP === 'enabled'

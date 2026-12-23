import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

// Username is turned into an internal email so Supabase Auth can handle login.
export const emailFor = u => `${u.trim().toLowerCase()}@vault.app`;

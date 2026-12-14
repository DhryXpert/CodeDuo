import { createRemoteJWKSet, jwtVerify } from 'jose';
import { supabaseAdmin } from '../config/supabase.js';

const jwksUrl = process.env.SUPABASE_JWKS_URL;
const supabaseUrl = process.env.SUPABASE_URL;

if (!jwksUrl || !supabaseUrl) {
  throw new Error('Missing SUPABASE_JWKS_URL or SUPABASE_URL in backend/.env');
}

const JWKS = createRemoteJWKSet(new URL(jwksUrl));

/**
 * Verifies a Supabase JWT using the project's JWKS endpoint and returns
 * the user's profile (including authoritative role from public.profiles).
 */
export async function verifySupabaseToken(token) {
  const { payload } = await jwtVerify(token, JWKS, {
    issuer: `${supabaseUrl}/auth/v1`,
  });

  const userId = payload.sub;
  if (!userId) {
    throw new Error('Invalid token payload: missing sub');
  }

  const { data: profile, error } = await supabaseAdmin
    .from('profiles')
    .select('id, full_name, email, role, avatar_url')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load user profile: ${error.message}`);
  }

  if (profile) {
    return profile;
  }

  // Fallback sync if profile trigger did not run yet
  const meta = payload.user_metadata || {};
  const role = meta.role === 'mentor' ? 'mentor' : 'student';
  const email = payload.email || '';
  const fullName = meta.full_name || (email ? email.split('@')[0] : 'CodeDuo User');

  const { data: createdProfile, error: upsertError } = await supabaseAdmin
    .from('profiles')
    .upsert(
      {
        id: userId,
        full_name: fullName,
        email,
        role,
        avatar_url: meta.avatar_url || null,
      },
      { onConflict: 'id' }
    )
    .select('id, full_name, email, role, avatar_url')
    .single();

  if (upsertError) {
    throw new Error(`Failed to sync user profile: ${upsertError.message}`);
  }

  return createdProfile;
}

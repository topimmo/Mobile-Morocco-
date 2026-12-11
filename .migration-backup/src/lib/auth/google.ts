import { supabase } from '@/lib/supabase/client';
import { getSiteUrl } from '@/config/env';

export const GOOGLE_PROFILE_DRAFT_KEY = 'mobile-morocco-google-profile-draft';

export async function startGoogleAuth(profileDraft?: Record<string, string>) {
  if (profileDraft) {
    // Only non-secret profile fields are stored for the short OAuth round trip.
    sessionStorage.setItem(GOOGLE_PROFILE_DRAFT_KEY, JSON.stringify(profileDraft));
  } else {
    sessionStorage.removeItem(GOOGLE_PROFILE_DRAFT_KEY);
  }

  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${getSiteUrl()}/auth/callback` },
  });

  if (error) {
    sessionStorage.removeItem(GOOGLE_PROFILE_DRAFT_KEY);
    throw error;
  }
}

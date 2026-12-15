import { supabase } from '@/lib/supabase/client';
import type { UserType } from '@/types/user';

export interface RegistrationDetails {
  email: string;
  /** Deprecated compatibility field: ignored by the passwordless OTP flow. */
  password?: string;
  userType: UserType;
  fullName?: string;
  phone?: string;
  city?: string;
  shopName?: string;
  whatsapp?: string;
  description?: string;
}

export function roleForAccountType(userType: UserType): 'user' | 'agent' | 'merchant' {
  if (userType === 'technician') return 'agent';
  if (userType === 'repair_shop' || userType === 'seller') return 'merchant';
  return 'user';
}

/**
 * Send a signup OTP. The existing database trigger creates the profile using
 * the account type and professional information supplied as Auth metadata.
 * The client never inserts or updates privileged profile fields directly.
 */
export async function registerAccount(details: RegistrationDetails) {
  const email = details.email.trim().toLowerCase();
  if (!email) throw new Error('Adresse email obligatoire.');

  const { data, error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: true,
      data: {
        user_type: details.userType,
        role: roleForAccountType(details.userType),
        full_name: details.fullName?.trim() || null,
        phone: details.phone?.trim() || null,
        city: details.city?.trim() || null,
        shop_name: details.shopName?.trim() || null,
        whatsapp: details.whatsapp?.trim() || null,
        description: details.description?.trim() || null,
      },
    },
  });

  if (error) throw error;
  return data;
}

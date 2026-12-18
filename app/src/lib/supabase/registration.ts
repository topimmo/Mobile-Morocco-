import { supabase } from '@/lib/supabase/client';
import { getSiteUrl } from '@/config/env';
import type { UserType } from '@/types/user';

export interface RegistrationDetails {
  email: string;
  password: string;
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
 * The only supported signup path. The database handle_new_user trigger creates
 * the profile atomically from this metadata; clients must never insert profiles.
 */
export async function registerAccount(details: RegistrationDetails) {
  const email = details.email.trim().toLowerCase();
  if (!email) throw new Error('Adresse email obligatoire.');
  if (details.password.length < 8) throw new Error('Le mot de passe doit contenir au moins 8 caractères.');

  const { data, error } = await supabase.auth.signUp({
    email,
    password: details.password,
    options: {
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
      emailRedirectTo: `${getSiteUrl()}/auth/callback?next=%2Fdashboard`,
    },
  });

  if (error) throw error;
  if (!data.user) throw new Error('La création du compte a échoué.');
  return data;
}

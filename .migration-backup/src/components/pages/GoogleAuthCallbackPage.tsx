import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase/client';
import { GOOGLE_PROFILE_DRAFT_KEY } from '@/lib/auth/google';

const allowedTypes = ['repair_shop', 'seller', 'technician', 'advertiser', 'visitor'] as const;

export function GoogleAuthCallbackPage() {
  const navigate = useNavigate();
  const [message, setMessage] = useState('Finalisation de la connexion Google...');

  useEffect(() => {
    let active = true;

    const finish = async () => {
      try {
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError) throw userError;
        if (!user) throw new Error('La session Google est introuvable. Réessayez.');

        const rawDraft = sessionStorage.getItem(GOOGLE_PROFILE_DRAFT_KEY);
        if (rawDraft) {
          const parsed = JSON.parse(rawDraft) as Record<string, unknown>;
          const userType = parsed.user_type;
          if (!allowedTypes.includes(userType as typeof allowedTypes[number])) {
            throw new Error('Type de compte invalide. Recommencez l’inscription.');
          }

          const selectedUserType = userType as typeof allowedTypes[number];
          const profile = {
            full_name: typeof parsed.full_name === 'string' ? parsed.full_name.slice(0, 120) : user.user_metadata?.full_name ?? '',
            display_name: typeof parsed.full_name === 'string' ? parsed.full_name.slice(0, 120) : user.user_metadata?.full_name ?? '',
            phone: typeof parsed.phone === 'string' ? parsed.phone.slice(0, 30) : null,
            shop_name: typeof parsed.shop_name === 'string' ? parsed.shop_name.slice(0, 120) : null,
            city: typeof parsed.city === 'string' ? parsed.city.slice(0, 80) : null,
            whatsapp: typeof parsed.whatsapp === 'string' ? parsed.whatsapp.slice(0, 30) : null,
            description: typeof parsed.description === 'string' ? parsed.description.slice(0, 1000) : null,
            user_type: selectedUserType,
          };

          const { error: profileError } = await supabase
            .from('profiles')
            .update(profile)
            .eq('id', user.id);
          if (profileError) throw profileError;
          sessionStorage.removeItem(GOOGLE_PROFILE_DRAFT_KEY);
        }

        if (active) navigate('/dashboard', { replace: true });
      } catch (error) {
        sessionStorage.removeItem(GOOGLE_PROFILE_DRAFT_KEY);
        if (active) setMessage(error instanceof Error ? error.message : 'Connexion Google impossible.');
      }
    };

    void finish();
    return () => { active = false; };
  }, [navigate]);

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-background">
      <div className="w-full max-w-md text-center space-y-4">
        <p role="status" className="text-sm text-muted-foreground">{message}</p>
        <button className="text-sm underline" onClick={() => navigate('/login', { replace: true })}>
          Retour à la connexion
        </button>
      </div>
    </main>
  );
}

import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase/client';

export function OAuthCallbackPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [message, setMessage] = useState('Finalisation de votre connexion sécurisée...');

  useEffect(() => {
    let cancelled = false;

    const finishOAuth = async () => {
      try {
        const params = new URLSearchParams(location.search);
        const providerError = params.get('error_description') || params.get('error');
        if (providerError) throw new Error(providerError);

        // Supabase JS detects the OAuth callback URL and completes the PKCE/session exchange.
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (!session?.user) {
          throw new Error('La session Google est introuvable. Veuillez recommencer la connexion.');
        }

        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .maybeSingle();

        if (profileError) throw profileError;
        if (!profile) {
          throw new Error('Votre compte a été créé, mais son profil Mobile Morocco est en cours de préparation. Déconnectez-vous puis réessayez dans quelques instants.');
        }
        if (profile.is_active === false) {
          await supabase.auth.signOut();
          throw new Error('Ce compte est suspendu. Contactez le support Mobile Morocco.');
        }

        const requested = params.get('next') || '/dashboard';
        const next = requested.startsWith('/') && !requested.startsWith('//') ? requested : '/dashboard';
        if (!cancelled) navigate(profile.role === 'admin' || profile.is_admin ? '/admin' : next, { replace: true });
      } catch (error) {
        if (!cancelled) setMessage(error instanceof Error ? error.message : 'Échec de la connexion Google. Veuillez réessayer.');
      }
    };

    void finishOAuth();
    return () => { cancelled = true; };
  }, [location.search, navigate]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7F5F0] px-4 text-[#17212B]">
      <section className="w-full max-w-md rounded-xl border bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border text-xl font-bold text-[#4285F4]">G</div>
        <h1 className="mb-2 text-xl font-semibold">Connexion Google</h1>
        <p className="text-sm text-muted-foreground">{message}</p>
        {message !== 'Finalisation de votre connexion sécurisée...' && (
          <a href="/login" className="mt-6 inline-block text-sm font-medium text-primary underline">Retour à la connexion</a>
        )}
      </section>
    </main>
  );
}

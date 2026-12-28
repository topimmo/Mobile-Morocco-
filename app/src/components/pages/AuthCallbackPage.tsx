import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Loader2, TriangleAlert } from 'lucide-react';
import { PublicLayout } from '@/components/layout';
import { supabase } from '@/lib/supabase/client';

type OtpType = 'signup' | 'invite' | 'magiclink';

function safeNextPath(value: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('://')) return '/dashboard';
  return value;
}

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [error, setError] = useState('');
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    let active = true;
    const completeAuthentication = async () => {
      const providerError = searchParams.get('error_description') || searchParams.get('error');
      if (providerError) throw new Error(providerError.replace(/\+/g, ' '));

      const code = searchParams.get('code');
      const tokenHash = searchParams.get('token_hash');
      const rawType = searchParams.get('type');
      if (code) {
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) throw exchangeError;
      } else if (tokenHash && (rawType === 'signup' || rawType === 'invite' || rawType === 'magiclink')) {
        const { error: verifyError } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: rawType as OtpType,
        });
        if (verifyError) throw verifyError;
      } else {
        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (!data.session) throw new Error('Le lien de confirmation est invalide ou a expiré.');
      }

      if (!active) return;
      const { data: { user } } = await supabase.auth.getUser();
      let defaultPath = '/dashboard';
      if (user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('role,is_admin')
          .eq('id', user.id)
          .maybeSingle();
        if (profile?.role === 'admin' || profile?.is_admin) defaultPath = '/admin';
      }
      if (!active) return;
      setFinished(true);
      navigate(safeNextPath(searchParams.get('next') || defaultPath), { replace: true });
    };

    void completeAuthentication().catch((cause: unknown) => {
      if (!active) return;
      setError(cause instanceof Error ? cause.message : 'Impossible de confirmer ce compte.');
    });
    return () => { active = false; };
  }, [navigate, searchParams]);

  return (
    <PublicLayout>
      <main className="container mx-auto flex min-h-[60vh] max-w-xl items-center justify-center px-4 py-12">
        <section className="w-full rounded-2xl border bg-card p-6 text-center shadow-sm sm:p-8">
          {error ? (
            <>
              <TriangleAlert className="mx-auto mb-4 h-10 w-10 text-destructive" />
              <h1 className="text-xl font-bold">تعذر تأكيد الحساب</h1>
              <p className="mt-3 break-words text-sm leading-6 text-muted-foreground">{error}</p>
              <Link to="/login" className="mt-6 inline-flex rounded-lg bg-primary px-5 py-3 font-semibold text-primary-foreground">العودة إلى تسجيل الدخول</Link>
            </>
          ) : (
            <>
              {finished ? <CheckCircle2 className="mx-auto mb-4 h-10 w-10 text-green-600" /> : <Loader2 className="mx-auto mb-4 h-10 w-10 animate-spin text-primary" />}
              <h1 className="text-xl font-bold">جارٍ تأكيد حسابك</h1>
              <p className="mt-3 text-sm text-muted-foreground">{finished ? 'تم التأكيد، جارٍ فتح حسابك.' : 'يرجى الانتظار لحظات...'}</p>
            </>
          )}
        </section>
      </main>
    </PublicLayout>
  );
}

import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Mail, ArrowLeft, Loader as Loader2, KeyRound } from 'lucide-react';
import { SEO } from '@/components/SEO';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState((location.state as any)?.registeredEmail || '');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const requestedPath = (location.state as any)?.from?.pathname as string | undefined;

  const sendCode = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsLoading(true);
    setError('');
    setNotice('');
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: normalizedEmail,
        options: { shouldCreateUser: false },
      });
      if (otpError) throw otpError;
      setEmail(normalizedEmail);
      setCodeSent(true);
      setNotice('Un code de vérification vient d’être envoyé à votre adresse email.');
    } catch (err: any) {
      setError(err?.message || 'Impossible d’envoyer le code. Vérifiez votre adresse et réessayez.');
    } finally {
      setIsLoading(false);
    }
  };

  const verifyCode = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsLoading(true);
    setError('');
    setNotice('');
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const { data, error: verifyError } = await supabase.auth.verifyOtp({
        email: normalizedEmail,
        token: code.trim(),
        type: 'email',
      });
      if (verifyError) throw verifyError;
      if (!data.user) throw new Error('La vérification n’a pas abouti. Demandez un nouveau code.');

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .maybeSingle();
      if (profileError) throw profileError;
      if (!profile) {
        await supabase.auth.signOut({ scope: 'local' });
        throw new Error('Votre profil est introuvable. Contactez le support Mobile Morocco.');
      }
      if (profile.is_active === false) {
        await supabase.auth.signOut({ scope: 'local' });
        throw new Error('Ce compte est suspendu. Contactez le support Mobile Morocco.');
      }

      const defaultPath = profile.role === 'admin' || profile.is_admin ? '/admin' : '/dashboard';
      const safeRequestedPath =
        requestedPath && requestedPath !== '/dashboard' && requestedPath !== '/admin'
          ? requestedPath
          : undefined;
      navigate(safeRequestedPath || defaultPath, { replace: true });
    } catch (err: any) {
      setError(err?.message || 'Code incorrect ou expiré. Demandez un nouveau code.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <SEO
        title="Connexion par code email - Mobile Morocco"
        description="Connectez-vous à Mobile Morocco avec un code de vérification envoyé par email."
        noindex
      />
      <div className="auth-page min-h-screen overflow-x-hidden bg-[#F2F7FC] text-[#17212B]">
        <Navigation />
        <div className="container mx-auto max-w-6xl px-4 py-8 sm:py-12">
          <div className="mx-auto max-w-lg">
            <Button variant="ghost" className="mb-6" onClick={() => navigate('/')}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Retour à l'accueil
            </Button>

            <Card className="overflow-hidden rounded-2xl border border-[#DFE8F1] bg-white shadow-[0_18px_55px_rgba(23,43,63,0.08)]">
              <CardHeader>
                <CardTitle className="text-2xl font-bold text-[#172B3A] sm:text-3xl">
                  Connexion sécurisée
                </CardTitle>
                <CardDescription>
                  Recevez un code à usage unique par email. Aucun mot de passe n’est nécessaire.
                </CardDescription>
              </CardHeader>
              <form onSubmit={codeSent ? verifyCode : sendCode}>
                <CardContent className="space-y-4">
                  {error && (
                    <Alert variant="destructive">
                      <AlertDescription>{error}</AlertDescription>
                    </Alert>
                  )}
                  {notice && (
                    <Alert className="border-[#CDE7D8] bg-[#F0FAF4] text-[#245B3D]">
                      <AlertDescription>{notice}</AlertDescription>
                    </Alert>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="email">Adresse email</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="email"
                        type="email"
                        autoComplete="email"
                        placeholder="votre@email.com"
                        value={email}
                        onChange={(event) => {
                          setEmail(event.target.value);
                          setError('');
                        }}
                        className="h-12 pl-10 bg-white border-[#DCE5EF] text-[#172B3A] placeholder:text-[#91A0AF] focus-visible:ring-[#D65B2A]"
                        required
                        disabled={isLoading || codeSent}
                      />
                    </div>
                  </div>

                  {codeSent && (
                    <div className="space-y-2">
                      <Label htmlFor="otp">Code de vérification (6 chiffres)</Label>
                      <div className="relative">
                        <KeyRound className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="otp"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          pattern="[0-9]{6}"
                          maxLength={6}
                          placeholder="123456"
                          value={code}
                          onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                          className="h-12 pl-10 bg-white border-[#DCE5EF] text-[#172B3A] tracking-[0.35em] text-center text-lg"
                          required
                          disabled={isLoading}
                        />
                      </div>
                      <button
                        type="button"
                        className="text-sm font-semibold text-[#C6532A] hover:underline"
                        onClick={() => {
                          setCodeSent(false);
                          setCode('');
                          setNotice('');
                          setError('');
                        }}
                        disabled={isLoading}
                      >
                        Modifier l’adresse email
                      </button>
                    </div>
                  )}
                </CardContent>

                <CardFooter className="flex flex-col space-y-4">
                  <Button
                    type="submit"
                    className="h-12 w-full bg-[#D65B2A] text-white hover:bg-[#B94A20]"
                    disabled={isLoading || (codeSent && code.length !== 6)}
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        {codeSent ? 'Vérification...' : 'Envoi du code...'}
                      </>
                    ) : codeSent ? (
                      'Vérifier le code et se connecter'
                    ) : (
                      'Recevoir mon code par email'
                    )}
                  </Button>

                  {codeSent && (
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      disabled={isLoading}
                      onClick={sendCode as any}
                    >
                      Renvoyer un code
                    </Button>
                  )}

                  <div className="text-center text-sm">
                    <span className="text-muted-foreground">Pas encore de compte? </span>
                    <Link to="/register" className="font-semibold text-[#C6532A] hover:underline">
                      S'inscrire
                    </Link>
                  </div>
                  <div className="text-center text-xs text-muted-foreground">
                    <Link to="/forgot-password" className="hover:underline">
                      Besoin de récupérer votre compte ?
                    </Link>
                  </div>
                </CardFooter>
              </form>
            </Card>
          </div>
        </div>
        <Footer />
      </div>
    </>
  );
}

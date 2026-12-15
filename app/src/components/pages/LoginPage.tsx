import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { KeyRound, Mail, ArrowLeft, Loader as Loader2 } from 'lucide-react';
import { SEO } from '@/components/SEO';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import { getProfile, signInWithEmailOtp, verifyEmailOtp, signOut } from '@/lib/supabase/auth';

type LoginStep = 'email' | 'code';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state || {}) as { registeredEmail?: string; otpSent?: boolean; from?: { pathname?: string } };
  const initialEmail = state.registeredEmail || '';
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [step, setStep] = useState<LoginStep>(state.otpSent ? 'code' : 'email');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(state.otpSent && initialEmail ? `Un code de vérification a été envoyé à ${initialEmail}.` : '');

  const handleSendCode = async (event: React.FormEvent) => {
    event.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) return;
    setIsLoading(true);
    setError('');
    setNotice('');
    try {
      const { error: requestError } = await signInWithEmailOtp(normalizedEmail);
      if (requestError) throw requestError;
      setEmail(normalizedEmail);
      setStep('code');
      setNotice(`Si cette adresse est associée à un compte, un code de connexion a été envoyé à ${normalizedEmail}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible d’envoyer le code. Réessayez dans un instant.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyCode = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setError('Saisissez le code à 6 chiffres reçu par e-mail.');
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      const { data, error: verifyError } = await verifyEmailOtp(email.trim().toLowerCase(), code);
      if (verifyError) throw verifyError;
      if (!data.user) throw new Error('La vérification n’a pas créé de session. Demandez un nouveau code.');

      const { data: profile, error: profileError } = await getProfile(data.user.id);
      if (profileError) throw profileError;
      if (!profile) {
        await signOut();
        throw new Error('Votre profil est introuvable. Contactez le support Mobile Morocco.');
      }
      if (profile.is_active === false) {
        await signOut();
        throw new Error('Ce compte est suspendu. Contactez le support Mobile Morocco.');
      }

      const path = state.from?.pathname;
      const safePath = path && path !== '/dashboard' && path !== '/admin' ? path : undefined;
      navigate(safePath || (profile.role === 'admin' || profile.is_admin ? '/admin' : '/dashboard'), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Code invalide ou expiré. Demandez un nouveau code.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendCode = async () => {
    setIsLoading(true);
    setError('');
    setNotice('');
    try {
      const { error: requestError } = await signInWithEmailOtp(email.trim().toLowerCase());
      if (requestError) throw requestError;
      setNotice(`Un nouveau code a été demandé pour ${email.trim().toLowerCase()}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de renvoyer le code. Réessayez plus tard.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <SEO title="Connexion - Mobile Morocco" description="Connectez-vous à Mobile Morocco avec un code de vérification envoyé par e-mail." noindex />
      <div className="auth-page min-h-screen overflow-x-hidden bg-[#F2F7FC] text-[#17212B]">
        <Navigation />
        <div className="container mx-auto max-w-6xl px-4 py-8 sm:py-12">
          <div className="mx-auto max-w-lg">
            <Button variant="ghost" className="mb-6" onClick={() => navigate('/')}>
              <ArrowLeft className="mr-2 h-4 w-4" />Retour à l'accueil
            </Button>
            <Card className="overflow-hidden rounded-2xl border border-[#DFE8F1] bg-white shadow-[0_18px_55px_rgba(23,43,63,0.08)]">
              <CardHeader>
                <CardTitle className="text-2xl font-bold text-[#172B3A] sm:text-3xl">
                  {step === 'email' ? 'Connexion par code e-mail' : 'Vérifiez votre e-mail'}
                </CardTitle>
                <CardDescription>
                  {step === 'email'
                    ? 'Saisissez votre adresse e-mail. Nous vous enverrons un code sécurisé à 6 chiffres.'
                    : 'Saisissez le code à 6 chiffres pour accéder à votre espace Mobile Morocco.'}
                </CardDescription>
              </CardHeader>
              <form onSubmit={step === 'email' ? handleSendCode : handleVerifyCode}>
                <CardContent className="space-y-4">
                  {notice && <Alert className="border-[#CDE7D8] bg-[#F0FAF4] text-[#245B3D]"><AlertDescription>{notice}</AlertDescription></Alert>}
                  {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
                  <div className="space-y-2">
                    <Label htmlFor="email">Adresse e-mail</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                      <Input id="email" name="email" type="email" autoComplete="email" placeholder="votre@email.com" value={email}
                        onChange={(event) => { setEmail(event.target.value); setError(''); }}
                        className="h-12 pl-10 bg-white border-[#DCE5EF] text-[#172B3A] placeholder:text-[#91A0AF] focus-visible:ring-[#D65B2A]"
                        required disabled={isLoading || step === 'code'} />
                    </div>
                  </div>
                  {step === 'code' && (
                    <div className="space-y-2">
                      <Label htmlFor="otp-code">Code de vérification</Label>
                      <div className="relative">
                        <KeyRound className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                        <Input id="otp-code" name="otp-code" type="text" inputMode="numeric" autoComplete="one-time-code"
                          pattern="[0-9]{6}" maxLength={6} placeholder="123456" value={code}
                          onChange={(event) => { setCode(event.target.value.replace(/\D/g, '').slice(0, 6)); setError(''); }}
                          className="h-12 pl-10 bg-white border-[#DCE5EF] text-[#172B3A] tracking-[0.35em] text-lg"
                          required disabled={isLoading} autoFocus />
                      </div>
                      <p className="text-xs text-[#657487]">Le code est à usage unique. Ne le partagez avec personne.</p>
                    </div>
                  )}
                </CardContent>
                <CardFooter className="flex flex-col space-y-4">
                  <Button type="submit" className="h-12 w-full bg-[#D65B2A] text-white hover:bg-[#B94A20]" disabled={isLoading || (step === 'code' && code.length !== 6)}>
                    {isLoading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />{step === 'email' ? 'Envoi du code...' : 'Vérification...'}</> : step === 'email' ? 'Recevoir mon code' : 'Vérifier et me connecter'}
                  </Button>
                  {step === 'code' && (
                    <div className="flex w-full flex-col items-center gap-2 text-sm sm:flex-row sm:justify-between">
                      <button type="button" onClick={() => { setStep('email'); setCode(''); setError(''); setNotice(''); }} className="font-semibold text-[#C6532A] hover:underline" disabled={isLoading}>Modifier l’adresse e-mail</button>
                      <button type="button" onClick={handleResendCode} className="font-semibold text-[#C6532A] hover:underline" disabled={isLoading}>Renvoyer le code</button>
                    </div>
                  )}
                  <div className="text-center text-sm">
                    <span className="text-muted-foreground">Pas encore de compte? </span>
                    <Link to="/register" className="font-semibold text-[#C6532A] hover:underline">S'inscrire</Link>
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

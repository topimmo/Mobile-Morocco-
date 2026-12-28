import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase/client';
import { getSiteUrl } from '@/config/env';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Eye, EyeOff, Mail, Lock, ArrowLeft, Loader as Loader2, KeyRound } from 'lucide-react';
import { SEO } from '@/components/SEO';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';

type LoginMethod = 'password' | 'code';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = location.state as { registeredEmail?: string; from?: { pathname?: string } } | null;
  const { signIn } = useAuth();
  const [formData, setFormData] = useState({ email: locationState?.registeredEmail || '', password: '' });
  const [method, setMethod] = useState<LoginMethod>('password');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const requestedPath = locationState?.from?.pathname;
  const registeredEmail = locationState?.registeredEmail;

  const safeRequestedPath = requestedPath && requestedPath.startsWith('/') && !requestedPath.startsWith('//') &&
    requestedPath !== '/dashboard' && requestedPath !== '/admin' ? requestedPath : undefined;

  const destinationForUser = async (userId: string) => {
    const { data: profile } = await supabase.from('profiles').select('role,is_admin').eq('id', userId).maybeSingle();
    const defaultPath = profile?.role === 'admin' || profile?.is_admin ? '/admin' : '/dashboard';
    navigate(safeRequestedPath || defaultPath, { replace: true });
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError('');
    setNotice('');
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    try {
      const currentUser = await signIn(formData.email.trim(), formData.password);
      const profile = currentUser.profile;
      const defaultPath = profile?.role === 'admin' || profile?.is_admin ? '/admin' : '/dashboard';
      navigate(safeRequestedPath || defaultPath, { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Email ou mot de passe incorrect');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendCode = async () => {
    if (!formData.email.trim()) {
      setError('Veuillez saisir votre adresse email.');
      return;
    }
    setIsLoading(true);
    setError('');
    setNotice('');
    try {
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: formData.email.trim().toLowerCase(),
        options: { shouldCreateUser: false },
      });
      if (otpError) throw otpError;
      setOtpSent(true);
      setNotice('Un code de connexion a été envoyé à votre adresse email. Vérifiez aussi vos courriers indésirables.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Impossible d’envoyer le code. Veuillez réessayer.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setError('Saisissez le code à 6 chiffres reçu par email.');
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      const { data, error: verifyError } = await supabase.auth.verifyOtp({
        email: formData.email.trim().toLowerCase(),
        token: otpCode.trim(),
        type: 'email',
      });
      if (verifyError) throw verifyError;
      if (!data.user) throw new Error('La connexion n’a pas abouti. Veuillez réessayer.');
      await destinationForUser(data.user.id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Code invalide ou expiré. Demandez un nouveau code.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    setError('');
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: \`\${getSiteUrl()}/auth/callback\` },
      });
      if (oauthError) throw oauthError;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'La connexion Google est momentanément indisponible.');
      setIsLoading(false);
    }
  };

  return (
    <>
      <SEO title="Connexion - Mobile Morocco" description="Accédez à votre espace Mobile Morocco avec votre adresse email, votre mot de passe ou un code sécurisé." noindex />
      <div className="auth-page min-h-screen overflow-x-hidden bg-[#F2F7FC] text-[#17212B]">
        <Navigation />
        <div className="container mx-auto max-w-6xl px-4 py-8 sm:py-12">
          <div className="mx-auto max-w-lg">
            <Button variant="ghost" className="mb-6" onClick={() => navigate('/')}>
              <ArrowLeft className="mr-2 h-4 w-4" />Retour à l'accueil
            </Button>
            <Card className="overflow-hidden rounded-2xl border border-[#DFE8F1] bg-white shadow-[0_18px_55px_rgba(23,43,63,0.08)]">
              <CardHeader>
                <CardTitle className="text-2xl font-bold text-[#172B3A] sm:text-3xl">Bienvenue à nouveau</CardTitle>
                <CardDescription>Connectez-vous à votre compte Mobile Morocco</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {registeredEmail && !error && <Alert className="border-[#CDE7D8] bg-[#F0FAF4] text-[#245B3D]"><AlertDescription>Votre compte a été créé. Consultez votre boîte mail pour confirmer votre adresse, puis connectez-vous.</AlertDescription></Alert>}
                {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
                {notice && <Alert><AlertDescription>{notice}</AlertDescription></Alert>}
                <Button type="button" variant="outline" className="h-12 w-full border-[#DCE5EF] bg-white text-[#172B3A]" onClick={handleGoogleSignIn} disabled={isLoading}>
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="mr-2 h-5 w-5">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.75 3.27-8.1Z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.65l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.28-1.93-6.15-4.53H2.16v2.84A11 11 0 0 0 12 23Z" />
                    <path fill="#FBBC05" d="M5.85 14.11A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.35-2.11V7.05H2.16A11 11 0 0 0 1 12c0 1.78.43 3.46 1.16 4.95l3.69-2.84Z" />
                    <path fill="#EA4335" d="M12 5.36c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1a11 11 0 0 0-9.84 6.05l3.69 2.84C6.72 7.29 9.14 5.36 12 5.36Z" />
                  </svg>
                  Continuer avec Google
                </Button>
                <div className="relative py-1">
                  <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-[#E7EDF3]" /></div>
                  <div className="relative flex justify-center"><span className="bg-white px-3 text-xs text-[#8491A0]">OU AVEC VOTRE EMAIL</span></div>
                </div>
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#F3F6FA] p-1">
                  <Button type="button" variant={method === 'password' ? 'default' : 'ghost'} className="h-10" onClick={() => { setMethod('password'); setError(''); setNotice(''); }} disabled={isLoading}>Mot de passe</Button>
                  <Button type="button" variant={method === 'code' ? 'default' : 'ghost'} className="h-10" onClick={() => { setMethod('code'); setError(''); setNotice(''); }} disabled={isLoading}>Code email</Button>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Adresse email</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input id="email" name="email" type="email" autoComplete="email" placeholder="votre@email.com" value={formData.email} onChange={handleChange} className="h-12 pl-10 bg-white border-[#DCE5EF] text-[#172B3A] placeholder:text-[#91A0AF] focus-visible:ring-[#D65B2A]" required disabled={isLoading || (method === 'code' && otpSent)} />
                  </div>
                </div>
                {method === 'password' ? (
                  <form onSubmit={handlePasswordSubmit} className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="password">Mot de passe</Label>
                        <Link to="/forgot-password" className="text-sm font-semibold text-[#C6532A] hover:underline">Mot de passe oublié ?</Link>
                      </div>
                      <div className="relative">
                        <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                        <Input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="••••••••" value={formData.password} onChange={handleChange} className="h-12 pl-10 pr-10 bg-white border-[#DCE5EF] text-[#172B3A] placeholder:text-[#91A0AF] focus-visible:ring-[#D65B2A]" required disabled={isLoading} />
                        <Button type="button" variant="ghost" size="sm" aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent" onClick={() => setShowPassword(!showPassword)} disabled={isLoading}>{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</Button>
                      </div>
                    </div>
                    <Button type="submit" className="h-12 w-full bg-[#D65B2A] text-white hover:bg-[#B94A20]" disabled={isLoading}>
                      {isLoading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Connexion en cours...</> : 'Se connecter'}
                    </Button>
                  </form>
                ) : (
                  <form onSubmit={otpSent ? handleVerifyCode : (e) => { e.preventDefault(); void handleSendCode(); }} className="space-y-4">
                    {otpSent && <div className="space-y-2">
                      <Label htmlFor="otp-code">Code de vérification</Label>
                      <div className="relative">
                        <KeyRound className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                        <Input id="otp-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" placeholder="123456" value={otpCode} onChange={(e) => { setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(''); }} className="h-12 pl-10 text-center text-lg tracking-[0.35em]" required disabled={isLoading} />
                      </div>
                    </div>}
                    <Button type="submit" className="h-12 w-full bg-[#D65B2A] text-white hover:bg-[#B94A20]" disabled={isLoading}>
                      {isLoading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Veuillez patienter...</> : otpSent ? 'Vérifier le code et se connecter' : 'Recevoir un code par email'}
                    </Button>
                    {otpSent && <div className="flex items-center justify-between text-sm">
                      <button type="button" className="font-semibold text-[#C6532A] hover:underline" onClick={() => { setOtpSent(false); setOtpCode(''); setNotice(''); }} disabled={isLoading}>Changer l’adresse</button>
                      <button type="button" className="font-semibold text-[#C6532A] hover:underline" onClick={() => void handleSendCode()} disabled={isLoading}>Renvoyer le code</button>
                    </div>}
                  </form>
                )}
              </CardContent>
              <CardFooter className="flex flex-col space-y-4">
                <div className="text-center text-sm"><span className="text-muted-foreground">Pas encore de compte ? </span><Link to="/register" className="font-semibold text-[#C6532A] hover:underline">S'inscrire</Link></div>
              </CardFooter>
            </Card>
          </div>
        </div>
        <Footer />
      </div>
    </>
  );
}

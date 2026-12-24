import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Eye, EyeOff, Mail, Lock, ArrowLeft, Loader as Loader2 } from 'lucide-react';
import { SEO } from '@/components/SEO';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, requestEmailOtp, verifyEmailOtp } = useAuth();
  
  const [formData, setFormData] = useState({
    email: (location.state as any)?.registeredEmail || '',
    password: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loginMethod, setLoginMethod] = useState<'password' | 'email-code'>('password');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // A protected route may request a redirect after successful authentication.
  const requestedPath = (location.state as any)?.from?.pathname as string | undefined;
  const registeredEmail = (location.state as any)?.registeredEmail as string | undefined;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
    setError('');
    if (e.target.name === 'email') {
      setOtpSent(false);
      setOtpCode('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      if (loginMethod === 'email-code') {
        if (!otpSent) {
          await requestEmailOtp(formData.email);
          setOtpSent(true);
          return;
        }
        const currentUser = await verifyEmailOtp(formData.email, otpCode);
        const profile = currentUser.profile;
        const defaultPath = profile?.role === 'admin' || profile?.is_admin ? '/admin' : '/dashboard';
        const safeRequestedPath =
          requestedPath && requestedPath !== '/dashboard' && requestedPath !== '/admin'
            ? requestedPath
            : undefined;
        navigate(safeRequestedPath || defaultPath, { replace: true });
        return;
      }

      const currentUser = await signIn(formData.email, formData.password);
      const profile = currentUser.profile;
      // Send every account to its own area. Professional account types share
      // the dashboard shell, which renders tools according to user_type.
      const defaultPath = profile?.role === 'admin' || profile?.is_admin ? '/admin' : '/dashboard';

      const safeRequestedPath =
        requestedPath && requestedPath !== '/dashboard' && requestedPath !== '/admin'
          ? requestedPath
          : undefined;

      navigate(safeRequestedPath || defaultPath, { replace: true });
    } catch (err: any) {
      // Log error for debugging (in production, use proper error tracking like Sentry)
      if (import.meta.env.DEV) {
        console.error('Login failed:', err.message);
      }
      setError(err.message || 'Email ou mot de passe incorrect');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <SEO
        title="Connexion - Mobile Morocco"
        description="Accédez à votre espace Mobile Morocco avec votre adresse email et votre mot de passe."
        noindex
      />
      <div className="auth-page min-h-screen overflow-x-hidden bg-[#F2F7FC] text-[#17212B]">
        <Navigation />
        <div className="container mx-auto max-w-6xl px-4 py-8 sm:py-12">
          <div className="mx-auto max-w-lg">
            <Button
              variant="ghost"
              className="mb-6"
              onClick={() => navigate('/')}
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Retour à l'accueil
            </Button>

            <Card className="overflow-hidden rounded-2xl border border-[#DFE8F1] bg-white shadow-[0_18px_55px_rgba(23,43,63,0.08)]">
              <CardHeader>
                <CardTitle className="text-2xl font-bold text-[#172B3A] sm:text-3xl">Bienvenue à nouveau</CardTitle>
                <CardDescription>
                  Connectez-vous à votre compte Mobile Morocco
                </CardDescription>
              </CardHeader>
              <form onSubmit={handleSubmit}>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-2">
                    <Button type="button" variant={loginMethod === 'password' ? 'default' : 'outline'} onClick={() => { setLoginMethod('password'); setOtpSent(false); setOtpCode(''); setError(''); }} disabled={isLoading}>
                      Mot de passe
                    </Button>
                    <Button type="button" variant={loginMethod === 'email-code' ? 'default' : 'outline'} onClick={() => { setLoginMethod('email-code'); setOtpSent(false); setOtpCode(''); setError(''); }} disabled={isLoading}>
                      Code par email
                    </Button>
                  </div>

                  {registeredEmail && !error && (
                    <Alert className="border-[#CDE7D8] bg-[#F0FAF4] text-[#245B3D]">
                      <AlertDescription>Votre compte a été créé. Consultez votre boîte mail pour confirmer votre adresse, puis connectez-vous.</AlertDescription>
                    </Alert>
                  )}
                  {error && (
                    <Alert variant="destructive">
                      <AlertDescription>{error}</AlertDescription>
                    </Alert>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="email"
                        name="email"
                        type="email"
                        placeholder="votre@email.com"
                        value={formData.email}
                        onChange={handleChange}
                        className="h-12 pl-10 bg-white border-[#DCE5EF] text-[#172B3A] placeholder:text-[#91A0AF] focus-visible:ring-[#D65B2A]"
                        required
                        disabled={isLoading}
                      />
                    </div>
                  </div>

                  {loginMethod === 'password' ? (
                                      <div className="space-y-2">
                                        <div className="flex items-center justify-between">
                                          <Label htmlFor="password">Mot de passe</Label>
                                          <Link
                                            to="/forgot-password"
                                            className="text-sm font-semibold text-[#C6532A] hover:underline"
                                          >
                                            Mot de passe oublié?
                                          </Link>
                                        </div>
                                        <div className="relative">
                                          <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                          <Input
                                            id="password"
                                            name="password"
                                            type={showPassword ? 'text' : 'password'}
                                            placeholder="••••••••"
                                            value={formData.password}
                                            onChange={handleChange}
                                            className="h-12 pl-10 pr-10 bg-white border-[#DCE5EF] text-[#172B3A] placeholder:text-[#91A0AF] focus-visible:ring-[#D65B2A]"
                                            required
                                            disabled={isLoading}
                                          />
                                          <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                                            onClick={() => setShowPassword(!showPassword)}
                                            disabled={isLoading}
                                          >
                                            {showPassword ? (
                                              <EyeOff className="h-4 w-4" />
                                            ) : (
                                              <Eye className="h-4 w-4" />
                                            )}
                                          </Button>
                                        </div>
                                      </div>
                  ) : (
                    <div className="space-y-3">
                      {otpSent ? (
                        <>
                          <Alert>
                            <AlertDescription>Un code de connexion a été envoyé à {formData.email.trim().toLowerCase()}. Saisissez-le ci-dessous.</AlertDescription>
                          </Alert>
                          <div className="space-y-2">
                            <Label htmlFor="email-code">Code reçu par email</Label>
                            <Input
                              id="email-code"
                              name="email-code"
                              type="text"
                              inputMode="numeric"
                              autoComplete="one-time-code"
                              maxLength={8}
                              placeholder="123456"
                              value={otpCode}
                              onChange={(event) => { setOtpCode(event.target.value.replace(/\\D/g, '').slice(0, 8)); setError(''); }}
                              className="h-12 text-center text-xl tracking-[0.35em]"
                              required
                              disabled={isLoading}
                            />
                          </div>
                        </>
                      ) : (
                        <p className="text-sm text-muted-foreground">Nous enverrons un code à usage unique à l’adresse email du compte existant. Cette méthode ne crée pas de nouveau compte.</p>
                      )}
                    </div>
                  )}
                </CardContent>

                <CardFooter className="flex flex-col space-y-4">
                  <Button
                    type="submit"
                    className="h-12 w-full bg-[#D65B2A] text-white hover:bg-[#B94A20]"
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        {loginMethod === 'email-code' && !otpSent ? 'Envoi du code...' : loginMethod === 'email-code' ? 'Vérification...' : 'Connexion en cours...'}
                      </>
                    ) : (
                      loginMethod === 'email-code' ? (otpSent ? 'Vérifier le code' : 'Envoyer le code') : 'Se connecter'
                    )}
                  </Button>
                  {loginMethod === 'email-code' && otpSent && (
                    <Button
                      type="button"
                      variant="ghost"
                      className="w-full"
                      disabled={isLoading}
                      onClick={async () => {
                        setIsLoading(true);
                        setError('');
                        try {
                          await requestEmailOtp(formData.email);
                          setOtpCode('');
                        } catch (err: any) {
                          setError(err.message || 'Impossible de renvoyer le code.');
                        } finally {
                          setIsLoading(false);
                        }
                      }}
                    >
                      Renvoyer un code
                    </Button>
                  )}

                  <div className="text-center text-sm">
                    <span className="text-muted-foreground">
                      Pas encore de compte?{' '}
                    </span>
                    <Link to="/register" className="font-semibold text-[#C6532A] hover:underline">
                      S'inscrire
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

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
import { PublicLayout } from '@/components/layout';
import { startGoogleAuth } from '@/lib/auth/google';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn } = useAuth();
  
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [showPassword, setShowPassword] = useState(false);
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
  };

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    setError('');
    try {
      await startGoogleAuth();
    } catch (err: any) {
      setError(err?.message || 'La connexion Google a échoué.');
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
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
        description="Connectez-vous à votre compte Mobile Morocco"
        noindex
      />
      <PublicLayout>
        <div className="auth-page min-h-screen bg-[#F7F5F0] text-[#17212B]">
        <div className="container mx-auto px-4 py-12">
          <div className="max-w-md mx-auto">
            <Button
              variant="ghost"
              className="mb-6"
              onClick={() => navigate('/')}
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Retour à l'accueil
            </Button>

            <Card>
              <CardHeader>
                <CardTitle className="text-2xl">Connexion</CardTitle>
                <CardDescription>
                  Connectez-vous à votre compte Mobile Morocco
                </CardDescription>
              </CardHeader>
              <form onSubmit={handleSubmit}>
                <CardContent className="space-y-4">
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
                        value={formData.email || registeredEmail || ''}
                        onChange={handleChange}
                        className="pl-10"
                        required
                        disabled={isLoading}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="password">Mot de passe</Label>
                      <Link
                        to="/forgot-password"
                        className="text-sm text-primary hover:underline"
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
                        className="pl-10 pr-10"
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
                </CardContent>

                <CardFooter className="flex flex-col space-y-4">
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Connexion en cours...
                      </>
                    ) : (
                      'Se connecter'
                    )}
                  </Button>

                  <div className="relative py-1 text-center text-xs text-muted-foreground">
                    <span className="bg-card px-3">ou continuer avec</span>
                  </div>
                  <Button type="button" variant="outline" className="w-full" onClick={handleGoogleLogin} disabled={isLoading}>
                    <span className="mr-2 font-semibold" aria-hidden="true">G</span>
                    Continuer avec Google
                  </Button>
                  <div className="text-center text-sm">
                    <span className="text-muted-foreground">
                      Pas encore de compte?{' '}
                    </span>
                    <Link to="/register" className="text-primary hover:underline">
                      S'inscrire
                    </Link>
                  </div>
                </CardFooter>
              </form>
            </Card>
          </div>
        </div>
        </div>
      </PublicLayout>
    </>
  );
}

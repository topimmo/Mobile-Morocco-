import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Lock, Loader as Loader2, CheckCircle2 } from 'lucide-react';
import { SEO } from '@/components/SEO';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (password !== confirmation) {
      setError('Les mots de passe ne correspondent pas.');
      return;
    }
    setLoading(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de modifier le mot de passe. Demandez un nouveau lien.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <SEO title="Réinitialiser le mot de passe - Mobile Morocco" description="Choisissez un nouveau mot de passe pour votre compte."
        noindex />
      <div className="auth-page min-h-screen bg-[#F7F5F0] text-[#17212B]">
        <Navigation />
        <main className="container mx-auto px-4 py-12">
          <Card className="mx-auto max-w-md">
            <CardHeader>
              <CardTitle className="text-2xl">Nouveau mot de passe</CardTitle>
              <CardDescription>Choisissez un mot de passe sécurisé pour votre compte.</CardDescription>
            </CardHeader>
            <form onSubmit={handleSubmit}>
              <CardContent className="space-y-4">
                {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
                {success ? (
                  <Alert><CheckCircle2 className="h-4 w-4" /><AlertDescription>Votre mot de passe a été modifié. Vous pouvez maintenant vous connecter.</AlertDescription></Alert>
                ) : (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="new-password">Nouveau mot de passe</Label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                        <Input id="new-password" type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="pl-10" required minLength={8} disabled={loading} />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="confirm-password">Confirmer le mot de passe</Label>
                      <Input id="confirm-password" type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required minLength={8} disabled={loading} />
                    </div>
                  </>
                )}
              </CardContent>
              <CardFooter className="flex flex-col gap-3">
                {success ? (
                  <Button type="button" className="w-full" onClick={() => navigate('/login', { replace: true })}>Aller à la connexion</Button>
                ) : (
                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Mise à jour...</> : 'Enregistrer le nouveau mot de passe'}
                  </Button>
                )}
                <Link to="/login" className="text-sm text-primary hover:underline">Retour à la connexion</Link>
              </CardFooter>
            </form>
          </Card>
        </main>
        <Footer />
      </div>
    </>
  );
}

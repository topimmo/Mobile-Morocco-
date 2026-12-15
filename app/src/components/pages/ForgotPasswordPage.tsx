import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { KeyRound, ArrowLeft } from 'lucide-react';
import { SEO } from '@/components/SEO';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';

export function ForgotPasswordPage() {
  const navigate = useNavigate();

  return (
    <>
      <SEO
        title="Connexion par code e-mail - Mobile Morocco"
        description="Accédez à Mobile Morocco avec un code de vérification à usage unique."
        noindex
      />
      <div className="auth-page min-h-screen bg-[#F7F5F0] text-[#17212B]">
        <Navigation />
        <main className="container mx-auto px-4 py-12">
          <div className="mx-auto max-w-md">
            <Button variant="ghost" className="mb-6" onClick={() => navigate('/login')}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Retour à la connexion
            </Button>
            <Card>
              <CardHeader>
                <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF1E9] text-[#C6532A]">
                  <KeyRound className="h-5 w-5" />
                </div>
                <CardTitle className="text-2xl">Plus besoin de réinitialiser un mot de passe</CardTitle>
                <CardDescription>
                  Mobile Morocco utilise désormais un code de vérification à 6 chiffres envoyé par e-mail.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-6 text-muted-foreground">
                  Saisissez votre adresse e-mail sur la page de connexion. Nous vous enverrons un code temporaire pour accéder à votre compte existant.
                </p>
              </CardContent>
              <CardFooter>
                <Button className="w-full bg-[#D65B2A] text-white hover:bg-[#B94A20]" onClick={() => navigate('/login')}>
                  Recevoir un code de connexion
                </Button>
              </CardFooter>
            </Card>
          </div>
        </main>
        <Footer />
      </div>
    </>
  );
}

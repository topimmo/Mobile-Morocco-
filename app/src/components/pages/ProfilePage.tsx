import { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import { SEO } from '@/components/SEO';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { User, Mail, Phone, MapPin, Shield, Loader as Loader2, Camera, LayoutDashboard } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { CitySelector, NeighborhoodAutocomplete } from '@/components/search';
import { invalidateHomepageCache } from '@/lib/cache';

export function ProfilePage() {
  const { user, loading: authLoading, signOut, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  
  const [profileData, setProfileData] = useState({
    full_name: '',
    email: '',
    phone: '',
    city_id: '',
    neighborhood_id: '',
  });

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/login', { state: { from: { pathname: '/profile' } } });
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    setAvatarUrl(user?.profile?.avatar_url || null);
  }, [user?.profile?.avatar_url]);

  useEffect(() => {
    if (user?.profile) {
      setProfileData({
        full_name: user.profile.full_name || '',
        email: user.email || '',
        phone: user.profile.phone || '',
        city_id: user.profile.city_id || '',
        neighborhood_id: user.profile.neighborhood_id || '',
      });
    }
  }, [user]);

  const handleAvatarChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !user?.id) return;
    setIsLoading(true);
    setMessage(null);
    try {
      const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
      if (!allowedTypes.includes(file.type)) throw new Error('Choisissez une image JPG, PNG ou WebP.');
      if (file.size > 5 * 1024 * 1024) throw new Error('La taille maximale de la photo est de 5 Mo.');
      const formData = new FormData();
      formData.append('file', file, file.name || 'profile-photo');
      const { data: uploadData, error: uploadError } = await supabase.functions.invoke('profile-avatar-upload', {
        body: formData,
      });
      if (uploadError) {
        const details = uploadError instanceof Error ? uploadError.message : 'Erreur du service de stockage.';
        throw new Error(details === 'Failed to fetch'
          ? 'Connexion au service photo impossible. Vérifiez votre réseau puis réessayez.'
          : details);
      }
      if (!uploadData?.success || !uploadData?.avatarUrl) {
        throw new Error(uploadData?.detail || uploadData?.error || 'Le serveur n’a pas confirmé l’enregistrement de la photo.');
      }
      await refreshProfile();
      setAvatarUrl(uploadData.avatarUrl);

      // Mirror only the avatar URL into the owner's public store gallery.
      // Public visitors can read store_images for approved stores, while profiles remain private.
      const { data: ownedStores, error: storeLookupError } = await supabase
        .from('stores')
        .select('id')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1);
      if (storeLookupError) {
        console.warn('Seller avatar sync: store lookup failed:', storeLookupError);
      } else if (ownedStores?.[0]?.id) {
        const storeId = ownedStores[0].id;
        const marker = 'صورة الملف الشخصي';
        const { data: existingAvatar, error: avatarLookupError } = await supabase
          .from('store_images')
          .select('id')
          .eq('store_id', storeId)
          .eq('alt_text_ar', marker)
          .maybeSingle();
        if (avatarLookupError) {
          console.warn('Seller avatar sync: existing image lookup failed:', avatarLookupError);
        } else if (existingAvatar?.id) {
          const { error: avatarUpdateError } = await supabase.from('store_images').update({
            image_url: uploadData.avatarUrl,
            alt_text_fr: 'Photo de profil du vendeur',
            sort_order: -1,
            is_cover: false,
          }).eq('id', existingAvatar.id);
          if (avatarUpdateError) console.warn('Seller avatar sync: update failed:', avatarUpdateError);
        } else {
          const { error: avatarInsertError } = await supabase.from('store_images').insert({
            store_id: storeId,
            image_url: uploadData.avatarUrl,
            alt_text_ar: marker,
            alt_text_fr: 'Photo de profil du vendeur',
            sort_order: -1,
            is_cover: false,
          });
          if (avatarInsertError) console.warn('Seller avatar sync: insert failed:', avatarInsertError);
        }
      }
      invalidateHomepageCache();
      setMessage({ type: 'success', text: 'Photo de profil mise à jour.' });
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Impossible de mettre à jour la photo.' });
    } finally {
      setIsLoading(false);
      event.target.value = '';
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setProfileData({
      ...profileData,
      [e.target.name]: e.target.value
    });
    setMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage(null);

    try {
      if (!user?.id) {
        throw new Error('Utilisateur non connecté');
      }

      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: profileData.full_name,
          phone: profileData.phone,
          city_id: profileData.city_id || null,
          neighborhood_id: profileData.neighborhood_id || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);

      if (error) throw error;
      await refreshProfile();

      setMessage({ type: 'success', text: 'Profil mis à jour avec succès!' });
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Erreur lors de la mise à jour du profil' });
    } finally {
      setIsLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="auth-page min-h-screen bg-[#F7F5F0] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const isAdmin = user.profile?.role === 'admin' || user.profile?.is_admin === true;
  const accountType = user.profile?.user_type || (user.profile?.role === 'merchant' ? 'seller' : user.profile?.role === 'agent' ? 'technician' : undefined);
  const accountDashboardPath = isAdmin ? '/admin' : '/dashboard';

  const initials = user.profile?.full_name
    ?.split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'U';

  return (
    <>
      <SEO
        title="Mon Profil - Mobile Morocco"
        description="Gérez votre profil Mobile Morocco"
        noindex
      />
      <div className="auth-page min-h-screen bg-[#F7F5F0] text-[#17212B]">
        <Navigation />
        <div className="container mx-auto px-4 py-12">
          <div className="max-w-4xl mx-auto">
            <div className="mb-8">
              <h1 className="text-3xl font-bold">Mon Profil</h1>
              <p className="text-muted-foreground mt-2">
                Gérez vos informations personnelles
              </p>
            </div>

            {accountDashboardPath && (
              <div className="mb-6">
                <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => navigate(accountDashboardPath)}>
                  <LayoutDashboard className="mr-2 h-4 w-4" />
                  {isAdmin ? 'Accéder au panneau d’administration' : accountType === 'visitor' ? 'Accéder à mon espace personnel' : 'Accéder à mon tableau de bord'}
                </Button>
              </div>
            )}

            <Tabs defaultValue="profile" className="space-y-6">
              <TabsList className="grid w-full grid-cols-2 lg:w-[400px]">
                <TabsTrigger value="profile">Profil</TabsTrigger>
                <TabsTrigger value="security">Sécurité</TabsTrigger>
              </TabsList>

              <TabsContent value="profile">
                <Card>
                  <CardHeader>
                    <CardTitle>Informations personnelles</CardTitle>
                    <CardDescription>
                      Mettez à jour vos informations de profil
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {message && (
                      <Alert variant={message.type === 'error' ? 'destructive' : 'default'}>
                        <AlertDescription>{message.text}</AlertDescription>
                      </Alert>
                    )}

                    <div className="flex items-center space-x-4">
                      <Avatar className="h-20 w-20">
                        <AvatarImage src={avatarUrl || undefined} onError={() => setAvatarUrl(null)} />
                        <AvatarFallback className="text-lg">{initials}</AvatarFallback>
                      </Avatar>
                      <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleAvatarChange} />
                      <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} disabled={isLoading}>
                        <Camera className="mr-2 h-4 w-4" />
                        {isLoading ? 'Mise à jour...' : 'Changer la photo'}
                      </Button>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="full_name">Nom complet</Label>
                        <div className="relative">
                          <User className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                          <Input
                            id="full_name"
                            name="full_name"
                            value={profileData.full_name}
                            onChange={handleChange}
                            className="pl-10"
                            placeholder="Votre nom complet"
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="email">Email</Label>
                        <div className="relative">
                          <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                          <Input
                            id="email"
                            name="email"
                            type="email"
                            value={profileData.email}
                            disabled
                            className="pl-10 bg-muted"
                          />
                        </div>
                        <p className="text-sm text-muted-foreground">
                          L'email ne peut pas être modifié
                        </p>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="phone">Téléphone</Label>
                        <div className="relative">
                          <Phone className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                          <Input
                            id="phone"
                            name="phone"
                            type="tel"
                            value={profileData.phone}
                            onChange={handleChange}
                            className="pl-10"
                            placeholder="+212 6XX XXX XXX"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Ville</Label>
                          <CitySelector value={profileData.city_id || undefined} onChange={(cityId) => setProfileData(current => ({ ...current, city_id: cityId, neighborhood_id: '' }))} language="fr" />
                        </div>
                        <div className="space-y-2">
                          <Label>Quartier</Label>
                          {profileData.city_id ? (
                            <NeighborhoodAutocomplete cityId={profileData.city_id} value={profileData.neighborhood_id || undefined} onChange={(neighborhoodId) => setProfileData(current => ({ ...current, neighborhood_id: neighborhoodId }))} language="fr" userId={user.id} />
                          ) : (
                            <p className="text-sm text-muted-foreground">Choisissez d’abord une ville.</p>
                          )}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="role">Rôle</Label>
                        <div className="relative">
                          <Shield className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                          <Input
                            id="role"
                            value={user.profile?.role || 'user'}
                            disabled
                            className="pl-10 bg-muted capitalize"
                          />
                        </div>
                      </div>

                      <div className="pt-4">
                        <Button type="submit" disabled={isLoading}>
                          {isLoading ? (
                            <>
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              Mise à jour...
                            </>
                          ) : (
                            'Enregistrer les modifications'
                          )}
                        </Button>
                      </div>
                    </form>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="security">
                <Card>
                  <CardHeader>
                    <CardTitle>Sécurité</CardTitle>
                    <CardDescription>
                      Gérez vos paramètres de sécurité
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <h3 className="font-medium mb-2">Mot de passe</h3>
                      <p className="text-sm text-muted-foreground mb-4">
                        Il est recommandé de changer votre mot de passe régulièrement
                      </p>
                      <Button variant="outline" onClick={() => navigate('/forgot-password')}>
                        Changer le mot de passe
                      </Button>
                    </div>

                    <div className="pt-4 border-t">
                      <h3 className="font-medium mb-2">Sessions actives</h3>
                      <p className="text-sm text-muted-foreground mb-4">
                        Vous êtes actuellement connecté sur cet appareil
                      </p>
                      <Button variant="outline" onClick={async () => {
                        try {
                          await signOut();
                          navigate('/login', { replace: true });
                        } catch (err: any) {
                          setMessage({ type: 'error', text: err.message || 'Erreur lors de la déconnexion' });
                        }
                      }}>
                        Se déconnecter
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>
        <Footer />
      </div>
    </>
  );
}

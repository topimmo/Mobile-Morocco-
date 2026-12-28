import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { User, Store, Wrench, Settings, Eye, EyeOff, Mail, Lock, Phone, MapPin, Building, ChevronRight, ChevronLeft, TriangleAlert as AlertTriangle, Check, Loader as Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { UserType, USER_TYPES, MOROCCAN_CITIES } from '@/types/user';
import { registerAccount } from '@/lib/supabase/registration';
import { toast } from '@/components/ui/use-toast';

const userTypeSummaries: Record<UserType, string> = {
  repair_shop: 'Présentez votre atelier et recevez des demandes de réparation.',
  seller: 'Créez votre boutique et publiez vos produits.',
  technician: 'Proposez vos compétences et vos prestations techniques.',
  advertiser: 'Présentez votre marque et gérez vos campagnes sponsorisées.',
  visitor: 'Parcourez les annonces, comparez et contactez les vendeurs.',
};

const userTypeIcons: Record<UserType, React.ComponentType<{ className?: string }>> = {
  'repair_shop': Wrench,
  'seller': Store,
  'technician': Settings,
  'advertiser': Eye,
  'visitor': User,
};

export function RegisterPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [userType, setUserType] = useState<UserType | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    displayName: '',
    shopName: '',
    city: '',
    phone: '',
    whatsapp: '',
    description: '',
  });

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Clear error for this field when user starts typing
    if (errors[field]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  const handleUserTypeSelect = (type: UserType) => {
    setUserType(type);
    setStep(2);
  };

  const validateAccountStep = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (!formData.email.trim()) nextErrors.email = "L'adresse email est requise";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) nextErrors.email = "Format d'email invalide";
    if (!formData.password) nextErrors.password = 'Le mot de passe est requis';
    else if (formData.password.length < 8) nextErrors.password = '8 caractères minimum';
    if (!formData.confirmPassword) nextErrors.confirmPassword = 'Confirmez votre mot de passe';
    else if (formData.password !== formData.confirmPassword) nextErrors.confirmPassword = 'Les mots de passe ne correspondent pas';
    setErrors(prev => {
      const next = { ...prev };
      (['email', 'password', 'confirmPassword'] as const).forEach(field => {
        if (nextErrors[field]) next[field] = nextErrors[field];
        else delete next[field];
      });
      return next;
    });
    return Object.keys(nextErrors).length === 0;
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    // Step 2 validation: Account Details
    if (!formData.email) {
      newErrors.email = 'L\'email est requis';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Format d\'email invalide';
    }

    if (!formData.password) {
      newErrors.password = 'Le mot de passe est requis';
    } else if (formData.password.length < 8) {
      newErrors.password = 'Le mot de passe doit contenir au moins 8 caractères';
    }

    if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Les mots de passe ne correspondent pas';
    }

    // Step 3 validation: Professional Information
    if (userType !== 'visitor' && !formData.displayName.trim()) {
      newErrors.displayName = 'Le nom complet est requis';
    }

    if ((userType === 'repair_shop' || userType === 'seller' || userType === 'advertiser') && !formData.shopName) {
      newErrors.shopName = 'Le nom de l\'entreprise est requis';
    }

    if (userType !== 'visitor' && !formData.city) {
      newErrors.city = 'La ville est requise';
    }

    if (userType !== 'visitor' && !formData.phone) {
      newErrors.phone = 'Le numéro de téléphone est requis';
    } else if (formData.phone.trim() && !/^(?:\+212|00212|0)[5-7]\d{8}$/.test(formData.phone.replace(/[\s.\-()]/g, ''))) {
      newErrors.phone = 'Numéro marocain invalide (ex: +212 6XX-XXXXXX ou 06XXXXXXXX)';
    }

    setErrors(newErrors);
    
    if (Object.keys(newErrors).length > 0) {
      console.log('❌ Form validation failed', newErrors);
    }
    
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {

    // Validate form
    if (!validateForm()) {
      // Errors state is set asynchronously, so recompute the list for the toast
      const missing: string[] = [];
      if (!formData.email) missing.push('email');
      if (!formData.password || formData.password.length < 8) missing.push('mot de passe (8 caractères min.)');
      if (formData.password !== formData.confirmPassword) missing.push('confirmation du mot de passe');
      if (userType !== 'visitor' && !formData.displayName.trim()) missing.push('nom complet');
      if ((userType === 'repair_shop' || userType === 'seller' || userType === 'advertiser') && !formData.shopName) missing.push("nom de l'entreprise");
      if (userType !== 'visitor' && !formData.city) missing.push('ville');
      if (userType !== 'visitor' && !formData.phone) missing.push('téléphone');
      else if (formData.phone.trim() && !/^(?:\+212|00212|0)[5-7]\d{8}$/.test(formData.phone.replace(/[\s.\-()]/g, ''))) missing.push('téléphone valide');
      toast({
        title: 'Erreur de validation',
        description: missing.length ? `À corriger : ${missing.join(', ')}` : 'Veuillez corriger les erreurs dans le formulaire',
        variant: 'destructive',
      });
      return;
    }

    if (!userType) {
      toast({
        title: 'Erreur',
        description: 'Veuillez sélectionner un type de compte',
        variant: 'destructive',
      });
      return;
    }

    setIsLoading(true);

    try {
      const { session } = await registerAccount({
        email: formData.email.trim(),
        password: formData.password,
        userType,
        fullName: formData.displayName,
        phone: formData.phone,
        city: formData.city,
        shopName: formData.shopName,
        whatsapp: formData.whatsapp,
        description: formData.description,
      });

      // Show success message
      toast({
        title: 'Compte créé avec succès!',
        description: session
          ? 'Votre compte est prêt. Redirection...'
          : 'Vérifiez votre boîte mail pour confirmer votre adresse avant de vous connecter.',
      });

      // Supabase may require email confirmation. Do not send an unverified,
      // unauthenticated user into a protected dashboard.
      if (!session) {
        navigate('/login', { replace: true, state: { registeredEmail: formData.email } });
        return;
      }

      // Route by the selected account type. Only existing dashboard routes are used.
      switch (userType) {
        case 'repair_shop':
        case 'seller':
        case 'technician':
        case 'advertiser':
        case 'visitor':
        default:
          navigate('/dashboard', { replace: true });
          break;
      }

    } catch (error: unknown) {
      if (import.meta.env.DEV) console.error('❌ Registration failed:', error);
      
      // Display error to user
      const errorMessage = error instanceof Error ? error.message : 'Une erreur est survenue lors de l\'inscription. Veuillez réessayer.';
      toast({
        title: 'Erreur d\'inscription',
        description: errorMessage,
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const showShopName = userType === 'repair_shop' || userType === 'seller' || userType === 'advertiser';

  return (
    <div className="auth-page min-h-screen overflow-x-hidden bg-[#F2F7FC] text-[#17212B]">
      {/* Legal Disclaimer Banner */}
      <div className="bg-yellow-500/10 border-b border-yellow-500/20">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center gap-3 text-sm">
            <AlertTriangle className="h-5 w-5 text-yellow-400 flex-shrink-0" />
            <p className="text-yellow-200">
              <strong>Important:</strong> Mobile Maroc est une plateforme d'annonces uniquement. 
              Nous ne gérons aucune transaction ou paiement.
            </p>
          </div>
        </div>
      </div>

      <div className="container mx-auto max-w-6xl px-4 py-7 sm:py-10">
        <div className="mx-auto max-w-3xl">
          <div className="mb-7 flex items-center justify-between gap-3">
            <Link to="/" className="flex min-w-0 items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D65B2A]">
              <img src="/brand-mark.svg" alt="Mobile Morocco" className="h-10 w-10 shrink-0 rounded-xl" />
              <span className="truncate text-base font-bold text-[#172B3A] sm:text-lg">Mobile Morocco</span>
            </Link>
            <Link to="/login" className="shrink-0 text-sm font-semibold text-[#C6532A] hover:underline">J'ai déjà un compte</Link>
          </div>
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="mb-2 text-3xl font-bold tracking-tight text-[#172B3A] sm:text-4xl">Créer votre compte</h1>
            <p className="text-sm text-[#657487] sm:text-base">Choisissez votre espace, puis renseignez vos coordonnées en quelques étapes.</p>
          </div>

          {/* Progress Steps */}
          <div className="mb-3 flex items-center justify-center gap-2 sm:gap-4" aria-label="Étapes de création du compte">
            {[1, 2, 3].map((s) => (
              <div key={s} className="flex items-center">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold ${
                  step >= s ? 'bg-[#D65B2A] text-white shadow-sm' : 'bg-[#E8EEF5] text-[#66778A]'
                }`}>
                  {step > s ? <Check className="h-5 w-5" /> : s}
                </div>
                {s < 3 && (
                  <div className={`h-1 w-8 rounded-full sm:w-16 ${step > s ? 'bg-[#D65B2A]' : 'bg-[#E3EAF2]'}`} />
                )}
              </div>
            ))}
          </div>

          <div className="mb-7 grid grid-cols-3 gap-1 text-center text-[11px] font-semibold sm:text-sm">
            {['Type de compte', 'Identifiants', 'Vos coordonnées'].map((label, index) => (
              <span key={label} className={step === index + 1 ? 'text-[#C6532A]' : step > index + 1 ? 'text-[#315D4B]' : 'text-[#8491A0]'}>{label}</span>
            ))}
          </div>

          {/* Form Content */}
          <div className="glass-card rounded-2xl border border-[#DFE8F1] bg-white p-4 shadow-[0_18px_55px_rgba(23,43,63,0.08)] sm:p-7 md:p-8">
            {/* Step 1: Select User Type */}
            {step === 1 && (
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-6"
              >
                <div className="mb-5">
                  <h2 className="text-xl font-bold text-[#172B3A] sm:text-2xl">Quel type de compte souhaitez-vous créer ?</h2>
                  <p className="mt-2 text-sm leading-6 text-[#657487]">Sélectionnez le profil qui correspond à votre activité. Vous pourrez compléter votre espace ensuite.</p>
                </div>
                
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {(Object.entries(USER_TYPES) as [UserType, typeof USER_TYPES[UserType]][]).map(([type, info]) => {
                    const Icon = userTypeIcons[type];
                    return (
                      <motion.button
                        key={type}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => handleUserTypeSelect(type)}
                        className="group flex w-full min-w-0 items-center gap-3 rounded-2xl border border-[#DCE5EF] bg-white p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#D65B2A] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D65B2A] sm:gap-4 sm:p-5"
                      >
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FFF1E9] sm:h-14 sm:w-14">
                          <Icon className="h-6 w-6 text-[#D65B2A] sm:h-7 sm:w-7" />
                        </div>
                        <div className="flex-1">
                          <h4 className="font-bold text-base text-[#172B3A] sm:text-lg">{info.label.fr}</h4>
                          <p className="mt-1 text-sm leading-5 text-[#657487]">{userTypeSummaries[type]}</p>
                          <div className="mt-2"><Badge variant="outline" className="border-[#E8D4C8] bg-[#FFF8F4] text-xs text-[#A64C2A]">{type === 'visitor' ? 'Compte personnel' : 'Compte professionnel'}</Badge></div>
                        </div>
                        <ChevronRight className="h-5 w-5 shrink-0 text-[#A0AAB6] transition-transform group-hover:translate-x-1 group-hover:text-[#D65B2A]" />
                      </motion.button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* Step 2: Account Details */}
            {step === 2 && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-6"
              >
                <div className="flex items-center gap-4 mb-6">
                  <Button variant="ghost" size="icon" onClick={() => setStep(1)}>
                    <ChevronLeft className="h-5 w-5" />
                  </Button>
                  <div><h2 className="text-xl font-bold text-[#172B3A]">Vos identifiants</h2><p className="mt-1 text-sm text-[#657487]">Ces informations vous permettront de vous connecter.</p></div>
                </div>
                
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="email">Adresse email</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="email"
                        autoComplete="email"
                        required
                        type="email"
                        value={formData.email}
                        onChange={(e) => handleInputChange('email', e.target.value)}
                        className={`h-12 pl-10 bg-white border-[#DCE5EF] text-[#172B3A] placeholder:text-[#91A0AF] focus-visible:ring-[#D65B2A] ${errors.email ? 'border-red-500' : ''}`}
                        placeholder="votre@email.com"
                      />
                    </div>
                    {errors.email && (
                      <p className="text-sm text-red-500">{errors.email}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="password">Mot de passe <span className="font-normal text-[#7B8998]">(8 caractères minimum)</span></Label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="password"
                          autoComplete="new-password"
                          required
                          type={showPassword ? 'text' : 'password'}
                          value={formData.password}
                          onChange={(e) => handleInputChange('password', e.target.value)}
                          className={`h-12 pl-10 pr-10 bg-white border-[#DCE5EF] text-[#172B3A] placeholder:text-[#91A0AF] focus-visible:ring-[#D65B2A] ${errors.password ? 'border-red-500' : ''}`}
                        />
                      <button type="button" aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} onClick={() => setShowPassword(value => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#718096] hover:text-[#172B3A]">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                      </div>
                      {errors.password && (
                        <p className="text-sm text-red-500">{errors.password}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="confirmPassword">Confirmer le mot de passe</Label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="confirmPassword"
                          autoComplete="new-password"
                          required
                          type="password"
                          value={formData.confirmPassword}
                          onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
                          className={`h-12 pl-10 bg-white border-[#DCE5EF] text-[#172B3A] placeholder:text-[#91A0AF] focus-visible:ring-[#D65B2A] ${errors.confirmPassword ? 'border-red-500' : ''}`}
                        />
                      </div>
                      {errors.confirmPassword && (
                        <p className="text-sm text-red-500">{errors.confirmPassword}</p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-3 pt-4 sm:flex-row">
                  <Button variant="outline" onClick={() => setStep(1)} className="flex-1 border-[#DCE5EF]">
                    Retour
                  </Button>
                  <Button onClick={() => { if (validateAccountStep()) setStep(3); }} className="h-12 flex-1 bg-[#D65B2A] text-white hover:bg-[#B94A20]">
                    Suivant <ChevronRight className="ml-2 h-4 w-4" />
                  </Button>
                  {userType === 'visitor' && (
                    <Button onClick={handleSubmit} disabled={isLoading} className="h-12 flex-1 bg-[#315D4B] text-white hover:bg-[#244735]">
                      {isLoading ? 'Création en cours...' : 'Créer un compte rapidement'}
                    </Button>
                  )}
                </div>
              </motion.div>
            )}

            {/* Step 3: Business Details */}
            {step === 3 && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-6"
              >
                <div className="flex items-center gap-4 mb-6">
                  <Button variant="ghost" size="icon" onClick={() => setStep(2)}>
                    <ChevronLeft className="h-5 w-5" />
                  </Button>
                  <div><h2 className="text-xl font-bold text-[#172B3A]">Vos coordonnées</h2><p className="mt-1 text-sm text-[#657487]">Quelques informations pour compléter votre profil.</p></div>
                </div>
                
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="displayName">{userType === 'visitor' ? 'Nom complet (facultatif)' : 'Nom complet'}</Label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="displayName"
                        value={formData.displayName}
                        onChange={(e) => handleInputChange('displayName', e.target.value)}
                        className={`h-12 pl-10 bg-white border-[#DCE5EF] text-[#172B3A] placeholder:text-[#91A0AF] focus-visible:ring-[#D65B2A] ${errors.displayName ? 'border-red-500' : ''}`}
                        placeholder="Votre nom"
                      />
                    </div>
                    {errors.displayName && (
                      <p className="text-sm text-red-500">{errors.displayName}</p>
                    )}
                  </div>

                  {showShopName && (
                    <div className="space-y-2">
                      <Label htmlFor="shopName">Nom de l'entreprise / boutique / atelier</Label>
                      <div className="relative">
                        <Building className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="shopName"
                          value={formData.shopName}
                          onChange={(e) => handleInputChange('shopName', e.target.value)}
                          className={`h-12 pl-10 bg-white border-[#DCE5EF] text-[#172B3A] placeholder:text-[#91A0AF] focus-visible:ring-[#D65B2A] ${errors.shopName ? 'border-red-500' : ''}`}
                          placeholder={userType === 'advertiser' ? 'Nom de votre entreprise ou marque' : 'Nom de votre boutique / atelier'}
                        />
                      </div>
                      {errors.shopName && (
                        <p className="text-sm text-red-500">{errors.shopName}</p>
                      )}
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label>{userType === 'visitor' ? 'Ville (facultatif)' : 'Ville'}</Label>
                    <Select value={formData.city} onValueChange={(v) => handleInputChange('city', v)}>
                      <SelectTrigger className={`h-12 bg-white border-[#DCE5EF] text-[#172B3A] focus:ring-[#D65B2A] ${errors.city ? 'border-red-500' : ''}`}>
                        <MapPin className="h-4 w-4 mr-2" />
                        <SelectValue placeholder="Sélectionnez votre ville" />
                      </SelectTrigger>
                      <SelectContent>
                        {MOROCCAN_CITIES.map((city) => (
                          <SelectItem key={city} value={city}>{city}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {errors.city && (
                      <p className="text-sm text-red-500">{errors.city}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="phone">{userType === 'visitor' ? 'Téléphone (facultatif)' : 'Téléphone'}</Label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="phone"
                          value={formData.phone}
                          onChange={(e) => handleInputChange('phone', e.target.value)}
                          className={`h-12 pl-10 bg-white border-[#DCE5EF] text-[#172B3A] placeholder:text-[#91A0AF] focus-visible:ring-[#D65B2A] ${errors.phone ? 'border-red-500' : ''}`}
                          placeholder="+212 6XX-XXXXXX"
                        />
                      </div>
                      {errors.phone && (
                        <p className="text-sm text-red-500">{errors.phone}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="whatsapp">WhatsApp (optionnel)</Label>
                      <Input
                        id="whatsapp"
                        value={formData.whatsapp}
                        onChange={(e) => handleInputChange('whatsapp', e.target.value)}
                        className="h-12 bg-white border-[#DCE5EF] text-[#172B3A] placeholder:text-[#91A0AF] focus-visible:ring-[#D65B2A]"
                        placeholder="+212 6XX-XXXXXX"
                      />
                    </div>
                  </div>

                  {userType !== 'visitor' && (
                    <div className="space-y-2">
                      <Label htmlFor="description">Description de votre activité</Label>
                      <Textarea
                        id="description"
                        value={formData.description}
                        onChange={(e) => handleInputChange('description', e.target.value)}
                        placeholder="Décrivez vos services ou produits..."
                        className="min-h-[110px] bg-white border-[#DCE5EF] text-[#172B3A] placeholder:text-[#91A0AF] focus-visible:ring-[#D65B2A]"
                      />
                    </div>
                  )}

                  {/* Disclaimer */}
                  <div className="flex items-start gap-3 p-4 rounded-xl bg-yellow-500/10 border border-yellow-500/20">
                    <AlertTriangle className="h-5 w-5 text-yellow-400 flex-shrink-0 mt-0.5" />
                    <p className="text-sm leading-6 text-[#85551A]">
                      En vous inscrivant, vous acceptez que Mobile Maroc est une plateforme d'annonces uniquement 
                      et ne participe à aucune transaction commerciale, paiement ou livraison.
                    </p>
                  </div>
                </div>

                <div className="flex gap-3 pt-4">
                  <Button 
                    variant="outline" 
                    onClick={() => setStep(2)} 
                    className="flex-1 border-white/10"
                    disabled={isLoading}
                  >
                    Retour
                  </Button>
                  <Button 
                    onClick={handleSubmit} 
                    className="flex-1 bg-primary"
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Création en cours...
                      </>
                    ) : (
                      'Créer mon compte'
                    )}
                  </Button>
                </div>
              </motion.div>
            )}
          </div>

          {/* Login Link */}
          <div className="text-center mt-6">
            <p className="text-muted-foreground">
              Déjà un compte?{' '}
              <Link to="/login" className="font-semibold text-[#C6532A] hover:underline">Se connecter</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// Badge component for permissions (if not imported)
function Badge({ children, variant, className }: { children: React.ReactNode; variant?: string; className?: string }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs ${
      variant === 'outline' ? 'border border-white/20 text-muted-foreground' : 'bg-primary/20 text-primary'
    } ${className}`}>
      {children}
    </span>
  );
  }

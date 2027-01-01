import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  User, Store, Wrench, Settings, Megaphone, Eye, EyeOff, Mail, Lock,
  Phone, MapPin, Building, AlertTriangle, Check, Loader2, ShieldCheck,
} from 'lucide-react';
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
import { UserType, MOROCCAN_CITIES } from '@/types/user';
import { registerAccount } from '@/lib/supabase/registration';
import { toast } from '@/components/ui/use-toast';

interface RoleOption {
  type: UserType;
  title: string;
  short: string;
  badge: string;
  icon: React.ComponentType<{ className?: string }>;
}

// Ordered by real user intent so account types are understood before choosing.
// Note: user_type is protected in the database and cannot be changed by the user after signup.
const ROLE_OPTIONS: RoleOption[] = [
  { type: 'seller', title: 'Vendeur / Boutique', short: 'Publier et vendre vos produits', badge: 'Pro', icon: Store },
  { type: 'repair_shop', title: 'Atelier de réparation', short: 'Présenter l’atelier et recevoir des clients', badge: 'Pro', icon: Wrench },
  { type: 'technician', title: 'Technicien indépendant', short: 'Proposer vos services techniques', badge: 'Pro', icon: Settings },
  { type: 'advertiser', title: 'Annonceur / Marque', short: 'Lancer des campagnes sponsorisées', badge: 'Pro', icon: Megaphone },
  { type: 'visitor', title: 'Visiteur (Acheteur)', short: 'Consulter les annonces et contacter les vendeurs', badge: 'Personnel · sans publication', icon: User },
];

const shopNameLabels: Partial<Record<UserType, { label: string; placeholder: string }>> = {
  repair_shop: { label: 'Nom de l’atelier', placeholder: 'Ex: Atelier Atlas Télécom' },
  seller: { label: 'Nom de la boutique / enseigne', placeholder: 'Ex: Marrakech Phones' },
  advertiser: { label: 'Nom de l’entreprise ou de la marque', placeholder: 'Ex: Marque XYZ Maroc' },
};

export function RegisterPage() {
  const navigate = useNavigate();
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

  const phoneRegex = /^(?:\+212|00212|0)[5-7]\d{8}$/;
  const cleanPhone = (value: string) => value.replace(/[\s.\-()]/g, '');
  const showShopName = Boolean(userType && shopNameLabels[userType]);
  const shopField = userType ? shopNameLabels[userType] : undefined;

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleUserTypeSelect = (type: UserType) => {
    setUserType(type);
    if (errors.userType) {
      setErrors(prev => {
        const next = { ...prev };
        delete next.userType;
        return next;
      });
    }
  };

  const validateForm = (): Record<string, string> => {
    const nextErrors: Record<string, string> = {};
    if (!userType) nextErrors.userType = 'Sélectionnez le type de compte adapté à votre activité.';

    if (userType && shopNameLabels[userType] && !formData.shopName.trim()) {
      nextErrors.shopName = `${shopNameLabels[userType]!.label} est requis`;
    }

    if (!formData.displayName.trim()) {
      nextErrors.displayName = 'Le nom complet est requis';
    }

    const phoneClean = cleanPhone(formData.phone);
    if (!phoneClean) {
      nextErrors.phone = 'Le numéro de téléphone est requis';
    } else if (!phoneRegex.test(phoneClean)) {
      nextErrors.phone = 'Numéro marocain invalide (ex: 0612345678 ou +212612345678)';
    }

    if (formData.whatsapp.trim() && !phoneRegex.test(cleanPhone(formData.whatsapp))) {
      nextErrors.whatsapp = 'Numéro WhatsApp invalide (ex: 0612345678)';
    }

    if (!formData.email.trim()) {
      nextErrors.email = "L'adresse email est requise";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      nextErrors.email = "Format d'email invalide";
    }

    if (!formData.city) {
      nextErrors.city = 'La ville est requise';
    }

    if (!formData.password) {
      nextErrors.password = 'Le mot de passe est requis';
    } else if (formData.password.length < 8) {
      nextErrors.password = 'Le mot de passe doit contenir au moins 8 caractères';
    }

    if (!formData.confirmPassword) {
      nextErrors.confirmPassword = 'Confirmez votre mot de passe';
    } else if (formData.password !== formData.confirmPassword) {
      nextErrors.confirmPassword = 'Les mots de passe ne correspondent pas';
    }

    return nextErrors;
  };

  const focusFirstError = (nextErrors: Record<string, string>) => {
    const order = ['userType', 'shopName', 'displayName', 'phone', 'email', 'city', 'whatsapp', 'password', 'confirmPassword'];
    const firstKey = order.find(key => nextErrors[key]);
    if (!firstKey) return;
    requestAnimationFrame(() => {
      const el = document.getElementById(`field-${firstKey}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus({ preventScroll: true });
      }
    });
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isLoading) return;

    const nextErrors = validateForm();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      focusFirstError(nextErrors);
      toast({
        title: 'Vérifiez les champs indiqués',
        description: `${Object.keys(nextErrors).length} champ(s) à corriger avant de créer votre compte.`,
        variant: 'destructive',
      });
      return;
    }

    // userType is guaranteed non-null when validation passes.
    const selectedType = userType as UserType;
    setIsLoading(true);

    try {
      const { session } = await registerAccount({
        email: formData.email.trim(),
        password: formData.password,
        userType: selectedType,
        fullName: formData.displayName.trim(),
        phone: formData.phone.trim(),
        city: formData.city,
        shopName: formData.shopName.trim(),
        whatsapp: formData.whatsapp.trim(),
        description: formData.description.trim(),
      });

      toast({
        title: 'Compte créé avec succès !',
        description: session
          ? 'Votre compte est prêt. Redirection vers votre espace...'
          : 'Vérifiez votre boîte mail pour confirmer votre adresse avant de vous connecter.',
      });

      // Do not send an unverified, unauthenticated user into a protected dashboard.
      if (!session) {
        navigate('/login', { replace: true, state: { registeredEmail: formData.email.trim() } });
        return;
      }

      navigate('/dashboard', { replace: true });
    } catch (error: unknown) {
      if (import.meta.env.DEV) console.error('Registration failed:', error);
      const errorMessage = error instanceof Error ? error.message : 'Une erreur est survenue lors de l’inscription. Veuillez réessayer.';
      toast({
        title: "Erreur d'inscription",
        description: errorMessage,
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const inputClass = (hasError?: string) =>
    `h-11 w-full border-[#DEE6EF] bg-white pl-10 text-left text-[#172B3A] placeholder:text-[#95A2B1] focus-visible:border-[#D65B2A] focus-visible:ring-1 focus-visible:ring-[#D65B2A]/30 ${hasError ? 'border-red-500' : ''}`;

  return (
    <div dir="ltr" lang="fr" className="auth-page min-h-screen overflow-x-hidden bg-[#F7F8FA] text-[#17212B]">
      <div className="border-b border-[#ECE7DF] bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D65B2A]">
            <img src="/brand-mark.svg" alt="Mobile Morocco" className="h-9 w-9 rounded-xl" />
            <span className="whitespace-nowrap text-[15px] font-extrabold tracking-tight text-[#102A43] sm:text-lg">Mobile <span className="text-[#D65B2A]">Morocco</span></span>
          </Link>
          <Link to="/login" className="shrink-0 text-xs font-bold text-[#D9531E] hover:underline sm:text-sm"><span className="hidden sm:inline">J’ai déjà un compte · </span>Se connecter</Link>
        </div>
      </div>

      <main className="mx-auto max-w-5xl px-4 pb-10 pt-6 sm:px-6 sm:pt-9">
        <div className="mb-5 text-center sm:mb-7">
          <h1 className="text-[26px] font-extrabold tracking-tight text-[#102A43] sm:text-4xl">Créez votre compte</h1>
          <p className="mx-auto mt-2 max-w-xl text-xs leading-5 text-[#5A6672] sm:text-sm">
            Choisissez votre activité puis complétez vos informations : tout se fait sur une seule page, sans étapes intermédiaires.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {/* Single-stage role selector */}
          <section className="rounded-2xl border border-[#E7E2D9] bg-white p-4 shadow-sm sm:p-6">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-extrabold text-[#102A43] sm:text-base">1. Quel est votre type de compte ?</h2>
              <span className="text-[11px] text-[#7A8490]">5 profils · 1 seul choix</span>
            </div>

            <div
              id="field-userType"
              tabIndex={-1}
              role="radiogroup"
              aria-label="Type de compte"
              aria-invalid={Boolean(errors.userType)}
              className={`grid grid-cols-2 gap-2.5 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[#D65B2A] sm:grid-cols-3 lg:grid-cols-5 ${errors.userType ? 'ring-1 ring-red-400 ring-offset-4' : ''}`}
            >
              {ROLE_OPTIONS.map((role) => {
                const Icon = role.icon;
                const selected = userType === role.type;
                const isVisitor = role.type === 'visitor';
                return (
                  <button
                    key={role.type}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => handleUserTypeSelect(role.type)}
                    className={`group relative flex w-full min-w-0 flex-col items-start rounded-xl border p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D65B2A] ${
                      isVisitor ? 'col-span-2 sm:col-span-1' : ''
                    } ${
                      selected
                        ? 'border-[#D65B2A] bg-[#FFF5EE] ring-1 ring-[#D65B2A] shadow-sm'
                        : 'border-[#E4E9F0] bg-white hover:border-[#F0A586] hover:bg-[#FFFBF9]'
                    }`}
                  >
                    <div className="flex w-full items-start justify-between gap-1">
                      <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${selected ? 'bg-[#D65B2A] text-white' : 'bg-[#FFF1E9] text-[#D65B2A]'}`}>
                        <Icon className="h-[18px] w-[18px]" />
                      </div>
                      <span className={`flex h-5 w-5 items-center justify-center rounded-full border ${selected ? 'border-[#D65B2A] bg-[#D65B2A] text-white' : 'border-[#D5DDE7] bg-white'}`}>
                        {selected && <Check className="h-3 w-3" strokeWidth={3} />}
                      </span>
                    </div>
                    <div className="mt-2 text-xs font-bold leading-tight text-[#102A43] sm:text-[13px]">{role.title}</div>
                    <p className="mt-1 text-[10.5px] leading-4 text-[#657487]">{role.short}</p>
                    <span className={`mt-2 inline-block rounded-full px-2 py-0.5 text-[9.5px] font-semibold ${isVisitor ? 'bg-[#EEF3F8] text-[#52657A]' : 'bg-[#FFF1E9] text-[#B9491C]'}`}>
                      {role.badge}
                    </span>
                  </button>
                );
              })}
            </div>
            {errors.userType ? (
              <p className="mt-3 text-xs font-semibold text-red-600" role="alert">{errors.userType}</p>
            ) : (
              <p className="mt-3 flex items-center gap-1.5 text-[11px] leading-4 text-[#7A8490]">
                <ShieldCheck className="h-3.5 w-3.5 flex-shrink-0 text-[#1B8A5A]" />
                Choisissez le type exact de votre activité : le type de compte détermine votre espace personnel ou professionnel.
              </p>
            )}
          </section>

          {/* Details in the same stage — role-specific fields appear inline */}
          <section className="rounded-2xl border border-[#E7E2D9] bg-white p-4 shadow-sm sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-[#102A43] sm:text-base">2. Vos informations</h2>
              {userType && (
                <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-full bg-[#FFF1E9] px-3 py-1 text-[11px] font-bold text-[#C44A18]">
                  {ROLE_OPTIONS.find(r => r.type === userType)?.title}
                </motion.span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {showShopName && shopField && (
                <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="field-shopName" className="text-xs font-semibold text-[#102A43]">{shopField.label} <span className="text-[#D65B2A]">*</span></Label>
                  <div className="relative">
                    <Building className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A94A0]" />
                    <Input
                      id="field-shopName"
                      autoComplete="organization"
                      value={formData.shopName}
                      onChange={(e) => handleInputChange('shopName', e.target.value)}
                      className={inputClass(errors.shopName)}
                      placeholder={shopField.placeholder}
                    />
                  </div>
                  {errors.shopName && <p className="text-xs font-medium text-red-600" role="alert">{errors.shopName}</p>}
                </motion.div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="field-displayName" className="text-xs font-semibold text-[#102A43]">Nom complet <span className="text-[#D65B2A]">*</span></Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A94A0]" />
                  <Input
                    id="field-displayName"
                    autoComplete="name"
                    value={formData.displayName}
                    onChange={(e) => handleInputChange('displayName', e.target.value)}
                    className={inputClass(errors.displayName)}
                    placeholder="Votre nom et prénom"
                  />
                </div>
                {errors.displayName && <p className="text-xs font-medium text-red-600" role="alert">{errors.displayName}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="field-phone" className="text-xs font-semibold text-[#102A43]">Téléphone <span className="text-[#D65B2A]">*</span></Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A94A0]" />
                  <Input
                    id="field-phone"
                    type="tel"
                    inputMode="tel"
                    dir="ltr"
                    autoComplete="tel"
                    value={formData.phone}
                    onChange={(e) => handleInputChange('phone', e.target.value)}
                    className={inputClass(errors.phone)}
                    placeholder="06XXXXXXXX"
                  />
                </div>
                {errors.phone && <p className="text-xs font-medium text-red-600" role="alert">{errors.phone}</p>}
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="field-email" className="text-xs font-semibold text-[#102A43]">Adresse email <span className="text-[#D65B2A]">*</span></Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A94A0]" />
                  <Input
                    id="field-email"
                    type="email"
                    dir="ltr"
                    autoComplete="email"
                    value={formData.email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    className={inputClass(errors.email)}
                    placeholder="votre@email.com"
                  />
                </div>
                {errors.email && <p className="text-xs font-medium text-red-600" role="alert">{errors.email}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="field-city" className="text-xs font-semibold text-[#102A43]">Ville <span className="text-[#D65B2A]">*</span></Label>
                <Select value={formData.city} onValueChange={(v) => handleInputChange('city', v)}>
                  <SelectTrigger id="field-city" className={`h-11 w-full bg-white border-[#DEE6EF] text-[#172B3A] focus:ring-[#D65B2A]/30 ${errors.city ? 'border-red-500' : ''}`}>
                    <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-[#D9531E]" /><SelectValue placeholder="Choisissez votre ville" /></div>
                  </SelectTrigger>
                  <SelectContent>
                    {MOROCCAN_CITIES.map((city) => (
                      <SelectItem key={city} value={city}>{city}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.city && <p className="text-xs font-medium text-red-600" role="alert">{errors.city}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="field-whatsapp" className="text-xs font-semibold text-[#102A43]">WhatsApp <span className="font-normal text-[#7A8490]">(optionnel)</span></Label>
                <Input
                  id="field-whatsapp"
                  type="tel"
                  inputMode="tel"
                  dir="ltr"
                  value={formData.whatsapp}
                  onChange={(e) => handleInputChange('whatsapp', e.target.value)}
                  className={inputClass(errors.whatsapp).replace('pl-10', 'px-3.5')}
                  placeholder="Même numéro ou autre"
                />
                {errors.whatsapp && <p className="text-xs font-medium text-red-600" role="alert">{errors.whatsapp}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="field-password" className="text-xs font-semibold text-[#102A43]">Mot de passe <span className="font-normal text-[#7A8490]">(8 caractères min.)</span></Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A94A0]" />
                  <Input
                    id="field-password"
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="new-password"
                    value={formData.password}
                    onChange={(e) => handleInputChange('password', e.target.value)}
                    className={`${inputClass(errors.password)} pr-10`}
                    placeholder="••••••••"
                  />
                  <button type="button" aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} onClick={() => setShowPassword(v => !v)} className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#718096] hover:text-[#172B3A]">
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password ? (
                  <p className="text-xs font-medium text-red-600" role="alert">{errors.password}</p>
                ) : formData.password.length >= 8 ? (
                  <p className="text-[11px] font-medium text-emerald-700">Mot de passe conforme</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="field-confirmPassword" className="text-xs font-semibold text-[#102A43]">Confirmer le mot de passe</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A94A0]" />
                  <Input
                    id="field-confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="new-password"
                    value={formData.confirmPassword}
                    onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
                    className={inputClass(errors.confirmPassword)}
                    placeholder="••••••••"
                  />
                </div>
                {errors.confirmPassword && <p className="text-xs font-medium text-red-600" role="alert">{errors.confirmPassword}</p>}
              </div>

              {userType && userType !== 'visitor' && (
                <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="field-description" className="text-xs font-semibold text-[#102A43]">Présentation de votre activité <span className="font-normal text-[#7A8490]">(optionnel — modifiable plus tard)</span></Label>
                  <Textarea
                    id="field-description"
                    value={formData.description}
                    onChange={(e) => handleInputChange('description', e.target.value)}
                    placeholder={userType === 'repair_shop' || userType === 'technician' ? 'Ex: Réparation écran, batterie, déblocage…' : 'Décrivez en quelques mots vos produits ou services…'}
                    className="min-h-[80px] bg-white border-[#DEE6EF] text-left text-[#172B3A] placeholder:text-[#95A2B1] focus-visible:border-[#D65B2A] focus-visible:ring-1 focus-visible:ring-[#D65B2A]/30"
                  />
                </motion.div>
              )}
            </div>

            <div className="mt-5 space-y-3">
              <p className="text-xs leading-5 text-[#5A6672]">
                En cliquant sur « Créer mon compte », vous acceptez nos{' '}
                <Link to="/terms" target="_blank" className="font-semibold text-[#D9531E] underline-offset-2 hover:underline">Conditions d’utilisation</Link>{' '}
                et notre{' '}
                <Link to="/privacy" target="_blank" className="font-semibold text-[#D9531E] underline-offset-2 hover:underline">Politique de confidentialité</Link>.
              </p>

              <Button
                type="submit"
                disabled={isLoading}
                className="h-12 w-full rounded-xl bg-[#D9531E] text-[15px] font-bold text-white shadow-[0_8px_20px_rgba(217,83,30,0.22)] transition-colors hover:bg-[#B94418]"
              >
                {isLoading ? (
                  <span className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />Création du compte en cours...</span>
                ) : (
                  'Créer mon compte'
                )}
              </Button>

              <div className="flex items-start gap-2 rounded-lg bg-[#FFFBEB] px-3 py-2.5 text-[11px] leading-4 text-[#92400E]">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-amber-600" />
                <p>Mobile Morocco est une plateforme d’annonces entre particuliers et professionnels : nous ne gérons ni les paiements ni les livraisons entre utilisateurs.</p>
              </div>
            </div>
          </section>
        </form>
      </main>
    </div>
  );
}

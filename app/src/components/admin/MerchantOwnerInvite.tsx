import { useState } from 'react';
import { Mail, Store, Wrench } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/use-toast';

interface Props {
  prospectId: string;
  businessName: string;
  businessType?: string;
  ownerEmail?: string | null;
  accountStatus?: string | null;
  consentStatus?: string | null;
  language?: 'ar' | 'fr';
}

export function MerchantOwnerInvite({ prospectId, businessName, businessType, ownerEmail, accountStatus, consentStatus, language = 'ar' }: Props) {
  const ar = language === 'ar';
  const isRepairShop = businessType === 'repair_shop';
  const AccountIcon = isRepairShop ? Wrench : Store;
  const [email, setEmail] = useState(ownerEmail || '');
  const [saving, setSaving] = useState(false);
  const [sent, setSent] = useState(accountStatus === 'invited' || accountStatus === 'active');

  const invite = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || !email.trim() || consentStatus !== 'granted') return;
    setSaving(true);
    const { data, error } = await supabase.functions.invoke('invite-merchant-owner', {
      body: { prospect_id: prospectId, email: email.trim() },
    });
    setSaving(false);
    if (error || !data?.success) {
      toast({
        title: ar ? 'تعذر إرسال دعوة الحساب' : 'Invitation impossible',
        description: data?.detail || data?.error || error?.message,
        variant: 'destructive',
      });
      return;
    }
    setSent(true);
    toast({ title: ar ? 'تم إرسال دعوة إدارة المتجر عبر البريد' : 'Invitation de gestion envoyée par e-mail' });
  };

  return (
    <form onSubmit={invite} className="rounded-lg border border-primary/20 bg-primary/5 p-3 space-y-3">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <AccountIcon className="h-4 w-4" />
        {ar ? (isRepairShop ? 'تفعيل حساب صاحب ورشة الإصلاح' : 'تفعيل حساب صاحب المتجر وإدارة المحل') : (isRepairShop ? 'Activer le compte du propriétaire de l’atelier' : 'Activer le compte propriétaire et gérer la boutique')}
      </div>
      <p className="text-xs leading-5 text-muted-foreground">
        {ar
          ? 'الخطوة الأولى: أرسل رابط المعاينة من قسم «عناصر المعاينة» عبر WhatsApp ليطّلع صاحب النشاط على بياناته ومحتواه ويوافق بنفسه. بعد تسجيل موافقته، أرسل له دعوة الحساب من هنا. لن نرسل رابط التسجيل العام قبل موافقته.'
          : 'Étape 1 : envoyez le lien d’aperçu depuis « Éléments de l’aperçu » par WhatsApp afin que le propriétaire vérifie sa fiche et son contenu et donne son accord. Après son consentement, envoyez l’invitation au compte depuis ce formulaire.'}
      </p>
      <label className="block space-y-1 text-xs">
        <span>{ar ? 'البريد الإلكتروني لصاحب المتجر' : 'E-mail du propriétaire'}</span>
        <input
          type="email"
          value={email}
          onChange={event => { setEmail(event.target.value); setSent(false); }}
          placeholder="nom@exemple.com"
          className="h-10 w-full rounded-md border bg-background px-3 text-sm"
          autoComplete="email"
        />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={saving || sent || !email.trim() || consentStatus !== 'granted'}>
          <Mail className="mr-2 h-4 w-4" />
          {saving ? (ar ? 'جارٍ الإرسال...' : 'Envoi...') : sent ? (ar ? 'تم إرسال دعوة البريد' : 'E-mail envoyé') : (ar ? 'إرسال دعوة إدارة المتجر' : 'Envoyer l’invitation de gestion')}
        </Button>
        {sent && <span className="text-xs text-green-700">{ar ? 'بعد قبول الدعوة: لوحة إدارة المتجر' : 'Après acceptation : tableau de gestion du commerce'}</span>}
      </div>
      {consentStatus !== 'granted' && (
        <p className="text-[11px] text-amber-700">
          {ar ? 'دعوة الحساب مقفلة حتى يراجع صاحب المحل المعاينة ويوافق بنفسه.' : 'L’invitation au compte reste bloquée jusqu’à l’accord explicite du propriétaire.'}
        </p>
      )}
      <p className="text-[11px] text-muted-foreground">{businessName}</p>
    </form>
  );
}

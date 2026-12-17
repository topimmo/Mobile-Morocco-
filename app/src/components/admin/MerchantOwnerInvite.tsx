import { useState } from 'react';
import { Mail, MessageCircle, Store } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/use-toast';

interface Props {
  prospectId: string;
  businessName: string;
  ownerEmail?: string | null;
  ownerPhone?: string | null;
  accountStatus?: string | null;
  consentStatus?: string | null;
  language?: 'ar' | 'fr';
}

const normalizeMoroccanPhone = (value: string) => {
  let digits = value.replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0') && digits.length === 10) digits = `212${digits.slice(1)}`;
  return digits;
};

export function MerchantOwnerInvite({ prospectId, businessName, ownerEmail, ownerPhone, accountStatus, consentStatus, language = 'ar' }: Props) {
  const ar = language === 'ar';
  const [email, setEmail] = useState(ownerEmail || '');
  const [phone, setPhone] = useState(ownerPhone || '');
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
    toast({ title: ar ? 'تم إرسال دعوة صاحب المتجر عبر البريد' : 'Invitation envoyée par e-mail' });
  };

  const inviteWhatsApp = () => {
    const normalized = normalizeMoroccanPhone(phone);
    if (normalized.length < 10 || normalized.length > 15) {
      toast({
        title: ar ? 'رقم واتساب غير صحيح' : 'Numéro WhatsApp invalide',
        description: ar ? 'أدخل الرقم بصيغة دولية أو رقم مغربي يبدأ بـ 06 أو 07.' : 'Saisissez un numéro international ou un numéro marocain commençant par 06 ou 07.',
        variant: 'destructive',
      });
      return;
    }
    const registrationUrl = 'https://www.mobilemorocco.com/register';
    const message = ar
      ? `السلام عليكم، ندعوكم للانضمام إلى منصة Mobile Morocco وإضافة نشاطكم التجاري ${businessName} إلى دليل المحلات. يمكنكم إنشاء حساب صاحب متجر من الرابط التالي: ${registrationUrl} . بعد التسجيل يمكننا مساعدتكم في ربط صفحة متجركم. إذا لم ترغبوا في تلقي هذه الدعوة، يرجى تجاهل الرسالة. شكراً لكم.`
      : `Bonjour, nous vous invitons à rejoindre Mobile Morocco et à présenter votre commerce « ${businessName} » dans notre annuaire. Vous pouvez créer votre compte commerçant ici : ${registrationUrl}. Après inscription, nous pourrons vous aider à associer votre boutique. Si vous ne souhaitez pas recevoir cette invitation, ignorez simplement ce message. Merci.`;
    const url = `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    toast({
      title: ar ? 'تم فتح محادثة واتساب' : 'Conversation WhatsApp ouverte',
      description: ar ? 'راجع نص الدعوة واضغط إرسال داخل واتساب. لن نسجلها مرسلة تلقائياً.' : 'Vérifiez le message puis appuyez sur Envoyer dans WhatsApp. Le statut ne sera pas modifié automatiquement.',
    });
  };

  return (
    <form onSubmit={invite} className="rounded-lg border border-primary/20 bg-primary/5 p-3 space-y-3">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Store className="h-4 w-4" />
        {ar ? 'دعوة صاحب المتجر وإدارة حسابه' : 'Invitation du propriétaire et gestion du compte'}
      </div>
      <p className="text-xs leading-5 text-muted-foreground">
        {ar ? 'يمكنك إرسال الدعوة عبر البريد الإلكتروني أو فتح رسالة جاهزة عبر WhatsApp. الإرسال عبر WhatsApp يتم بعد مراجعتك وضغطك على إرسال داخل التطبيق.' : 'Envoyez une invitation par e-mail ou préparez un message WhatsApp. Le message WhatsApp ne part qu’après votre vérification et votre clic sur Envoyer.'}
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
          {saving ? (ar ? 'جارٍ الإرسال...' : 'Envoi...') : sent ? (ar ? 'تم إرسال دعوة البريد' : 'E-mail envoyé') : (ar ? 'إرسال دعوة عبر البريد' : 'Inviter par e-mail')}
        </Button>
        {sent && <span className="text-xs text-green-700">{ar ? 'بعد التفعيل: لوحة المتجر /merchant' : 'Après activation : /merchant'}</span>}
      </div>
      <div className="space-y-1">
        <label className="block space-y-1 text-xs">
          <span>{ar ? 'رقم WhatsApp Business لصاحب المتجر' : 'Numéro WhatsApp Business du commerce'}</span>
          <input
            type="tel"
            value={phone}
            onChange={event => setPhone(event.target.value)}
            placeholder="+212 6 00 00 00 00"
            className="h-10 w-full rounded-md border bg-background px-3 text-sm"
            autoComplete="tel"
            dir="ltr"
          />
        </label>
        <Button type="button" size="sm" variant="outline" onClick={inviteWhatsApp} disabled={!phone.trim()}>
          <MessageCircle className="mr-2 h-4 w-4" />
          {ar ? 'تحضير دعوة عبر WhatsApp' : 'Préparer une invitation WhatsApp'}
        </Button>
      </div>
      <p className="text-[11px] leading-5 text-muted-foreground">
        {ar ? 'ملاحظة: هذه النسخة تفتح WhatsApp برسالة جاهزة ولا ترسلها تلقائياً. الإرسال الآلي من WhatsApp Business API يتطلب ربط Meta ورقم أعمال موثقاً وقوالب رسائل معتمدة.' : 'Note : cette version ouvre WhatsApp avec un message prérempli, sans envoi automatique. L’API WhatsApp Business nécessite une connexion Meta, un numéro professionnel vérifié et des modèles approuvés.'}
      </p>
      <p className="text-[11px] text-muted-foreground">{businessName}</p>
    </form>
  );
}

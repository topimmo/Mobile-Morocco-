import { useState } from 'react';
import { Mail, Store } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/use-toast';

interface Props {
  prospectId: string;
  businessName: string;
  ownerEmail?: string | null;
  accountStatus?: string | null;
  language?: 'ar' | 'fr';
}

export function MerchantOwnerInvite({ prospectId, businessName, ownerEmail, accountStatus, language = 'ar' }: Props) {
  const ar = language === 'ar';
  const [email, setEmail] = useState(ownerEmail || '');
  const [saving, setSaving] = useState(false);
  const [sent, setSent] = useState(accountStatus === 'invited' || accountStatus === 'active');

  const invite = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || !email.trim()) return;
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
    toast({ title: ar ? 'تم إرسال دعوة صاحب المتجر' : 'Invitation envoyée au propriétaire' });
  };

  return (
    <form onSubmit={invite} className="rounded-lg border border-primary/20 bg-primary/5 p-3 space-y-2">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Store className="h-4 w-4" />
        {ar ? 'حساب صاحب المتجر ولوحة التحكم' : 'Compte propriétaire et tableau de bord'}
      </div>
      <p className="text-xs leading-5 text-muted-foreground">
        {ar ? 'أدخل البريد الذي أكده صاحب النشاط. ستُرسل إليه دعوة آمنة لتفعيل حسابه، وسيُربط هذا الحساب بمتجره وحده.' : 'Saisissez l’adresse confirmée par le propriétaire. Une invitation sécurisée lui sera envoyée et son compte sera lié à son propre magasin.'}
      </p>
      <label className="block space-y-1 text-xs">
        <span>{ar ? 'البريد الإلكتروني لصاحب المتجر' : 'E-mail du propriétaire'}</span>
        <input
          type="email"
          required
          value={email}
          onChange={event => { setEmail(event.target.value); setSent(false); }}
          placeholder="nom@exemple.com"
          className="h-10 w-full rounded-md border bg-background px-3 text-sm"
          autoComplete="email"
        />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={saving || sent}>
          <Mail className="mr-2 h-4 w-4" />
          {saving ? (ar ? 'جارٍ الإرسال...' : 'Envoi...') : sent ? (ar ? 'تم إرسال الدعوة' : 'Invitation envoyée') : (ar ? 'إرسال دعوة وتفعيل المتجر' : 'Inviter et activer le magasin')}
        </Button>
        {sent && <span className="text-xs text-green-700">{ar ? 'بعد التفعيل: لوحة المتجر /merchant' : 'Après activation : /merchant'}</span>}
      </div>
      <p className="text-[11px] text-muted-foreground">{businessName}</p>
    </form>
  );
}

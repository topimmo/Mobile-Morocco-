import { Crown } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

interface SubscriptionWidgetProps { language: 'ar' | 'fr' }

export function SubscriptionWidget({ language }: SubscriptionWidgetProps) {
  const { user } = useAuth();
  const ar = language === 'ar';
  const plan = user?.profile?.subscription_type || (ar ? 'مجاني' : 'Gratuit');
  return (
    <section className="glass-card rounded-xl p-6 space-y-3">
      <div className="flex items-center gap-2"><Crown className="h-5 w-5 text-accent" /><h3 className={`font-semibold ${ar ? 'font-tajawal' : ''}`}>{ar ? 'الاشتراك الحالي' : 'Abonnement actuel'}</h3></div>
      <p className="text-2xl font-semibold text-accent">{plan}</p>
      <p className={`text-sm text-muted-foreground ${ar ? 'font-tajawal' : ''}`}>{ar ? 'هذه هي الخطة المسجلة في ملف حسابك. تفاصيل الفوترة والترقية ستظهر عند تفعيل نظام الاشتراكات.' : 'Cette formule est celle enregistrée dans votre profil. Les détails de facturation et de mise à niveau seront disponibles lorsque le système d’abonnement sera activé.'}</p>
    </section>
  );
}

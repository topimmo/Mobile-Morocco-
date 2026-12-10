import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Monitor, Smartphone, Megaphone, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PublicLayout } from '@/components/layout';
import { SEO } from '@/components/SEO';
import { supabase } from '@/lib/supabase/client';

type Slot = 'top' | 'bottom';
type Inventory = { slot: Slot; desktop_sizes: string[]; mobile_sizes: string[] };
type PricingPackage = { id: string; name_ar: string; name_fr: string; slot: Slot; duration_days: number; price_mad: number };

export function AdvertisePage() {
  const [inventory, setInventory] = useState<Inventory[]>([]);
  const [packages, setPackages] = useState<PricingPackage[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const [slots, prices] = await Promise.all([
        (supabase as any).from('banner_slots')
          .select('slot,desktop_sizes,mobile_sizes')
          .eq('page', 'home').eq('is_active', true).eq('sales_enabled', true)
          .not('verified_at', 'is', null),
        (supabase as any).from('ad_pricing_packages')
          .select('id,name_ar,name_fr,slot,duration_days,price_mad')
          .eq('is_active', true).like('code', 'company_banner_%')
          .order('duration_days', { ascending: true }),
      ]);
      if (!active) return;
      if (!slots.error) setInventory((slots.data || []) as Inventory[]);
      if (!prices.error) setPackages((prices.data || []) as PricingPackage[]);
      setLoading(false);
    };
    void load();
    return () => { active = false; };
  }, []);

  const top = packages.filter(item => item.slot === 'top');
  const bottom = packages.filter(item => item.slot === 'bottom');

  return (
    <PublicLayout>
      <SEO
        title="Publicité et espaces sponsorisés | Mobile Morocco"
        description="Réservez un emplacement publicitaire premium sur Mobile Morocco. Prévalidation de votre campagne, paiement par virement et publication après vérification."
        canonical="/advertise"
      />
      <main className="min-h-screen bg-[#F7F5F0] text-[#17212B]" dir="rtl">
        <section className="bg-[#172B3A] text-white">
          <div className="container mx-auto max-w-6xl px-4 py-14 md:py-20">
            <Link to="/" className="inline-flex items-center gap-2 text-sm text-white/70 hover:text-white"><ArrowRight className="h-4 w-4" /> العودة إلى الموقع</Link>
            <div className="mt-8 max-w-3xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/20 px-3 py-1 text-xs"><Megaphone className="h-4 w-4" /> الإعلانات التجارية الممولة</span>
              <h1 className="mt-5 text-3xl font-bold leading-tight md:text-5xl">اجعل علامتك التجارية في الواجهة</h1>
              <p className="mt-5 max-w-2xl text-base leading-8 text-white/75">احجز مساحة إعلانية مميزة على الصفحة الرئيسية لـ Mobile Morocco، واختر موضع الظهور والمدة المناسبة لحملتك.</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/register?type=advertiser"><Button className="bg-[#D65B2A] text-white hover:bg-[#B94A20]">إنشاء حساب معلن <ArrowLeft className="ms-2 h-4 w-4" /></Button></Link>
                <a href="#pricing"><Button variant="outline" className="border-white/30 bg-transparent text-white hover:bg-white/10">عرض الأسعار</Button></a>
              </div>
            </div>
          </div>
        </section>

        <section className="container mx-auto max-w-6xl px-4 py-12">
          <h2 className="text-2xl font-bold">أماكن الإشهار المتاحة</h2>
          <p className="mt-2 text-sm text-[#687482]">هذه المواضع مرتبطة مباشرة بمخزون الإعلانات الفعلي، ولا يظهر للمعلن إلا الموضع المفتوح للبيع.</p>
          {loading ? <p className="py-8 text-center text-[#687482]">جارٍ تحميل المواضع والأسعار...</p>
            : inventory.length === 0 ? <p className="mt-6 rounded-xl border border-dashed border-[#D9D3C9] p-6 text-sm text-[#687482]">لا توجد حالياً مساحات إعلانية متاحة للحجز.</p>
            : <div className="mt-6 grid gap-5 md:grid-cols-2">
              {inventory.map(slot => (
                <article key={slot.slot} className="overflow-hidden rounded-2xl border border-[#E7E2D9] bg-white shadow-sm">
                  <div className="border-b border-[#E7E2D9] p-5">
                    <div className="flex items-center justify-between gap-3"><h3 className="text-lg font-bold">{slot.slot === 'top' ? 'البانر العلوي' : 'البانر السفلي'}</h3><span className="rounded-full bg-[#174A3A]/10 px-3 py-1 text-xs text-[#174A3A]">متاح للحجز</span></div>
                    <p className="mt-1 text-sm text-[#687482]">{slot.slot === 'top' ? 'يظهر أسفل مقدمة الصفحة الرئيسية مباشرة.' : 'يظهر أسفل محتوى الصفحة الرئيسية.'}</p>
                  </div>
                  <div className="space-y-3 p-5">
                    <div className="rounded-xl bg-[#F1EEE8] p-4">
                      <div className="mb-2 flex items-center gap-2 text-xs text-[#687482]"><Monitor className="h-4 w-4" /> نموذج الحاسوب</div>
                      <div className="rounded-lg border-2 border-dashed border-[#D65B2A]/50 bg-white px-4 py-5 text-center text-sm font-semibold text-[#D65B2A]">مساحة الإعلان {slot.slot === 'top' ? 'العلوية' : 'السفلية'}</div>
                      <p className="mt-2 text-xs text-[#687482]">{slot.desktop_sizes.join(' / ')}</p>
                    </div>
                    <div className="rounded-xl bg-[#F1EEE8] p-4">
                      <div className="mb-2 flex items-center gap-2 text-xs text-[#687482]"><Smartphone className="h-4 w-4" /> نموذج الهاتف</div>
                      <div className="mx-auto max-w-[220px] rounded-lg border-2 border-dashed border-[#D65B2A]/50 bg-white px-3 py-3 text-center text-xs font-semibold text-[#D65B2A]">موضع البانر</div>
                      <p className="mt-2 text-xs text-[#687482]">{slot.mobile_sizes.join(' / ')}</p>
                    </div>
                  </div>
                </article>
              ))}
            </div>}
        </section>

        <section id="pricing" className="bg-white py-12">
          <div className="container mx-auto max-w-6xl px-4">
            <h2 className="text-2xl font-bold">أسعار الباقات</h2>
            <p className="mt-2 text-sm text-[#687482]">الأسعار بالدرهم المغربي، وتُحتسب من قاعدة البيانات عند إرسال الطلب.</p>
            {loading ? null : <div className="mt-6 grid gap-5 lg:grid-cols-2">
              {(['top','bottom'] as Slot[]).map(slot => {
                const items = slot === 'top' ? top : bottom;
                if (!inventory.some(item => item.slot === slot)) return null;
                return <article key={slot} className="rounded-2xl border border-[#E7E2D9] p-5">
                  <h3 className="text-lg font-bold">{slot === 'top' ? 'الموضع العلوي Premium' : 'الموضع السفلي'}</h3>
                  <div className="mt-4 divide-y divide-[#E7E2D9]">
                    {items.map(item => <div key={item.id} className="flex items-center justify-between gap-3 py-3"><span className="text-sm">{item.duration_days} يوماً</span><strong className="text-lg tabular-nums">{Number(item.price_mad).toLocaleString('fr-MA')} MAD</strong></div>)}
                  </div>
                </article>;
              })}
            </div>}
          </div>
        </section>

        <section className="container mx-auto max-w-6xl px-4 py-12">
          <h2 className="text-2xl font-bold">كيف تتم العملية؟</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['1','اختيار الموضع','اختر البانر العلوي أو السفلي والمدة وتاريخ البداية.'],
              ['2','القبول الأولي','نراجع التصميم والرابط والتواريخ وتوفر المساحة. لا تدفع في هذه المرحلة.'],
              ['3','الأداء','بعد القبول تظهر بيانات التحويل البنكي، ثم ترفع إثبات الأداء.'],
              ['4','التحقق والنشر','نتحقق من التحويل ثم نعتمد الحملة وننشر الإعلان في موعده.'],
            ].map(([number,title,description]) => <article key={number} className="rounded-xl border border-[#E7E2D9] bg-white p-5"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#D65B2A]/10 font-bold text-[#D65B2A]">{number}</span><h3 className="mt-3 font-bold">{title}</h3><p className="mt-2 text-sm leading-6 text-[#687482]">{description}</p></article>)}
          </div>
          <div className="mt-8 rounded-xl border border-[#174A3A]/20 bg-[#174A3A]/5 p-5 text-sm leading-7 text-[#365247]"><ShieldCheck className="mb-2 h-5 w-5" /> لا يتم نشر أي حملة تلقائياً، ولا تُطلب منك أي حوالة قبل القبول الأولي. تتم مراجعة إثبات الأداء قبل النشر النهائي.</div>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#172B3A] p-6 text-white">
            <div><h3 className="text-xl font-bold">جاهز لإطلاق حملتك؟</h3><p className="mt-1 text-sm text-white/70">أنشئ حساب معلن وابدأ بطلب الحملة.</p></div>
            <Link to="/register?type=advertiser"><Button className="bg-[#D65B2A] text-white hover:bg-[#B94A20]">ابدأ الآن <ArrowLeft className="ms-2 h-4 w-4" /></Button></Link>
          </div>
        </section>
      </main>
    </PublicLayout>
  );
}

import { Link } from 'react-router-dom';
import { ChevronDown, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/contexts/LanguageContext';

type FooterGroup = { title: string; links: { label: string; path: string }[] };

export function Footer() {
  const { language } = useLanguage();
  const ar = language === 'ar';

  const groups: FooterGroup[] = [
    {
      title: ar ? 'الفئات' : 'Catégories',
      links: [
        { label: ar ? 'الهواتف الذكية' : 'Smartphones', path: '/phones' },
        { label: ar ? 'قطع غيار الهواتف' : 'Pièces Téléphones', path: '/phone-parts' },
        { label: ar ? 'الحواسيب' : 'Ordinateurs', path: '/computers' },
        { label: ar ? 'قطع الحاسوب' : 'Pièces Ordinateurs', path: '/computer-parts' },
        { label: ar ? 'الإكسسوارات والمعدات' : 'Accessoires et équipements', path: '/equipment' },
      ],
    },
    {
      title: ar ? 'الخدمات' : 'Services',
      links: [
        { label: ar ? 'إصلاح الهواتف' : 'Réparation Téléphones', path: '/repair/phones' },
        { label: ar ? 'إصلاح الحواسيب' : 'Réparation Ordinateurs', path: '/repair/computers' },
        { label: ar ? 'أوراش الإصلاح' : 'Ateliers de réparation', path: '/repair-shops' },
        { label: ar ? 'المتاجر' : 'Boutiques', path: '/stores' },
        { label: ar ? 'مقارنة الأجهزة' : 'Comparer', path: '/compare' },
      ],
    },
    {
      title: ar ? 'معلومات' : 'Informations',
      links: [
        { label: ar ? 'من نحن' : 'À propos', path: '/about' },
        { label: ar ? 'الأسئلة الشائعة' : 'FAQ', path: '/faq' },
        { label: ar ? 'شروط الاستخدام' : 'Conditions d’utilisation', path: '/terms' },
        { label: ar ? 'سياسة الخصوصية' : 'Confidentialité', path: '/privacy' },
      ],
    },
  ];

  const copy = {
    tagline: ar ? 'منصة مغربية للإعلانات المبوبة في مجال الهواتف والتقنية.' : 'La plateforme marocaine d’annonces mobiles et tech.',
    ctaTitle: ar ? 'لديك شيء تريد بيعه؟' : 'Vous avez quelque chose à vendre ?',
    ctaSub: ar ? 'انشر إعلانك مجاناً وتواصل مع مشترين في جميع أنحاء المغرب.' : 'Publiez votre annonce et touchez des acheteurs partout au Maroc.',
    ctaBtn: ar ? 'نشر إعلان' : 'Publier une annonce',
    disclaimer: ar
      ? 'Mobile Morocco منصة للإعلانات والتواصل فقط. عمليات البيع والدفع والتسليم تتم مباشرة بين المشترين والبائعين.'
      : 'Mobile Morocco est une plateforme d’annonces et de mise en relation. Les échanges, paiements et livraisons se font directement entre utilisateurs.',
    rights: ar ? 'جميع الحقوق محفوظة.' : 'Tous droits réservés.',
    madeIn: ar ? 'صُنع في المغرب' : 'Développé au Maroc',
  };

  return (
    <footer dir={ar ? 'rtl' : 'ltr'} lang={ar ? 'ar' : 'fr'} className="border-t border-[#E7E2D9] bg-[#172B3A] text-white">
      {/* Slim publish call-to-action (no oversized nested cards) */}
      <div className="border-b border-white/10">
        <div className="container mx-auto flex flex-col items-center justify-between gap-4 px-4 py-6 text-center sm:flex-row sm:text-start">
          <div>
            <h3 className="font-grotesk text-lg font-bold text-white sm:text-xl">{copy.ctaTitle}</h3>
            <p className="mt-1 text-xs text-white/65 sm:text-sm">{copy.ctaSub}</p>
          </div>
          <Link to="/post-ad" className="shrink-0">
            <Button className="h-10 gap-1.5 rounded-lg bg-[#D65B2A] px-5 text-sm font-semibold text-white hover:bg-[#B94A20]">
              <Plus className="h-4 w-4" />{copy.ctaBtn}
            </Button>
          </Link>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8 md:py-10">
        {/* Brand block — mobile / tablet layout */}
        <div className="flex flex-col gap-3 pb-4 md:hidden">
          <Link to="/" aria-label="Mobile Morocco - Accueil" className="flex items-center gap-2.5">
            <img src="/brand-mark.svg" alt="" className="h-8 w-8 object-contain" />
            <span className="font-grotesk text-lg font-bold tracking-tight text-white">Mobile<span className="text-[#E4774F]"> Morocco</span></span>
          </Link>
          <p className="text-xs leading-relaxed text-white/65">{copy.tagline}</p>
          <a href="mailto:info@mobilemorocco.com" className="text-xs text-white/75 transition-colors hover:text-[#E4774F]">info@mobilemorocco.com</a>
        </div>

        {/* Desktop: 4 clean side-by-side columns */}
        <div className="mt-4 hidden grid-cols-4 gap-8 border-t border-white/10 pt-8 md:grid">
          <div className="flex flex-col items-start gap-3">
            <Link to="/" aria-label="Mobile Morocco - Accueil" className="flex items-center gap-2.5">
              <img src="/brand-mark.svg" alt="" className="h-8 w-8 object-contain" />
              <span className="font-grotesk text-lg font-bold tracking-tight text-white">Mobile<span className="text-[#E4774F]"> Morocco</span></span>
            </Link>
            <p className="text-xs leading-relaxed text-white/65">{copy.tagline}</p>
            <a href="mailto:info@mobilemorocco.com" className="text-xs text-white/75 transition-colors hover:text-[#E4774F]">info@mobilemorocco.com</a>
          </div>
          {groups.map(group => (
            <div key={group.title}>
              <h4 className="mb-3 text-sm font-semibold text-white">{group.title}</h4>
              <ul className="space-y-2.5">
                {group.links.map(item => (
                  <li key={item.path}>
                    <Link to={item.path} className="text-xs text-white/65 transition-colors hover:text-[#E4774F] sm:text-sm">{item.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Mobile: collapsible link groups to keep footer compact */}
        <div className="mt-4 border-t border-white/10 md:hidden">
          {groups.map(group => (
            <details key={group.title} className="group border-b border-white/10">
              <summary className="flex cursor-pointer list-none items-center justify-between py-3.5 text-sm font-semibold text-white [&::-webkit-details-marker]:hidden">
                <span>{group.title}</span>
                <ChevronDown className="h-4 w-4 text-white/60 transition-transform group-open:rotate-180" />
              </summary>
              <ul className="space-y-1 pb-4 ps-1">
                {group.links.map(item => (
                  <li key={item.path}>
                    <Link to={item.path} className="inline-block py-1 text-xs text-white/70 hover:text-[#E4774F]">{item.label}</Link>
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      </div>

      {/* Single concise legal line integrated in bottom bar */}
      <div className="border-t border-white/10">
        <div className="container mx-auto space-y-2 px-4 py-4 text-[11px] text-white/50 sm:text-xs">
          <p className="leading-relaxed">{copy.disclaimer}</p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p>© {new Date().getFullYear()} Mobile Morocco. {copy.rights}</p>
            <p>{copy.madeIn}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}

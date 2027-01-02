import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ChevronRight, Cpu, Monitor, Smartphone, Wrench } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';

export function FeedbackWidget() {
  const { language } = useLanguage();
  const ar = language === 'ar';

  const categories = [
    {
      title: ar ? 'الهواتف الذكية' : 'Smartphones',
      description: ar ? 'هواتف جديدة ومستعملة ومقارنة الأسعار.' : 'Neufs, occasion et meilleurs prix.',
      href: '/phones',
      icon: Smartphone,
      accent: 'bg-[#EDF3FB] text-[#315D91]',
    },
    {
      title: ar ? 'الحواسيب' : 'Ordinateurs',
      description: ar ? 'حواسيب محمول ومكتبية لكل الاستخدامات.' : 'Portables et bureaux pour tous les besoins.',
      href: '/computers',
      icon: Monitor,
      accent: 'bg-[#ECF4EF] text-[#286044]',
    },
    {
      title: ar ? 'قطع الغيار' : 'Pièces détachées',
      description: ar ? 'قطع الهواتف والحواسيب والأجهزة المانحة.' : 'Pièces téléphones, PC et appareils donneurs.',
      href: '/spare-parts',
      icon: Cpu,
      accent: 'bg-[#F2EDF8] text-[#714B8D]',
    },
    {
      title: ar ? 'خدمات الإصلاح' : 'Services de réparation',
      description: ar ? 'صيانة وإصلاح الهواتف والحواسيب بجوارك.' : 'Ateliers et services près de chez vous.',
      href: '/repair/phones',
      icon: Wrench,
      accent: 'bg-[#FAF0EA] text-[#A9502B]',
    },
  ];

  return (
    <section id="discover-more" dir={ar ? 'rtl' : 'ltr'} lang={ar ? 'ar' : 'fr'} className="container mx-auto px-4 py-8">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#17212B] sm:text-xl">{ar ? 'استكشف الفئات' : 'Explorer les catégories'}</h2>
          <p className="mt-0.5 text-xs text-[#71808D] sm:text-sm">{ar ? 'تصفح الأقسام بسرعة.' : 'Accédez directement aux rubriques.'}</p>
        </div>
        <Link to="/category" className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#D65B2A] hover:underline sm:text-sm">
          {ar ? 'جميع الفئات' : 'Tout voir'}
          {ar ? <ArrowLeft className="h-3.5 w-3.5" /> : <ArrowRight className="h-3.5 w-3.5" />}
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {categories.map(({ title, description, href, icon: Icon, accent }) => (
          <Link
            key={href}
            to={href}
            className="group flex items-start gap-3 rounded-xl border border-[#E7E2D9] bg-white p-3.5 transition-colors hover:border-[#D65B2A]/40 sm:p-4"
          >
            <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${accent}`}>
              <Icon className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <h3 className="text-xs font-semibold text-[#17212B] transition-colors group-hover:text-[#D65B2A] sm:text-sm">{title}</h3>
                <ChevronRight className={`h-3.5 w-3.5 shrink-0 text-[#A4AEB8] group-hover:text-[#D65B2A] ${ar ? 'rotate-180' : ''}`} />
              </div>
              <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-[#71808D] sm:text-xs">{description}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

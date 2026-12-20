import { Link } from 'react-router-dom';
import { ArrowLeftRight, ArrowUpLeft, Cpu, Monitor, Smartphone, Wrench } from 'lucide-react';

const discoveryCategories = [
  {
    title: 'الهواتف الذكية',
    description: 'اكتشف الهواتف وقارن المواصفات والأسعار.',
    href: '/phones',
    icon: Smartphone,
    tone: 'from-[#EAF1FA] to-white',
    iconTone: 'bg-[#DCE8F7] text-[#315D91]',
  },
  {
    title: 'الحواسيب',
    description: 'اختر حاسوبك حسب الأداء والذاكرة والسعر.',
    href: '/computers',
    icon: Monitor,
    tone: 'from-[#E8F1EB] to-white',
    iconTone: 'bg-[#D8E8DD] text-[#286044]',
  },
  {
    title: 'قطع الغيار',
    description: 'قطع الهواتف والحواسيب والأجهزة المانحة.',
    href: '/spare-parts',
    icon: Cpu,
    tone: 'from-[#F1EAF7] to-white',
    iconTone: 'bg-[#E8DDF2] text-[#714B8D]',
  },
  {
    title: 'خدمات الإصلاح',
    description: 'اعثر على خدمات الصيانة والإصلاح.',
    href: '/repair/phones',
    icon: Wrench,
    tone: 'from-[#FAEEE7] to-white',
    iconTone: 'bg-[#F5DED0] text-[#A9502B]',
  },
];

export function FeedbackWidget() {
  return (
    <section id="discover-more" dir="rtl" className="container mx-auto px-4 py-12">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-2 text-xs font-bold tracking-wider text-[#D65B2A]">اكتشف أكثر على MOBILE MOROCCO</p>
          <h2 className="text-2xl font-bold text-[#17212B] sm:text-3xl">ماذا تبحث عنه اليوم؟</h2>
          <p className="mt-2 text-sm text-[#71808D]">تصفح الأقسام واختر ما يناسب احتياجك.</p>
        </div>
        <Link to="/phones" className="inline-flex items-center gap-2 text-sm font-semibold text-[#D65B2A] hover:underline">
          جميع الأقسام <ArrowUpLeft className="h-4 w-4" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {discoveryCategories.map(({ title, description, href, icon: Icon, tone, iconTone }) => (
          <Link
            key={title}
            to={href}
            className={`group rounded-2xl border border-[#E7E2D9] bg-gradient-to-br ${tone} p-4 transition-all hover:-translate-y-1 hover:border-[#D65B2A]/40 hover:shadow-md sm:p-5`}
          >
            <div className={`mb-5 flex h-11 w-11 items-center justify-center rounded-xl ${iconTone}`}>
              <Icon className="h-5 w-5" />
            </div>
            <h3 className="font-bold text-[#17212B] transition-colors group-hover:text-[#D65B2A]">{title}</h3>
            <p className="mt-2 text-xs leading-6 text-[#71808D] sm:text-sm">{description}</p>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#D65B2A]">
              استكشف القسم <ArrowUpLeft className="h-3.5 w-3.5" />
            </span>
          </Link>
        ))}
      </div>

      <div className="mt-5 flex flex-col gap-4 rounded-2xl bg-[#172B3A] p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#F28A58]">
            <ArrowLeftRight className="h-6 w-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold">محتار بين جهازين أو ثلاثة؟</h3>
            <p className="mt-1 max-w-xl text-sm leading-6 text-white/70">قارن الهواتف أو الحواسيب جنباً إلى جنب: السعر، الحالة، المواصفات والبائع.</p>
          </div>
        </div>
        <Link to="/compare" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#D65B2A] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#B94A20]">
          ابدأ المقارنة <ArrowUpLeft className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}

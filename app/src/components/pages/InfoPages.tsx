import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Users, MessageCircle, ChevronRight } from 'lucide-react';
import { PublicLayout } from '@/components/layout/PublicLayout';
import SEO from '@/components/SEO';
import { useLanguage } from '@/contexts/LanguageContext';

type Lang = 'ar' | 'fr' | 'en';

const copy = {
  fr: {
    aboutTitle: 'À propos de Mobile Morocco',
    aboutDesc: 'Découvrez Mobile Morocco, une plateforme marocaine dédiée aux téléphones, ordinateurs, pièces détachées, boutiques et services de réparation.',
    aboutIntro: 'La technologie mobile et informatique, plus simple à découvrir au Maroc.',
    aboutBody: 'Mobile Morocco est une plateforme de petites annonces et de mise en relation consacrée à l’univers mobile et informatique au Maroc. Elle permet aux visiteurs de découvrir des annonces publiées par des vendeurs, de trouver des boutiques et d’identifier des prestataires de réparation.',
    aboutCards: [['Acheter et vendre', 'Consultez des annonces de téléphones, ordinateurs, accessoires et pièces.'], ['Trouver un professionnel', 'Découvrez des boutiques et des ateliers de réparation présents sur la plateforme.'], ['Comparer et s’informer', 'Consultez les informations disponibles sur les produits pour faciliter votre choix.']],
    contactTitle: 'Contactez-nous',
    contactDesc: 'Contactez l’équipe Mobile Morocco pour une question, une demande d’assistance ou un signalement.',
    contactIntro: 'Une question sur la plateforme ou besoin d’assistance ? Écrivez-nous.',
    contactEmail: 'Adresse e-mail officielle',
    contactNote: 'Pour accélérer le traitement, indiquez le lien de la page concernée et décrivez clairement votre demande. N’envoyez jamais votre mot de passe ni vos coordonnées bancaires par e-mail.',
    faqTitle: 'Questions fréquentes',
    faqDesc: 'Réponses aux questions fréquentes sur les annonces, les vendeurs, les réparateurs et l’utilisation de Mobile Morocco.',
    faqs: [
      ['Mobile Morocco vend-il directement les produits ?', 'Non. Mobile Morocco est une plateforme d’annonces et de mise en relation. Les annonces sont publiées par les utilisateurs et professionnels concernés.'],
      ['Comment acheter un produit ?', 'Ouvrez l’annonce, vérifiez les informations et contactez directement le vendeur à l’aide des moyens de contact affichés. Convenez ensemble des conditions avant tout paiement.'],
      ['Comment publier une annonce ?', 'Créez un compte, connectez-vous puis accédez à votre espace pour publier une annonce. Certaines publications peuvent être soumises à vérification ou approbation.'],
      ['Comment trouver un réparateur ?', 'Consultez les rubriques de réparation de téléphones et d’ordinateurs ainsi que l’annuaire des ateliers, puis vérifiez les informations du prestataire avant de le contacter.'],
      ['Mobile Morocco garantit-il les transactions ?', 'Non. La plateforme ne reçoit pas le paiement des ventes et ne garantit pas la qualité, l’état ou la livraison des produits proposés par les utilisateurs. Vérifiez le produit et l’identité de votre interlocuteur avant toute transaction.'],
      ['Comment signaler une annonce ?', 'Contactez-nous à info@mobilemorocco.com en indiquant le lien de l’annonce et la raison du signalement.']
    ],
    termsTitle: 'Conditions générales d’utilisation',
    termsDesc: 'Consultez les conditions d’utilisation de la plateforme Mobile Morocco.',
    terms: [
      ['1. Objet de la plateforme', 'Mobile Morocco met à disposition un service de publication et de consultation d’annonces ainsi que des outils de mise en relation dans les domaines des téléphones, de l’informatique, des accessoires, des pièces détachées et de la réparation.'],
      ['2. Rôle de Mobile Morocco', 'Sauf indication expresse contraire sur une fonctionnalité donnée, Mobile Morocco agit comme plateforme intermédiaire. Les ventes, prestations, paiements, livraisons, garanties et négociations sont conclus directement entre les utilisateurs. Mobile Morocco n’est pas partie à ces accords.'],
      ['3. Comptes et informations', 'L’utilisateur s’engage à fournir des informations exactes, à protéger ses identifiants et à ne pas usurper l’identité d’un tiers. Il est responsable des actions effectuées depuis son compte.'],
      ['4. Annonces et contenus', 'L’utilisateur doit publier des informations exactes, disposer des droits nécessaires sur les textes et images utilisés et respecter les lois applicables. Les contenus trompeurs, illicites, contrefaisants ou dangereux sont interdits.'],
      ['5. Transactions entre utilisateurs', 'Avant toute transaction, les parties doivent vérifier l’identité de leur interlocuteur, l’état du produit ou du service, le prix et les modalités de remise ou de livraison. N’effectuez pas de paiement sans vérifications suffisantes.'],
      ['6. Modération et disponibilité', 'La plateforme peut examiner, limiter ou retirer un contenu qui semble contraire aux présentes conditions ou aux règles applicables. La disponibilité continue du service ne peut être garantie.'],
      ['7. Contact', 'Pour toute question relative aux présentes conditions, contactez info@mobilemorocco.com. Les présentes informations constituent un cadre d’utilisation de la plateforme et ne remplacent pas un avis juridique adapté à une situation particulière.']
    ],
    privacyTitle: 'Politique de confidentialité',
    privacyDesc: 'Découvrez comment Mobile Morocco traite les informations nécessaires au fonctionnement de la plateforme.',
    privacy: [
      ['1. Informations concernées', 'Selon votre utilisation, la plateforme peut traiter les informations que vous fournissez lors de la création d’un compte, la gestion de votre profil, la publication d’une annonce ou une prise de contact : coordonnées, informations de profil, contenus publiés et échanges adressés au support.'],
      ['2. Utilisation', 'Ces informations servent au fonctionnement des comptes, à l’affichage des annonces et profils, à la mise en relation, à l’assistance, à la sécurité et à la prévention des abus.'],
      ['3. Informations visibles publiquement', 'Les informations incluses dans une annonce ou un profil destiné à être public peuvent être consultées par les visiteurs. Évitez d’y publier des données sensibles ou des informations personnelles qui ne sont pas nécessaires.'],
      ['4. Prestataires techniques', 'Le fonctionnement du service s’appuie sur des prestataires techniques, notamment pour l’hébergement et les services de base de données. Certaines données peuvent être traitées par ces prestataires dans le cadre de leurs services et de leurs conditions propres.'],
      ['5. Sécurité et conservation', 'Des mesures techniques et organisationnelles raisonnables sont utilisées pour protéger les informations. Les données sont conservées aussi longtemps que nécessaire aux finalités du service, sous réserve des obligations légales et des besoins de sécurité.'],
      ['6. Vos demandes', 'Pour demander l’accès, la rectification ou la suppression d’informations liées à votre compte, écrivez à info@mobilemorocco.com depuis l’adresse associée au compte et décrivez votre demande. Une vérification raisonnable peut être nécessaire.'],
      ['7. Mise à jour', 'Cette politique peut évoluer avec les fonctionnalités et les obligations applicables. La version publiée sur cette page est la version de référence. Pour toute question, contactez info@mobilemorocco.com.']
    ],
    updated: 'Dernière mise à jour : 11 décembre 2026',
    back: 'Retour à l’accueil',
    learn: 'En savoir plus',
    contact: 'Nous contacter',
    platform: 'Une plateforme marocaine de petites annonces et de mise en relation.',
  },
  ar: {
    aboutTitle: 'من نحن – Mobile Morocco',
    aboutDesc: 'تعرف على Mobile Morocco، المنصة المغربية للهواتف والحواسيب وقطع الغيار والمتاجر وخدمات الإصلاح.',
    aboutIntro: 'عالم الهواتف والتقنية والمعلوماتية، أصبح أسهل في المغرب.',
    aboutBody: 'Mobile Morocco منصة مغربية للإعلانات والربط بين المستخدمين والمهنيين في مجال الهواتف والحواسيب. تتيح للزوار اكتشاف إعلانات البائعين، والعثور على المتاجر، والتعرف على مقدمي خدمات الإصلاح.',
    aboutCards: [['البيع والشراء', 'تصفح إعلانات الهواتف والحواسيب والإكسسوارات وقطع الغيار.'], ['العثور على مهني', 'اكتشف المتاجر ومحلات الإصلاح المتاحة على المنصة.'], ['المقارنة والاطلاع', 'راجع المعلومات المتوفرة حول المنتجات لتسهيل الاختيار.']],
    contactTitle: 'اتصل بنا',
    contactDesc: 'تواصل مع فريق Mobile Morocco للاستفسار أو طلب المساعدة أو التبليغ عن محتوى.',
    contactIntro: 'هل لديك سؤال حول المنصة أو تحتاج إلى مساعدة؟ راسلنا.',
    contactEmail: 'البريد الإلكتروني الرسمي',
    contactNote: 'لتسهيل معالجة طلبك، أرسل رابط الصفحة المعنية واشرح طلبك بوضوح. لا ترسل كلمة المرور أو بياناتك البنكية عبر البريد الإلكتروني.',
    faqTitle: 'الأسئلة الشائعة',
    faqDesc: 'إجابات عن الأسئلة الشائعة حول الإعلانات والبائعين ومحلات الإصلاح واستخدام Mobile Morocco.',
    faqs: [
      ['هل تبيع Mobile Morocco المنتجات مباشرة؟', 'لا. Mobile Morocco منصة للإعلانات والربط بين المستخدمين. ينشر الإعلانات أصحابها من الأفراد والمهنيين.'],
      ['كيف أشتري منتجاً؟', 'افتح الإعلان، وراجع المعلومات، ثم تواصل مباشرة مع البائع عبر وسائل الاتصال المعروضة. اتفقا على الشروط قبل أي أداء.'],
      ['كيف أنشر إعلاناً؟', 'أنشئ حساباً وسجل الدخول، ثم انتقل إلى فضائك لنشر إعلان. قد تخضع بعض المنشورات للمراجعة أو الموافقة.'],
      ['كيف أجد تقنياً لإصلاح هاتفي أو حاسوبي؟', 'تصفح أقسام إصلاح الهواتف والحواسيب ودليل محلات الإصلاح، وتحقق من معلومات مقدم الخدمة قبل التواصل معه.'],
      ['هل تضمن Mobile Morocco المعاملات؟', 'لا. المنصة لا تتلقى ثمن المبيعات ولا تضمن جودة المنتجات أو حالتها أو تسليمها. تحقق من المنتج وهوية الطرف الآخر قبل أي معاملة.'],
      ['كيف أبلغ عن إعلان؟', 'راسلنا على info@mobilemorocco.com مع رابط الإعلان وسبب التبليغ.']
    ],
    termsTitle: 'شروط الاستخدام',
    termsDesc: 'اطلع على شروط استخدام منصة Mobile Morocco.',
    terms: [
      ['1. هدف المنصة', 'توفر Mobile Morocco خدمة نشر وتصفح الإعلانات وأدوات الربط بين المستخدمين في مجالات الهواتف والحواسيب والإكسسوارات وقطع الغيار والإصلاح.'],
      ['2. دور Mobile Morocco', 'تعمل Mobile Morocco كمنصة وسيطة للإعلانات والربط بين المستخدمين. تتم المبيعات والخدمات والأداء والتوصيل والضمانات والمفاوضات مباشرة بين الأطراف، والمنصة ليست طرفاً في تلك الاتفاقات.'],
      ['3. الحسابات والمعلومات', 'يلتزم المستخدم بتقديم معلومات صحيحة وحماية بيانات الدخول وعدم انتحال هوية الغير. ويتحمل مسؤولية الأنشطة المنجزة عبر حسابه.'],
      ['4. الإعلانات والمحتوى', 'يجب أن تكون المعلومات المنشورة دقيقة، وأن تتوفر للمستخدم حقوق استعمال النصوص والصور. يمنع نشر المحتوى المضلل أو غير القانوني أو المنتهك للحقوق أو الخطير.'],
      ['5. المعاملات بين المستخدمين', 'ينبغي للأطراف التحقق من هوية الطرف الآخر وحالة المنتج أو الخدمة والثمن وطريقة التسليم. لا تؤد أي مبلغ قبل إجراء التحقق الكافي.'],
      ['6. المراقبة وتوفر الخدمة', 'يجوز للمنصة مراجعة أو تقييد أو حذف محتوى يبدو مخالفاً لهذه الشروط أو للقواعد المعمول بها. ولا يمكن ضمان توفر الخدمة دون انقطاع.'],
      ['7. التواصل', 'للاستفسار حول هذه الشروط، راسل info@mobilemorocco.com. هذه المعلومات إطار لاستخدام المنصة ولا تشكل استشارة قانونية لحالة معينة.']
    ],
    privacyTitle: 'سياسة الخصوصية',
    privacyDesc: 'تعرف على كيفية تعامل Mobile Morocco مع المعلومات اللازمة لتشغيل المنصة.',
    privacy: [
      ['1. المعلومات المعنية', 'بحسب استخدامك، قد تتم معالجة المعلومات التي تقدمها عند إنشاء الحساب أو إدارة الملف الشخصي أو نشر إعلان أو التواصل مع الدعم، مثل بيانات الاتصال والملف الشخصي والمحتوى المنشور والرسائل الموجهة للدعم.'],
      ['2. كيفية الاستخدام', 'تستخدم المعلومات لتشغيل الحسابات وعرض الإعلانات والملفات الشخصية والربط بين المستخدمين وتقديم المساعدة وحماية المنصة والحد من إساءة الاستخدام.'],
      ['3. المعلومات الظاهرة للعموم', 'قد تكون المعلومات التي تدرجها في إعلان أو ملف شخصي مخصص للعرض العام متاحة للزوار. تجنب نشر بيانات حساسة أو شخصية لا حاجة لها.'],
      ['4. مقدمو الخدمات التقنية', 'تعتمد المنصة على مقدمي خدمات تقنية، بما في ذلك الاستضافة وقواعد البيانات. وقد تتم معالجة بعض البيانات من قبل هؤلاء المزودين في إطار خدماتهم وشروطهم الخاصة.'],
      ['5. الحماية والاحتفاظ', 'تُستخدم تدابير تقنية وتنظيمية معقولة لحماية المعلومات. ويتم الاحتفاظ بالبيانات للمدة اللازمة لأغراض الخدمة، مع مراعاة الالتزامات القانونية ومتطلبات الأمن.'],
      ['6. طلباتك', 'لطلب الاطلاع على معلومات حسابك أو تصحيحها أو حذفها، راسل info@mobilemorocco.com من البريد المرتبط بالحساب واشرح طلبك. قد نحتاج إلى التحقق من هويتك.'],
      ['7. التحديث', 'قد تتغير هذه السياسة مع تطور الخدمات والالتزامات المعمول بها. وتعد النسخة المنشورة في هذه الصفحة هي النسخة المرجعية. للاستفسار راسل info@mobilemorocco.com.']
    ],
    updated: 'آخر تحديث: 11 دجنبر 2026',
    back: 'العودة إلى الرئيسية',
    learn: 'اكتشف المزيد',
    contact: 'تواصل معنا',
    platform: 'منصة مغربية للإعلانات والربط بين المستخدمين والمهنيين.',
  },
  en: {
    aboutTitle: 'About Mobile Morocco',
    aboutDesc: 'Learn about Mobile Morocco, a Moroccan marketplace for phones, computers, spare parts, stores and repair services.',
    aboutIntro: 'Mobile and computing technology, easier to discover in Morocco.',
    aboutBody: 'Mobile Morocco is a Moroccan classifieds and connection platform focused on phones and computing. Visitors can discover listings published by sellers, find stores and explore repair providers.',
    aboutCards: [['Buy and sell', 'Browse listings for phones, computers, accessories and spare parts.'], ['Find a professional', 'Discover stores and repair workshops listed on the platform.'], ['Compare and explore', 'Review available product information to help make an informed choice.']],
    contactTitle: 'Contact us',
    contactDesc: 'Contact Mobile Morocco for questions, support requests or content reports.',
    contactIntro: 'Have a question about the platform or need help? Send us a message.',
    contactEmail: 'Official email',
    contactNote: 'Include the relevant page link and a clear description of your request. Never send your password or bank details by email.',
    faqTitle: 'Frequently asked questions',
    faqDesc: 'Answers about listings, sellers, repair providers and using Mobile Morocco.',
    faqs: [
      ['Does Mobile Morocco sell products directly?', 'No. Mobile Morocco is a classifieds and connection platform. Listings are published by the relevant users and professionals.'],
      ['How do I buy a product?', 'Open the listing, review its information and contact the seller directly using the displayed contact details. Agree on the terms before making any payment.'],
      ['How do I publish a listing?', 'Create an account, sign in and open your workspace to publish a listing. Some submissions may be reviewed or require approval.'],
      ['How can I find a repair provider?', 'Browse phone and computer repair sections and the repair shop directory. Check the provider information before contacting them.'],
      ['Does Mobile Morocco guarantee transactions?', 'No. The platform does not collect sale payments or guarantee the quality, condition or delivery of products offered by users. Verify the product and the other party before any transaction.'],
      ['How do I report a listing?', 'Email info@mobilemorocco.com with the listing link and the reason for your report.']
    ],
    termsTitle: 'Terms of use',
    termsDesc: 'Read the terms governing use of the Mobile Morocco platform.',
    terms: [
      ['1. Platform purpose', 'Mobile Morocco provides listing and discovery services and tools that connect users in phones, computing, accessories, spare parts and repair.'],
      ['2. Role of Mobile Morocco', 'Mobile Morocco operates as a classifieds and connection platform. Sales, services, payments, delivery, warranties and negotiations are arranged directly between users. Mobile Morocco is not a party to those agreements.'],
      ['3. Accounts and information', 'Users must provide accurate information, protect their credentials and must not impersonate others. Users are responsible for activity carried out through their accounts.'],
      ['4. Listings and content', 'Users must publish accurate information and have the necessary rights to any text and images they use. Misleading, unlawful, infringing or dangerous content is prohibited.'],
      ['5. User transactions', 'Before a transaction, users should verify the other party, product or service condition, price and handover or delivery arrangements. Do not pay before making adequate checks.'],
      ['6. Moderation and availability', 'The platform may review, restrict or remove content that appears to breach these terms or applicable rules. Continuous service availability is not guaranteed.'],
      ['7. Contact', 'For questions about these terms, contact info@mobilemorocco.com. This page provides a platform-use framework and is not legal advice for a particular situation.']
    ],
    privacyTitle: 'Privacy policy',
    privacyDesc: 'Learn how Mobile Morocco handles information needed to operate the platform.',
    privacy: [
      ['1. Information involved', 'Depending on your use, the platform may process information you provide when creating an account, managing a profile, publishing a listing or contacting support, including contact details, profile information, published content and support messages.'],
      ['2. How information is used', 'Information is used to operate accounts, display listings and profiles, connect users, provide support, secure the platform and prevent abuse.'],
      ['3. Public information', 'Information included in a listing or profile intended for public display may be visible to visitors. Avoid publishing sensitive or unnecessary personal information.'],
      ['4. Technical providers', 'The platform relies on technical service providers, including hosting and database services. Some information may be processed by those providers under their own service terms.'],
      ['5. Security and retention', 'Reasonable technical and organizational measures are used to protect information. Data is retained as long as needed for service purposes, subject to legal obligations and security needs.'],
      ['6. Your requests', 'To request access, correction or deletion of account-related information, email info@mobilemorocco.com from the email address associated with the account and describe your request. Reasonable verification may be required.'],
      ['7. Updates', 'This policy may change as features and applicable requirements evolve. The version published on this page is the reference version. For questions, contact info@mobilemorocco.com.']
    ],
    updated: 'Last updated: 11 December 2026',
    back: 'Back to home',
    learn: 'Learn more',
    contact: 'Contact us',
    platform: 'A Moroccan classifieds and connection platform.',
  },
} satisfies Record<Lang, any>;

function PageShell({ title, description, children, structuredData }: { title: string; description: string; children: ReactNode; structuredData?: object }) {
  const { language, isRTL } = useLanguage();
  const lang = (language in copy ? language : 'fr') as Lang;
  return (
    <PublicLayout>
      <SEO title={title} description={description} canonical={typeof window !== 'undefined' ? window.location.pathname : '/'} locale={lang === 'ar' ? 'ar_MA' : 'fr_MA'} structuredData={structuredData || { '@context': 'https://schema.org', '@type': 'WebPage', name: title, description, url: typeof window !== 'undefined' ? window.location.href : 'https://www.mobilemorocco.com/', inLanguage: lang === 'ar' ? 'ar-MA' : lang === 'en' ? 'en' : 'fr-MA', isPartOf: { '@type': 'WebSite', name: 'Mobile Morocco', url: 'https://www.mobilemorocco.com/' } }} />
      <div dir={isRTL ? 'rtl' : 'ltr'} lang={lang} className="min-h-[65vh] bg-[#F7F5F0]">
        <div className="mx-auto max-w-5xl px-4 py-12 sm:py-16">
          <div className="mb-8 max-w-3xl">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-[#D65B2A]">Mobile Morocco</p>
            <h1 className="font-grotesk text-3xl font-bold tracking-tight text-[#17212B] sm:text-4xl">{title}</h1>
            <p className="mt-4 text-base leading-8 text-[#596675]">{description}</p>
          </div>
          {children}
          <div className="mt-10 flex flex-wrap gap-3">
            <Link to="/" className="inline-flex items-center gap-2 rounded-xl bg-[#172B3A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#24465D]">{copy[lang].back}<ChevronRight className="h-4 w-4" /></Link>
            <Link to="/contact" className="inline-flex items-center gap-2 rounded-xl border border-[#D8D1C5] bg-white px-5 py-3 text-sm font-semibold text-[#17212B] hover:border-[#D65B2A]"><Mail className="h-4 w-4" />{copy[lang].contact}</Link>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

export function AboutPage() {
  const { language } = useLanguage();
  const lang = (language in copy ? language : 'fr') as Lang;
  const c = copy[lang];
  return <PageShell title={c.aboutTitle} description={c.aboutDesc}>
    <section className="rounded-3xl border border-[#E7E2D9] bg-white p-6 shadow-sm sm:p-9">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FCE9DF] text-[#D65B2A]"><Users className="h-6 w-6" /></div>
      <h2 className="text-2xl font-bold text-[#17212B]">{c.aboutIntro}</h2>
      <p className="mt-4 max-w-3xl leading-8 text-[#596675]">{c.aboutBody}</p>
      <p className="mt-4 text-sm text-[#71808D]">{c.platform}</p>
    </section>
    <div className="mt-5 grid gap-4 sm:grid-cols-3">{c.aboutCards.map(([heading, body]: string[]) => <article key={heading} className="rounded-2xl border border-[#E7E2D9] bg-white p-6"><h3 className="font-bold text-[#17212B]">{heading}</h3><p className="mt-2 text-sm leading-7 text-[#596675]">{body}</p></article>)}</div>
  </PageShell>;
}

export function ContactPage() {
  const { language } = useLanguage();
  const lang = (language in copy ? language : 'fr') as Lang;
  const c = copy[lang];
  return <PageShell title={c.contactTitle} description={c.contactDesc}>
    <section className="rounded-3xl border border-[#E7E2D9] bg-white p-6 shadow-sm sm:p-9">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FCE9DF] text-[#D65B2A]"><MessageCircle className="h-6 w-6" /></div>
      <h2 className="text-xl font-bold text-[#17212B]">{c.contactIntro}</h2>
      <div className="mt-6 rounded-2xl bg-[#F7F5F0] p-5">
        <p className="text-sm text-[#71808D]">{c.contactEmail}</p>
        <a className="mt-1 inline-flex items-center gap-2 text-lg font-bold text-[#D65B2A] underline underline-offset-4" href="mailto:info@mobilemorocco.com"><Mail className="h-5 w-5" />info@mobilemorocco.com</a>
      </div>
      <p className="mt-5 text-sm leading-7 text-[#596675]">{c.contactNote}</p>
    </section>
  </PageShell>;
}

export function FAQPage() {
  const { language } = useLanguage();
  const lang = (language in copy ? language : 'fr') as Lang;
  const c = copy[lang];
  const faqSchema = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: c.faqs.map(([question, answer]: string[]) => ({ '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: answer } })) };\n  return <PageShell title={c.faqTitle} description={c.faqDesc} structuredData={faqSchema}>
    <div className="space-y-3">{c.faqs.map(([question, answer]: string[]) => <details key={question} className="group rounded-2xl border border-[#E7E2D9] bg-white p-5 open:border-[#E6B49D]"><summary className="cursor-pointer list-none font-semibold text-[#17212B] marker:hidden">{question}</summary><p className="mt-3 border-t border-[#F0ECE5] pt-3 text-sm leading-7 text-[#596675]">{answer}</p></details>)}</div>
  </PageShell>;
}

function LegalPage({ kind }: { kind: 'terms' | 'privacy' }) {
  const { language } = useLanguage();
  const lang = (language in copy ? language : 'fr') as Lang;
  const c = copy[lang];
  const title = kind === 'terms' ? c.termsTitle : c.privacyTitle;
  const description = kind === 'terms' ? c.termsDesc : c.privacyDesc;
  const sections = kind === 'terms' ? c.terms : c.privacy;
  return <PageShell title={title} description={description}>
    <div className="space-y-4">{sections.map(([heading, body]: string[]) => <section key={heading} className="rounded-2xl border border-[#E7E2D9] bg-white p-5 sm:p-6"><h2 className="font-bold text-[#17212B]">{heading}</h2><p className="mt-2 text-sm leading-8 text-[#596675]">{body}</p></section>)}</div>
    <p className="mt-5 text-xs text-[#71808D]">{c.updated}</p>
  </PageShell>;
}

export function TermsPage() { return <LegalPage kind="terms" />; }
export function PrivacyPage() { return <LegalPage kind="privacy" />; }

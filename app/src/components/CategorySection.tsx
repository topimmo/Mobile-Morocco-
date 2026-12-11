import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Smartphone, Laptop, Cpu, Settings, Wrench, Store, Monitor, Gamepad2 } from "lucide-react";
import { Language } from "@/contexts/LanguageContext";

interface CategoryProps {
  categories?: {
    id: string;
    name: string;
    icon: React.ReactNode;
    description: string;
    link?: string;
  }[];
  title?: string;
  language?: Language;
}

const CategorySection = ({ categories: propCategories, title, language = "ar" }: CategoryProps) => {
  const defaults = [
    { id: "phones", name: language === "ar" ? "الهواتف الذكية" : "Smartphones", icon: <Smartphone />, description: language === "ar" ? "هواتف جديدة ومستعملة من مختلف العلامات التجارية" : "Téléphones neufs et d'occasion de toutes marques", link: "/phones" },
    { id: "computers", name: language === "ar" ? "الحواسيب" : "Ordinateurs", icon: <Laptop />, description: language === "ar" ? "حواسيب محمولة ومكتبية ومعدات الحاسوب" : "PC portables et ordinateurs de bureau", link: "/computers" },
    { id: "gaming", name: language === "ar" ? "الألعاب الإلكترونية Gaming" : "Gaming & jeux vidéo", icon: <Gamepad2 />, description: language === "ar" ? "أجهزة الألعاب والحواسيب والألعاب والملحقات والصيانة" : "Consoles, PC gaming, jeux, accessoires et réparation", link: "/search?q=gaming" },
    { id: "phone-parts", name: language === "ar" ? "قطع غيار الهواتف" : "Pièces téléphones", icon: <Settings />, description: language === "ar" ? "شاشات وبطاريات وقطع إصلاح الهواتف" : "Écrans, batteries et pièces de réparation", link: "/phone-parts" },
    { id: "computer-parts", name: language === "ar" ? "قطع غيار الحواسيب" : "Pièces informatiques", icon: <Cpu />, description: language === "ar" ? "ذاكرة وتخزين ومعالجات ومكونات الحاسوب" : "Mémoire, stockage, processeurs et composants", link: "/computer-parts" },
    { id: "equipment", name: language === "ar" ? "الإكسسوارات والمعدات" : "Accessoires et équipements", icon: <Monitor />, description: language === "ar" ? "معدات تقنية وملحقات وأدوات متنوعة" : "Équipements, accessoires et périphériques", link: "/equipment" },
    { id: "repair", name: language === "ar" ? "الإصلاح والصيانة" : "Réparation et maintenance", icon: <Wrench />, description: language === "ar" ? "خدمات إصلاح الهواتف والحواسيب" : "Services de réparation de téléphones et ordinateurs", link: "/repair/phones" },
    { id: "stores", name: language === "ar" ? "المتاجر والمهنيون" : "Boutiques et professionnels", icon: <Store />, description: language === "ar" ? "اكتشف المتاجر والمهنيين في مدينتك" : "Découvrez les boutiques et professionnels près de chez vous", link: "/stores" },
  ];
  const categories = propCategories || defaults;

  return (
    <section className="w-full py-6 sm:py-8 md:py-12 lg:py-16 bg-background">
      <div className="containerPage">
        <h2 className="text-2xl sm:text-2xl md:text-3xl font-bold text-center mb-6 sm:mb-8 md:mb-10 text-primary">
          {title || (language === "ar" ? "تصفح حسب الفئة" : "Explorer par catégorie")}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
          {categories.map((category) => (
            <motion.div key={category.id} whileHover={{ y: -4 }} transition={{ type: "spring", stiffness: 300 }}>
              <Link to={category.link || "/category"} className="block h-full min-h-[140px]">
                <Card className="h-full cursor-pointer hover:border-primary hover:shadow-md transition-all duration-300">
                  <CardContent className="flex flex-col items-center justify-center p-4 md:p-5 text-center h-full min-h-[140px]">
                    <div className="rounded-full bg-primary/10 p-3 mb-3">{category.icon}</div>
                    <h3 className="font-semibold text-base md:text-lg mb-1">{category.name}</h3>
                    <p className="text-muted-foreground text-xs sm:text-sm line-clamp-2">{category.description}</p>
                  </CardContent>
                </Card>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default CategorySection;

ALTER TABLE public.subscription_plans
  ADD COLUMN IF NOT EXISTS analytics_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS advanced_analytics_enabled boolean NOT NULL DEFAULT false;

UPDATE public.subscription_plans
SET analytics_enabled = id IN ('starter','pro','business'),
    advanced_analytics_enabled = id IN ('pro','business'),
    features_ar = CASE id
      WHEN 'free' THEN ARRAY['حتى 10 منتجات نشطة','صفحة نشاط أساسية','استقبال رسائل الزبائن']
      WHEN 'starter' THEN ARRAY['حتى 50 منتجاً نشطاً','صفحة متجر محسنة','إحصاء مشاهدات المنتجات']
      WHEN 'pro' THEN ARRAY['حتى 200 منتج نشط','إدارة المخزون والتنبيه عند انخفاضه','إحصاء مشاهدات المنتجات','إدارة موسعة للكتالوج']
      WHEN 'business' THEN ARRAY['حتى 1000 منتج نشط','إدارة المخزون والتنبيه عند انخفاضه','إحصاء مشاهدات المنتجات','سعة كبيرة للكتالوج التجاري']
      ELSE features_ar END,
    features_fr = CASE id
      WHEN 'free' THEN ARRAY['Jusqu’à 10 produits actifs','Page professionnelle de base','Réception des messages']
      WHEN 'starter' THEN ARRAY['Jusqu’à 50 produits actifs','Page boutique améliorée','Statistiques des vues produits']
      WHEN 'pro' THEN ARRAY['Jusqu’à 200 produits actifs','Gestion de stock et alerte de seuil bas','Statistiques des vues produits','Gestion étendue du catalogue']
      WHEN 'business' THEN ARRAY['Jusqu’à 1 000 produits actifs','Gestion de stock et alerte de seuil bas','Statistiques des vues produits','Grande capacité de catalogue professionnel']
      ELSE features_fr END,
    updated_at = now()
WHERE id IN ('free','starter','pro','business');
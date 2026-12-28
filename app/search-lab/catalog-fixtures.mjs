// Synthetic records only. Never export production users, private listings, or pending moderation data here.
export const catalogFixtures = [
  { id: "mm-phone-001", title_ar: "آيفون 13 مستعمل بحالة جيدة", title_fr: "iPhone 13 occasion en bon état", brand: "Apple", model: "iPhone 13", category: "phone", city_id: "casablanca", city_ar: "الدار البيضاء", city_fr: "Casablanca", price: 4200, condition: "used", description_ar: "هاتف آيفون مع مساحة 128 جيجابايت", description_fr: "Téléphone Apple avec 128 Go de stockage", created_at: 1766000000 },
  { id: "mm-phone-002", title_ar: "سامسونغ غالاكسي A54", title_fr: "Samsung Galaxy A54", brand: "Samsung", model: "Galaxy A54", category: "phone", city_id: "rabat", city_ar: "الرباط", city_fr: "Rabat", price: 2800, condition: "used", description_ar: "هاتف ذكي بشاشة واضحة وبطارية جيدة", description_fr: "Smartphone avec écran net et bonne batterie", created_at: 1765900000 },
  { id: "mm-phone-003", title_ar: "شاومي ريدمي نوت 13", title_fr: "Xiaomi Redmi Note 13", brand: "Xiaomi", model: "Redmi Note 13", category: "phone", city_id: "marrakech", city_ar: "مراكش", city_fr: "Marrakech", price: 1700, condition: "new", description_ar: "هاتف جديد مع ضمان", description_fr: "Téléphone neuf avec garantie", created_at: 1765800000 },
  { id: "mm-phone-004", title_ar: "أوبو رينو 11", title_fr: "Oppo Reno 11", brand: "Oppo", model: "Reno 11", category: "phone", city_id: "tanger", city_ar: "طنجة", city_fr: "Tanger", price: 2400, condition: "used", description_ar: "هاتف أوبو مستعمل", description_fr: "Mobile Oppo d'occasion", created_at: 1765700000 },
  { id: "mm-phone-005", title_ar: "آيفون 12 بسعر مناسب", title_fr: "iPhone 12 à petit prix", brand: "Apple", model: "iPhone 12", category: "phone", city_id: "fes", city_ar: "فاس", city_fr: "Fès", price: 3200, condition: "used", description_ar: "هاتف آيفون 64 جيجابايت", description_fr: "Téléphone iPhone 64 Go", created_at: 1765600000 },
  { id: "mm-computer-001", title_ar: "حاسوب HP EliteBook 840 G8", title_fr: "Ordinateur HP EliteBook 840 G8", brand: "HP", model: "EliteBook 840 G8", category: "computer", city_id: "casablanca", city_ar: "الدار البيضاء", city_fr: "Casablanca", price: 5500, condition: "used", description_ar: "حاسوب محمول للأعمال 16 جيجابايت RAM", description_fr: "PC portable professionnel, 16 Go de RAM", created_at: 1765500000 },
  { id: "mm-computer-002", title_ar: "لينوفو ThinkPad T14", title_fr: "Lenovo ThinkPad T14", brand: "Lenovo", model: "ThinkPad T14", category: "computer", city_id: "rabat", city_ar: "الرباط", city_fr: "Rabat", price: 6200, condition: "used", description_ar: "كمبيوتر محمول بمعالج قوي", description_fr: "Ordinateur portable avec processeur performant", created_at: 1765400000 },
  { id: "mm-computer-003", title_ar: "ديل Latitude 5420", title_fr: "Ordinateur Dell Latitude 5420", brand: "Dell", model: "Latitude 5420", category: "computer", city_id: "marrakech", city_ar: "مراكش", city_fr: "Marrakech", price: 4800, condition: "used", description_ar: "حاسوب مهني بحالة جيدة", description_fr: "PC professionnel en bon état", created_at: 1765300000 },
  { id: "mm-computer-004", title_ar: "حاسوب ألعاب ASUS TUF", title_fr: "PC Gaming ASUS TUF", brand: "ASUS", model: "TUF Gaming", category: "gaming", city_id: "tanger", city_ar: "طنجة", city_fr: "Tanger", price: 8500, condition: "used", description_ar: "حاسوب ألعاب بكرت شاشة منفصل", description_fr: "Ordinateur gaming avec carte graphique dédiée", created_at: 1765200000 },
  { id: "mm-part-001", title_ar: "ذاكرة RAM DDR4 سعة 16GB", title_fr: "Barrette mémoire RAM DDR4 16 Go", brand: "Kingston", model: "DDR4 16GB", category: "computer_part", city_id: "casablanca", city_ar: "الدار البيضاء", city_fr: "Casablanca", price: 380, condition: "new", description_ar: "قطعة حاسوب ذاكرة داخلية", description_fr: "Composant informatique mémoire vive", created_at: 1765100000 },
  { id: "mm-part-002", title_ar: "شاشة بديلة Samsung A52", title_fr: "Écran de remplacement Samsung A52", brand: "Samsung", model: "A52 Screen", category: "spare_part", city_id: "fes", city_ar: "فاس", city_fr: "Fès", price: 650, condition: "new", description_ar: "قطعة غيار شاشة للهاتف", description_fr: "Pièce détachée écran pour téléphone", created_at: 1765000000 },
  { id: "mm-phone-006", title_ar: "هاتف شاومي Redmi 12", title_fr: "Téléphone Xiaomi Redmi 12", brand: "Xiaomi", model: "Redmi 12", category: "phone", city_id: "agadir", city_ar: "أكادير", city_fr: "Agadir", price: 1300, condition: "used", description_ar: "جوال اقتصادي مستعمل", description_fr: "Mobile économique d'occasion", created_at: 1764900000 }
];

export const searchSettings = {
  searchableAttributes: ["search_normalized", "title_ar", "title_fr", "brand", "model", "city_ar", "city_fr", "description_ar", "description_fr"],
  filterableAttributes: ["city_id", "category", "brand", "condition", "price"],
  sortableAttributes: ["price", "created_at"],
  displayedAttributes: ["id", "title_ar", "title_fr", "brand", "model", "category", "city_id", "city_ar", "city_fr", "price", "condition"],
  synonyms: {
    "smartphone": ["téléphone", "telephone", "mobile", "هاتف", "جوال"],
    "ordinateur": ["computer", "pc", "حاسوب", "كمبيوتر"],
    "gaming": ["jeu", "jeux", "ألعاب"],
    "pièce": ["piece", "spare part", "قطع غيار", "قطعة"],
    "casablanca": ["casa", "الدار البيضاء"],
    "rabat": ["الرباط"],
    "marrakech": ["مراكش"],
    "tanger": ["طنجة"]
  }
};

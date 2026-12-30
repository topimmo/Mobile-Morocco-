type ListingImageCandidate = {
  image_url?: string | null;
  sort_order?: number | null;
  alt_text_ar?: string | null;
  alt_text_fr?: string | null;
};

export function isUsableListingImage(src?: string | null): boolean {
  return Boolean(src && !src.toLowerCase().includes('mobile-morocco') && !src.toLowerCase().includes('/logo') && !src.toLowerCase().includes('brand-mark.svg'));
}

/** Selects a real HTTPS product photo from Supabase Storage or a seller catalogue. */
export function getPublicListingImageUrl(
  images: readonly ListingImageCandidate[] | null | undefined,
): string {
  return [...(images || [])]
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .map((image) => ({
      url: image.image_url?.trim() || "",
      alt: [image.alt_text_ar, image.alt_text_fr].filter(Boolean).join(" "),
    }))
    .find(({ url, alt }) => {
      if (!url || /(?:صورة الملف الشخصي|photo de profil|seller profile|logo|brand-mark)/i.test(alt)) return false;
      try {
        const parsed = new URL(url);
        if (parsed.protocol !== "https:") return false;
        if (/mobile[-_ ]?morocco|\/logo(?:[._/?-]|$)|brand-mark\.svg/i.test(parsed.pathname)) return false;
        return /\.(?:avif|gif|jpe?g|png|webp)$/i.test(parsed.pathname)
          || parsed.pathname.includes("/storage/v1/object/public/item-images/");
      } catch {
        return false;
      }
    })?.url || "";
}

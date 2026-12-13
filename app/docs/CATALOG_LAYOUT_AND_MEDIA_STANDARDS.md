# Mobile Morocco — Catalog, Product Image & Advertising Layout Standards

## Purpose
Keep every category readable and visually consistent on desktop and mobile. Sponsored placements must remain clearly separated from ordinary marketplace listings.

## Product image standards

| Listing type | Recommended source ratio | Minimum source size | Display behavior |
|---|---:|---:|---|
| Smartphones and tablets | 4:3 | 1200 × 900 px | Contain; show the complete device |
| Computers and laptops | 4:3 | 1200 × 900 px | Contain; preserve screen and body |
| Gaming consoles and controllers | 4:3 | 1200 × 900 px | Contain |
| Game boxes / cover art | 2:3 portrait | 900 × 1350 px | Contain; do not crop cover text |
| Phone spare parts and donor phones | 4:3 | 1200 × 900 px | Contain; neutral background |
| Computer components | 4:3 | 1200 × 900 px | Contain |
| Small accessories (cables, cases, adapters) | 1:1 | 1000 × 1000 px | Contain |
| Repair tools and equipment | 4:3 | 1200 × 900 px | Contain |

- Keep the product centered with even margins and a plain, well-lit background.
- Do not stretch images and do not crop the product to fill the card.
- For spare parts, ask sellers to include a full view, connector/label close-up, and any damage.
- For donor phones, show front, back, sides, and the exact model; list each recoverable part and its condition in text.
- For gaming products, identify whether the listing is a console, PC gaming component, game, or accessory. Do not use a game-cover crop for hardware.
- Recommended gallery: 3–8 clear photos per listing. This is a content guideline, not a current upload-limit guarantee.

## Product listing grid

- Standard category page: 24 ordinary listings per page.
- Mobile: 2 cards per row where space permits; list view remains 1 card per row.
- Desktop category content area: 3 cards per row beside the filters.
- Product cards use a consistent 4:3 media frame and `object-fit: contain`.
- Keep title, price, condition, location, and seller visible without requiring image text.
- Pagination controls appear after the current page's listings.
- Current catalogue query still fetches up to 100 records before client-side filtering/pagination. The 24-per-page UI currently paginates this loaded set; full server-side pagination beyond the 100-record fetch is a separate follow-up.

## Sponsored advertising creative sizes

The current application supports these creative source sizes:

| Existing size key | Source dimensions | Intended use |
|---|---:|---|
| `large-banner` | 728 × 90 px | Main horizontal banner |
| `medium-rectangle` | 300 × 250 px | Sidebar / content rectangle |
| `small-square` | 250 × 250 px | Compact square placement |

- Preserve the original aspect ratio on every screen; scale down to fit the available width.
- Keep important text and logos away from the edges.
- Use JPG, PNG, or WebP for static creative; optimize file size before upload.
- Video creative must be muted, inline, and must not force audio.
- A dedicated 320 × 100 mobile banner and 970 × 250 desktop billboard are useful future formats, but are not selectable in the current `AdSize` type and must not be enabled until the database and booking/pricing rules support them.

## Maximum sponsored placements per page

These are page-level display caps, not a promise that every slot is sold or filled.

| Page | Desktop cap | Mobile cap |
|---|---|---|
| Homepage | 1 main banner + 1 secondary placement | 1 banner + 1 secondary placement |
| Category (phones, computers, parts, gaming, accessories) | 1 category banner + 1 sidebar + 1 footer | 1 category banner + 1 footer |
| Product detail | 1 product placement + 1 footer | 1 product placement + 1 footer |
| Search results | 1 search banner + 1 sidebar | 1 search banner |
| Store / vendor profile | 1 vendor placement + 1 footer | 1 vendor placement + 1 footer |

- Never show more than 2 sponsored placements in the initial mobile viewport.
- Do not insert sponsored cards between ordinary listings by default.
- Keep the “Sponsored / ممول” label visible.
- A missing or unbooked ad slot should collapse cleanly without leaving a blank reserved area.
- Do not display the same campaign twice in the same page view.
- Booking must be tied to the selected placement and date range; approval and payment checks remain separate from visual layout.

## Implementation status in this change

- Product listing cards now use contain-fit images rather than cropping product photos.
- Category pages show 24 listings per page, with 2 mobile columns and 3 desktop columns in grid mode.
- Category sidebar ads are hidden on mobile; the category banner and footer remain the mobile placements.
- Existing ad creative sizes and database values were retained; no database migration or pricing change was made.

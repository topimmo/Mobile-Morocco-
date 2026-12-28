# Mobile Morocco — isolated Meilisearch lab

This is a local proof of concept only. It uses synthetic sample listings, a local Docker container, and a dedicated index. It does not connect to Supabase, Vercel, production listings, user records, pending moderation data, or the public website.

## Start the local engine

From this directory:

```sh
docker compose up -d
node seed.mjs
node server.mjs
```

Open the bilingual demo at http://127.0.0.1:4174. Alternatively, from the parent `app/` directory, launch it with `pnpm run search:lab`. It supports Arabic/French keyword queries, city/category filters, MAD price ranges, and relevance/price sorting. The Node server keeps the local Meilisearch master key out of browser code.

Meilisearch is bound to `127.0.0.1:7700` only. The development master key in this compose file is for local testing; never reuse it outside this isolated lab.

## Search examples

```sh
curl -s http://127.0.0.1:7700/indexes/mobile_morocco_demo/search \
  -H 'Authorization: Bearer mm-search-lab-dev-only-change-this-key' \
  -H 'Content-Type: application/json' \
  --data '{"q":"هاتف سامسونغ","limit":5}'

curl -s http://127.0.0.1:7700/indexes/mobile_morocco_demo/search \
  -H 'Authorization: Bearer mm-search-lab-dev-only-change-this-key' \
  -H 'Content-Type: application/json' \
  --data '{"q":"ordinateur portable","filter":"city_id = \"casablanca\" AND price <= 6000","sort":["price:asc"],"limit":5}'
```

The dataset contains Arabic and French titles/descriptions, Moroccan city labels, brands, categories, conditions, and MAD prices. The index enables city/category/brand/condition/price filters and price/date sorting. Synonym sets provide cross-language search experiments. Meilisearch's tokenizer includes Arabic article segmentation and diacritic normalization; the helper functions in this folder only normalize the query and construct allowlisted filters.

## Tests and cleanup

```sh
node --test scripts/meilisearch-lab.test.mjs
docker compose down -v
```

Removing the volume deletes only this lab's synthetic index.

## Decision gate before production

Do not connect this prototype to production yet. First compare relevance for Arabic and French queries, city/price filter correctness, typo tolerance, index size, memory use, indexing time, query p50/p95, and failure behavior against the current Supabase search. A production design would need a server-side indexing worker, public-approved-listings-only projection, deletion/unpublish propagation, key isolation, rate limits, and a fallback to Supabase. Never expose the Meilisearch master key in browser code.

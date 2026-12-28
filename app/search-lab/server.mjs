import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { buildCatalogFilters, normalizeSearchText } from "./search-utils.mjs";

const root = dirname(fileURLToPath(import.meta.url));
const baseUrl = (process.env.MEILI_URL || "http://127.0.0.1:7700").replace(/\\/$/, "");
const masterKey = process.env.MEILI_MASTER_KEY || "mm-search-lab-dev-only-change-this-key";
const allowedSorts = new Set(["price:asc", "price:desc", "created_at:desc"]);
const jsonHeaders = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };

async function readJson(request) {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 10_000) throw new Error("Request body too large");
  }
  return body ? JSON.parse(body) : {};
}

async function handleSearch(request, response) {
  try {
    const input = await readJson(request);
    const q = typeof input.q === "string" ? normalizeSearchText(input.q.slice(0, 100)) : "";
    const filter = buildCatalogFilters({
      cityId: input.cityId,
      category: input.category,
      minPrice: Number.isFinite(input.minPrice) ? input.minPrice : undefined,
      maxPrice: Number.isFinite(input.maxPrice) ? input.maxPrice : undefined,
    });
    const sort = allowedSorts.has(input.sort) ? [input.sort] : undefined;
    const result = await fetch(`${baseUrl}/indexes/mobile_morocco_demo/search`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${masterKey}` },
      body: JSON.stringify({ q, filter, sort, limit: 24, attributesToRetrieve: ["id", "title_ar", "title_fr", "brand", "model", "category", "city_ar", "city_fr", "price", "condition"] }),
    });
    const data = await result.json().catch(() => ({}));
    if (!result.ok) throw new Error(data.message || `Meilisearch returned ${result.status}`);
    response.writeHead(200, jsonHeaders);
    response.end(JSON.stringify(data));
  } catch (error) {
    response.writeHead(400, jsonHeaders);
    response.end(JSON.stringify({ error: error instanceof Error ? error.message : "Search request failed" }));
  }
}

const server = createServer(async (request, response) => {
  if (request.method === "GET" && request.url === "/") {
    try {
      const html = await readFile(join(root, "index.html"));
      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      response.end(html);
    } catch {
      response.writeHead(500);
      response.end("Search lab page unavailable");
    }
    return;
  }
  if (request.method === "POST" && request.url === "/api/search") {
    await handleSearch(request, response);
    return;
  }
  response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  response.end("Not found");
});

server.listen(4174, "127.0.0.1", () => {
  console.log("Mobile Morocco search lab: http://127.0.0.1:4174");
});

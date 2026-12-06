#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const DEVICE_TYPES = new Set(["phone", "laptop", "tablet", "desktop", "component"]);
const REQUIRED = [
  "device_type", "brand", "model", "specifications",
  "source_provider", "source_record_id", "source_url",
  "license_id", "attribution_text",
];

export function normalizeDeviceKey(device) {
  const raw = [device.device_type, device.brand, device.model, device.variant ?? ""].join(" ");
  return raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function validateRecords(input) {
  const records = Array.isArray(input) ? input : input?.devices;
  if (!Array.isArray(records)) throw new Error('Input must be an array or an object with a "devices" array.');

  const seenSourceIds = new Set();
  const seenCatalogKeys = new Set();
  return records.map((record, index) => {
    if (!record || typeof record !== "object" || Array.isArray(record)) {
      throw new Error(`Record ${index + 1}: expected an object.`);
    }
    for (const field of REQUIRED) {
      if (record[field] === undefined || record[field] === null || record[field] === "") {
        throw new Error(`Record ${index + 1}: missing required field "${field}".`);
      }
    }
    if (!DEVICE_TYPES.has(record.device_type)) {
      throw new Error(`Record ${index + 1}: unsupported device_type "${record.device_type}".`);
    }
    for (const field of ["brand", "model", "source_provider", "source_record_id", "license_id", "attribution_text"]) {
      if (typeof record[field] !== "string" || !record[field].trim()) {
        throw new Error(`Record ${index + 1}: "${field}" must be a non-empty string.`);
      }
    }
    if (!record.specifications || typeof record.specifications !== "object" || Array.isArray(record.specifications)) {
      throw new Error(`Record ${index + 1}: specifications must be a JSON object.`);
    }
    let sourceUrl;
    try {
      sourceUrl = new URL(record.source_url);
    } catch {
      throw new Error(`Record ${index + 1}: source_url must be a valid HTTP(S) URL.`);
    }
    if (!["http:", "https:"].includes(sourceUrl.protocol)) {
      throw new Error(`Record ${index + 1}: source_url must use HTTP or HTTPS.`);
    }
    const providerKey = `${record.source_provider.trim().toLowerCase()}:${record.source_record_id.trim()}`;
    if (seenSourceIds.has(providerKey)) throw new Error(`Record ${index + 1}: duplicate provider/source_record_id in this file.`);
    seenSourceIds.add(providerKey);

    const normalizedKey = normalizeDeviceKey(record);
    if (!normalizedKey) throw new Error(`Record ${index + 1}: brand/model key is empty after normalization.`);
    if (seenCatalogKeys.has(normalizedKey)) {
      throw new Error(`Record ${index + 1}: duplicate canonical device key in this file; combine its source records instead of importing a second catalog device.`);
    }
    seenCatalogKeys.add(normalizedKey);

    return {
      device_type: record.device_type,
      brand: record.brand.trim(),
      model: record.model.trim(),
      variant: typeof record.variant === "string" ? record.variant.trim() : "",
      normalized_key: normalizedKey,
      manufacturer_model_code: record.manufacturer_model_code?.trim() || null,
      specifications: record.specifications,
      primary_source_provider: record.source_provider.trim().toLowerCase(),
      primary_source_record_id: record.source_record_id.trim(),
      // Import never publishes or marks a device as verified.
      verification_status: "unverified",
      catalog_status: "draft",
      source: {
        source_provider: record.source_provider.trim().toLowerCase(),
        source_record_id: record.source_record_id.trim(),
        source_url: sourceUrl.toString(),
        license_id: record.license_id.trim(),
        attribution_text: record.attribution_text.trim(),
        verification_status: "unverified",
      },
    };
  });
}

async function requestJson(baseUrl, serviceKey, path, options = {}) {
  const response = await fetch(new URL(path, baseUrl), {
    ...options,
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`Supabase request failed (${response.status}): ${body.slice(0, 500)}`);
  return body ? JSON.parse(body) : [];
}

async function getOrCreateCatalogRecord(baseUrl, serviceKey, record) {
  const query = new URLSearchParams({
    on_conflict: "primary_source_provider,primary_source_record_id",
  });
  const inserted = await requestJson(baseUrl, serviceKey, `/rest/v1/device_catalog?${query}`, {
    method: "POST",
    headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
    body: JSON.stringify({
      device_type: record.device_type,
      brand: record.brand,
      model: record.model,
      variant: record.variant,
      normalized_key: record.normalized_key,
      manufacturer_model_code: record.manufacturer_model_code,
      specifications: record.specifications,
      primary_source_provider: record.primary_source_provider,
      primary_source_record_id: record.primary_source_record_id,
      verification_status: "unverified",
      catalog_status: "draft",
    }),
  });
  if (inserted[0]?.id) return inserted[0].id;

  const lookup = new URLSearchParams({
    select: "id",
    primary_source_provider: `eq.${record.primary_source_provider}`,
    primary_source_record_id: `eq.${record.primary_source_record_id}`,
    limit: "1",
  });
  const existing = await requestJson(baseUrl, serviceKey, `/rest/v1/device_catalog?${lookup}`);
  if (!existing[0]?.id) throw new Error("Could not resolve the existing catalog record after an idempotent insert.");
  return existing[0].id;
}

async function findExistingSourceCatalogId(baseUrl, serviceKey, record) {
  const query = new URLSearchParams({
    select: "device_catalog_id",
    source_provider: `eq.${record.source.source_provider}`,
    source_record_id: `eq.${record.source.source_record_id}`,
    limit: "1",
  });
  const rows = await requestJson(baseUrl, serviceKey, `/rest/v1/device_catalog_sources?${query}`);
  return rows[0]?.device_catalog_id ?? null;
}

async function findPrimaryCatalogId(baseUrl, serviceKey, record) {
  const query = new URLSearchParams({
    select: "id",
    primary_source_provider: `eq.${record.primary_source_provider}`,
    primary_source_record_id: `eq.${record.primary_source_record_id}`,
    limit: "1",
  });
  const rows = await requestJson(baseUrl, serviceKey, `/rest/v1/device_catalog?${query}`);
  return rows[0]?.id ?? null;
}

async function assertSourceLinkCompatible(baseUrl, serviceKey, record) {
  const linkedCatalogId = await findExistingSourceCatalogId(baseUrl, serviceKey, record);
  if (!linkedCatalogId) return;

  const primaryCatalogId = await findPrimaryCatalogId(baseUrl, serviceKey, record);
  if (!primaryCatalogId || primaryCatalogId !== linkedCatalogId) {
    throw new Error(
      `Source ${record.source.source_provider}:${record.source.source_record_id} is already linked to a different catalog record; refusing to create or relink a duplicate.`
    );
  }
}

export async function importRecords(records, { baseUrl, serviceKey }) {
  if (!baseUrl || !serviceKey) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required with --apply.");
  let createdSources = 0;
  for (const record of records) {
    // Detect a stale/conflicting source link before creating a catalog row.
    await assertSourceLinkCompatible(baseUrl, serviceKey, record);

    const catalogId = await getOrCreateCatalogRecord(baseUrl, serviceKey, record);
    const sourceQuery = new URLSearchParams({ on_conflict: "source_provider,source_record_id" });
    await requestJson(baseUrl, serviceKey, `/rest/v1/device_catalog_sources?${sourceQuery}`, {
      method: "POST",
      headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify({
        device_catalog_id: catalogId,
        source_provider: record.source.source_provider,
        source_record_id: record.source.source_record_id,
        source_url: record.source.source_url,
        license_id: record.source.license_id,
        attribution_text: record.source.attribution_text,
        verification_status: "unverified",
      }),
    });

    // ignore-duplicates may silently retain a source row linked elsewhere.
    // Read it back and fail closed rather than reporting a false success.
    const linkedCatalogId = await findExistingSourceCatalogId(baseUrl, serviceKey, record);
    if (linkedCatalogId !== catalogId) {
      throw new Error(
        `Source ${record.source.source_provider}:${record.source.source_record_id} is not linked to the expected catalog record; import stopped.`
      );
    }
    createdSources += 1;
  }
  return { processed: records.length, sourceRowsAttempted: createdSources };
}

async function main() {
  const args = process.argv.slice(2);
  const inputIndex = args.indexOf("--input");
  if (inputIndex === -1 || !args[inputIndex + 1]) {
    throw new Error("Usage: node scripts/device-catalog-import.mjs --input <file.json> [--apply]");
  }
  const apply = args.includes("--apply");
  const inputPath = resolve(args[inputIndex + 1]);
  const input = JSON.parse(await readFile(inputPath, "utf8"));
  const records = validateRecords(input);
  console.log(`Validated ${records.length} device record(s).`);
  console.log("All records will remain draft and unverified.");

  if (!apply) {
    console.log("DRY RUN only: no database writes performed.");
    for (const record of records) {
      console.log(`- ${record.brand} ${record.model} ${record.variant} [${record.primary_source_provider}]`);
    }
    return;
  }

  const result = await importRecords(records, {
    baseUrl: process.env.SUPABASE_URL,
    serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  });
  console.log(JSON.stringify(result));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

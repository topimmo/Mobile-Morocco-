import test from "node:test";
import assert from "node:assert/strict";
import { normalizeDeviceKey, validateRecords } from "./device-catalog-import.mjs";

const validRecord = {
  device_type: "phone",
  brand: "Éléphone",
  model: "A 16 5G",
  variant: "6GB / 128GB",
  specifications: { ram_gb: 6, storage_gb: 128 },
  source_provider: "TechAPI",
  source_record_id: "device-001",
  source_url: "https://example.org/devices/device-001",
  license_id: "CC-BY-SA-4.0",
  attribution_text: "Data from TechAPI",
};

test("normalizes accents and variant into a stable key", () => {
  assert.equal(normalizeDeviceKey(validRecord), "phone elephone a 16 5g 6gb 128gb");
});

test("forces imported records to draft and unverified", () => {
  const [record] = validateRecords({ devices: [{ ...validRecord, catalog_status: "published", verification_status: "verified" }] });
  assert.equal(record.catalog_status, "draft");
  assert.equal(record.verification_status, "unverified");
  assert.equal(record.source.verification_status, "unverified");
});

test("rejects missing license attribution", () => {
  const invalid = { ...validRecord };
  delete invalid.attribution_text;
  assert.throws(() => validateRecords([invalid]), /attribution_text/);
});

test("rejects non-HTTP source URLs", () => {
  assert.throws(() => validateRecords([{ ...validRecord, source_url: "file:///tmp/device.json" }]), /HTTP or HTTPS/);
});

test("rejects duplicate source identifiers in one batch", () => {
  assert.throws(() => validateRecords([validRecord, validRecord]), /duplicate provider\/source_record_id/);
});

test("rejects unsupported device types", () => {
  assert.throws(() => validateRecords([{ ...validRecord, device_type: "smartwatch" }]), /unsupported device_type/);
});

test("preserves Arabic letters when normalizing device names", () => {
  const arabicDevice = { ...validRecord, brand: "سامسونج", model: "جالاكسي S24" };
  assert.equal(normalizeDeviceKey(arabicDevice), "phone سامسونج جالاكسي s24 6gb 128gb");
});

test("rejects duplicate canonical device keys from different sources", () => {
  const secondSource = {
    ...validRecord,
    source_provider: "AnotherProvider",
    source_record_id: "device-002",
  };
  assert.throws(
    () => validateRecords([validRecord, secondSource]),
    /duplicate canonical device key/
  );
});

function jsonResponse(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

test("stops before creating a catalog row when an existing source points elsewhere", async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url, options = {}) => {
    const parsed = new URL(url);
    requests.push({ url: parsed, method: options.method ?? "GET" });
    if (parsed.pathname.endsWith("/device_catalog_sources")) {
      return jsonResponse([{ device_catalog_id: "catalog-other" }]);
    }
    if (parsed.pathname.endsWith("/device_catalog")) {
      return jsonResponse([{ id: "catalog-current" }]);
    }
    throw new Error(`Unexpected request: ${parsed.pathname}`);
  };

  try {
    await assert.rejects(
      importRecordsForTest([validRecord]),
      /already linked to a different catalog record/
    );
    assert.equal(requests.length, 2);
    assert.ok(requests.every((request) => request.method === "GET"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("allows an idempotent import when the source already points to the same catalog row", async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url, options = {}) => {
    const parsed = new URL(url);
    const method = options.method ?? "GET";
    requests.push({ path: parsed.pathname, method });
    if (parsed.pathname.endsWith("/device_catalog_sources") && method === "GET") {
      return jsonResponse([{ device_catalog_id: "catalog-1" }]);
    }
    if (parsed.pathname.endsWith("/device_catalog") && method === "GET") {
      return jsonResponse([{ id: "catalog-1" }]);
    }
    if (parsed.pathname.endsWith("/device_catalog") && method === "POST") {
      return jsonResponse([]);
    }
    if (parsed.pathname.endsWith("/device_catalog_sources") && method === "POST") {
      return jsonResponse([]);
    }
    throw new Error(`Unexpected request: ${method} ${parsed.pathname}`);
  };

  try {
    const result = await importRecordsForTest([validRecord]);
    assert.deepEqual(result, { processed: 1, sourceRowsAttempted: 1 });
    assert.equal(requests.filter((request) => request.method === "POST").length, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

async function importRecordsForTest(records) {
  const { importRecords } = await import("./device-catalog-import.mjs");
  return importRecords(validateRecords(records), {
    baseUrl: "https://example.supabase.co",
    serviceKey: "test-service-role-key",
  });
}

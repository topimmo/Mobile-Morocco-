import { catalogFixtures, searchSettings } from "./catalog-fixtures.mjs";

const baseUrl = (process.env.MEILI_URL || "http://127.0.0.1:7700").replace(/\/$/, "");
const masterKey = process.env.MEILI_MASTER_KEY || "mm-search-lab-dev-only-change-this-key";
const headers = { "Content-Type": "application/json", Authorization: `Bearer ${masterKey}` };

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, { ...options, headers: { ...headers, ...options.headers } });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`Meilisearch ${response.status} ${path}: ${JSON.stringify(body)}`);
  return body;
}

async function waitForTask(taskUid) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const task = await request(`/tasks/${taskUid}`);
    if (task.status === "succeeded") return task;
    if (task.status === "failed" || task.status === "canceled") throw new Error(`Meilisearch task ${taskUid}: ${JSON.stringify(task.error)}`);
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error(`Timed out waiting for Meilisearch task ${taskUid}`);
}

async function main() {
  await request("/health");
  try {
    await request("/indexes/mobile_morocco_demo");
  } catch (error) {
    if (!String(error).includes("index_not_found")) throw error;
    const created = await request("/indexes", { method: "POST", body: JSON.stringify({ uid: "mobile_morocco_demo", primaryKey: "id" }) });
    await waitForTask(created.taskUid);
  }

  const settingsTask = await request("/indexes/mobile_morocco_demo/settings", { method: "PATCH", body: JSON.stringify(searchSettings) });
  await waitForTask(settingsTask.taskUid);
  const documentsTask = await request("/indexes/mobile_morocco_demo/documents", { method: "POST", body: JSON.stringify(catalogFixtures) });
  await waitForTask(documentsTask.taskUid);

  console.log(`Seeded ${catalogFixtures.length} synthetic listings into mobile_morocco_demo.`);
  console.log("Try Arabic/French terms, then add filter expressions such as city_id = \"casablanca\" AND price <= 5000.");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

import { createClipJungServer } from "./app.js";
import { safeLog } from "./http-utils.js";
import { processDueJobs } from "./jobs.js";
import { seedDemoDataset } from "./seed-data.js";

async function main() {
  const srv = await createClipJungServer();
  if (process.env.NODE_ENV !== "production") {
    seedDemoDataset(srv.db);
  }
  safeLog("info", "ClipJung backend API listening", { url: `http://127.0.0.1:${srv.port}` });

  const workerTimer = setInterval(() => {
    void processDueJobs(srv.db, 5);
  }, 15_000);

  const shutdown = async () => {
    clearInterval(workerTimer);
    await srv.close();
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
}

void main();

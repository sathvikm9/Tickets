import { ensureDataDir } from "./store.js";
import { startScheduler } from "./scheduler.js";
import { startServer } from "./server.js";

async function main() {
  await ensureDataDir();
  startScheduler();
  startServer();
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

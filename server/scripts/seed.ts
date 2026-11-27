import { openDatabase } from "../db.js";
import { safeLog } from "../http-utils.js";
import { seedDemoDataset } from "../seed-data.js";

const db = openDatabase();
const res = seedDemoDataset(db);
safeLog("info", "Seeded demo workspace", { workspaceId: res.workspaceId, userId: res.userId });
db.close();

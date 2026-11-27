import { openDatabase, resolveDbPath } from "../db.js";
import { safeLog } from "../http-utils.js";

const db = openDatabase();
safeLog("info", "SQLite migrations complete", { dbPath: resolveDbPath() });
db.close();

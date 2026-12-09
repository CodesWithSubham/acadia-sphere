import mongoose from "mongoose";
import type { Logger } from "./logger";

type MongoClient = mongoose.mongo.MongoClient;
type Db = mongoose.mongo.Db;

export interface MongoHandle {
  /** The single underlying driver client. Better Auth shares it, so there is one connection pool. */
  client: MongoClient;
  db: Db;
  close(): Promise<void>;
}

/**
 * One MongoDB connection pool for the whole process. Mongoose owns it and Better Auth
 * reuses the same native client, so the app never opens two pools against Atlas.
 */
export async function connectMongo(uri: string, dbName: string, log?: Logger): Promise<MongoHandle> {
  mongoose.set("strictQuery", true);
  // Index creation is explicit (`ensureIndexes`): autoIndex on every boot is slow and risky on Atlas.
  mongoose.set("autoIndex", false);
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 10_000, maxPoolSize: 20, appName: "acadiasphere" });
  const client = mongoose.connection.getClient();
  log?.info({ database: dbName }, "mongodb connected");
  return {
    client,
    db: client.db(dbName),
    close: async () => {
      await mongoose.disconnect();
    },
  };
}

export async function pingMongo(): Promise<boolean> {
  try {
    await mongoose.connection.db?.admin().ping();
    return true;
  } catch {
    return false;
  }
}

import mongoose from "mongoose";
import type { Mongoose } from "mongoose";

import { getDatabaseConfig, isDatabaseConfigured } from "./config";

/**
 * Global connection cache.
 *
 * Reuses the Mongoose instance across hot reloads in dev and across module
 * evaluations in serverless runtimes so we never exhaust the pool.
 */
interface MongooseCache {
  conn: Mongoose | null;
  promise: Promise<Mongoose> | null;
}

declare global {
  // eslint-disable-next-line no-var
  var __bookmateMongoose: MongooseCache | undefined;
}

const cache: MongooseCache = globalThis.__bookmateMongoose ?? {
  conn: null,
  promise: null,
};

globalThis.__bookmateMongoose = cache;

export interface ConnectOptions {
  /** Force a fresh connection, bypassing the cache (used by tests). */
  forceNew?: boolean;
}

/**
 * Connects to MongoDB, reusing an existing connection when available.
 *
 * @returns The Mongoose instance, or `null` when no `MONGODB_URI` is set.
 * @throws When the connection attempt fails, so callers can surface errors.
 */
export async function connectDatabase(
  options: ConnectOptions = {},
): Promise<Mongoose | null> {
  if (!isDatabaseConfigured) {
    return null;
  }

  const config = getDatabaseConfig();
  if (config === null) {
    return null;
  }

  if (!options.forceNew && cache.conn !== null) {
    return cache.conn;
  }

  if (!options.forceNew && cache.promise !== null) {
    return cache.promise;
  }

  cache.promise = mongoose
    .connect(config.uri, {
      dbName: config.dbName,
      bufferCommands: false,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      autoIndex: process.env.NODE_ENV !== "production",
    })
    .then((instance) => {
      cache.conn = instance;
      cache.promise = null;
      return instance;
    })
    .catch((error: unknown) => {
      cache.promise = null;
      throw error;
    });

  return cache.promise;
}

/** Closes the cached connection and resets the cache (used by tests/shutdown). */
export async function disconnectDatabase(): Promise<void> {
  if (cache.conn !== null) {
    await mongoose.connection.close();
  }
  cache.conn = null;
  cache.promise = null;
}

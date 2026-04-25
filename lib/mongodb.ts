/**
 * lib/mongodb.ts
 *
 * Singleton MongoDB client for Next.js.
 * Re-uses the same MongoClient across hot-reloads in development.
 */

import { MongoClient, MongoClientOptions } from "mongodb";

const uri = process.env.MONGODB_URI as string;
const options: MongoClientOptions = {};

let client: MongoClient;
let clientPromise: Promise<MongoClient>;

declare global {
  // eslint-disable-next-line no-var
  var _mongoClientPromise: Promise<MongoClient> | undefined;
}

if (!uri) {
  // Demo mode — no real client needed
  clientPromise = Promise.reject(new Error("MONGODB_URI not set"));
} else if (process.env.NODE_ENV === "development") {
  // In dev, use a global variable so the value is preserved
  // across module reloads caused by HMR (Hot Module Replacement).
  if (!global._mongoClientPromise) {
    client = new MongoClient(uri, options);
    global._mongoClientPromise = client.connect();
  }
  clientPromise = global._mongoClientPromise;
} else {
  // In production, it's best to not use a global variable.
  client = new MongoClient(uri, options);
  clientPromise = client.connect();
}

export default clientPromise;

/**
 * scripts/init-db.ts
 *
 * One-time initialization script:
 *   1. Reads all 50 movies from data/movies.ts
 *   2. Embeds each movie's overview with Google AI text-embedding-004
 *   3. Upserts all documents into MongoDB Atlas (vectormovie.movies)
 *   4. Creates the vector search index (Atlas 1.5+ Data API, or prints JSON for manual setup)
 *
 * Usage:
 *   npx tsx scripts/init-db.ts
 *
 * Requires: MONGODB_URI and GOOGLE_AI_API_KEY in .env.local
 */

import { config } from "dotenv";
import path from "path";
config({ path: path.resolve(process.cwd(), ".env.local") });

import { MongoClient } from "mongodb";
import { embedText } from "../lib/vectorize";
import { MOVIES } from "../data/movies";

const ATLAS_INDEX_JSON = {
  fields: [
    {
      type: "vector",
      path: "plotVector",
      numDimensions: 768,
      similarity: "cosine",
    },
  ],
};

async function main() {
  const uri = process.env.MONGODB_URI;
  const aiKey = process.env.GOOGLE_AI_API_KEY;

  if (!uri) {
    console.error("❌  MONGODB_URI is not set in .env.local");
    process.exit(1);
  }
  if (!aiKey) {
    console.error("❌  GOOGLE_AI_API_KEY is not set in .env.local");
    process.exit(1);
  }

  console.log("🚀  VectorMovie-Next — Database Initialization\n");

  const client = new MongoClient(uri);
  await client.connect();
  console.log("✅  Connected to MongoDB Atlas\n");

  const db = client.db("vectormovie");
  const collection = db.collection("movies");

  const moviesToProcess = MOVIES;
  const total = moviesToProcess.length;

  console.log(`📽️   Embedding ${total} movie plots...\n`);

  for (let i = 0; i < total; i++) {
    const movie = moviesToProcess[i];
    const prefix = `[${String(i + 1).padStart(2, "0")}/${total}]`;

    try {
      // ▼▼▼ THIS IS WHERE EACH MOVIE PLOT BECOMES A VECTOR ▼▼▼
      const plotVector = await embedText(movie.overview);
      // ▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲

      await collection.updateOne(
        { id: movie.id },
        { $set: { ...movie, plotVector } },
        { upsert: true }
      );

      console.log(`  ${prefix} ✅  ${movie.title} — ${plotVector.length} dims`);

      // Small delay to respect API rate limits
      if (i < total - 1) {
        await new Promise((r) => setTimeout(r, 200));
      }
    } catch (err) {
      console.error(`  ${prefix} ❌  ${movie.title} — Error:`, err);
    }
  }

  // Verify
  const count = await collection.countDocuments();
  console.log(`\n✅  Done! ${count} documents in vectormovie.movies\n`);

  // Vector search index instructions
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("📌  NEXT STEP — Create the Vector Search Index in Atlas UI:");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("\n  1. Go to: https://cloud.mongodb.com");
  console.log("  2. Select your cluster → Atlas Search → Create Index");
  console.log("  3. Choose JSON Editor, select database: vectormovie, collection: movies");
  console.log("  4. Paste the following JSON:\n");
  console.log(JSON.stringify(ATLAS_INDEX_JSON, null, 2));
  console.log("\n  5. Name the index: plot_vector_index");
  console.log("  6. Click Create → wait ~2 minutes for index to build");
  console.log("\n  Then restart the dev server. Real vector search will be active! 🎉\n");

  await client.close();
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});

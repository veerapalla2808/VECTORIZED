/**
 * app/actions/search.ts — Next.js Server Action
 *
 * Handles semantic search in two modes:
 *
 * 1. ATLAS MODE (real keys configured):
 *    - Embeds the query with Google AI → 768-dim vector
 *    - Runs $vectorSearch aggregation against MongoDB Atlas
 *    - Returns results ranked by cosine similarity
 *
 * 2. DEMO MODE (no keys / env not configured):
 *    - Uses pre-computed TF-IDF keyword vectors built from movie overviews
 *    - Computes cosine similarity locally in memory
 *    - Returns results ranked by score (no API calls, works offline)
 */

"use server";

import { MOVIES, Movie } from "@/data/movies";
import { cosineSimilarity } from "@/lib/vectorize";

export interface SearchResult extends Movie {
  score: number;
}

// ─── Demo Mode: TF-IDF Keyword Cosine Search ─────────────────────────────────

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .split(/\s+/)
    .filter((w) => w.length > 2);
}

const STOP_WORDS = new Set([
  "the","and","for","are","but","not","you","all","can","her","was","one","our",
  "out","his","has","him","had","who","she","its","with","from","into","that",
  "this","they","have","been","their","when","will","more","been","also","than",
  "what","about","which","while","after","being","some","where","even","there",
  "then","just","like","over","such","each","does","those","would","could",
]);

function buildVocab(docs: string[][]): string[] {
  const vocab = new Set<string>();
  docs.forEach((doc) => doc.forEach((w) => { if (!STOP_WORDS.has(w)) vocab.add(w); }));
  return Array.from(vocab);
}

function tfidf(tokens: string[], vocab: string[], idf: number[]): number[] {
  const tf = new Map<string, number>();
  tokens.forEach((t) => tf.set(t, (tf.get(t) ?? 0) + 1));
  return vocab.map((word, i) => ((tf.get(word) ?? 0) / tokens.length) * idf[i]);
}

// Build corpus vectors once at module load
const corpusTokens = MOVIES.map((m) => tokenize(m.title + " " + m.overview));
const vocab = buildVocab(corpusTokens);
const N = MOVIES.length;

const idf = vocab.map((word) => {
  const df = corpusTokens.filter((tokens) => tokens.includes(word)).length;
  return Math.log((N + 1) / (df + 1)) + 1;
});

const corpusVectors = corpusTokens.map((tokens) => tfidf(tokens, vocab, idf));

function demoSearch(query: string, limit = 12): SearchResult[] {
  const queryTokens = tokenize(query);
  const queryVec = tfidf(queryTokens, vocab, idf);

  return MOVIES
    .map((movie, i) => ({
      ...movie,
      score: cosineSimilarity(queryVec, corpusVectors[i]),
    }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

// ─── Atlas Mode: Real $vectorSearch ──────────────────────────────────────────

async function atlasSearch(query: string, limit = 12): Promise<SearchResult[]> {
  const { embedText } = await import("@/lib/vectorize");
  const clientPromise = (await import("@/lib/mongodb")).default;

  const queryVector = await embedText(query);
  const client = await clientPromise;
  const collection = client.db("vectormovie").collection("movies");

  const results = await collection
    .aggregate([
      {
        $vectorSearch: {
          index: "plot_vector_index",
          path: "plotVector",
          queryVector,
          numCandidates: 150,
          limit,
        },
      },
      {
        $project: {
          _id: 0,
          id: 1,
          title: 1,
          overview: 1,
          poster_path: 1,
          release_date: 1,
          vote_average: 1,
          score: { $meta: "vectorSearchScore" },
        },
      },
    ])
    .toArray();

  return results as SearchResult[];
}

// ─── Exported Server Action ───────────────────────────────────────────────────

export async function searchMovies(query: string): Promise<{
  results: SearchResult[];
  mode: "atlas" | "demo";
}> {
  if (!query.trim()) return { results: [], mode: "demo" };

  const hasAtlas =
    !!process.env.MONGODB_URI && !!process.env.GOOGLE_AI_API_KEY;

  if (hasAtlas) {
    try {
      const results = await atlasSearch(query);
      return { results, mode: "atlas" };
    } catch (err) {
      console.error("[search] Atlas search failed, falling back to demo:", err);
    }
  }

  return { results: demoSearch(query), mode: "demo" };
}

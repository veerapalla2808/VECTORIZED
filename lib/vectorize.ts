/**
 * lib/vectorize.ts
 *
 * TEXT → VECTOR conversion utility.
 *
 * This file is the heart of the vectorization pipeline.
 * It uses Google's `text-embedding-004` model to convert any string of
 * text into a 768-dimensional floating-point vector.
 *
 * Why 768 dimensions?
 *   The embedding model was trained to represent semantic meaning in
 *   768-dimensional space. Two texts with similar meaning will produce
 *   vectors that point in almost the same direction (high cosine similarity).
 *
 * Usage:
 *   const vector = await embedText("A story about space exploration");
 *   // vector = [0.023, -0.14, 0.091, ...]  ← 768 numbers
 */

import { GoogleGenerativeAI } from "@google/generative-ai";

// ─── Cosine Similarity (local, no API needed) ────────────────────────────────

/**
 * Computes the cosine similarity between two vectors a and b.
 *
 * Formula:  cos(θ) = (a · b) / (|a| × |b|)
 *
 * Returns a value between -1 (opposite) and 1 (identical direction).
 * For semantic search, values above 0.75 are typically "good" matches.
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];    // dot product: how much do they point the same way?
    normA += a[i] * a[i];  // squared magnitude of a
    normB += b[i] * b[i];  // squared magnitude of b
  }

  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

// ─── Google AI Embedding ──────────────────────────────────────────────────────

let genAI: GoogleGenerativeAI | null = null;

function getGenAI(): GoogleGenerativeAI {
  if (!genAI) {
    const apiKey = process.env.GOOGLE_AI_API_KEY;
    if (!apiKey) {
      throw new Error("GOOGLE_AI_API_KEY environment variable is not set.");
    }
    genAI = new GoogleGenerativeAI(apiKey);
  }
  return genAI;
}

/**
 * embedText — converts a plain-text string into a 768-dim vector.
 *
 * ┌─────────────────────────────────────────────────────────────────┐
 * │  THIS IS THE EXACT LINE WHERE TEXT BECOMES A VECTOR:           │
 * │                                                                 │
 * │    const result = await model.embedContent(text);              │
 * │    return result.embedding.values;                             │
 * │                                                                 │
 * │  `result.embedding.values` is a number[] of length 768.        │
 * │  Each number is a float32 coordinate in semantic space.        │
 * └─────────────────────────────────────────────────────────────────┘
 *
 * @param text - The text to embed (movie plot, search query, etc.)
 * @returns    - A 768-dimensional vector (number[])
 */
export async function embedText(text: string): Promise<number[]> {
  const ai = getGenAI();

  // The embedding model: text-embedding-004
  // Produces vectors in 768-dimensional semantic space.
  const model = ai.getGenerativeModel({ model: "text-embedding-004" });

  // ▼▼▼ THIS IS WHERE TEXT BECOMES A VECTOR ▼▼▼
  const result = await model.embedContent(text);
  return result.embedding.values; // float32[] of length 768
  // ▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲
}

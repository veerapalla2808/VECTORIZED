# LEARN.md — How VectorMovie-Next Works

A deep technical walkthrough of semantic search: from raw text to vectors,
cosine similarity, and MongoDB Atlas's HNSW index.

---

## 1. What Is a Vector (Embedding)?

Imagine you have a dictionary of every English word. Now imagine assigning each word
a position in a 3-dimensional space:

- "dog" might be at [0.8, 0.2, 0.1]
- "puppy" might be at [0.78, 0.22, 0.12]  — very close!
- "spaceship" might be at [-0.9, 0.5, 0.7] — very far!

An **embedding model** does this for *entire sentences* in 768 dimensions instead of 3.
Words and sentences with similar meaning end up close together in this space.

```
Text String → [Embedding Model] → [0.023, -0.14, 0.091, ..., 0.007]
                                    ↑ 768 floating-point numbers
```

---

## 2. The Exact Line Where Text Becomes a Vector

**File:** `lib/vectorize.ts` — function `embedText()`

```typescript
// lib/vectorize.ts  (line ~68)

export async function embedText(text: string): Promise<number[]> {
  const ai = getGenAI();
  const model = ai.getGenerativeModel({ model: "text-embedding-004" });

  // ▼▼▼ THIS IS WHERE IT HAPPENS ▼▼▼
  const result = await model.embedContent(text);
  return result.embedding.values;
  // ▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲
}
```

### What `model.embedContent(text)` does internally:
1. Tokenizes your text into subword pieces ("space" → ["sp", "ace"])
2. Passes them through a 12-layer Transformer neural network
3. Each token gets a 768-dim representation
4. The model pools all token representations into one 768-dim vector
5. Returns it as `result.embedding.values` — a plain `number[]`

### Example output (abbreviated):
```
Input:  "A story about space exploration"
Output: [0.023, -0.14, 0.091, 0.045, -0.003, ..., 0.007]
         ← 768 numbers total →
```

---

## 3. The Initialization Pipeline (`scripts/init-db.ts`)

```
for each of 50 movies:
  1. Read movie.overview  →  "A thief who steals corporate secrets..."
  2. Call embedText(overview)  →  [0.023, -0.14, ..., 0.007]  (768 dims)
  3. Add plotVector field to document
  4. Upsert into MongoDB Atlas: vectormovie.movies collection
```

Each document in MongoDB looks like:
```json
{
  "id": 1,
  "title": "Inception",
  "overview": "A thief who steals corporate secrets...",
  "poster_path": "/oYuLEt3zVCKq57qu2F8dT7NIa6f.jpg",
  "plotVector": [0.023, -0.14, 0.091, ..., 0.007]
}
```
The `plotVector` array has exactly **768 numbers**.

---

## 4. How Cosine Similarity Works

When you search for *"space exploration adventure"*, we:
1. Embed your query → `queryVector` (768 dims)
2. Compare it to every movie's `plotVector`

The comparison uses **cosine similarity**:

```
cos(θ) = (A · B) / (|A| × |B|)
```

Where:
- `A · B` = dot product = Σ(Aᵢ × Bᵢ) for all 768 dimensions
- `|A|` = magnitude of vector A = √(Σ Aᵢ²)

**Interpretation:**
| Score | Meaning |
|-------|---------|
| 1.0   | Identical vectors (same text) |
| 0.85+ | Semantically very similar |
| 0.65–0.85 | Somewhat related |
| < 0.65 | Different topics |
| 0.0   | Completely unrelated |
| -1.0  | Opposite meaning |

**Why cosine and not Euclidean distance?**

Cosine ignores the *length* of vectors and only compares *direction*.
This makes it robust to different text lengths — a 10-word plot and a 100-word
plot with the same theme will still score high.

**Implementation in `lib/vectorize.ts`:**

```typescript
export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0, normA = 0, normB = 0;

  for (let i = 0; i < a.length; i++) {
    dot  += a[i] * b[i];   // how much do they point the same way?
    normA += a[i] * a[i];  // magnitude² of a
    normB += b[i] * b[i];  // magnitude² of b
  }

  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}
```

---

## 5. How MongoDB Atlas `$vectorSearch` Works

When real keys are configured, the search Server Action runs:

```typescript
// app/actions/search.ts

const results = await collection.aggregate([
  {
    $vectorSearch: {
      index: "plot_vector_index",  // the HNSW index name
      path: "plotVector",          // field containing the 768-dim vector
      queryVector,                 // your embedded query (768 dims)
      numCandidates: 150,          // how many neighbors HNSW pre-selects
      limit: 12,                   // final results returned
    },
  },
  {
    $project: {
      title: 1, overview: 1, poster_path: 1,
      score: { $meta: "vectorSearchScore" },  // ← cosine similarity score
    },
  },
]).toArray();
```

### The Atlas Vector Search Index

```json
{
  "fields": [{
    "type": "vector",
    "path": "plotVector",
    "numDimensions": 768,
    "similarity": "cosine"
  }]
}
```

### What is HNSW?

**Hierarchical Navigable Small World** is a graph-based algorithm for
Approximate Nearest Neighbor (ANN) search.

Brute-force cosine similarity across 50 movies is fast, but imagine 10 million movies.
Comparing your query vector to every single document would take seconds.

HNSW builds a **multi-layer graph** where:
- Layer 0 = all vectors, densely connected to nearby neighbors
- Layer 1 = a random subset, longer-range connections
- Layer 2+ = even fewer nodes, covering large distances quickly

**Search process:**
1. Start at a random node in the top layer
2. Greedily navigate toward your query vector (like GPS routing)
3. Drop down to the next layer when you can't get closer
4. In the bottom layer, collect the `numCandidates` nearest neighbors
5. Re-rank by exact cosine similarity → return top `limit` results

This gives **O(log n) search complexity** instead of O(n), making it
millions of times faster at scale while maintaining ~99% recall accuracy.

---

## 6. Why Semantic Search Beats Keyword Search

| Query | Keyword Search Result | Vector Search Result |
|-------|----------------------|---------------------|
| "space exploration adventure" | Only films with those exact words in plot | *Interstellar*, *The Martian*, *Gravity*, *Avatar* |
| "a movie about finding yourself" | Films with "finding yourself" in synopsis | *Soul*, *La La Land*, *Forrest Gump* |
| "heist with a twist" | Films containing "heist" | *Knives Out*, *Inception*, *Parasite* |

**Why?** Keyword search is brittle — it matches strings.
Vector search understands *meaning*. The word "heist" and "robbery" are synonyms
in semantic space even if they're different character sequences.

---

## 7. Complete Data Flow Diagram

```
User types query
       │
       ▼
SearchBar.tsx (debounce 500ms)
       │
       ▼
searchMovies() — Server Action (app/actions/search.ts)
       │
       ├─── Demo Mode (no keys) ──────────────────────────────────┐
       │    cosineSimilarity(queryTFIDF, movieTFIDF)              │
       │    → returns top 12 ranked movies                        │
       │                                                           │
       └─── Atlas Mode (keys set) ─────────────────────────────── │
            embedText(query) → queryVector [768 floats]           │
            MongoDB $vectorSearch (HNSW)                          │
            → returns top 12 with vectorSearchScore               │
                                                                   │
                           ◄─────────────────────────────────────┘
                           │
                           ▼
                    MovieCard grid
                    (title, poster, plot, score badge)
```

---

## 8. Quick Reference

| Concept | Value in This Project |
|---------|----------------------|
| Embedding model | `text-embedding-004` (Google AI) |
| Vector dimensions | 768 |
| Similarity metric | Cosine |
| Atlas index type | HNSW (vector) |
| Index name | `plot_vector_index` |
| Collection | `vectormovie.movies` |
| numCandidates | 150 (pre-selection pool) |
| Results returned | 12 |
| Demo mode algorithm | TF-IDF + cosine similarity (local) |

---

*Built with Next.js 14, MongoDB Atlas, Google Generative AI, and TypeScript.*

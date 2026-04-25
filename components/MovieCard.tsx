"use client";

import Image from "next/image";
import type { SearchResult } from "@/app/actions/search";

interface MovieCardProps {
  movie: SearchResult;
  rank: number;
}

function ScoreBadge({ score }: { score: number }) {
  const pct = Math.round(score * 100);
  const tier =
    pct >= 85 ? "high" :
    pct >= 65 ? "mid" :
    "low";

  return (
    <div className={`score-badge score-${tier}`}>
      <svg viewBox="0 0 24 24" fill="currentColor" width="10" height="10">
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z" />
      </svg>
      <span>{pct}% match</span>
    </div>
  );
}

export default function MovieCard({ movie, rank }: MovieCardProps) {
  const posterUrl = movie.poster_path
    ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
    : null;

  const year = movie.release_date
    ? new Date(movie.release_date).getFullYear()
    : "";

  const plot =
    movie.overview.length > 140
      ? movie.overview.slice(0, 137) + "…"
      : movie.overview;

  return (
    <article className="movie-card" style={{ "--rank": rank } as React.CSSProperties}>
      <div className="card-poster">
        {posterUrl ? (
          <Image
            src={posterUrl}
            alt={`${movie.title} poster`}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className="poster-img"
            priority={rank < 4}
          />
        ) : (
          <div className="poster-placeholder">
            <svg viewBox="0 0 24 24" fill="currentColor" width="40" height="40" opacity="0.3">
              <path d="M18 3v2h-2V3H8v2H6V3H4v18h2v-2h2v2h8v-2h2v2h2V3h-2zM8 17H6v-2h2v2zm0-4H6v-2h2v2zm0-4H6V7h2v2zm10 8h-2v-2h2v2zm0-4h-2v-2h2v2zm0-4h-2V7h2v2z" />
            </svg>
          </div>
        )}
        <div className="poster-overlay" />
        <ScoreBadge score={movie.score} />
        <div className="card-rank">#{rank}</div>
      </div>

      <div className="card-body">
        <h3 className="card-title">{movie.title}</h3>
        <div className="card-meta">
          {year && <span className="meta-year">{year}</span>}
          {movie.vote_average > 0 && (
            <span className="meta-rating">
              <svg viewBox="0 0 24 24" fill="currentColor" width="12" height="12" style={{ color: "#facc15" }}>
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
              {movie.vote_average.toFixed(1)}
            </span>
          )}
        </div>
        <p className="card-plot">{plot}</p>
      </div>
    </article>
  );
}

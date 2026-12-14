"use client";

import { useState } from "react";

import {
  roundToHalfStar,
  starFillStates,
  type StarFill,
} from "@/lib/utils/rating";

export interface RatingStarsProps {
  /** Current rating on the 0–5 half-star scale; `null`/0 means unrated. */
  value?: number | null;
  /** Called with the chosen half-star value in interactive mode. */
  onChange?: (value: number) => void;
  /** Display-only rendering (no controls) even when `onChange` is set. */
  readOnly?: boolean;
  size?: "sm" | "md" | "lg";
  /** Accessible group label. */
  label?: string;
  className?: string;
}

const sizeClasses: Record<NonNullable<RatingStarsProps["size"]>, string> = {
  sm: "text-sm",
  md: "text-xl",
  lg: "text-2xl",
};

/** One star glyph with a clipped emerald fill layer sized by `fill`. */
function StarGlyph({ fill }: { fill: StarFill }) {
  return (
    <span aria-hidden="true" className="relative inline-block leading-none">
      <span className="text-surface-hover">★</span>
      {fill > 0 ? (
        <span
          className="absolute inset-y-0 left-0 overflow-hidden whitespace-nowrap text-accent-green"
          style={{ width: `${fill * 100}%` }}
        >
          ★
        </span>
      ) : null}
    </span>
  );
}

/**
 * Letterboxd half-star selector.
 *
 * Interactive mode exposes ten buttons (left/right halves of five stars)
 * so halves are keyboard- and touch-friendly; hovering previews the score
 * in emerald before committing on click. Display mode renders the same
 * glyphs as a labelled image.
 */
export function RatingStars({
  value,
  onChange,
  readOnly = false,
  size = "md",
  label = "Rating",
  className = "",
}: RatingStarsProps) {
  const [hoverValue, setHoverValue] = useState<number | null>(null);
  const committed = roundToHalfStar(value ?? 0);
  const display = hoverValue ?? committed;
  const fills = starFillStates(display);
  const interactive = !readOnly && onChange !== undefined;

  if (!interactive) {
    return (
      <span
        role="img"
        aria-label={`${label}: ${committed.toFixed(1)} out of 5 stars`}
        className={`inline-flex items-center gap-0.5 ${sizeClasses[size]} ${className}`}
      >
        {fills.map((fill, index) => (
          // eslint-disable-next-line react/no-array-index-key
          <StarGlyph key={index} fill={fill} />
        ))}
      </span>
    );
  }

  return (
    <span
      role="radiogroup"
      aria-label={label}
      className={`inline-flex items-center gap-0.5 ${sizeClasses[size]} ${className}`}
      onMouseLeave={() => setHoverValue(null)}
      onBlur={() => setHoverValue(null)}
    >
      {fills.map((fill, index) => {
        const halfValue = index + 0.5;
        const fullValue = index + 1;
        return (
          <span key={index} className="relative inline-block leading-none">
            <StarGlyph fill={fill} />
            <button
              type="button"
              role="radio"
              aria-checked={committed === halfValue}
              aria-label={`${halfValue.toFixed(1)} stars`}
              title={`${halfValue.toFixed(1)} stars`}
              onClick={() => onChange(halfValue)}
              onMouseEnter={() => setHoverValue(halfValue)}
              onFocus={() => setHoverValue(halfValue)}
              className="absolute inset-y-0 left-0 w-1/2 cursor-pointer opacity-0 focus-visible:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue"
            />
            <button
              type="button"
              role="radio"
              aria-checked={committed === fullValue}
              aria-label={`${fullValue.toFixed(1)} stars`}
              title={`${fullValue.toFixed(1)} stars`}
              onClick={() => onChange(fullValue)}
              onMouseEnter={() => setHoverValue(fullValue)}
              onFocus={() => setHoverValue(fullValue)}
              className="absolute inset-y-0 right-0 w-1/2 cursor-pointer opacity-0 focus-visible:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue"
            />
          </span>
        );
      })}
      <span aria-live="polite" className="tabular ml-2 font-sans text-xs text-ink-muted">
        {display > 0 ? display.toFixed(1) : ""}
      </span>
    </span>
  );
}

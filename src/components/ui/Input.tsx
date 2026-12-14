"use client";

import { useId } from "react";
import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";

interface FieldChrome {
  label?: string;
  hint?: string;
  error?: string;
}

export interface InputProps
  extends InputHTMLAttributes<HTMLInputElement>,
    FieldChrome {}

/**
 * Dark themed text input with floating micro-label, hint, and error states.
 */
export function Input({
  label,
  hint,
  error,
  id,
  className = "",
  ...rest
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const describedBy =
    error !== undefined
      ? `${inputId}-error`
      : hint !== undefined
        ? `${inputId}-hint`
        : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      {label !== undefined ? (
        <label htmlFor={inputId} className="micro-label">
          {label}
        </label>
      ) : null}
      <input
        id={inputId}
        aria-invalid={error !== undefined}
        aria-describedby={describedBy}
        className={`h-9 rounded border bg-canvas px-3 font-sans text-sm text-ink placeholder:text-ink-muted transition-colors duration-fast ease-bm focus:border-accent-blue focus:outline-none disabled:opacity-50 ${
          error !== undefined ? "border-accent-orange" : "border-hairline"
        } ${className}`}
        {...rest}
      />
      {error !== undefined ? (
        <p id={`${inputId}-error`} className="text-xs text-accent-orange">
          {error}
        </p>
      ) : hint !== undefined ? (
        <p id={`${inputId}-hint`} className="text-xs text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export interface TextAreaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement>,
    FieldChrome {}

/** Multi-line counterpart of `Input`, used for reviews and bios. */
export function TextArea({
  label,
  hint,
  error,
  id,
  className = "",
  ...rest
}: TextAreaProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const describedBy =
    error !== undefined
      ? `${inputId}-error`
      : hint !== undefined
        ? `${inputId}-hint`
        : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      {label !== undefined ? (
        <label htmlFor={inputId} className="micro-label">
          {label}
        </label>
      ) : null}
      <textarea
        id={inputId}
        aria-invalid={error !== undefined}
        aria-describedby={describedBy}
        className={`min-h-[120px] resize-y rounded border bg-canvas px-3 py-2 font-sans text-sm leading-relaxed text-ink placeholder:text-ink-muted transition-colors duration-fast ease-bm focus:border-accent-blue focus:outline-none disabled:opacity-50 ${
          error !== undefined ? "border-accent-orange" : "border-hairline"
        } ${className}`}
        {...rest}
      />
      {error !== undefined ? (
        <p id={`${inputId}-error`} className="text-xs text-accent-orange">
          {error}
        </p>
      ) : hint !== undefined ? (
        <p id={`${inputId}-hint`} className="text-xs text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

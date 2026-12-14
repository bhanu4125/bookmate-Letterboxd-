"use client";

import { AnimatePresence, motion } from "framer-motion";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { GENRES, MAX_GENRES } from "@/lib/catalog/genres";
import {
  MAX_FAVORITE_BOOKS,
  searchStarterShelf,
  type ShelfBook,
} from "@/lib/catalog/starterShelf";
import { ApiRequestError, postJson } from "@/lib/api/client";
import { usernameSchema } from "@/lib/validators";
import { coverUrl } from "@/lib/utils/coverUrl";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

const STEP_TITLES = ["Claim your handle", "What do you read?", "Pin your favorites"];
const STEP_SUBTITLES = [
  "Your public identity on Bookmate.",
  "We'll shape your feed around these.",
  "Up to four books that define your taste.",
];

const AVAILABILITY_DEBOUNCE_MS = 400;

type UsernameStatus =
  | "idle"
  | "checking"
  | "available"
  | "taken"
  | "reserved"
  | "invalid";

type AvailabilityBody = { available: boolean; blocker: string | null };

export interface OnboardingWizardProps {
  /** Handle already in the session — OAuth members arrive with a provisional one. */
  initialUsername: string;
  initialName: string;
}

/**
 * Three-step onboarding: handle → genres → favourite books.
 *
 * Availability is debounced and race-guarded, and the finish call posts the
 * whole wizard in a single request so the profile is only ever written once.
 */
export function OnboardingWizard({
  initialUsername,
  initialName,
}: OnboardingWizardProps) {
  const router = useRouter();

  const [step, setStep] = useState(0);
  const [username, setUsername] = useState(initialUsername);
  const [displayName, setDisplayName] = useState(initialName);
  const [usernameStatus, setUsernameStatus] =
    useState<UsernameStatus>("idle");
  const [genres, setGenres] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<ShelfBook[]>([]);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const checkToken = useRef(0);

  // Debounced availability lookup, ignoring any in-flight stale response.
  useEffect(() => {
    const value = username;
    if (value === "") {
      setUsernameStatus("idle");
      return;
    }
    if (!usernameSchema.safeParse(value).success) {
      setUsernameStatus("invalid");
      return;
    }

    const token = ++checkToken.current;
    setUsernameStatus("checking");

    const timer = setTimeout(() => {
      fetch(
        `/api/onboarding/username-available?username=${encodeURIComponent(value)}`,
      )
        .then((response) => response.json())
        .then((body: { data?: AvailabilityBody } | { error?: unknown }) => {
          if (token !== checkToken.current) return;
          if (!("data" in body) || body.data === undefined) {
            setUsernameStatus("idle");
            return;
          }
          setUsernameStatus(
            body.data.available
              ? "available"
              : body.data.blocker === "reserved"
                ? "reserved"
                : "taken",
          );
        })
        .catch(() => {
          if (token === checkToken.current) setUsernameStatus("idle");
        });
    }, AVAILABILITY_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [username]);

  const usernameError =
    usernameStatus === "invalid"
      ? "Use 3–24 characters: lowercase letters, numbers, underscores."
      : usernameStatus === "taken"
        ? "That username is taken."
        : usernameStatus === "reserved"
          ? "That username is reserved."
          : undefined;

  const usernameHint =
    usernameStatus === "checking"
      ? "Checking availability…"
      : usernameStatus === "idle"
        ? "3–24 characters: lowercase letters, numbers, underscores."
        : undefined;

  const canContinue =
    step === 0
      ? usernameStatus === "available"
      : step === 1
        ? genres.length >= 1
        : true;

  function toggleGenre(slug: string): void {
    setGenres((current) => {
      if (current.includes(slug)) {
        return current.filter((item) => item !== slug);
      }
      if (current.length >= MAX_GENRES) {
        return current;
      }
      return [...current, slug];
    });
  }

  function toggleBook(book: ShelfBook): void {
    setSelected((current) => {
      if (current.some((item) => item.workId === book.workId)) {
        return current.filter((item) => item.workId !== book.workId);
      }
      if (current.length >= MAX_FAVORITE_BOOKS) {
        return current;
      }
      return [...current, book];
    });
  }

  async function finish(): Promise<void> {
    setSubmitError(null);
    setSaving(true);
    try {
      await postJson("/api/onboarding", {
        username,
        name: displayName.trim(),
        favoriteGenres: genres,
        favoriteBooks: selected,
      });
      router.push("/");
      router.refresh();
    } catch (error) {
      if (error instanceof ApiRequestError) {
        if (error.code === "CONFLICT") {
          setUsernameStatus("taken");
          setStep(0);
        }
        setSubmitError(error.message);
      } else {
        setSubmitError("Something went wrong. Try again.");
      }
      setSaving(false);
    }
  }

  function handleNext(event: FormEvent<HTMLButtonElement>): void {
    event.preventDefault();
    if (step < 2) {
      setStep(step + 1);
      return;
    }
    void finish();
  }

  const results = searchStarterShelf(query);

  return (
    <div className="flex flex-col gap-6">
      <ol aria-label="Onboarding progress" className="flex gap-2">
        {STEP_TITLES.map((title, index) => (
          <li key={title} className="flex-1">
            <span
              aria-hidden="true"
              className={`block h-1 rounded-full transition-colors duration-fast ease-bm ${
                index <= step ? "bg-accent-green" : "bg-surface-hover"
              }`}
            />
            <span
              className={`micro-label mt-1.5 block ${
                index === step ? "text-ink" : ""
              }`}
            >
              {index + 1}. {title}
            </span>
          </li>
        ))}
      </ol>

      {submitError !== null ? (
        <p
          role="alert"
          className="rounded border border-accent-orange bg-surface px-3 py-2 font-sans text-sm text-accent-orange"
        >
          {submitError}
        </p>
      ) : null}

      <AnimatePresence mode="wait" initial={false}>
        <motion.section
          key={step}
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -12 }}
          transition={{ duration: 0.15, ease: [0.2, 0, 0.13, 1] }}
          aria-labelledby={`step-heading-${step}`}
        >
          <header className="mb-5">
            <h2
              id={`step-heading-${step}`}
              className="display text-2xl font-semibold"
            >
              {STEP_TITLES[step]}
            </h2>
            <p className="prose-body mt-1 text-ink-muted">
              {STEP_SUBTITLES[step]}
            </p>
          </header>

          {step === 0 ? (
            <div className="flex flex-col gap-4">
              <div>
                <Input
                  label="Username"
                  name="username"
                  autoComplete="username"
                  placeholder="bhanu4125"
                  value={username}
                  onChange={(event) =>
                    setUsername(event.target.value.toLowerCase())
                  }
                  error={usernameError}
                  hint={usernameHint}
                  required
                />
                {usernameStatus === "available" ? (
                  <p className="mt-1.5 font-sans text-xs text-accent-green">
                    That handle is free.
                  </p>
                ) : null}
              </div>

              <Input
                label="Display name"
                name="name"
                autoComplete="name"
                placeholder="Bhanu Reddy"
                hint="Optional — shown above your handle."
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
              />
            </div>
          ) : null}

          {step === 1 ? (
            <div className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <p className="prose-body text-ink-muted">
                  Pick the genres you read most — choose at least one.
                </p>
                <span className="micro-label tabular shrink-0">
                  {genres.length}/{MAX_GENRES}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {GENRES.map((genre) => {
                  const active = genres.includes(genre.slug);
                  const disabled = !active && genres.length >= MAX_GENRES;
                  return (
                    <button
                      key={genre.slug}
                      type="button"
                      aria-pressed={active}
                      disabled={disabled}
                      onClick={() => toggleGenre(genre.slug)}
                      className={`rounded-full border px-3 py-1.5 font-sans text-xs font-medium transition-colors duration-fast ease-bm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-blue disabled:cursor-not-allowed disabled:opacity-40 ${
                        active
                          ? "border-accent-green bg-surface text-accent-green"
                          : "border-hairline bg-canvas text-ink-body hover:border-surface-hover hover:text-ink"
                      }`}
                    >
                      {genre.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <p className="prose-body text-ink-muted">
                  Search the shelf and tap to pin. Optional, but it helps
                  members with similar taste find you.
                </p>
                <span className="micro-label tabular shrink-0">
                  {selected.length}/{MAX_FAVORITE_BOOKS}
                </span>
              </div>

              {selected.length > 0 ? (
                <ul aria-label="Pinned books" className="flex flex-wrap gap-2">
                  {selected.map((book) => (
                    <li key={book.workId}>
                      <button
                        type="button"
                        onClick={() => toggleBook(book)}
                        className="flex items-center gap-1.5 rounded-full border border-accent-green bg-surface px-2.5 py-1 font-sans text-xs text-accent-green transition-colors duration-fast ease-bm hover:text-ink"
                      >
                        <span className="max-w-[10rem] truncate">
                          {book.title}
                        </span>
                        <span aria-hidden="true">×</span>
                        <span className="sr-only">
                          Remove {book.title} from favourites
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}

              <Input
                label="Search the shelf"
                name="shelf-search"
                type="search"
                placeholder="Title or author"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />

              {results.length > 0 ? (
                <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                  {results.map((book) => {
                    const isSelected = selected.some(
                      (item) => item.workId === book.workId,
                    );
                    const disabled =
                      !isSelected && selected.length >= MAX_FAVORITE_BOOKS;
                    return (
                      <li key={book.workId}>
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          disabled={disabled}
                          onClick={() => toggleBook(book)}
                          className="group flex w-full flex-col gap-1.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-blue disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <span className="relative block aspect-[2/3] w-full overflow-hidden rounded-sm bg-surface-hover ring-1 ring-hairline">
                            {coverUrl(book.coverId, "M") !== null ? (
                              <Image
                                src={coverUrl(book.coverId, "M") as string}
                                alt=""
                                fill
                                sizes="(min-width: 640px) 160px, 30vw"
                                className="object-cover"
                              />
                            ) : (
                              <span className="flex h-full items-center justify-center p-2 text-center font-display text-xs text-ink-muted">
                                {book.title}
                              </span>
                            )}
                            {isSelected ? (
                              <span
                                aria-hidden="true"
                                className="absolute inset-0 flex items-center justify-center bg-black/60"
                              >
                                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent-green font-sans text-sm font-bold text-[#14181C]">
                                  ✓
                                </span>
                              </span>
                            ) : null}
                          </span>
                          <span className="truncate font-sans text-xs font-medium text-ink">
                            {book.title}
                          </span>
                          <span className="truncate font-sans text-[11px] text-ink-muted">
                            {book.author}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="prose-body text-ink-muted">
                  No matches — try a different title or author.
                </p>
              )}
            </div>
          ) : null}
        </motion.section>
      </AnimatePresence>

      <div className="flex items-center justify-between gap-3 border-t border-hairline pt-5">
        <Button
          variant="ghost"
          onClick={() => setStep((current) => Math.max(0, current - 1))}
          disabled={step === 0 || saving}
        >
          Back
        </Button>

        <Button
          variant="primary"
          onClick={handleNext}
          loading={saving}
          disabled={!canContinue}
        >
          {step === 2 ? "Finish" : "Continue"}
        </Button>
      </div>
    </div>
  );
}

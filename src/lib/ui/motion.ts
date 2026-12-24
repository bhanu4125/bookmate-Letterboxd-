import type { Transition, Variants } from "framer-motion";

/**
 * Centralized 150ms Framer Motion micro-interaction presets matching Bookmate's
 * Letterboxd snappy UI rhythm.
 */

export const BM_DURATION_S = 0.15;

export const BM_EASE: readonly [number, number, number, number] = [
  0.22, 1, 0.36, 1,
];

export const bmTransition: Transition = {
  duration: BM_DURATION_S,
  ease: [0.22, 1, 0.36, 1],
};

export const bmFadeSlideVariants: Variants = {
  hidden: { opacity: 0, y: 6 },
  visible: { opacity: 1, y: 0, transition: bmTransition },
  exit: { opacity: 0, y: 4, transition: { duration: 0.12 } },
};

export const bmPopVariants: Variants = {
  initial: { scale: 0.96, opacity: 0 },
  enter: { scale: 1, opacity: 1, transition: bmTransition },
  exit: { scale: 0.98, opacity: 0, transition: { duration: 0.12 } },
};

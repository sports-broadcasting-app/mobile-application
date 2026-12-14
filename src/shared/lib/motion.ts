import { Easing } from 'react-native';

/**
 * The app's motion system, one place for every animation: how long each kind
 * of move lasts and how it eases. Entrances decelerate (fast start, soft
 * landing); exits accelerate and are shorter, so what leaves never holds up
 * what comes.
 */
export const motion = {
  /** A tap answered: a press, a check, a star. */
  micro: 180,
  /** An element moving: a card, a sheet, a chip row. */
  element: 320,
  /** A whole screen or the day change. */
  screen: 520,
  /** Between items that come in one after the other. */
  stagger: 40,
  /** Items past this one come in together: a long list never drags. */
  maxStagger: 8,
  /** With "Reduce motion" every move becomes this short fade. */
  reduced: 200,
} as const;

export const enterEasing = Easing.bezier(0.22, 1, 0.36, 1);
export const exitEasing = Easing.bezier(0.55, 0, 1, 0.45);

/** The delay of the `index`th item of a list coming in. */
export function staggerDelay(index: number): number {
  return Math.min(Math.max(index, 0), motion.maxStagger) * motion.stagger;
}

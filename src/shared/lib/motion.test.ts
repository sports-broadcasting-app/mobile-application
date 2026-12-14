import { motion, staggerDelay } from './motion';

describe('staggerDelay', () => {
  it('spaces items by the stagger, up to the cap', () => {
    expect(staggerDelay(0)).toBe(0);
    expect(staggerDelay(2)).toBe(2 * motion.stagger);
    expect(staggerDelay(50)).toBe(motion.maxStagger * motion.stagger);
    expect(staggerDelay(-1)).toBe(0);
  });
});

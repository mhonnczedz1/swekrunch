/** Motion tokens (approved in 12-motion.html). The same values live in src/ui/tokens/motion.css. */
export const motion = {
  duration: { quick: 120, base: 240, slow: 520 },
  easing: {
    out: 'cubic-bezier(.2, .8, .2, 1)',
    in: 'cubic-bezier(.4, 0, 1, 1)',
    spring: 'linear(0, 0.035, 0.124, 0.245, 0.381, 0.517, 0.645, 0.758, 0.854, 0.931, 0.99, 1.031, 1.059, 1.074, 1.08, 1.078, 1.072, 1.063, 1.053, 1.042, 1.031, 1.022, 1.014, 1.007, 1.002, 0.998, 1)',
  },
} as const;

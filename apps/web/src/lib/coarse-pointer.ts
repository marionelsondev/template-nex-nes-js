/**
 * The person uses a finger: focusing a field opens the keyboard, which has neither shortcuts nor
 * Shift+Enter. For the looks there is the `pointer-coarse:` variant.
 */
export const coarsePointer = () =>
  typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches ?? false);

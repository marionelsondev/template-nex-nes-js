import { useSyncExternalStore } from 'react';
import { coarsePointer } from '@/lib/coarse-pointer';

const never = () => () => {};
/** Under a finger the lines are larger. The first drawing is the one of the server, which does not know. */
export const useTouch = () => useSyncExternalStore(never, coarsePointer, () => false);

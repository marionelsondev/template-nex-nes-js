/** Small letters and no accents, so that a search finds "andre" in "André". */
export const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Search in what is already here, whatever the accents. */
export const matches = (text: string, search: string) => fold(text).includes(fold(search.trim()));

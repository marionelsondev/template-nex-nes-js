/** Full browser navigation. Isolated for testing. */
export function navigateTo(url: string): void {
  window.location.assign(url);
}

/** A new page at the same address. Isolated for testing. */
export function reloadPage(): void {
  window.location.reload();
}

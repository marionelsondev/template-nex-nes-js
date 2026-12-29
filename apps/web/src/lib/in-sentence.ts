/** "Closing date" in the middle of a sentence. "SMS", "LinkedIn" and "Google Ads" stay as they are. */
export const inSentence = (label: string) =>
  /^\p{Lu}\P{Lu}*$/u.test(label) ? label[0]!.toLocaleLowerCase() + label.slice(1) : label;

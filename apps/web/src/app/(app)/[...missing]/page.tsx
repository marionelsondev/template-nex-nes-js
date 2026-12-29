import { notFound } from 'next/navigation';

/** Any other address: "not found" with the app around it. */
export default function MissingPage() {
  notFound();
}

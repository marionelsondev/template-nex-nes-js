/** Under a list that did not come whole: nothing is left out in silence. */
export function MoreNote({
  shown,
  more,
}: {
  shown: number;
  /** What the API said: there are others. */
  more: boolean | undefined;
}) {
  if (!more) return null;
  return (
    <p className="text-ink-tertiary phone:px-4 phone:text-sm py-2 text-[13px]">
      {`Aqui aparecem só ${shown}. Há outros que não estão nesta lista.`}
    </p>
  );
}

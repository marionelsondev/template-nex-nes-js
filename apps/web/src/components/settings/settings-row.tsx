import type { ReactNode } from 'react';

/** A line of a list of the settings: what it is, what is said about it and what can be done. */
export function SettingsRow({
  title,
  icon,
  details = [],
  children,
}: {
  title: ReactNode;
  icon?: ReactNode;
  /** Each one is a line under the title. */
  details?: ReactNode[];
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-4">
      <div className="flex min-w-0 flex-1 basis-48 items-center gap-3">
        {icon}
        <div className="min-w-0 wrap-anywhere">
          <p className="flex flex-wrap items-center gap-2 font-medium">{title}</p>
          {details.map((detail, index) => (
            <p key={index} className="text-muted-foreground mt-0.5 text-xs">
              {detail}
            </p>
          ))}
        </div>
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </div>
  );
}

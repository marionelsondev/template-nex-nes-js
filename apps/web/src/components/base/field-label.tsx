'use client';

import { Info } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

/**
 * The mark of the required field: a red asterisk next to the label. It is only visual
 * (`aria-hidden`): the screen reader is warned by the control. Optional field does not carry mark
 * or text ("optional", "required"). Stay OUT of the '<label>' (next to it), for the accessible
 * name of the field to remain only the label text.
 */
export function RequiredMark() {
  return (
    <span aria-hidden="true" data-slot="required-mark" className="text-state-error font-semibold">
      *
    </span>
  );
}

/**
 * The help text of a field: an information icon next to the label, with the text in a balloon
 * while passing the mouse or focusing the icon. The text is not loose in the form. For the screen
 * reader, the text remains on the page (hidden only from the view), with the 'id' that the control
 * points to in `aria-describedby'.
 */
export function FieldInfo({
  text,
  id,
}: {
  text: string;
  /** Text id, for the control 'aria-decribedby'. */
  id?: string;
}) {
  return (
    <>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              data-slot="field-info"
              aria-label="Mais informações"
              className="text-ink-muted hover:text-primary focus-visible:text-primary focus-visible:ring-ring inline-flex size-4 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2"
            >
              <Info className="size-4" aria-hidden="true" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom" align="start">
            {text}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <span id={id} data-slot="field-info-text" className="sr-only">
        {text}
      </span>
    </>
  );
}

/**
 * Form field label, with the required mark when `required` and the help icon when `info`. The mark
 * only guides who fills the form: the API is the one that requires the field.
 */
export function FieldLabel({
  required,
  info,
  infoId,
  className,
  children,
  ...props
}: ComponentProps<'label'> & {
  required?: boolean;
  /** Field help text: appears in the information icon, not released in the form. */
  info?: string;
  /** Help text id, for the control 'aria-describedby'. */
  infoId?: string;
}) {
  return (
    <span data-slot="field-label" className="flex items-center gap-1">
      <label className={cn('text-body text-muted-foreground', className)} {...props}>
        {children}
      </label>
      {required ? <RequiredMark /> : null}
      {info ? <FieldInfo text={info} id={infoId} /> : null}
    </span>
  );
}

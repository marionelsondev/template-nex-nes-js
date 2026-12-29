import type { Metadata } from 'next';
import {
  AccessSection,
  PeopleSection,
  SettingsSection,
  StructureSection,
} from '@/components/design-system/app-samples';
import {
  ButtonsSection,
  ChoicesSection,
  DatesSection,
  DialogsSection,
  FieldsSection,
  MenusSection,
  NoticesSection,
  TableSection,
} from '@/components/design-system/base-samples';
import { ColorsSection, ContrastSection } from '@/components/design-system/colors';
import {
  MotionSection,
  PrinciplesSection,
  RadiiSection,
  ShadowsSection,
  SpacingSection,
  TypographySection,
  WidthsSection,
} from '@/components/design-system/foundations';
import { IconsSection } from '@/components/design-system/icons-section';
import { library } from '@/components/design-system/library';
import {
  BoardSection,
  EditorSection,
  FiltersSection,
  RecordTableSection,
  ValuesSection,
} from '@/components/design-system/record-samples';
import { ChartsSection, ScreenPartsSection } from '@/components/design-system/screen-samples';
import { DesignSystemShell } from '@/components/design-system/shell';
import { colors } from '@/components/design-system/tokens';

export const metadata: Metadata = { title: 'Design system' };

/** Open to everyone: it has no data, and what it shows comes from the tokens and the components. */
export default function DesignSystemPage() {
  return (
    <DesignSystemShell>
      <header className="space-y-2">
        <h1 className="text-display">Design system</h1>
        <p className="text-lead text-ink-muted max-w-2xl font-normal">
          As cores, os textos, as medidas e os componentes do template, em um lugar só. São{' '}
          {colors.length} cores e {Object.keys(library).length} componentes. Clique em uma cor, uma
          classe ou uma linha de import para copiar.
        </p>
      </header>
      <PrinciplesSection />
      <ColorsSection />
      <ContrastSection />
      <TypographySection />
      <SpacingSection />
      <RadiiSection />
      <ShadowsSection />
      <MotionSection />
      <WidthsSection />
      <IconsSection />
      <ButtonsSection />
      <FieldsSection />
      <ChoicesSection />
      <DatesSection />
      <NoticesSection />
      <DialogsSection />
      <MenusSection />
      <TableSection />
      <PeopleSection />
      <StructureSection />
      <RecordTableSection />
      <BoardSection />
      <FiltersSection />
      <ValuesSection />
      <EditorSection />
      <ChartsSection />
      <ScreenPartsSection />
      <AccessSection />
      <SettingsSection />
    </DesignSystemShell>
  );
}

import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { CompetitionSlug, Sport } from '@/shared/api/snapshot';
import { IconButton } from '@/shared/ui/IconButton';
import { SegmentedChips } from '@/shared/ui/SegmentedChips';
import { EnterMotion } from '@/shared/ui/EnterMotion';

/** How far (pt) a new row of chips slides in from. */
export const CHIP_ROW_SHIFT = 30;
import type { CompetitionFilter } from '../model/CompetitionContext';
import { competitionChipRow, openFor } from '../lib/competitionChipRow';

interface CompetitionChipsProps {
  /** The picked competition, sport or "todos". */
  value: CompetitionFilter;
  /** Called only when the picked value changes. */
  onChange: (value: CompetitionFilter) => void;
  /**
   * The Home filter: a "Todos" chip, and sports as values. Off (the
   * Standings), the value is always one competition.
   */
  allowAll?: boolean;
  sports: Sport[];
  competitionsOf: (sport: Sport) => CompetitionSlug[];
  /** After the chips, such as the Home's "Editar". */
  trailing?: ReactNode;
}

/**
 * The competition chips of the Home and the Standings, controlled: the
 * screen gives the value and gets every change in `onChange`. With
 * `allowAll` the open row follows the value (a pick made elsewhere opens
 * it); without it the row keeps its own open sport, as the value is always
 * a competition.
 */
export function CompetitionChips({
  value,
  onChange,
  allowAll = false,
  sports,
  competitionsOf,
  trailing,
}: CompetitionChipsProps) {
  const [manual, setManual] = useState<Sport | null>(null);
  const open = allowAll ? openFor(value, sports, competitionsOf) : manual;
  const row = competitionChipRow({
    value,
    open,
    allowAll,
    sports,
    competitionsOf,
  });

  // The first row shows in place; later rows slide in: a sport's
  // competitions from the right, the sports back from the left.
  const shown = useRef(false);
  useEffect(() => {
    shown.current = true;
  }, []);

  const apply = (next: { value: CompetitionFilter; open: Sport | null }) => {
    if (!allowAll) setManual(next.open);
    if (next.value !== value) onChange(next.value);
  };

  const rowKey = row.split ? `open-${row.sport}` : 'sports';
  return (
    <EnterMotion
      key={rowKey}
      animate={shown.current}
      from={{ x: row.split ? CHIP_ROW_SHIFT : -CHIP_ROW_SHIFT }}
    >
      <SegmentedChips
        // A new row starts scrolled to its beginning, back chip in view.
        key={rowKey}
        options={row.options}
        selected={row.selected}
        onSelect={(chip) => apply(row.pick(chip))}
        scrollable
        leading={
          row.split && (
            <IconButton
              icon="chevron-left"
              size="chip"
              accessibilityLabel="Voltar para todos os esportes"
              testID="chips-back"
              onPress={() => apply(row.back())}
            />
          )
        }
        trailing={trailing}
      />
    </EnterMotion>
  );
}

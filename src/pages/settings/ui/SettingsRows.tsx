import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { AppText } from '@/shared/ui/AppText';
import { Checkbox } from '@/shared/ui/Checkbox';
import { Icon } from '@/shared/ui/Icon';
import type { IconName } from '@/shared/ui/icons';
import { useTheme } from '@/shared/theme/ThemeContext';
import { iconSize, spacing, touchTarget } from '@/shared/theme/designTokens';

/** Indent of the rows under a sport: past its 34 pt icon tile. */
export const SETTINGS_INDENT = 34 + spacing.md;

/** The value at the end of a row (your team, the reminder kinds) and what it opens. */
export interface RowValue {
  text: string;
  /** Says what the value is when the text alone does not (the F1 bell). */
  icon?: IconName;
  /** "Escolher": nothing picked yet, so it reads as an action. */
  isAction?: boolean;
  accessibilityLabel: string;
  testID: string;
  onPress: () => void;
}

function Value({ value }: { value: RowValue }) {
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={value.accessibilityLabel}
      testID={value.testID}
      style={styles.value}
      onPress={value.onPress}
    >
      {value.icon ? (
        <Icon
          name={value.icon}
          size={iconSize.sm}
          color={colors.textSecondary}
        />
      ) : null}
      <AppText
        variant="body"
        tone={value.isAction ? 'accent' : 'secondary'}
        numberOfLines={1}
        style={styles.valueText}
      >
        {value.text}
      </AppText>
      <Icon
        name="chevron-right"
        size={iconSize.md}
        color={colors.textTertiary}
      />
    </TouchableOpacity>
  );
}

interface CompetitionRowProps {
  label: string;
  checked: boolean;
  /** Checked and the last one followed: it cannot be unchecked. */
  locked: boolean;
  onToggle: (next: boolean) => void;
  /** Shown only while followed. */
  value?: RowValue | null | undefined;
  testID: string;
}

/**
 * A competition under its sport: the check (and its name) follows it, the
 * value on the right opens what belongs to it. Two targets, one line, like
 * a row of the system settings ("Wi-Fi  Casa ›").
 */
export function CompetitionRow({
  label,
  checked,
  locked,
  onToggle,
  value,
  testID,
}: CompetitionRowProps) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { borderTopColor: colors.borderLight }]}>
      <TouchableOpacity
        accessibilityRole="checkbox"
        accessibilityLabel={label}
        accessibilityState={{ checked, disabled: locked }}
        accessibilityHint={
          locked ? 'Acompanhe outra antes de desmarcar esta' : undefined
        }
        testID={testID}
        style={styles.check}
        onPress={() => {
          if (!locked) onToggle(!checked);
        }}
      >
        <Checkbox checked={checked} />
        <AppText
          variant="body"
          tone={checked ? 'primary' : 'secondary'}
          numberOfLines={2}
          style={styles.label}
        >
          {label}
        </AppText>
      </TouchableOpacity>
      {checked && value ? <Value value={value} /> : null}
    </View>
  );
}

/** A line with only a value, under a sport of one league ("Seu time  Lakers ›"). */
export function ValueRow({ label, value }: { label: string; value: RowValue }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { borderTopColor: colors.borderLight }]}>
      <AppText variant="body" numberOfLines={1} style={styles.plainLabel}>
        {label}
      </AppText>
      <Value value={value} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: spacing.sm,
    marginLeft: SETTINGS_INDENT,
    minHeight: touchTarget + 4,
  },
  check: {
    alignItems: 'center',
    alignSelf: 'stretch',
    flex: 1,
    flexDirection: 'row',
    gap: spacing.md,
  },
  label: {
    flexShrink: 1,
  },
  plainLabel: {
    flex: 1,
    paddingLeft: 24 + spacing.md,
  },
  value: {
    alignItems: 'center',
    alignSelf: 'stretch',
    flexDirection: 'row',
    flexShrink: 1,
    gap: 2,
    justifyContent: 'flex-end',
    maxWidth: '55%',
    minHeight: touchTarget,
  },
  valueText: {
    flexShrink: 1,
  },
});

import { useCallback, useEffect, useRef } from 'react';
import {
  ScrollView,
  ScrollViewInstance,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { AppText } from '@/shared/ui/AppText';
import { useTheme } from '@/shared/theme/ThemeContext';
import type { CompetitionPhase } from '@/shared/api/snapshot';
import { spacing, touchTarget } from '@/shared/theme/designTokens';

interface PhaseTabsProps {
  phases: CompetitionPhase[];
  selected: string;
  onSelect: (slug: string) => void;
}

/**
 * The stages of a cup or state championship, one tab each, scrolling
 * sideways when they do not fit: the picked one underlined, the one being
 * played marked with a dot. Opens scrolled to the picked tab.
 */
export function PhaseTabs({ phases, selected, onSelect }: PhaseTabsProps) {
  const { colors } = useTheme();
  const scroll = useRef<ScrollViewInstance>(null);
  const tabs = useRef(new Map<string, { x: number; width: number }>());
  const barWidth = useRef(0);

  // The picked tab in the middle, so its neighbours stay in sight.
  const reveal = useCallback((slug: string) => {
    const tab = tabs.current.get(slug);
    if (tab) {
      const x = tab.x + tab.width / 2 - barWidth.current / 2;
      scroll.current?.scrollTo({ x: Math.max(0, x) });
    }
  }, []);

  // A tab out of view (the Copa do Brasil has nine) comes into it.
  useEffect(() => {
    reveal(selected);
  }, [selected, reveal]);

  return (
    <View
      style={[styles.bar, { borderBottomColor: colors.border }]}
      testID="phase-tabs"
    >
      <ScrollView
        ref={scroll}
        onLayout={(event) => {
          barWidth.current = event.nativeEvent.layout.width;
        }}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.content}
        accessibilityRole="tablist"
      >
        {phases.map((phase) => {
          const active = phase.slug === selected;
          return (
            <TouchableOpacity
              key={phase.slug}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityHint={phase.current ? 'Fase atual' : undefined}
              testID={`phase-tab-${phase.slug}`}
              style={styles.tab}
              onLayout={(event) => {
                const { x, width } = event.nativeEvent.layout;
                tabs.current.set(phase.slug, { x, width });
                if (active) reveal(phase.slug);
              }}
              onPress={() => onSelect(phase.slug)}
            >
              <View style={styles.label}>
                {phase.current ? (
                  <View
                    testID={`phase-current-${phase.slug}`}
                    style={[styles.dot, { backgroundColor: colors.primary }]}
                  />
                ) : null}
                <AppText
                  variant={active ? 'labelStrong' : 'label'}
                  tone={active ? 'primary' : 'secondary'}
                  capped
                  numberOfLines={1}
                >
                  {phase.name}
                </AppText>
              </View>
              <View
                style={[
                  styles.underline,
                  active && { backgroundColor: colors.primary },
                ]}
              />
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: spacing.md,
  },
  content: {
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  tab: {
    justifyContent: 'flex-end',
    minHeight: touchTarget,
  },
  label: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
    paddingBottom: spacing.sm,
  },
  dot: {
    borderRadius: 3,
    height: 6,
    width: 6,
  },
  underline: {
    borderRadius: 1.5,
    height: 3,
  },
});

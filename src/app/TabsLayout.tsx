import {
  useEffect,
  useRef,
  type ComponentRef,
  type ReactNode,
  type RefObject,
} from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import {
  TabList,
  TabSlot,
  TabTrigger,
  Tabs,
  defaultTabsSlotRender,
} from 'expo-router/ui';
import { BlurTargetView } from 'expo-blur';
import { useTheme } from '@/shared/theme/ThemeContext';
import { GlassTabBar } from '@/shared/ui/GlassTabBar';
import { TabBarButton } from '@/shared/ui/TabBarButton';
import { enterEasing, motion } from '@/shared/lib/motion';
import { useReduceMotion } from '@/shared/lib/useReduceMotion';

/** How far (pt) a tab's screen travels in, from the side of the old tab. */
export const TAB_SHIFT = 24;

/**
 * A tab's screen coming in when its tab is picked: from the right when the
 * tab is right of the last one, from the left otherwise, fading in, with the
 * tab bar's lens moving the same way. The first tab shown does not move.
 */
function TabScreenMotion({
  index,
  focused,
  last,
  children,
}: {
  index: number;
  focused: boolean;
  /** The tab shown last, shared by the tabs. */
  last: RefObject<number | null>;
  children: ReactNode;
}) {
  const reduce = useReduceMotion();
  const progress = useRef(new Animated.Value(1)).current;
  const direction = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!focused) return;
    const previous = last.current;
    last.current = index;
    if (previous === null || previous === index) return;
    direction.setValue(reduce ? 0 : Math.sign(index - previous));
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: reduce ? motion.reduced : motion.element,
      easing: enterEasing,
      useNativeDriver: true,
    }).start();
  }, [focused, index, last, reduce, progress, direction]);

  return (
    <Animated.View
      style={[
        styles.root,
        {
          opacity: progress,
          transform: [
            {
              translateX: Animated.multiply(
                progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [TAB_SHIFT, 0],
                }),
                direction,
              ),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/**
 * The tabs, drawn by the app so iOS and Android look the same: a floating
 * glass capsule where only the active tab shows its name. The screens sit in
 * a `BlurTargetView` so Android can blur them behind the glass, each in a
 * `TabScreenMotion` that brings it in from the side of the tab picked.
 */
export function TabsLayout() {
  const { colors } = useTheme();
  const screens = useRef<ComponentRef<typeof View>>(null);
  const last = useRef<number | null>(null);

  return (
    <Tabs style={[styles.root, { backgroundColor: colors.background }]}>
      <BlurTargetView ref={screens} style={styles.root}>
        <TabSlot
          renderFn={(descriptor, options) =>
            defaultTabsSlotRender(
              {
                ...descriptor,
                render: () => (
                  <TabScreenMotion
                    index={options.index}
                    focused={options.isFocused}
                    last={last}
                  >
                    {descriptor.render()}
                  </TabScreenMotion>
                ),
              },
              options,
            )
          }
        />
      </BlurTargetView>
      <TabList asChild>
        <GlassTabBar blurTarget={screens}>
          <TabTrigger name="index" href="/" asChild>
            <TabBarButton label="Jogos" icon="jogos" testID="tab-jogos" />
          </TabTrigger>
          <TabTrigger name="classificacao" href="/classificacao" asChild>
            <TabBarButton
              label="Classificação"
              icon="classificacao"
              testID="tab-classificacao"
            />
          </TabTrigger>
          <TabTrigger name="configuracoes" href="/configuracoes" asChild>
            <TabBarButton
              label="Configurações"
              icon="configuracoes"
              testID="tab-configuracoes"
            />
          </TabTrigger>
        </GlassTabBar>
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});

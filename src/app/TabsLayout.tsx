import { useRef, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { TabList, TabSlot, TabTrigger, Tabs } from 'expo-router/ui';
import { BlurTargetView } from 'expo-blur';
import { useTheme } from '@/shared/theme/ThemeContext';
import { GlassTabBar } from '@/shared/ui/GlassTabBar';
import { TabBarButton } from '@/shared/ui/TabBarButton';

/**
 * The tabs, drawn by the app so iOS and Android look the same: a floating
 * glass capsule where only the active tab shows its name. The screens sit in
 * a `BlurTargetView` so Android can blur them behind the glass.
 */
export function TabsLayout() {
  const { colors } = useTheme();
  const screens = useRef<ComponentRef<typeof View>>(null);

  return (
    <Tabs style={[styles.root, { backgroundColor: colors.background }]}>
      <BlurTargetView ref={screens} style={styles.root}>
        <TabSlot />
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

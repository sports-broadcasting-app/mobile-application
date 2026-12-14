import { StyleSheet } from 'react-native';
import { render, screen } from '@/test/utils';
import { AppText } from './AppText';
import { EnterMotion } from './EnterMotion';

describe('EnterMotion', () => {
  it('starts transparent and off its place', () => {
    render(
      <EnterMotion from={{ x: 30 }} testID="enter">
        <AppText>Futebol</AppText>
      </EnterMotion>,
    );
    expect(screen.getByText('Futebol')).toBeTruthy();
    const style = StyleSheet.flatten(screen.getByTestId('enter').props.style);
    expect(style.opacity).toBe(0);
    expect(style.transform).toContainEqual({ translateX: 30 });
  });

  it('shows at once when it should not move', () => {
    render(
      <EnterMotion animate={false} testID="enter">
        <AppText>Vôlei</AppText>
      </EnterMotion>,
    );
    const style = StyleSheet.flatten(screen.getByTestId('enter').props.style);
    expect(style.opacity).toBe(1);
  });
});

import { ReactNode, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '@/shared/theme/ThemeContext';
import { radius, spacing } from '@/shared/theme/designTokens';
import { exitEasing, motion } from '@/shared/lib/motion';
import { useReduceMotion } from '@/shared/lib/useReduceMotion';

/** A drag past this (pt), or a flick, closes the sheet. */
export const SHEET_DISMISS_DRAG = 80;
const SHEET_DISMISS_VELOCITY = 1;
/** The sheet leaving: shorter than its entrance, accelerating. */
export const SHEET_EXIT_MS = Math.round(motion.element * 0.75);

/** Whether a drag of the handle, let go, closes the sheet. */
export function dismissesSheet(dy: number, vy: number): boolean {
  return dy > SHEET_DISMISS_DRAG || vy > SHEET_DISMISS_VELOCITY;
}

interface SheetFrameProps {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  /** On the sheet; the backdrop gets `<testID>-backdrop`. */
  testID?: string | undefined;
  /** Layout inside the sheet, or a fixed height. */
  style?: StyleProp<ViewStyle>;
}

/**
 * Height of the keyboard on Android. With edge-to-edge the window is not
 * resized, so the keyboard would cover the bottom of the sheet; iOS is
 * handled by KeyboardAvoidingView.
 */
function useAndroidKeyboardHeight(active: boolean) {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'android' || !active) return;
    const show = Keyboard.addListener('keyboardDidShow', (event) =>
      setHeight(event.endCoordinates.height),
    );
    const hide = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
      setHeight(0);
    };
  }, [active]);
  return height;
}

/**
 * What every sheet shares: the sheet rising from the bottom with a spring
 * (a touch past its place, then it settles), the dim backdrop fading in, the
 * rounded surface with its handle, and the lift over the keyboard. Dragging
 * the handle down follows the finger and closes it past
 * `SHEET_DISMISS_DRAG`. The content is the caller's.
 */
export function SheetFrame({
  visible,
  onClose,
  children,
  testID,
  style,
}: SheetFrameProps) {
  const { colors } = useTheme();
  const reduce = useReduceMotion();
  const keyboardHeight = useAndroidKeyboardHeight(visible);
  // Stays mounted while the sheet slides out after `visible` turns false.
  const [mounted, setMounted] = useState(visible);
  const offscreen = Dimensions.get('window').height;
  const shift = useRef(new Animated.Value(offscreen)).current;
  const backdrop = useRef(new Animated.Value(0)).current;
  const close = useRef(onClose);
  close.current = onClose;

  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (!mounted) return;
    if (visible) {
      shift.setValue(reduce ? 0 : offscreen);
      backdrop.setValue(0);
      Animated.parallel([
        reduce
          ? Animated.timing(shift, {
              toValue: 0,
              duration: 0,
              useNativeDriver: true,
            })
          : Animated.spring(shift, {
              toValue: 0,
              damping: 22,
              stiffness: 240,
              mass: 1,
              useNativeDriver: true,
            }),
        Animated.timing(backdrop, {
          toValue: 1,
          duration: reduce ? motion.reduced : motion.element,
          useNativeDriver: true,
        }),
      ]).start();
      return;
    }
    const duration = reduce ? motion.reduced : SHEET_EXIT_MS;
    const out = Animated.parallel([
      Animated.timing(shift, {
        toValue: reduce ? 0 : offscreen,
        duration,
        easing: exitEasing,
        useNativeDriver: true,
      }),
      Animated.timing(backdrop, {
        toValue: 0,
        duration,
        useNativeDriver: true,
      }),
    ]);
    out.start();
    // Unmounts on the clock, not on the animation's end: a native-driven
    // animation can be cut short (app in the background) and never report.
    const done = setTimeout(() => setMounted(false), duration);
    return () => {
      out.stop();
      clearTimeout(done);
    };
  }, [visible, mounted, reduce, offscreen, shift, backdrop]);

  const drag = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        gesture.dy > 4 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
      onPanResponderMove: (_, gesture) =>
        shift.setValue(Math.max(0, gesture.dy)),
      onPanResponderRelease: (_, gesture) => {
        if (dismissesSheet(gesture.dy, gesture.vy)) {
          close.current();
          return;
        }
        Animated.spring(shift, {
          toValue: 0,
          damping: 22,
          stiffness: 240,
          useNativeDriver: true,
        }).start();
      },
    }),
  ).current;

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      {/* Lifts the sheet over the keyboard (padding on iOS, measured on Android). */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.root, { paddingBottom: keyboardHeight }]}
      >
        <Animated.View style={[styles.backdrop, { opacity: backdrop }]}>
          <Pressable
            accessibilityLabel="Fechar"
            style={[styles.fill, { backgroundColor: colors.overlayBg }]}
            onPress={onClose}
            testID={testID ? `${testID}-backdrop` : undefined}
          />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              transform: [{ translateY: shift }],
            },
            style,
          ]}
          testID={visible ? testID : undefined}
        >
          {/* The handle and the strip around it: drag here to close. */}
          <View
            {...drag.panHandlers}
            testID={testID ? `${testID}-handle` : undefined}
            style={styles.handleZone}
          >
            <View style={[styles.handle, { backgroundColor: colors.border }]} />
          </View>
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  fill: {
    flex: 1,
  },
  sheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '88%',
    paddingBottom: spacing.xxxl,
    paddingHorizontal: spacing.lg,
  },
  handleZone: {
    alignItems: 'center',
    marginHorizontal: -spacing.lg,
    paddingBottom: spacing.md,
    paddingTop: spacing.sm,
  },
  handle: {
    borderRadius: radius.pill,
    height: 4,
    width: 40,
  },
});

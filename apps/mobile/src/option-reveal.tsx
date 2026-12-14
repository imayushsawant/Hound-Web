import { useEffect, useState, type ReactNode } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { useTheme } from "./theme";
import { Type } from "./ui";

export function OptionReveal({
  open,
  children,
}: {
  open: boolean;
  children: ReactNode;
}) {
  const [height] = useState(() => new Animated.Value(0));
  const [contentHeight, setContentHeight] = useState(0);
  const [keepContent, setKeepContent] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(true);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then(
      (enabled) => {
        if (active) setReduceMotion(enabled);
      },
      () => {},
    );
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduceMotion,
    );
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (open) setKeepContent(true);
    const toValue = open ? contentHeight : 0;
    if (reduceMotion) {
      height.setValue(toValue);
      if (!open) setKeepContent(false);
      return;
    }
    const animation = Animated.timing(height, {
      toValue,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
      isInteraction: false,
    });
    animation.start(({ finished }) => {
      if (finished && !open) setKeepContent(false);
    });
    return () => animation.stop();
  }, [contentHeight, height, open, reduceMotion]);

  return (
    <Animated.View
      style={[styles.clip, { height }]}
      pointerEvents={open ? "auto" : "none"}
      accessibilityElementsHidden={!open}
      importantForAccessibility={open ? "auto" : "no-hide-descendants"}
    >
      {(open || keepContent) && (
        <View
          style={styles.content}
          onLayout={(event) =>
            setContentHeight(event.nativeEvent.layout.height)
          }
        >
          {children}
        </View>
      )}
    </Animated.View>
  );
}

export function OptionRow({
  label,
  onPress,
  selected,
  disabled,
}: {
  label: string;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.option,
        {
          borderColor: theme.divider,
          backgroundColor:
            pressed || selected ? theme.accentSoft : theme.surface,
        },
      ]}
    >
      <Type tone={selected ? "accentInk" : "text"}>{label}</Type>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: "hidden" },
  content: { position: "absolute", top: 0, left: 0, right: 0 },
  option: {
    minHeight: 44,
    justifyContent: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
});

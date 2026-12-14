import type { Stage } from "@hound/core/domain";
import { ChevronDown, ChevronUp, type LucideIcon } from "lucide-react-native";
import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type TextProps,
} from "react-native";
import { font, useTheme } from "./theme";

export function Type({
  variant = "body",
  tone = "text",
  style,
  ...props
}: TextProps & {
  variant?: keyof typeof typeStyles;
  tone?: "text" | "muted" | "accentInk" | "negative" | "positive";
}) {
  const theme = useTheme();
  return (
    <Text
      {...props}
      style={[typeStyles[variant], { color: theme[tone] }, style]}
    />
  );
}

export function Mark({ size = 30 }: { size?: number }) {
  const theme = useTheme();
  return (
    <Image
      source={require("../assets/mark.png")}
      style={{ width: size, height: size, tintColor: theme.accentInk }}
      accessibilityIgnoresInvertColors
    />
  );
}

export function HoundHeader({
  label,
  children,
}: {
  label?: string;
  children?: ReactNode;
}) {
  return (
    <View style={styles.header}>
      <View style={styles.brand}>
        <Mark />
        <Type variant="heading" tone="accentInk" style={styles.wordmark}>
          Hound
        </Type>
        {label && (
          <Type variant="meta" tone="muted">
            {label}
          </Type>
        )}
      </View>
      {children}
    </View>
  );
}

export function Panel({
  children,
  compact = false,
}: {
  children: ReactNode;
  compact?: boolean;
}) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.panel,
        compact && styles.compactPanel,
        { backgroundColor: theme.surface, borderColor: theme.border },
      ]}
    >
      {children}
    </View>
  );
}

export function Button({
  label,
  onPress,
  secondary = false,
  disabled = false,
  busy = false,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
  busy?: boolean;
}) {
  const theme = useTheme();
  const ink = secondary ? theme.text : "#FFFFFF";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, busy }}
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: secondary ? theme.surface : theme.accent,
          borderColor: secondary ? theme.border : theme.accent,
          opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
        },
      ]}
    >
      {busy && <ActivityIndicator size="small" color={ink} />}
      <Type variant="label" style={{ color: ink }}>
        {label}
      </Type>
    </Pressable>
  );
}

export function IconButton({
  icon: Icon,
  label,
  onPress,
  destructive,
  busy,
  disabled,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  destructive?: boolean;
  busy?: boolean;
  disabled?: boolean;
}) {
  const theme = useTheme();
  const color = destructive ? theme.negative : theme.accentInk;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        {
          backgroundColor: pressed ? theme.accentSoft : undefined,
          opacity: disabled ? 0.45 : 1,
        },
      ]}
    >
      {busy ? (
        <ActivityIndicator size="small" color={color} />
      ) : (
        <Icon size={19} strokeWidth={1.8} color={color} />
      )}
    </Pressable>
  );
}

export function StageBadge({
  stage,
  expanded,
}: {
  stage: Stage;
  expanded?: boolean;
}) {
  const theme = useTheme();
  const Chevron = expanded ? ChevronUp : ChevronDown;
  const [backgroundColor, color] =
    stage === "Offer"
      ? [theme.positiveSoft, theme.positive]
      : stage === "Rejected"
        ? [theme.negativeSoft, theme.negative]
        : stage === "Ghosted" || stage === "Withdrawn"
          ? ["#25272B", "#F7F7F8"]
          : stage === "Saved"
            ? [theme.raised, theme.muted]
            : [theme.accentSoft, theme.accentInk];
  return (
    <View style={[styles.badge, { backgroundColor }]}>
      <Type variant="meta" style={{ color, fontFamily: font.semibold }}>
        {stage}
      </Type>
      {expanded !== undefined && <Chevron size={13} color={color} />}
    </View>
  );
}

export function Message({
  title,
  children,
  tone = "muted",
}: {
  title: string;
  children?: ReactNode;
  tone?: "muted" | "negative" | "positive";
}) {
  return (
    <Panel>
      <Type variant="heading" tone={tone === "muted" ? "text" : tone}>
        {title}
      </Type>
      <View style={styles.messageBody}>{children}</View>
    </Panel>
  );
}

const typeStyles = StyleSheet.create({
  body: { fontFamily: font.body, fontSize: 14, lineHeight: 22 },
  label: { fontFamily: font.semibold, fontSize: 14, lineHeight: 20 },
  meta: { fontFamily: font.medium, fontSize: 12, lineHeight: 17 },
  heading: {
    fontFamily: font.heading,
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: -0.3,
  },
  title: {
    fontFamily: font.display,
    fontSize: 32,
    lineHeight: 40,
    letterSpacing: -1.35,
  },
  metric: {
    fontFamily: font.display,
    fontSize: 27,
    lineHeight: 34,
    letterSpacing: -1.1,
  },
});

const styles = StyleSheet.create({
  iconButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
  },
  header: {
    minHeight: 54,
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
    paddingHorizontal: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  brand: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  wordmark: { fontFamily: font.display, fontSize: 21, lineHeight: 28 },
  panel: { borderWidth: 1, borderRadius: 14, padding: 16, gap: 10 },
  compactPanel: { padding: 12, gap: 6 },
  button: {
    minHeight: 46,
    flexDirection: "row",
    borderRadius: 7,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    gap: 8,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 5,
    paddingHorizontal: 7,
    paddingVertical: 3,
    alignSelf: "flex-start",
  },
  messageBody: { gap: 10 },
});

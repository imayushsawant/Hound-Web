import { ClerkProvider, useAuth, useClerk, useUser } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { DMSans_400Regular } from "@expo-google-fonts/dm-sans/400Regular";
import { DMSans_500Medium } from "@expo-google-fonts/dm-sans/500Medium";
import { DMSans_600SemiBold } from "@expo-google-fonts/dm-sans/600SemiBold";
import { Manrope_700Bold } from "@expo-google-fonts/manrope/700Bold";
import { Manrope_800ExtraBold } from "@expo-google-fonts/manrope/800ExtraBold";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  View,
  useColorScheme,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { publishableKey, workspaceConfigured } from "./api";
import { developmentToolsEnabled } from "./development";
import { SignIn } from "./sign-in";
import { font, palettes, Theme, useTheme } from "./theme";
import { Button, HoundHeader, Message, Type } from "./ui";
import { AccountWorkspace, SampleWorkspace } from "./workspace";

export function App() {
  const palette = palettes[useColorScheme() === "dark" ? "dark" : "light"];
  const [fontsReady, fontError] = useFonts({
    [font.body]: DMSans_400Regular,
    [font.medium]: DMSans_500Medium,
    [font.semibold]: DMSans_600SemiBold,
    [font.heading]: Manrope_700Bold,
    [font.display]: Manrope_800ExtraBold,
  });

  return (
    <Theme.Provider value={palette}>
      <SafeAreaProvider>
        <StatusBar style={palette.dark ? "light" : "dark"} />
        <SafeAreaView
          style={[styles.fill, { backgroundColor: palette.canvas }]}
        >
          {publishableKey && workspaceConfigured ? (
            <ClerkProvider
              publishableKey={publishableKey}
              tokenCache={tokenCache}
            >
              <AccountGate fontsLoading={!fontsReady && !fontError} />
            </ClerkProvider>
          ) : !fontsReady && !fontError ? (
            <Loading />
          ) : (
            <Unconfigured />
          )}
        </SafeAreaView>
      </SafeAreaProvider>
    </Theme.Provider>
  );
}

function AccountGate({ fontsLoading }: { fontsLoading: boolean }) {
  const theme = useTheme();
  const { isLoaded, isSignedIn, userId, sessionId, getToken } = useAuth();
  const { signOut } = useClerk();
  const { user } = useUser();
  const [demo, setDemo] = useState(false);
  const openDemo = developmentToolsEnabled ? () => setDemo(true) : undefined;

  if (!isLoaded || fontsLoading) return <Loading />;
  if (isSignedIn && userId) {
    return (
      <>
        <AccountWorkspace
          key={sessionId ?? userId}
          getToken={getToken}
          signOut={signOut}
          accountId={userId}
          accountEmail={user?.primaryEmailAddress?.emailAddress}
          accountPhoto={user?.hasImage ? user.imageUrl : undefined}
          onDemo={openDemo}
        />
        {developmentToolsEnabled && demo && (
          <Modal onRequestClose={() => setDemo(false)}>
            <SafeAreaView
              style={[styles.fill, { backgroundColor: theme.canvas }]}
            >
              <SampleWorkspace onExit={() => setDemo(false)} />
            </SafeAreaView>
          </Modal>
        )}
      </>
    );
  }
  if (developmentToolsEnabled && demo)
    return <SampleWorkspace onExit={() => setDemo(false)} />;
  return <SignIn onDemo={openDemo} />;
}

function Unconfigured() {
  const [demo, setDemo] = useState(false);
  if (!developmentToolsEnabled) {
    return (
      <View style={styles.fill}>
        <HoundHeader />
        <View style={[styles.center, styles.withPadding]}>
          <Message title="Hound is temporarily unavailable">
            <Type tone="muted">Try opening the app again later.</Type>
          </Message>
        </View>
      </View>
    );
  }
  if (demo) return <SampleWorkspace onExit={() => setDemo(false)} />;

  return (
    <View style={styles.fill}>
      <HoundHeader />
      <View style={[styles.center, styles.withPadding]}>
        <Message title="Connect to Hound">
          <Type tone="muted">
            Set the Clerk publishable key and Hound API URL to sign in.
          </Type>
          <Button
            label="Explore sample workspace"
            onPress={() => setDemo(true)}
          />
        </Message>
      </View>
    </View>
  );
}

function Loading() {
  const theme = useTheme();
  return (
    <View style={styles.fill}>
      <HoundHeader />
      <View style={styles.center} accessibilityLabel="Loading Hound">
        <ActivityIndicator color={theme.accentInk} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, justifyContent: "center", alignItems: "center", gap: 20 },
  withPadding: { padding: 24 },
});

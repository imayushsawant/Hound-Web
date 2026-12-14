import { useSignIn } from "@clerk/expo";
import { useState } from "react";
import { ScrollView, StyleSheet, TextInput, View } from "react-native";
import { font, useTheme } from "./theme";
import { Button, Mark, Panel, Type } from "./ui";

export function SignIn({ onDemo }: { onDemo: () => void }) {
  const { signIn } = useSignIn();
  const theme = useTheme();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [sentAgain, setSentAgain] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(resend = false) {
    if (busy) return;
    setBusy(true);
    setError("");
    setSentAgain(false);

    try {
      if (!codeSent || resend) {
        const { error: sendError } = await signIn.emailCode.sendCode(
          resend ? {} : { emailAddress: email.trim() },
        );
        if (sendError) throw sendError;
        setCodeSent(true);
        setSentAgain(resend);
        if (resend) setCode("");
        return;
      }

      const { error: verifyError } = await signIn.emailCode.verifyCode({
        code: code.trim(),
      });
      if (verifyError) throw verifyError;
      if (signIn.status !== "complete") {
        setError(
          "This account needs an additional step. Finish signing in on Hound Web.",
        );
        return;
      }

      const { error: sessionError } = await signIn.finalize();
      if (sessionError) throw sessionError;
    } catch (caught) {
      const message =
        codeSent && !resend
          ? "Couldn’t verify the code."
          : "Couldn’t send a code to that address.";
      setError(errorMessage(caught, message));
    } finally {
      setBusy(false);
    }
  }

  function changeEmail() {
    void signIn.reset();
    setCode("");
    setError("");
    setSentAgain(false);
    setCodeSent(false);
  }

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.container}
    >
      <View style={styles.content}>
        <View style={styles.wordmark}>
          <Mark size={36} />
          <Type variant="heading" style={styles.brand}>
            Hound
          </Type>
        </View>
        <View>
          <Type variant="title" accessibilityRole="header">
            Sign in
          </Type>
          <Type tone="muted">
            Use the email address from your Hound account.
          </Type>
        </View>
        <Panel>
          <Type variant="label">
            {codeSent ? "Verification code" : "Email address"}
          </Type>
          {codeSent && (
            <Type tone="muted">Enter the code sent to {email.trim()}.</Type>
          )}
          <TextInput
            key={codeSent ? "code" : "email"}
            accessibilityLabel={
              codeSent ? "Verification code" : "Email address"
            }
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete={codeSent ? "one-time-code" : "email"}
            autoFocus={codeSent}
            keyboardType={codeSent ? "number-pad" : "email-address"}
            placeholder={codeSent ? "Enter your code" : "you@example.com"}
            placeholderTextColor={theme.muted}
            onChangeText={codeSent ? setCode : setEmail}
            onSubmitEditing={() => {
              if ((codeSent ? code : email).trim()) void submit();
            }}
            editable={!busy}
            style={[
              styles.field,
              {
                color: theme.text,
                borderColor: theme.border,
                backgroundColor: theme.canvas,
              },
            ]}
            value={codeSent ? code : email}
          />
          {sentAgain && (
            <Type tone="positive" accessibilityLiveRegion="polite">
              A fresh code is on its way.
            </Type>
          )}
          {error ? (
            <Type tone="negative" accessibilityLiveRegion="polite">
              {error}
            </Type>
          ) : null}
          <Button
            label={codeSent ? "Verify and sign in" : "Send sign-in code"}
            busy={busy}
            disabled={!(codeSent ? code : email).trim()}
            onPress={() => void submit()}
          />
          {codeSent && (
            <Button
              secondary
              label="Send a new code"
              disabled={busy}
              onPress={() => void submit(true)}
            />
          )}
          {codeSent && (
            <Button
              secondary
              label="Use another email"
              disabled={busy}
              onPress={changeEmail}
            />
          )}
        </Panel>
        <Button
          secondary
          label="Explore sample workspace"
          disabled={busy}
          onPress={onDemo}
        />
      </View>
    </ScrollView>
  );
}

function errorMessage(error: unknown, fallback: string) {
  if (
    error &&
    typeof error === "object" &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  return fallback;
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: "center", padding: 24 },
  content: { width: "100%", maxWidth: 420, alignSelf: "center", gap: 20 },
  wordmark: { flexDirection: "row", alignItems: "center", gap: 8 },
  brand: {
    fontFamily: font.display,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.7,
  },
  field: {
    borderWidth: 1,
    borderRadius: 6,
    minHeight: 46,
    paddingHorizontal: 12,
    fontFamily: font.body,
    fontSize: 16,
  },
});

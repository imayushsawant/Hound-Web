import { useSignIn, useSignUp } from "@clerk/expo";
import { useRef, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { font, useTheme } from "./theme";
import { Button, Mark, Panel, Type } from "./ui";

type EntryStep = "sign-in" | "sign-up";
type CodeStep = "sign-in-code" | "sign-up-code" | "device-code";
type Step = EntryStep | CodeStep;

export function SignIn({ onDemo }: { onDemo: () => void }) {
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();
  const [step, setStep] = useState<Step>("sign-in");
  const [usePassword, setUsePassword] = useState(false);
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const inFlight = useRef(false);
  const creating = step === "sign-up";
  const enteringCode = step !== "sign-in" && !creating;
  const enteringPassword = !enteringCode && (creating || usePassword);

  async function run(action: () => Promise<void>, fallback: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (caught) {
      setError(errorMessage(caught, fallback));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function sendCode(target: CodeStep, address?: string) {
    const result =
      target === "sign-up-code"
        ? await signUp.verifications.sendEmailCode()
        : target === "device-code"
          ? await signIn.mfa.sendEmailCode()
          : await signIn.emailCode.sendCode(
              address ? { emailAddress: address } : {},
            );
    if (result.error) throw result.error;
    setCode("");
  }

  function submit() {
    if (
      enteringCode
        ? !code.trim()
        : !email.trim() || (enteringPassword && !password)
    )
      return;
    void run(
      async () => {
        if (step === "sign-in") {
          if (usePassword) {
            const result = await signIn.password({
              emailAddress: email.trim(),
              password,
            });
            if (result.error) throw result.error;
            setPassword("");
            await continueSignIn();
            return;
          }
          await sendCode("sign-in-code", email.trim());
          setStep("sign-in-code");
          return;
        }
        if (step === "sign-up") {
          const result = await signUp.password({
            emailAddress: email.trim(),
            password,
            firstName: firstName.trim() || undefined,
            lastName: lastName.trim() || undefined,
          });
          if (result.error) throw result.error;
          setPassword("");
          if (signUp.status === "complete") {
            await finish("sign-up");
            return;
          }
          setStep("sign-up-code");
          await sendCode("sign-up-code");
          return;
        }

        const verification = { code: code.trim() };
        const result =
          step === "sign-up-code"
            ? await signUp.verifications.verifyEmailCode(verification)
            : step === "device-code"
              ? await signIn.mfa.verifyEmailCode(verification)
              : await signIn.emailCode.verifyCode(verification);
        if (result.error) throw result.error;

        if (step === "sign-in-code") await continueSignIn();
        else await finish(step === "sign-up-code" ? "sign-up" : "sign-in");
      },
      enteringCode
        ? "Couldn’t verify the code. Try again."
        : "Couldn’t continue. Try again.",
    );
  }

  async function continueSignIn() {
    if (
      (signIn.status === "needs_client_trust" ||
        signIn.status === "needs_second_factor") &&
      signIn.supportedSecondFactors.some(
        ({ strategy }) => strategy === "email_code",
      )
    ) {
      setStep("device-code");
      await sendCode("device-code");
    } else {
      await finish("sign-in");
    }
  }

  async function finish(mode: EntryStep) {
    const attempt = mode === "sign-up" ? signUp : signIn;
    if (attempt.status !== "complete") {
      throw new Error(
        "Hound couldn’t complete this verification. Try starting again.",
      );
    }
    const result = await attempt.finalize({
      navigate: ({ session }) => {
        if (session?.currentTask)
          setError("Your account requires another verification step.");
      },
    });
    if (result.error) throw result.error;
  }

  function changeStep(next: EntryStep) {
    void run(async () => {
      const attempt =
        step === "sign-up" || step === "sign-up-code" ? signUp : signIn;
      const result = await attempt.reset();
      if (result.error) throw result.error;
      setCode("");
      setPassword("");
      setStep(next);
    }, "Couldn’t reset this attempt. Try again.");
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
            {enteringCode
              ? "Verify your email"
              : creating
                ? "Create an account"
                : "Sign in"}
          </Type>
          <Type tone="muted">
            {enteringCode
              ? "Enter the verification code for " + email.trim() + "."
              : creating
                ? "Use one Hound account on any device."
                : "Enter the email address for your Hound account."}
          </Type>
        </View>
        <Panel>
          {enteringCode ? (
            <AuthField
              key={step}
              label="Verification code"
              value={code}
              onChangeText={setCode}
              onSubmitEditing={submit}
              autoComplete="one-time-code"
              keyboardType="number-pad"
              autoFocus
              editable={!busy}
            />
          ) : (
            <>
              {creating && (
                <>
                  <AuthField
                    label="First name (optional)"
                    value={firstName}
                    onChangeText={setFirstName}
                    autoComplete="given-name"
                    autoCapitalize="words"
                    editable={!busy}
                  />
                  <AuthField
                    label="Last name (optional)"
                    value={lastName}
                    onChangeText={setLastName}
                    autoComplete="family-name"
                    autoCapitalize="words"
                    editable={!busy}
                  />
                </>
              )}
              <AuthField
                label="Email address"
                value={email}
                onChangeText={setEmail}
                onSubmitEditing={enteringPassword ? undefined : submit}
                autoComplete="email"
                keyboardType="email-address"
                editable={!busy}
              />
              {enteringPassword && (
                <AuthField
                  label="Password"
                  value={password}
                  onChangeText={setPassword}
                  onSubmitEditing={submit}
                  autoComplete={creating ? "new-password" : "current-password"}
                  secureTextEntry
                  editable={!busy}
                />
              )}
            </>
          )}
          {notice ? (
            <Type tone="positive" accessibilityLiveRegion="polite">
              {notice}
            </Type>
          ) : null}
          {error ? (
            <Type tone="negative" accessibilityLiveRegion="polite">
              {error}
            </Type>
          ) : null}
          <Button
            label={
              enteringCode
                ? "Verify and continue"
                : creating
                  ? "Create account"
                  : usePassword
                    ? "Sign in"
                    : "Send sign-in code"
            }
            busy={busy}
            disabled={
              enteringCode
                ? !code.trim()
                : !email.trim() || (enteringPassword && !password)
            }
            onPress={submit}
          />
          {step === "sign-in" && (
            <Button
              secondary
              label={usePassword ? "Use email code" : "Use password"}
              disabled={busy}
              onPress={() => {
                setUsePassword(!usePassword);
                setPassword("");
                setError("");
              }}
            />
          )}
          {enteringCode && (
            <>
              <Button
                secondary
                label="Send a new code"
                disabled={busy}
                onPress={() => {
                  void run(async () => {
                    await sendCode(step);
                    setNotice("A fresh code is on its way.");
                  }, "Couldn’t send a new code. Try again.");
                }}
              />
              <Button
                secondary
                label="Use another email"
                disabled={busy}
                onPress={() =>
                  changeStep(step === "sign-up-code" ? "sign-up" : "sign-in")
                }
              />
            </>
          )}
        </Panel>
        {!enteringCode && (
          <Button
            secondary
            label={creating ? "I already have an account" : "Create an account"}
            disabled={busy}
            onPress={() => changeStep(creating ? "sign-in" : "sign-up")}
          />
        )}
        {!enteringCode && !creating && (
          <Button
            secondary
            label="Explore sample workspace"
            disabled={busy}
            onPress={onDemo}
          />
        )}
      </View>
    </ScrollView>
  );
}

function AuthField({ label, ...props }: TextInputProps & { label: string }) {
  const theme = useTheme();
  return (
    <View style={styles.fieldGroup}>
      <Type variant="label">{label}</Type>
      <TextInput
        accessibilityLabel={label}
        autoCorrect={false}
        autoCapitalize="none"
        style={[
          styles.field,
          {
            color: theme.text,
            borderColor: theme.border,
            backgroundColor: theme.canvas,
          },
        ]}
        {...props}
      />
    </View>
  );
}

function errorMessage(error: unknown, fallback: string) {
  if (!error || typeof error !== "object") return fallback;
  if ("longMessage" in error && typeof error.longMessage === "string")
    return error.longMessage;
  if ("message" in error && typeof error.message === "string")
    return error.message;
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
  fieldGroup: { gap: 5 },
  field: {
    borderWidth: 1,
    borderRadius: 6,
    minHeight: 46,
    paddingHorizontal: 12,
    fontFamily: font.body,
    fontSize: 16,
  },
});

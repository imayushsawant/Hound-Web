import { useRef, useState } from "react";
import { Alert, Linking, StyleSheet, TextInput } from "react-native";
import { houndRequest, privacyPolicyUrl, type GetToken } from "./api";
import { font, useTheme } from "./theme";
import { Button, Panel, Type } from "./ui";

export function PrivacyPolicyLink() {
  if (!privacyPolicyUrl) return null;
  const url = privacyPolicyUrl;
  return (
    <Button
      label="Privacy policy"
      secondary
      onPress={() =>
        void Linking.openURL(url).catch(() => {
          Alert.alert("Couldn’t open the privacy policy", url);
        })
      }
    />
  );
}

export function AccountPrivacy({
  getToken,
  onRequested,
}: {
  getToken: GetToken;
  onRequested: () => void;
}) {
  const theme = useTheme();
  const [confirming, setConfirming] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);

  async function submit() {
    if (inFlight.current || confirmation !== "DELETE") return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await houndRequest(
        getToken,
        "/api/account/deletion",
        "POST",
        { confirmation },
      );
      if (response.status !== 202)
        throw new Error("Hound couldn’t confirm your deletion request.");
      setConfirming(false);
      setConfirmation("");
      onRequested();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Couldn’t request account deletion.",
      );
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <Panel>
      <Type variant="heading">Privacy and account deletion</Type>
      <PrivacyPolicyLink />
      {confirming ? (
        <>
          <Type tone="muted">
            This permanently deletes your Hound account, synced workspace,
            uploaded resumes, and reminder preferences across devices.
          </Type>
          <Type variant="label">Type DELETE to confirm</Type>
          <TextInput
            accessibilityLabel="Type DELETE to confirm"
            value={confirmation}
            onChangeText={setConfirmation}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={6}
            editable={!busy}
            style={[
              styles.input,
              { borderColor: theme.border, color: theme.text },
            ]}
          />
          {error && (
            <Type tone="negative" accessibilityLiveRegion="polite">
              {error}
            </Type>
          )}
          <Button
            secondary
            label="Request account deletion"
            disabled={confirmation !== "DELETE"}
            busy={busy}
            onPress={() => void submit()}
          />
          <Button
            secondary
            label="Cancel"
            disabled={busy}
            onPress={() => {
              setConfirmation("");
              setError("");
              setConfirming(false);
            }}
          />
        </>
      ) : (
        <Button
          secondary
          label="Delete account"
          onPress={() => setConfirming(true)}
        />
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    fontFamily: font.body,
    fontSize: 16,
  },
});

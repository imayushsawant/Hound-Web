# Android testing shortcuts and Play release checklist

This log tracks the temporary tools available in Expo Go and internal Android builds. Update it whenever a testing shortcut is added, changed, or removed.

## Development tools

### Throwaway sample workspace

Choose **Explore sample workspace** from sign-in, first-time setup, or **Account → Development**. It is also available when the preview has no Clerk or API configuration.

Make a sample edit, leave the workspace, and reopen it to check that the original sample data returns. Sample edits live in memory and leave the signed-in workspace and any onboarding draft intact. See [the sample workspace implementation](../apps/mobile/src/workspace.tsx).

### Replay onboarding with an existing account

Open **Account → Development → Replay onboarding**. Each replay starts with blank country and role selections. **Open workspace**, **Close preview**, and Android Back return to Account. Complete the preview and reopen it to check that your selections reset. Replay leaves the session, Clerk metadata, and saved workspace preferences intact. See [the replay implementation](../apps/mobile/src/workspace.tsx).

### Connection details

Open **Account → Development → Show connection details** to see the Clerk account ID, API host, and workspace revision. The sign-in screen also labels previews using development Clerk. See [the development panel](../apps/mobile/src/workspace-view.tsx).

## Onboarding changes that ship

- First-time setup saves preferences to the signed-in user's account through `POST /api/workspace/onboarding`.
- The accent-colored Hound wordmark, compact **Your country** field, animated suggestions, and existing role choices are part of the standard onboarding screen. The country animation follows the device's reduced-motion setting.
- Privacy and account deletion belong under **Account → Settings**. The public privacy and deletion pages are part of the release.

## Build settings and release check

- **Expo Go and a development client using Metro** get development tools through React Native's `__DEV__`.
- **EAS `development` and `preview`** explicitly set `EXPO_PUBLIC_HOUND_DEVELOPMENT_TOOLS=1` in [the mobile build profiles](../apps/mobile/eas.json). The signed `preview` APK includes the app bundle and runs without Metro.
- **Play Store** requires a release profile with `EXPO_PUBLIC_HOUND_DEVELOPMENT_TOOLS` unset or set to `0`. Both current EAS profiles are for internal testing. The app gates all listed shortcuts through [development.ts](../apps/mobile/src/development.ts).

Before submission, check the release build on Android.

- [ ] Signed out, sign-in has no sample workspace button or development label.
- [ ] On a fresh account, first-time onboarding runs and saves without a sample workspace button.
- [ ] Signed in, Account has no Development section, replay shortcut, sample workspace button, or connection details. Workspace refresh still works.
- [ ] If Clerk or API configuration is missing, the release shows the unavailable screen without a sample workspace button.
- [ ] Privacy and account deletion are available in Settings.

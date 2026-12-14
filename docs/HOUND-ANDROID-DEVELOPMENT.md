# Hound Android development changes

Keep this record current when adding, removing, or changing a testing shortcut. Each entry describes how to reach it, what it does to data, and what to check for the Play release.

## Development tools

| Change                              | How to use it                                                                                                                                                                                                    | Data and release behavior                                                                                                                                                                              |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Throwaway sample workspace          | **Explore sample workspace** from sign-in or first-time setup. Signed-in testers can also open it from **Account → Development**.                                                                                | Uses fixture data in memory. Edits disappear on exit and leave the signed-in workspace and any onboarding draft intact. The Play build hides the sample entry points.                                  |
| Manual onboarding replay            | **Account → Development → Replay onboarding** on an existing account. Each replay starts with a blank country and role selection. **Open workspace**, **Close preview**, and Android Back return to the account. | Runs the same onboarding screen with a local completion callback. Entries are discarded, and the session, Clerk metadata, and workspace data stay intact. The Play build hides the replay entry point. |
| Connection details                  | **Account → Development → Show connection details** shows the Clerk account ID, API host, and workspace revision. The sign-in screen labels previews using development Clerk.                                    | The Play build hides the development panel, connection details, and sign-in label. The normal workspace refresh stays available.                                                                       |
| Sample without a configured backend | A development build missing Clerk or API configuration still offers **Explore sample workspace**.                                                                                                                | The Play build shows a service unavailable message if its configuration is missing.                                                                                                                    |

## Onboarding changes that ship

- First-time setup saves preferences to the signed-in user's account through `POST /api/workspace/onboarding`.
- The accent-colored Hound wordmark, compact **Your country** field, animated suggestions, and existing role choices are part of the standard onboarding screen. The country animation follows the device's reduced-motion setting.
- Privacy and account deletion belong under **Account → Settings**. The public privacy and deletion pages are part of the release.

## Build settings and release check

- **Expo Go and a development client using Metro** get development tools through React Native's `__DEV__`.
- **EAS `development` and `preview`** explicitly set `EXPO_PUBLIC_HOUND_DEVELOPMENT_TOOLS=1` in [the mobile build profiles](../apps/mobile/eas.json). The signed `preview` APK includes the app bundle and runs without Metro.
- **Play Store** uses a release bundle with `EXPO_PUBLIC_HOUND_DEVELOPMENT_TOOLS` unset or set to `0`. The shared switch is in [development.ts](../apps/mobile/src/development.ts). Keep the `development` and `preview` profiles for testing. [Expo build environment variables](https://docs.expo.dev/eas/environment-variables/usage/)
- Before submission, open the Play build signed out and signed in. Check that the sample buttons, replay action, development banner, and connection details are absent. Use a fresh account to verify that first-time onboarding still runs and saves, then check that privacy and account deletion are available in Settings.

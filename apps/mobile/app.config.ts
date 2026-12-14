import type { ConfigContext, ExpoConfig } from "expo/config";

export default function configureHound({ config }: ConfigContext): ExpoConfig {
  const { name, slug } = config;
  if (!name || !slug)
    throw new Error("Hound requires the name and slug from app.json.");
  return {
    ...config,
    name,
    slug,
    extra: {
      ...config.extra,
      EXPO_PUBLIC_CLERK_GOOGLE_WEB_CLIENT_ID:
        process.env.EXPO_PUBLIC_CLERK_GOOGLE_WEB_CLIENT_ID,
      EXPO_PUBLIC_CLERK_GOOGLE_ANDROID_CLIENT_ID:
        process.env.EXPO_PUBLIC_CLERK_GOOGLE_ANDROID_CLIENT_ID,
    },
  };
}

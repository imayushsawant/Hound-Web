import { File, Paths } from "expo-file-system";
import { isAvailableAsync, shareAsync } from "expo-sharing";
import { randomUUID } from "expo-crypto";

export async function shareFile(
  name: string,
  contents: string | Uint8Array,
  mimeType: string,
) {
  if (!(await isAvailableAsync()))
    throw new Error("File sharing is unavailable on this device.");
  const safeName = name
    .replace(/[^\p{L}\p{N}._-]+/gu, "-")
    .replace(/^\.+/, "")
    .slice(-100);
  const file = new File(
    Paths.cache,
    randomUUID() + "-" + (safeName || "hound"),
  );
  file.write(contents);
  await shareAsync(file.uri, { mimeType, dialogTitle: name });
}

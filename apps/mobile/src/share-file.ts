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
  const file = temporaryFile(name);
  file.write(contents);
  await shareAsync(file.uri, { mimeType, dialogTitle: name });
}

export function temporaryFile(name: string) {
  const safeName = name
    .replace(/[^\p{L}\p{N}._-]+/gu, "-")
    .replace(/^\.+/, "")
    .slice(-100);
  return new File(Paths.cache, randomUUID() + "-" + (safeName || "hound"));
}

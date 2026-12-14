export {
  exportApplicationNotes,
  exportRoundNotes,
  toggleMarkdownTask,
} from "@hound/core/notes";

export function downloadMarkdown(filename: string, markdown: string) {
  const url = URL.createObjectURL(
    new Blob([markdown], { type: "text/markdown;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download =
    (filename
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 90) || "hound-notes") + ".md";
  link.click();
  // The browser consumes the URL asynchronously when starting the download.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

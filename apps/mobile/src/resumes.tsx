import type { Application } from "@hound/core/domain";
import { resumeContentType, resumeSizeLimit } from "@hound/core/resume-types";
import { getDocumentAsync } from "expo-document-picker";
import { File } from "expo-file-system";
import { isAvailableAsync, shareAsync } from "expo-sharing";
import { useState } from "react";
import { houndRequest, type GetToken } from "./api";
import { changeApplication } from "./application-editor";
import { AsyncAction } from "./forms";
import { temporaryFile } from "./share-file";
import { Panel, Type } from "./ui";
import type { SaveChange } from "./workspace";

type Attachment = { id: string; name: string };

export function ResumePanel({
  application,
  revision,
  getToken,
  saveChange,
}: {
  application: Application;
  revision: number;
  getToken: GetToken;
  saveChange: SaveChange;
}) {
  const [pending, setPending] = useState<Attachment>();
  const { id, resumeName, resumeId } = application;
  const mime = resumeContentType(resumeName);
  const request = (action: string, fields: object = {}) =>
    houndRequest(getToken, "/api/resumes", "POST", {
      action,
      applicationId: id,
      ...fields,
    });

  async function attach(file: Attachment) {
    await saveChange(
      (store) =>
        changeApplication(store, id, (current) => ({
          ...current,
          resumeId: file.id,
          resumeName: file.name,
        })),
      revision,
    );
    setPending(undefined);
  }

  async function choose() {
    const selection = await getDocumentAsync({ copyToCacheDirectory: true });
    if (selection.canceled) return;
    const asset = selection.assets[0];
    if (!asset) return;
    const file = new File(asset.uri);
    try {
      const size = asset.size ?? file.size;
      if (!resumeContentType(asset.name) || !size || size > resumeSizeLimit)
        throw new Error("Choose a PDF, DOC, or DOCX file up to 10 MB.");

      const reserved: { id: string; url: string; contentType: string } = await (
        await request("upload", { name: asset.name, size })
      ).json();
      if (new URL(reserved.url).protocol !== "https:")
        throw new Error("Hound returned an invalid upload link.");
      const upload = await file.upload(reserved.url, {
        httpMethod: "PUT",
        sessionType: "foreground",
        headers: { "Content-Type": reserved.contentType, "If-None-Match": "*" },
      });
      if (upload.status < 200 || upload.status >= 300)
        throw new Error("Couldn’t upload the resume. Try again.");
      const ready: Attachment = await (
        await request("finish", { id: reserved.id })
      ).json();
      setPending(ready);
      await attach(ready);
    } finally {
      if (file.exists) file.delete();
    }
  }

  async function open(preview: boolean) {
    const file = temporaryFile(resumeName);
    const mimeType = mime ?? "application/octet-stream";
    try {
      if (preview) {
        const response = await request("preview");
        if (response.headers.get("Content-Type") !== "application/pdf")
          throw new Error("Hound did not return a PDF.");
        file.write(new Uint8Array(await response.arrayBuffer()));
        if (await File.canPreview(file, { mimeType })) {
          await File.preview(file, { mimeType, title: resumeName });
          return;
        }
      } else {
        const { url }: { url: string } = await (
          await request("download")
        ).json();
        if (new URL(url).protocol !== "https:")
          throw new Error("Hound returned an invalid download link.");
        await File.downloadFileAsync(url, file);
      }
      if (!(await isAvailableAsync()))
        throw new Error("A file viewer is unavailable on this device.");
      await shareAsync(file.uri, { mimeType, dialogTitle: resumeName });
    } catch (error) {
      if (file.exists) file.delete();
      throw error;
    }
  }

  return (
    <Panel>
      <Type variant="heading">Resume</Type>
      <Type tone="muted">
        {resumeName || "Attach one PDF, DOC, or DOCX up to 10 MB."}
      </Type>
      {pending ? (
        <>
          <Type tone="muted">
            Uploaded {pending.name}. Refresh the workspace if needed, then
            attach the file.
          </Type>
          <AsyncAction
            label="Attach uploaded resume"
            run={() => attach(pending)}
          />
          <AsyncAction
            label="Discard pending attachment"
            run={async () => setPending(undefined)}
          />
        </>
      ) : (
        <AsyncAction
          label={resumeId ? "Replace resume" : "Attach resume"}
          run={choose}
        />
      )}
      {resumeId && (
        <>
          {mime === "application/pdf" && (
            <AsyncAction label="Preview PDF" run={() => open(true)} />
          )}
          <AsyncAction label="Download resume" run={() => open(false)} />
          <AsyncAction
            label="Remove resume"
            confirm="Remove this attachment from the application?"
            run={() =>
              saveChange(
                (store) =>
                  changeApplication(store, id, (current) => ({
                    ...current,
                    resumeId: null,
                    resumeName: "",
                  })),
                revision,
              )
            }
          />
        </>
      )}
    </Panel>
  );
}

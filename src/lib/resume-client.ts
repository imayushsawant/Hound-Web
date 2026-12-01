async function request(values: Record<string, unknown>, signal?: AbortSignal) {
  const response = await fetch("/api/resumes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(values),
    signal,
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || "Resume storage is unavailable.");
  }
  return response;
}

async function requestJson<T>(values: Record<string, unknown>): Promise<T> {
  return (await request(values)).json();
}

export async function uploadResume(applicationId: string, file: File) {
  const upload = await requestJson<{
    id: string;
    url: string;
    contentType: string;
  }>({
    action: "upload",
    applicationId,
    name: file.name,
    size: file.size,
  });
  const response = await fetch(upload.url, {
    method: "PUT",
    headers: { "Content-Type": upload.contentType, "If-None-Match": "*" },
    body: file,
  }).catch(() => {
    throw new Error(
      "Could not connect to resume storage. Try uploading again.",
    );
  });
  if (!response.ok)
    throw new Error("Resume storage rejected the upload. Try uploading again.");
  return requestJson<{ id: string; name: string }>({
    action: "finish",
    applicationId,
    id: upload.id,
  });
}

export async function previewResume(
  applicationId: string,
  signal: AbortSignal,
) {
  const response = await request({ action: "preview", applicationId }, signal);
  if (response.headers.get("Content-Type") !== "application/pdf")
    throw new Error("Resume storage did not return a PDF.");
  return response.blob();
}

export async function downloadResume(applicationId: string) {
  const { url } = await requestJson<{ url: string }>({
    action: "download",
    applicationId,
  });
  window.location.assign(url);
}

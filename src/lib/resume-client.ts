async function request<T>(values: Record<string, unknown>): Promise<T> {
  const response = await fetch("/api/resumes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(values),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(data.error || "Resume storage is unavailable.");
  return data as T;
}

export async function uploadResume(applicationId: string, file: File) {
  const upload = await request<{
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
  });
  if (!response.ok) throw new Error("The resume upload failed.");
  return request<{ id: string; name: string }>({
    action: "finish",
    applicationId,
    id: upload.id,
  });
}

export async function previewResume(applicationId: string) {
  const { url } = await request<{ url: string }>({
    action: "preview",
    applicationId,
  });
  return url;
}

export async function downloadResume(applicationId: string) {
  const { url } = await request<{ url: string }>({
    action: "download",
    applicationId,
  });
  window.location.assign(url);
}

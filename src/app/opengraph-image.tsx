import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Hound, a job application tracker for your job search";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const mark = await readFile(join(process.cwd(), "public/hound.svg"));

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        width: "100%",
        height: "100%",
        padding: "72px 78px",
        backgroundColor: "#f2f5fc",
        color: "#192540",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", width: 590 }}>
        <div style={{ color: "#4169d8", fontSize: 38, fontWeight: 700 }}>
          Hound
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginTop: 22,
            fontSize: 76,
            lineHeight: 1.04,
            fontWeight: 700,
            letterSpacing: -4,
          }}
        >
          <span>Job application</span>
          <span>tracker</span>
        </div>
        <div style={{ marginTop: 28, fontSize: 27, color: "#4a5d7b" }}>
          Applications, interviews, and follow-ups
        </div>
      </div>
      <div
        style={{
          display: "flex",
          width: 338,
          height: 338,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 74,
          backgroundColor: "#e4edff",
          border: "2px solid #d0def9",
        }}
      >
        <img
          src={`data:image/svg+xml;base64,${mark.toString("base64")}`}
          width={220}
          height={220}
          alt=""
        />
      </div>
    </div>,
    size,
  );
}

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Ramiz Rahman · Director, CodeDay Labs";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const photoBuffer = await readFile(join(process.cwd(), "public/ramiz-rahman.jpg"));
  const photoDataUri = `data:image/jpeg;base64,${photoBuffer.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 84px",
          background: "#0a0a0c",
          color: "#f4f4f5",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            fontSize: 22,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            color: "#38bdf8",
            fontWeight: 700,
          }}
        >
          <span
            style={{
              width: 12,
              height: 12,
              borderRadius: 9999,
              background: "#38bdf8",
            }}
          />
          ramiz.studio
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "44px" }}>
          <img
            src={photoDataUri}
            alt="Ramiz Rahman"
            width={184}
            height={184}
            style={{
              width: 184,
              height: 184,
              borderRadius: 9999,
              objectFit: "cover",
              border: "3px solid rgba(255,255,255,0.18)",
            }}
          />

          <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div
              style={{
                fontSize: 68,
                fontWeight: 700,
                letterSpacing: "-0.03em",
                lineHeight: 1.05,
                color: "#ffffff",
              }}
            >
              Ramiz Rahman
            </div>
            <div
              style={{
                fontSize: 34,
                fontWeight: 500,
                color: "#a1a1aa",
                letterSpacing: "-0.01em",
              }}
            >
              Director, CodeDay Labs
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid rgba(255,255,255,0.14)",
            paddingTop: "28px",
            fontSize: 24,
            color: "#71717a",
          }}
        >
          <span>main quests, mostly side quests</span>
          <span>https://www.ramiz.studio</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}

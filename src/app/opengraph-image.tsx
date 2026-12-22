import { ImageResponse } from "next/og";

export const alt = "Ramiz Rahman · Director, CodeDay Labs";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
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

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: 72,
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
              fontSize: 36,
              fontWeight: 500,
              color: "#a1a1aa",
              letterSpacing: "-0.01em",
            }}
          >
            Director, CodeDay Labs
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

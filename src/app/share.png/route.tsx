import { ImageResponse } from "next/og";
import { brandName } from "@/lib/site";

export const dynamic = "force-static";

// One language-neutral preview, drawn at build time without user dates.
export function GET() {
  return new ImageResponse(
    <div style={{
      width: "100%", height: "100%", display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center", background: "#fff5f5", color: "#482e39",
    }}>
      <div style={{ display: "flex", alignItems: "center", fontSize: 102, letterSpacing: -4 }}>
        <svg width="112" height="112" viewBox="0 0 40 40" style={{ marginRight: 24 }}>
          {[0, 60, 120, 180, 240, 300].map(angle => (
            <ellipse key={angle} cx="20" cy="11" rx="6" ry="10" fill="#ec537d" transform={`rotate(${angle} 20 20)`} />
          ))}
          <circle cx="20" cy="20" r="5" fill="#fff4db" />
        </svg>
        {brandName}
      </div>
      <div style={{ display: "flex", alignItems: "flex-end", marginTop: 45 }}>
        {Array.from({ length: 28 }, (_, i) => (
          <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <div style={{
              height: i === 5 || i === 19 ? 84 : i % 5 === 0 ? 44 : 26, width: 5, borderRadius: 4,
              background: i === 5 ? "#be1f2b" : i === 19 ? "#ce2473" : "#a48b97",
            }} />
            <div style={{ marginTop: 10, width: 32, height: 40, background:
              i < 10 ? "#be1f2b" : i >= 19 && i < 26 ? "#ce2473" : "#a5dfc2" }} />
          </div>
        ))}
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
}

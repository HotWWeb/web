import { ImageResponse } from "next/og";

/** The dawn of time, as it is marked on the timeline. */
export const drawIcon = (size: number) =>
  new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#171214" }}>
        <svg width={size} height={size} viewBox="0 0 100 100">
          <path d="M50 50H100M50 50C70 50 62 30 82 30H100M50 50C70 50 62 70 82 70H100" fill="none" stroke="#f07f98" strokeWidth="4" />
          <circle cx="42" cy="50" r="20" fill="#171214" stroke="#f07f98" strokeWidth="6" />
          <circle cx="42" cy="50" r="9" fill="#f07f98" />
        </svg>
      </div>
    ),
    { width: size, height: size },
  );

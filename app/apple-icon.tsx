import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #2563eb 0%, #1d4ed8 55%, #3730a3 100%)",
          position: "relative",
        }}
      >
        {/* Lembar dokumen utama */}
        <div
          style={{
            width: 96,
            height: 116,
            borderRadius: 16,
            background: "#ffffff",
            display: "flex",
            flexDirection: "column",
            padding: "14px 13px",
            position: "relative",
          }}
        >
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              background: "#2563eb",
              color: "#ffffff",
              fontSize: 18,
              fontWeight: 800,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 10,
            }}
          >
            B
          </div>
          <div
            style={{
              width: "100%",
              height: 8,
              borderRadius: 4,
              background: "#1e40af",
              marginBottom: 6,
              display: "flex",
            }}
          />
          <div
            style={{
              width: "82%",
              height: 7,
              borderRadius: 4,
              background: "#93c5fd",
              marginBottom: 6,
              display: "flex",
            }}
          />
          <div
            style={{
              width: "60%",
              height: 7,
              borderRadius: 4,
              background: "#cbd5e1",
              display: "flex",
            }}
          />
        </div>

        {/* Badge centang hijau */}
        <div
          style={{
            position: "absolute",
            right: 26,
            bottom: 24,
            width: 42,
            height: 42,
            borderRadius: 21,
            background: "#10b981",
            border: "4px solid #1e3a8a",
            color: "#ffffff",
            fontSize: 22,
            fontWeight: 900,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          ✓
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}

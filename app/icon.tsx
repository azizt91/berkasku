import { ImageResponse } from "next/og";

export const size = {
  width: 512,
  height: 512,
};
export const contentType = "image/png";

export default function Icon() {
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
          borderRadius: 116,
          position: "relative",
        }}
      >
        {/* Lembar dokumen belakang */}
        <div
          style={{
            position: "absolute",
            width: 240,
            height: 290,
            borderRadius: 34,
            background: "rgba(255, 255, 255, 0.24)",
            transform: "rotate(-7deg) translate(-16px, -10px)",
            display: "flex",
          }}
        />

        {/* Lembar dokumen utama */}
        <div
          style={{
            width: 256,
            height: 312,
            borderRadius: 36,
            background: "#ffffff",
            display: "flex",
            flexDirection: "column",
            padding: "38px 34px",
            boxShadow: "0 22px 45px rgba(15, 23, 42, 0.35)",
            position: "relative",
          }}
        >
          {/* Header dokumen: badge huruf B */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 26,
            }}
          >
            <div
              style={{
                width: 68,
                height: 68,
                borderRadius: 20,
                background: "linear-gradient(135deg, #2563eb 0%, #4338ca 100%)",
                color: "#ffffff",
                fontSize: 42,
                fontWeight: 800,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              B
            </div>
            <div
              style={{
                width: 78,
                height: 18,
                borderRadius: 9,
                background: "#dbeafe",
                display: "flex",
              }}
            />
          </div>

          {/* Garis-garis teks dokumen */}
          <div
            style={{
              width: "100%",
              height: 20,
              borderRadius: 10,
              background: "#1e40af",
              marginBottom: 16,
              display: "flex",
            }}
          />
          <div
            style={{
              width: "84%",
              height: 18,
              borderRadius: 9,
              background: "#93c5fd",
              marginBottom: 16,
              display: "flex",
            }}
          />
          <div
            style={{
              width: "65%",
              height: 18,
              borderRadius: 9,
              background: "#cbd5e1",
              display: "flex",
            }}
          />
        </div>

        {/* Badge perisai centang hijau di kanan bawah */}
        <div
          style={{
            position: "absolute",
            right: 84,
            bottom: 78,
            width: 112,
            height: 112,
            borderRadius: 56,
            background: "#10b981",
            border: "10px solid #1e3a8a",
            color: "#ffffff",
            fontSize: 58,
            fontWeight: 900,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 12px 24px rgba(0, 0, 0, 0.25)",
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

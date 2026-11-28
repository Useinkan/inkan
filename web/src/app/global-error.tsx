"use client";

/** Last resort, when the root layout itself fails: no site styles reach here, so everything is inline. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#bac6b5",
          color: "#17201b",
          fontFamily: "ui-sans-serif, system-ui, sans-serif",
          textAlign: "center",
        }}
      >
        <title>INKAN · interrupted</title>
        <div style={{ padding: 24 }}>
          <div style={{ fontSize: 56, color: "#b8321f", fontFamily: "serif" }}>印</div>
          <h1 style={{ fontSize: 28, margin: "16px 0 8px" }}>INKAN could not load just now.</h1>
          <p style={{ margin: 0, opacity: 0.75 }}>Records on chain are untouched. Try again in a moment.</p>
          <button
            type="button"
            onClick={() => retry()}
            style={{ marginTop: 24, height: 44, padding: "0 22px", border: 0, borderRadius: 999, background: "#17201b", color: "#f2eee3", fontSize: 15, cursor: "pointer" }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}

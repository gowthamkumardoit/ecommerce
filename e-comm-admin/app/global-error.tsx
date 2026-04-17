"use client";

import { useEffect } from "react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[global error]", error);
  }, [error]);

  return (
    <html>
      <body style={{ fontFamily: "sans-serif", padding: 24 }}>
        <h1>Application error</h1>
        <pre style={{ whiteSpace: "pre-wrap", wordBreak: "break-all", background: "#f5f5f5", padding: 12, borderRadius: 6 }}>
          {error.message}
          {error.digest ? `\n\ndigest: ${error.digest}` : ""}
          {error.stack ? `\n\n${error.stack}` : ""}
        </pre>
        <button onClick={reset} style={{ marginTop: 12, padding: "8px 16px" }}>Reload</button>
      </body>
    </html>
  );
}

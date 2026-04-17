"use client";

import { useEffect } from "react";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[app error]", error);
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="card max-w-xl w-full">
        <h1 className="text-xl font-bold mb-2" style={{ fontFamily: "var(--font-playfair)" }}>
          Something went wrong
        </h1>
        <pre className="text-xs bg-[var(--color-surface)] p-3 rounded overflow-x-auto whitespace-pre-wrap break-all">
          {error.message}
          {error.digest ? `\n\ndigest: ${error.digest}` : ""}
          {error.stack ? `\n\n${error.stack}` : ""}
        </pre>
        <button className="btn-primary mt-4" onClick={reset}>Try again</button>
      </div>
    </div>
  );
}

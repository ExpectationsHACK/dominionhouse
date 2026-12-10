"use client";

import { useState } from "react";

export function CopyLinkButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2000);
        } catch {
          window.prompt("Copy this link", url);
        }
      }}
      className="cursor-pointer border border-ink/15 px-3 py-2 text-[13px] font-medium text-ink transition-colors hover:border-brass hover:text-brass"
    >
      {copied ? "Copied" : "Copy link"}
    </button>
  );
}

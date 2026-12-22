// Where the site and its people live. The operator is shown on screen; the data sources are in the README.

export const SITE = "https://hankakudojo.github.io";
export const REPO = "https://github.com/hankakudojo/hankakudojo.github.io";
export const OPERATOR = { name: "taguyan", x: "https://x.com/tagg_ssbu", handle: "@tagg_ssbu" } as const;

declare const __DATA_VERSION__: string | undefined;
// The commit the site was built from (vite.config.ts), sent with a dispute
export const DATA_VERSION = typeof __DATA_VERSION__ === "string" ? __DATA_VERSION__ : "dev";

// The issue form of README「異論と修正」, with the question filled in
export function disputeUrl(title: string, question: string): string {
  const params: [string, string][] = [
    ["template", "dispute.yml"],
    ["title", title],
    ["question", question],
    ["data_version", DATA_VERSION],
  ];
  return `${REPO}/issues/new?${params.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&")}`;
}

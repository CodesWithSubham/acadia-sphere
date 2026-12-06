/** Only same-site relative paths are accepted as a post-login destination (blocks open redirects such as `//evil.test`). */
export const safeNext = (v: string | null | undefined): string =>
  v && v.startsWith("/") && !v.startsWith("//") && !v.includes("\\") ? v : "/";

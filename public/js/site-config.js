/* THE IT BRIDGE — central site configuration (V0.3.3).
 * Every social URL, contact field and brand string used by the Footer and legal pages lives here.
 * Do NOT hardcode these values in components.
 *
 * Channel rules:
 *  - A channel is shown only when enabled === true AND url is a valid https:// address.
 *  - Channels with an empty url stay hidden (YouTube, Contact Us until official details are confirmed).
 *  - To add a channel later: append an entry to `social` and add its path to `icons` (see social-icons below).
 * No secret, key or personal contact detail belongs in this file.
 */
window.ITB_SITE = {
  brand: {
    name: "THE IT BRIDGE",
    slogan: "Speak IT. Work Smart.",
    description: "Nền tảng học tiếng Nhật chuyên ngành IT.",
    community: "Học tập – Chia sẻ – Kết nối cộng đồng.",
    // Official logo (logo_culture_v3.webp). Served as a static asset. Aspect ratio is never changed by CSS.
    logo: "assets/brand/logo.webp",
    logoAlt: "THE IT BRIDGE — Speak IT. Work Smart."
  },
  social: [
    { id: "facebook", label: "Facebook", url: "https://www.facebook.com/profile.php?id=61596681526261", enabled: true },
    { id: "tiktok", label: "TikTok", url: "https://www.tiktok.com/@the.it.bridge", enabled: true },
    { id: "youtube", label: "YouTube", url: "", enabled: false }
  ],
  contact: { id: "contact", label: "Contact Us", url: "", enabled: false },
  legal: {
    // Set to true ONLY after legal review of pages #terms and #privacy. While false, a draft banner is shown.
    reviewed: false,
    lastUpdated: "2026-12-08",
    // Public ranking is not implemented. Enabling it later requires a separate opt-in (see privacy text).
    publicRankingEnabled: false
  },
  // Simple Icons (CC0-1.0) single-path marks, 24x24 viewBox. Trademarks belong to their owners.
  icons: {
    facebook: "M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z",
    tiktok: "M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z",
    youtube: "",
    contact: "M2 5.5A1.5 1.5 0 0 1 3.5 4h17A1.5 1.5 0 0 1 22 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 18.5v-13Zm1.6.6v.3l8.4 5.6 8.4-5.6v-.3H3.6Zm16.8 2.5-8.4 5.6-8.4-5.6v9.9h16.8V8.6Z"
  }
};

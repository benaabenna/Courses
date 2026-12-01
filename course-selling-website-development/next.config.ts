import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

/**
 * Clickjacking protection is opt-in.
 *
 * Hosted previews render the app inside an iframe, so blocking frames by
 * default makes the whole site invisible there. Real deployments can switch it
 * on with BLOCK_FRAMING=true (optionally pinning FRAME_ANCESTORS to an origin).
 */
const blockFraming = process.env.BLOCK_FRAMING === "true";
const frameAncestors = process.env.FRAME_ANCESTORS || "'none'";

/**
 * Content-Security-Policy tuned to exactly what this app loads:
 * self-hosted fonts, Pexels imagery and the PayPal SDK. Next.js needs inline
 * styles, and dev additionally needs eval for React refresh.
 */
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.paypal.com https://www.sandbox.paypal.com https://*.paypal.com https://*.paypalobjects.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https://images.pexels.com https://*.paypal.com https://*.paypalobjects.com",
  "connect-src 'self' https://www.paypal.com https://www.sandbox.paypal.com https://api-m.paypal.com https://api-m.sandbox.paypal.com https://*.paypal.com https://*.paypalobjects.com",
  "frame-src 'self' https://www.paypal.com https://www.sandbox.paypal.com https://*.paypal.com",
  "form-action 'self' https://www.paypal.com https://www.sandbox.paypal.com",
  "base-uri 'self'",
  "object-src 'none'",
  blockFraming ? `frame-ancestors ${frameAncestors}` : "",
  isDev ? "" : "upgrade-insecure-requests",
]
  .filter(Boolean)
  .join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  // popups must stay openable so the PayPal window can talk back to us
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), interest-cohort=(), payment=(self \"https://www.paypal.com\")",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  ...(blockFraming ? [{ key: "X-Frame-Options", value: "DENY" }] : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // never let a receipt or certificate be cached by a shared proxy
        source: "/order/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store, max-age=0" }],
      },
      {
        source: "/learn/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store, max-age=0" }],
      },
      {
        source: "/admin/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store, max-age=0" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};

export default nextConfig;

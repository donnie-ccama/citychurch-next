import type { NextConfig } from "next";

// Next.js puts inline scripts in each page. Without a nonce, 'unsafe-inline' lets them run.
// Do not add a script hash: a browser ignores 'unsafe-inline' when a hash is present.
const isDev = process.env.NODE_ENV === 'development';

const supabaseHost = 'oykedxzykofrjvkbdckz.supabase.co';

// The online book "Why Mama?" is its own Vercel project, built from the private
// christmas-story repo. /why-mama/read/* shows it on this site through a rewrite.
const whyMamaBookOrigin = 'https://why-mama-book.vercel.app';

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''} https://js.stripe.com`,
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  `img-src 'self' data: blob: https://${supabaseHost} https://drive.google.com https://lh3.googleusercontent.com https://i.vimeocdn.com https://images.unsplash.com https://*.stripe.com`,
  `connect-src 'self' https://${supabaseHost} wss://${supabaseHost} https://api.stripe.com`,
  "frame-src https://js.stripe.com https://hooks.stripe.com https://checkout.stripe.com https://m.stripe.network https://player.vimeo.com https://www.youtube.com https://open.spotify.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
  { key: 'Content-Security-Policy-Report-Only', value: csp },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  distDir: process.env.NEXT_DIST_DIR || ".next",
  turbopack: {
    root: __dirname,
  },
  // Kit pages are read from disk at request time, so ship them with the
  // server function. They are never placed in public/.
  outputFileTracingIncludes: {
    '/discipleship/*': ['./content/discipleship/**/*'],
    '/api/discipleship/booklet': ['./content/discipleship/**/*.pdf'],
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      ...['/ticket/:path*', '/check-in/:path*', '/christmas/release/:path*'].map(source => ({ source, headers: [
        { key: 'Referrer-Policy', value: 'no-referrer' },
        { key: 'Cache-Control', value: 'private, no-store, max-age=0' },
        { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' },
      ] })),
    ];
  },
  // The book uses relative paths (./art, ./assets). Next.js removes a trailing
  // slash, so the book opens at index.html, where those paths resolve under /why-mama/read/.
  async redirects() {
    return [
      { source: '/why-mama/read', destination: '/why-mama/read/index.html', permanent: false },
    ];
  },
  async rewrites() {
    return [
      { source: '/why-mama/read/:path+', destination: `${whyMamaBookOrigin}/:path+` },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'drive.google.com',
      },
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
      },
      {
        protocol: 'https',
        hostname: 'oykedxzykofrjvkbdckz.supabase.co',
      },
      {
        protocol: 'https',
        hostname: 'i.vimeocdn.com',
      },
    ],
  },
};

export default nextConfig;

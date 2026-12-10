import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig: NextConfig = {
  distDir: ".local/next",
  typedRoutes: true,
  experimental: {
    serverActions: {
      bodySizeLimit: "100mb",
    },
    proxyClientMaxBodySize: "100mb",
  },
  outputFileTracingIncludes: {
    '/api/**/*': ['./docs/plantillas/*.xlsx'],
    '/api/gimnastas/*/expediente/pdf': [
      './docs/plantillas/expediente/fuentes/*.ttf',
      './public/logo-cd-stella-maris.png',
    ],
    '/api/grupos/*/expediente/pdf': [
      './docs/plantillas/expediente/fuentes/*.ttf',
      './public/logo-cd-stella-maris.png',
    ],
  },
};

export default withSentryConfig(nextConfig, {
  org: "cd-stella-maris",
  project: "javascript-nextjs",
  silent: !process.env.CI,
  webpack: {
    treeshake: {
      removeDebugLogging: true,
    },
  },
  bundleSizeOptimizations: {
    excludeDebugStatements: true,
    excludeTracing: true,
    excludeReplayShadowDom: true,
    excludeReplayIframe: true,
    excludeReplayWorker: true,
  },
});

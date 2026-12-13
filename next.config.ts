import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

function resolveBackendUrl(): string {
  const raw = (process.env.BACKEND_URL || 'http://127.0.0.1:5000').trim().replace(/\/$/, '');
  if (/^https?:\/\//i.test(raw)) return raw;
  // Render hostport (internal service:port) uses http://; Render public host (.onrender.com) uses https://
  return raw.includes(':') ? `http://${raw}` : `https://${raw}`;
}

const BACKEND_URL = resolveBackendUrl();

export default function createNextConfig(phase: string): NextConfig {
  return {
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next',
    reactStrictMode: true,
    productionBrowserSourceMaps: false,
    experimental: {
      webpackMemoryOptimizations: true,
      optimizePackageImports: ['lucide-react', 'motion', 'recharts'],
      ...(phase === PHASE_DEVELOPMENT_SERVER ? {} : { cpus: 1 }),
    },
    eslint: {
      ignoreDuringBuilds: true,
    },
    typescript: {
      ignoreBuildErrors: false,
    },
    async rewrites() {
      const expressPrefixes = [
        'health',
        'auth',
        'bootstrap',
        'reports',
        'organizations',
        'events',
        'projects',
        'forums',
        'metrics',
        'collisions',
        'tasks',
        'nerve-centre',
        'webhooks',
        'sms',
        'workspaces',
        'gbv-vault',
        'policy-briefs',
        'audit-logs',
        'sync',
        'media',
        'admin',
      ];
      return expressPrefixes.flatMap((prefix) => [
        {
          source: `/api/${prefix}`,
          destination: `${BACKEND_URL}/api/${prefix}`,
        },
        {
          source: `/api/${prefix}/:path*`,
          destination: `${BACKEND_URL}/api/${prefix}/:path*`,
        },
      ]);
    },
    async headers() {
      return [
        {
          source: '/sw.js',
          headers: [
            {
              key: 'Cache-Control',
              value: 'no-cache, no-store, must-revalidate',
            },
          ],
        },
      ];
    },
    images: {
      remotePatterns: [
        {
          protocol: 'https',
          hostname: 'picsum.photos',
          port: '',
          pathname: '/**',
        },
      ],
    },
    ...(process.env.NEXT_OUTPUT_STANDALONE === 'true' ? { output: 'standalone' as const } : {}),
    transpilePackages: ['motion'],
    webpack: (config, { dev }) => {
      if (dev && process.env.DISABLE_HMR === 'true') {
        config.watchOptions = {
          ignored: /.*/,
        };
      }
      return config;
    },
  };
}

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  allowedDevOrigins: ['192.168.1.108'],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'i.scdn.co',
        port: '',
        pathname: '/image/**',
      },
    ],
  },
  async rewrites() {
    return [
      { source: '/world', destination: '/world/index.html' },
      { source: '/world/', destination: '/world/index.html' },
      { source: '/world/notes', destination: '/world/notes/index.html' },
      { source: '/world/notes/', destination: '/world/notes/index.html' },
      { source: '/world/sketchbook', destination: '/world/sketchbook/index.html' },
      { source: '/world/sketchbook/', destination: '/world/sketchbook/index.html' },
    ];
  },
};

export default nextConfig;

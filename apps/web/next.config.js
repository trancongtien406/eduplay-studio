/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  transpilePackages: ['@eduplay/ui', '@eduplay/game-templates', '@eduplay/game-core', '@eduplay/contracts'],
  serverExternalPackages: ['phaser'],
  async rewrites() {
    const api = process.env.API_INTERNAL_URL;
    if (!api) return [];
    return [
      { source: '/v1/:path*', destination: `${api}/v1/:path*` },
      { source: '/socket.io/:path*', destination: `${api}/socket.io/:path*` },
    ];
  },
};

module.exports = nextConfig;

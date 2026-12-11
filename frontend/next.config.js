/** @type {NonNullable<import('next').NextConfig['outputFileTracingExcludes']>} */
const imageTracingExcludes = {
  '{next-server,/**}': ['node_modules/sharp/**/*', 'node_modules/@img/sharp-*/**/*'],
};
const unoptimizedImages = process.env.NEXT_IMAGE_UNOPTIMIZED === 'true';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  compress: true,
  allowedDevOrigins: process.env.NEXT_PUBLIC_SITE_URL
    ? [new URL(process.env.NEXT_PUBLIC_SITE_URL).hostname]
    : [],
  output: process.env.BMSOLAR_STANDALONE === "1" ? "standalone" : undefined,
  poweredByHeader: false,
  experimental: {
    cpus: 2,
    optimizePackageImports: ['lucide-react'],
  },
  distDir: process.env.NEXT_BUILD_DIR || '.next',
  ...(process.env.BMSOLAR_STANDALONE === '1' && unoptimizedImages
    ? { outputFileTracingExcludes: imageTracingExcludes }
    : {}),
  images: {
    unoptimized: unoptimizedImages,
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 3600,
    remotePatterns: [
 {protocol:'https',hostname:'images.bizmallgroup.com',pathname:'/**'},
      { protocol: 'https', hostname: 'static.longi.com', pathname: '/5_412_612_*.png' },
      {
        protocol: 'http',
        hostname: 'localhost',
        port: '3001',
        pathname: '/**',
      },
      {
        protocol: 'http',
        hostname: '127.0.0.1',
        port: '3001',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'images.bmsolar.vn',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'api.bmsolar.vn',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        pathname: '/**',
      },
    ],
  },
  async redirects() {
    return [
      { source: '/giai-phap', destination: '/gia-lap-tron-goi', permanent: true },
      { source: '/solutions', destination: '/gia-lap-tron-goi', permanent: true },
    ];
  },
  async rewrites() {
    const indexNowKey = (process.env.INDEXNOW_KEY || '').trim();
    return [
      ...(indexNowKey ? [{ source: `/${indexNowKey}.txt`, destination: '/api/indexnow-key' }] : []),
      { source: '/home', destination: '/' },
      { source: '/trang-chu', destination: '/' },
      { source: '/about', destination: '/gioi-thieu' },
      { source: '/about/:slug*', destination: '/gioi-thieu/:slug*' },
      { source: '/solutions/:slug*', destination: '/giai-phap/:slug*' },
      { source: '/products', destination: '/san-pham' },
      { source: '/products/:slug*', destination: '/san-pham/:slug*' },
      { source: '/news', destination: '/tin-tuc' },
      { source: '/news/:slug*', destination: '/tin-tuc/:slug*' },
      { source: '/contact', destination: '/lien-he' },
    ];
  },
};

module.exports = nextConfig;

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Treguesi i Next.js (vetëm në dev) mos ta mbulojë kartën e përdoruesit në sidebar
  devIndicators: { position: 'bottom-right' },
  async headers() {
    return [
      {
        // Service worker duhet të lexohet gjithmonë i freskët
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
        ],
      },
    ];
  },
};

export default nextConfig;

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Meal & preset pages were merged into /food (tabs)
  async redirects() {
    return [
      { source: '/meals', destination: '/food?tab=meals', permanent: false },
      { source: '/foods', destination: '/food?tab=presets', permanent: false },
    ];
  },
};
export default nextConfig;

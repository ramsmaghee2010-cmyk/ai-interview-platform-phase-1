/** Static export: no server code, no secrets. Calls NEXT_PUBLIC_API_BASE_URL only. */
/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  agentRules: false,
};
export default nextConfig;

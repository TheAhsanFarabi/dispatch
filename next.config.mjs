/** @type {import('next').NextConfig} */
const nextConfig = {
  // Required for jsonpath-plus which uses some Node.js internals
  serverExternalPackages: [],
  // Allow fetching any external API through the proxy route
  async headers() {
    return [
      {
        source: "/api/:path*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Access-Control-Allow-Methods", value: "GET,POST,PUT,PATCH,DELETE,OPTIONS" },
          { key: "Access-Control-Allow-Headers", value: "Content-Type, Authorization" },
        ],
      },
    ];
  },
};

export default nextConfig;

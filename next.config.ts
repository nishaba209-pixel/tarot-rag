import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Nothing special is needed: the search index is a JSON file that is
  // imported by the API route, so it is bundled into the serverless function.
};

export default nextConfig;

import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // pdfjs-dist / tesseract.js are imported client-side only (ssr: false) per BUILD-SPEC Part 7.
  serverExternalPackages: ['@neondatabase/serverless'],
};

export default nextConfig;

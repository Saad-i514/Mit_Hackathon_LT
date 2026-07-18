import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // pdfjs-dist / tesseract.js are imported client-side only (ssr: false) per BUILD-SPEC Part 7.
  // pdfjs-dist must not be bundled by Next or its worker path breaks; load it from node_modules.
  serverExternalPackages: ['@neondatabase/serverless', 'pdfjs-dist'],
};

export default nextConfig;

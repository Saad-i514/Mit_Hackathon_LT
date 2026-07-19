import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // pdfjs-dist must not be bundled by Next or its worker path breaks; load it from node_modules.
  serverExternalPackages: ['@neondatabase/serverless', 'pdfjs-dist'],
  // API routes read these frozen data files at runtime — bundle them into the serverless functions.
  outputFileTracingIncludes: {
    '/api/**': [
      './db/seed/**',
      './vendor/starter-pack/realdoor-hackathon-starter-pack/synthetic_documents/**',
      './vendor/starter-pack/realdoor-hackathon-starter-pack/evaluation/**',
      './vendor/starter-pack/realdoor-hackathon-starter-pack/rules/**',
      // pdfjs loads its worker dynamically at runtime — the file tracer misses it otherwise.
      './node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs',
    ],
  },
};

export default nextConfig;

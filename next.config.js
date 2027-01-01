/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // el diccionario se lee del disco: hay que incluirlo en el despliegue
    outputFileTracingIncludes: {
      '/api/ortografia': ['./node_modules/dictionary-es/index.aff', './node_modules/dictionary-es/index.dic'],
    },
  },
};

module.exports = nextConfig;

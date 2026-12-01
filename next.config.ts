import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const config: NextConfig = {
  trailingSlash: true,
  logging: { incomingRequests: { ignore: [/\/auth\/(confirm|recovery)(?:\/|\?|$)/] } },
  images: { unoptimized: true, remotePatterns: [{ protocol: 'https', hostname: '**' }, { protocol: 'http', hostname: '**' }] },
};

export default createNextIntlPlugin()(config);

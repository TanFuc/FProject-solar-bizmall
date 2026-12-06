const TUNNEL_HOST_PATTERN = /(?:^|\.)(?:ngrok-free\.dev|ngrok-free\.app|ngrok\.io|trycloudflare\.com|loca\.lt|serveo\.net)$/i;

function isTemporaryTunnelUrl(raw: string): boolean {
  try {
    const host = new URL(raw).hostname;
    return TUNNEL_HOST_PATTERN.test(host);
  } catch {
    return false;
  }
}

/**
 * Resolves the canonical public site origin for SEO metadata, sitemaps, robots.txt,
 * and JSON-LD. Explicitly rejects ephemeral tunnel domains (ngrok, trycloudflare, etc.)
 * so development tunnels can never pollute canonical URLs or search engine indexing.
 */
export function resolvePublicSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    if (isTemporaryTunnelUrl(configured)) {
      return 'https://solar.bizmallgroup.com';
    }
    return configured.replace(/\/$/, '');
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`.replace(/\/$/, '');
  }
  if (process.env.NODE_ENV === 'development') {
    return 'http://localhost:3000';
  }
  return 'https://bmsolar.vn';
}

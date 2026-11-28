const VIDEO_HOSTS = new Set(['youtube.com', 'youtu.be', 'tiktok.com', 'instagram.com']);

export function normalizeVideoUrl(value) {
  try {
    const url = new URL(String(value || '').trim());
    const hostname = url.hostname.toLowerCase().replace(/^www\./, '');
    if (url.protocol !== 'https:' || !VIDEO_HOSTS.has(hostname)) return '';
    return url.href;
  } catch {
    return '';
  }
}

export function officialVideoEmbedUrl(value) {
  const normalized = normalizeVideoUrl(value);
  if (!normalized) return '';

  const url = new URL(normalized);
  const host = url.hostname.replace(/^www\./, '').toLowerCase();
  if (host === 'youtu.be') {
    const id = url.pathname.split('/').filter(Boolean)[0];
    return id ? `https://www.youtube.com/embed/${encodeURIComponent(id)}` : '';
  }
  if (host === 'youtube.com') {
    const id = url.pathname === '/watch' ? url.searchParams.get('v') : url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1];
    return id ? `https://www.youtube.com/embed/${encodeURIComponent(id)}` : '';
  }
  if (host === 'tiktok.com') {
    const id = url.pathname.match(/\/video\/(\d+)/)?.[1];
    return id ? `https://www.tiktok.com/player/v1/${id}` : '';
  }
  const instagramPath = url.pathname.match(/^\/(reel|p|tv)\/([^/]+)/);
  return instagramPath ? `https://www.instagram.com/${instagramPath[1]}/${encodeURIComponent(instagramPath[2])}/embed` : '';
}

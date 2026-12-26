import CryptoJS from 'crypto-js';

export interface YTTrackResult {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: string;
  durationSeconds: number;
  thumbnail: string;
  directStreamUrl?: string;
  provider: 'saavn' | 'audius' | 'youtube' | 'backend';
}

const AUDIUS_NODES = [
  'https://discoveryprovider.audius.co',
  'https://discoveryprovider2.audius.co',
];

const PIPED_INSTANCES = [
  'https://pipedapi.kavin.rocks',
  'https://api.piped.private.coffee',
];

export function extractVideoId(input: string): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  const match = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/)|youtu\.be\/|music\.youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})/
  );
  return match ? match[1] : null;
}

function formatDuration(sec: number): string {
  if (!sec || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function parseDurationText(text?: string): number {
  if (!text) return 0;
  const parts = text.split(':').map(Number);
  if (parts.some(isNaN)) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function decodeHtml(str: string): string {
  return (str || '')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#039;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function decryptSaavnUrl(encryptedUrl: string, is320?: string): string {
  const key = CryptoJS.enc.Utf8.parse('38346591');
  const decrypted = CryptoJS.DES.decrypt(
    { ciphertext: CryptoJS.enc.Base64.parse(encryptedUrl) } as any,
    key,
    { mode: CryptoJS.mode.ECB, padding: CryptoJS.pad.Pkcs7 }
  );
  let url = decrypted.toString(CryptoJS.enc.Utf8);
  if (is320 === 'true') {
    url = url.replace(/_96\.mp4$/, '_320.mp4');
  } else {
    url = url.replace(/_96\.mp4$/, '_160.mp4');
  }
  return url;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 8000): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function isCustomRemoteBackend(url?: string): boolean {
  if (!url) return false;
  const clean = url.trim().toLowerCase();
  if (!clean) return false;
  if (clean.includes('localhost') || clean.includes('127.0.0.1')) return false;
  return clean.startsWith('http://') || clean.startsWith('https://');
}

function scoreTrackRelevance(track: YTTrackResult, query: string): number {
  const q = query.toLowerCase();
  const title = track.title.toLowerCase();
  const artist = track.artist.toLowerCase();
  let score = 0;

  const words = q.split(/\s+/).filter((w) => w.length > 1 && w !== 'by');
  for (const w of words) {
    if (title.includes(w)) score += 10;
    if (artist.includes(w)) score += 12;
  }

  // Penalize karaoke/remixes/slowed/bass boost unless user explicitly asked for them
  const noisy = ['karaoke', 'instrumental', 'bass boost', 'slowed', 'reverb', 'remix', 'cover', '8d'];
  for (const tag of noisy) {
    if (!q.includes(tag) && (title.includes(tag) || artist.includes(tag))) {
      score -= 30;
    }
  }
  return score;
}

// Live YouTube Autocomplete Suggestions (e.g. "Ho" -> "hope xxxtentacion")
export async function getSearchSuggestions(query: string): Promise<string[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  try {
    const data = await fetchJsonWithTimeout(
      `https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&q=${encodeURIComponent(q)}`,
      3000
    );
    if (Array.isArray(data) && Array.isArray(data[1])) {
      return data[1].slice(0, 7).map((s: any) => String(s));
    }
  } catch {
    // ignore
  }
  return [];
}

// Direct YouTube Search (returns exact official top results like "Dido - Thank You")
export async function searchYouTubeDirect(query: string): Promise<YTTrackResult[]> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
      {
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
      }
    );
    clearTimeout(timer);
    const html = await res.text();
    const m = html.match(/var ytInitialData = (\{.*?\});<\/script>/);
    if (!m) return [];
    const data = JSON.parse(m[1]);
    const contents =
      data.contents?.twoColumnSearchResultsRenderer?.primaryContents
        ?.sectionListRenderer?.contents?.[0]?.itemSectionRenderer?.contents || [];

    return contents
      .filter((c: any) => c.videoRenderer && c.videoRenderer.videoId)
      .slice(0, 10)
      .map((c: any) => {
        const v = c.videoRenderer;
        const durText = v.lengthText?.simpleText || '0:00';
        return {
          id: v.videoId,
          title: v.title?.runs?.[0]?.text || 'YouTube Track',
          artist: v.ownerText?.runs?.[0]?.text || 'YouTube',
          album: 'YouTube Music',
          duration: durText,
          durationSeconds: parseDurationText(durText),
          thumbnail: `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`,
          provider: 'youtube' as const,
        };
      });
  } catch {
    return [];
  }
}

export async function searchSaavn(query: string): Promise<YTTrackResult[]> {
  try {
    const searchRes = await fetchJsonWithTimeout(
      `https://www.jiosaavn.com/api.php?__call=search.getResults&_format=json&_marker=0&n=12&q=${encodeURIComponent(
        query
      )}`,
      7000
    );
    const items: any[] = searchRes?.results || [];
    if (items.length === 0) return [];

    const pids = items.map((it) => it.id).filter(Boolean).join(',');
    const detailsRes = await fetchJsonWithTimeout(
      `https://www.jiosaavn.com/api.php?__call=song.getDetails&_format=json&_marker=0&pids=${encodeURIComponent(
        pids
      )}`,
      7000
    );

    const results: YTTrackResult[] = [];
    for (const it of items) {
      const detail = detailsRes?.[it.id] || it;
      const enc = detail?.encrypted_media_url;
      if (!enc) continue;
      let streamUrl = '';
      try {
        streamUrl = decryptSaavnUrl(enc, detail['320kbps']);
      } catch {
        continue;
      }
      if (!streamUrl.startsWith('http')) continue;

      const durSec = Number(detail.duration || it.duration || 0);
      const rawImg = detail.image || it.image || '';
      const thumb = rawImg.replace('150x150', '500x500').replace('50x50', '500x500');

      results.push({
        id: `sav_${it.id}`,
        title: decodeHtml(detail.song || it.song || 'Unknown Track'),
        artist: decodeHtml(
          detail.primary_artists || detail.singers || it.primary_artists || 'Artist'
        ),
        album: decodeHtml(detail.album || it.album || 'Music'),
        duration: formatDuration(durSec),
        durationSeconds: durSec,
        thumbnail: thumb,
        directStreamUrl: streamUrl,
        provider: 'saavn',
      });
    }
    return results.sort(
      (a, b) => scoreTrackRelevance(b, query) - scoreTrackRelevance(a, query)
    );
  } catch {
    return [];
  }
}

export async function searchAudius(query: string): Promise<YTTrackResult[]> {
  for (const node of AUDIUS_NODES) {
    try {
      const data = await fetchJsonWithTimeout(
        `${node}/v1/tracks/search?query=${encodeURIComponent(query)}&app_name=StormMusic`,
        7000
      );
      const list = data?.data || [];
      if (list.length > 0) {
        return list
          .slice(0, 10)
          .map((it: any) => ({
            id: `aud_${it.id}`,
            title: it.title || 'Unknown Track',
            artist: it.user?.name || it.user?.handle || 'Artist',
            album: it.genre || 'Music',
            duration: formatDuration(it.duration || 0),
            durationSeconds: it.duration || 0,
            thumbnail:
              it.artwork?.['480x480'] ||
              it.artwork?.['150x150'] ||
              'https://images.unsplash.com/photo-1614613535768-5c88f0bb37ca?w=400',
            directStreamUrl: `${node}/v1/tracks/${it.id}/stream?app_name=StormMusic`,
            provider: 'audius' as const,
          }))
          .sort(
            (a: YTTrackResult, b: YTTrackResult) =>
              scoreTrackRelevance(b, query) - scoreTrackRelevance(a, query)
          );
      }
    } catch {
      // next
    }
  }
  return [];
}

export async function getViral2026Tracks(): Promise<YTTrackResult[]> {
  const [saavnHits, audiusTrending] = await Promise.all([
    searchSaavn('Trending English Hits 2026'),
    (async () => {
      for (const node of AUDIUS_NODES) {
        try {
          const data = await fetchJsonWithTimeout(
            `${node}/v1/tracks/trending?time=week&limit=10&app_name=StormMusic`,
            7000
          );
          const list = data?.data || [];
          if (list.length > 0) {
            return list.map((it: any) => ({
              id: `aud_${it.id}`,
              title: it.title || 'Unknown Track',
              artist: it.user?.name || 'Artist',
              album: it.genre || 'Viral 2026',
              duration: formatDuration(it.duration || 0),
              durationSeconds: it.duration || 0,
              thumbnail:
                it.artwork?.['480x480'] ||
                it.artwork?.['150x150'] ||
                'https://images.unsplash.com/photo-1614613535768-5c88f0bb37ca?w=400',
              directStreamUrl: `${node}/v1/tracks/${it.id}/stream?app_name=StormMusic`,
              provider: 'audius' as const,
            }));
          }
        } catch {
          // next
        }
      }
      return [];
    })(),
  ]);

  return [...saavnHits, ...audiusTrending].slice(0, 20);
}

export async function getTrackDetailsFromOEmbed(videoId: string): Promise<YTTrackResult> {
  const oembed = await fetchJsonWithTimeout(
    `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`,
    6000
  );
  return {
    id: videoId,
    title: oembed.title || 'YouTube Track',
    artist: oembed.author_name || 'YouTube',
    album: 'YouTube Link',
    duration: '0:00',
    durationSeconds: 0,
    thumbnail:
      oembed.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    provider: 'youtube',
  };
}

export async function searchTracks(
  query: string,
  mode: 'music' | 'video' = 'music',
  customBackendUrl?: string
): Promise<YTTrackResult[]> {
  const q = query.trim();
  if (!q) return [];

  if (isCustomRemoteBackend(customBackendUrl)) {
    try {
      const data = await fetchJsonWithTimeout(
        `${customBackendUrl}/api/search?q=${encodeURIComponent(q)}&mode=${mode}`,
        6000
      );
      if (Array.isArray(data?.results) && data.results.length > 0) {
        return data.results.map((r: any) => ({ ...r, provider: 'backend' as const }));
      }
    } catch {
      // fallback
    }
  }

  // Direct YouTube / YT Music link
  const directId = extractVideoId(q);
  if (directId) {
    const ytMeta = await getTrackDetailsFromOEmbed(directId);
    return [ytMeta];
  }

  // Run YouTube Direct + Saavn + Audius in parallel and rank exact original tracks first
  const [ytRes, saavnRes, audiusRes] = await Promise.all([
    searchYouTubeDirect(q),
    searchSaavn(q),
    searchAudius(q),
  ]);

  // Prioritize YouTube top exact matches first, followed by clean Saavn & Audius
  const cleanSaavn = saavnRes.filter((t) => scoreTrackRelevance(t, q) >= 0);
  const combined = [...ytRes.slice(0, 6), ...cleanSaavn, ...audiusRes];

  if (combined.length > 0) {
    return combined;
  }

  throw new Error('No playable tracks found. Check your internet connection.');
}

export async function resolveTopMatch(
  query: string,
  customBackendUrl?: string
): Promise<YTTrackResult> {
  const results = await searchTracks(query, 'music', customBackendUrl);
  if (results.length > 0) {
    const lower = query.trim().toLowerCase();
    const exact = results.find((r) => r.title.toLowerCase() === lower);
    return exact || results[0];
  }
  throw new Error(`No match found for "${query}"`);
}

async function tryInnertubeAudio(videoId: string): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const r = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent':
          'com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip',
      },
      body: JSON.stringify({
        videoId,
        context: {
          client: {
            clientName: 'ANDROID_VR',
            clientVersion: '1.60.19',
            androidSdkVersion: 32,
            osName: 'Android',
            osVersion: '12L',
          },
        },
      }),
    });
    clearTimeout(timer);
    const d = await r.json();
    const formats: any[] = (d?.streamingData?.adaptiveFormats || []).filter((f: any) =>
      (f.mimeType || '').startsWith('audio/')
    );
    const mp4 = formats
      .filter((f) => (f.mimeType || '').includes('audio/mp4') && f.url)
      .sort((a, b) => Number(b.bitrate || 0) - Number(a.bitrate || 0));
    if (mp4[0]?.url) return mp4[0].url;
    const anyUrl = formats.find((f) => f.url);
    return anyUrl?.url || null;
  } catch {
    return null;
  }
}

export async function getAudioStreamUrl(
  trackOrId: string | YTTrackResult,
  customBackendUrl?: string
): Promise<string> {
  if (typeof trackOrId !== 'string' && trackOrId.directStreamUrl) {
    return trackOrId.directStreamUrl;
  }

  const videoId = typeof trackOrId === 'string' ? trackOrId : trackOrId.id;

  if (isCustomRemoteBackend(customBackendUrl)) {
    return `${customBackendUrl}/api/stream?id=${encodeURIComponent(videoId)}`;
  }

  if (videoId.startsWith('aud_')) {
    return `${AUDIUS_NODES[0]}/v1/tracks/${videoId.slice(4)}/stream?app_name=StormMusic`;
  }

  // 1. Try YouTube Innertube directly from mobile carrier IP
  const innertubeUrl = await tryInnertubeAudio(videoId);
  if (innertubeUrl) return innertubeUrl;

  // 2. Try Piped
  for (const base of PIPED_INSTANCES) {
    try {
      const data = await fetchJsonWithTimeout(`${base}/streams/${videoId}`, 5000);
      const audioStreams: any[] = data?.audioStreams || [];
      const m4a = audioStreams.find((s) => (s.mimeType || '').includes('mp4'));
      if (m4a?.url) return m4a.url;
      if (audioStreams[0]?.url) return audioStreams[0].url;
    } catch {
      // next
    }
  }

  // 3. Fallback: resolve title via oEmbed and find best clean match on Saavn / Audius
  const titleHint =
    typeof trackOrId !== 'string' && trackOrId.title
      ? `${trackOrId.title} ${trackOrId.artist}`
      : (await getTrackDetailsFromOEmbed(videoId)).title;

  const cleanTitle = titleHint
    .replace(/\(Official.*?\)|\[Official.*?\]|Official Video|Lyrics|HD|4K/gi, '')
    .trim();

  const saavn = await searchSaavn(cleanTitle || titleHint);
  if (saavn[0]?.directStreamUrl && scoreTrackRelevance(saavn[0], cleanTitle) >= 0) {
    return saavn[0].directStreamUrl;
  }

  const aud = await searchAudius(cleanTitle || titleHint);
  if (aud[0]?.directStreamUrl) return aud[0].directStreamUrl;

  if (saavn[0]?.directStreamUrl) return saavn[0].directStreamUrl;

  throw new Error('Could not resolve audio stream for this track.');
}

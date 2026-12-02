import { NextResponse } from 'next/server';
import { Redis } from '@upstash/redis';

// Initialize Redis client silently without throwing hard crashes inside dev mode if keys are missing
const redisUrl = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

const redis = (redisUrl && redisToken)
    ? new Redis({
        url: redisUrl,
        token: redisToken,
    })
    : null;

export const dynamic = 'force-dynamic';

const CLIENT_ID = process.env.SPOTIFY_CLIENT_ID || '';
const CLIENT_SECRET = process.env.SPOTIFY_CLIENT_SECRET || '';
const REFRESH_TOKEN = process.env.SPOTIFY_REFRESH_TOKEN || '';

const basic = Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64');
const NOW_PLAYING_ENDPOINT = 'https://api.spotify.com/v1/me/player/currently-playing';
const RECENTLY_PLAYED_ENDPOINT = 'https://api.spotify.com/v1/me/player/recently-played?limit=1';
const TOKEN_ENDPOINT = 'https://accounts.spotify.com/api/token';

interface SpotifyPayload {
    id?: string;
    album?: string;
    albumArt?: string;
    artist?: string;
    isPlaying: boolean;
    spotifyUrl?: string;
    title?: string;
    progressMs?: number;
    durationMs?: number;
    tempo?: number;
    energy?: number;
    danceability?: number;
    youtubeVideoId?: string;
    rateLimited?: boolean;
    authError?: boolean;
}

let globalCache: {
    timestamp: number;
    data: SpotifyPayload;
} | null = null;

let cooldownUntil = 0;
const CACHE_TTL_MS = 6000; // 6 seconds memory cache TTL
const COOLDOWN_DURATION_MS = 180000; // 3 minutes cooldown on 429

let cachedAccessToken = '';
let tokenExpiresAt = 0; // ms timestamp
const featuresCache: Record<string, { tempo: number; energy: number; danceability: number }> = {};

const FALLBACK_VIDEOS = [
  'jfKfPfyJRdk', // Lofi Girl Hip Hop
  '4xDzrJKXOOY', // Synthwave Radio
  'a7PIT-oEPio', // Coffee Shop Ambient
  '5qap5aO4i9A', // Tokyo Rain Lofi
  'coYw-YB7EPg'  // Lofi Studio Ghibli
];

function getDeterministicFallback(query: string): string {
  let hash = 0;
  for (let i = 0; i < query.length; i++) {
    hash = query.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % FALLBACK_VIDEOS.length;
  return FALLBACK_VIDEOS[index];
}

async function resolveYoutubeVideoId(title: string, artist: string): Promise<string> {
    const query = `${artist} ${title} official audio -live -remix -cover`;
    const cleanQuery = query.toLowerCase().trim().replace(/\s+/g, '_');
    const cacheKey = `youtube_search:${cleanQuery}`;

    // 1. Try Redis cache lookup first
    if (redis) {
        try {
            const cachedVideoId = await redis.get<string>(cacheKey);
            if (cachedVideoId) {
                console.log(`[Spotify API -> YouTube Cache] Hit for "${query}":`, cachedVideoId);
                return cachedVideoId;
            }
        } catch (cacheError) {
            console.error("[Spotify API -> YouTube Cache] Redis read error:", cacheError);
        }
    }

    // 2. Query the official YouTube API
    const apiKey = process.env.YOUTUBE_API_KEY;
    if (!apiKey) {
        const fallback = getDeterministicFallback(query);
        console.warn(`[Spotify API -> YouTube] Missing YouTube API Key. Falling back: ${fallback}`);
        return fallback;
    }

    try {
        const res = await fetch(`https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=1&q=${encodeURIComponent(query)}&type=video&videoCategoryId=10&videoEmbeddable=true&key=${apiKey}`);

        if (!res.ok) {
            const ytError = await res.text();
            console.error(`[Spotify API -> YouTube] Search failed [${res.status}]:`, ytError);
            return getDeterministicFallback(query);
        }

        const data = await res.json();
        if (data.items && data.items.length > 0) {
            const videoId = data.items[0].id.videoId;

            // Cache in Redis for 30 days
            if (redis && videoId) {
                try {
                    await redis.set(cacheKey, videoId, { ex: 30 * 24 * 60 * 60 });
                    console.log(`[Spotify API -> YouTube] Cached search result for "${query}":`, videoId);
                } catch (cacheError) {
                    console.error("[Spotify API -> YouTube Cache] Redis write error:", cacheError);
                }
            }
            return videoId;
        }

        return getDeterministicFallback(query);
    } catch (e) {
        console.error("[Spotify API -> YouTube] Crash during fetch:", e);
        return getDeterministicFallback(query);
    }
}

const getAccessToken = async () => {
    const now = Date.now();
    // Use cached access token if it's still valid (with a 1-minute buffer)
    if (cachedAccessToken && now < tokenExpiresAt - 60000) {
        return { access_token: cachedAccessToken };
    }

    console.log("Spotify: Fetching new access token from Token Endpoint...");
    const response = await fetch(TOKEN_ENDPOINT, {
        method: 'POST',
        headers: {
            Authorization: `Basic ${basic}`,
            'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
            grant_type: 'refresh_token',
            refresh_token: REFRESH_TOKEN,
        }),
        cache: 'no-store'
    });

    const data = await response.json();
    if (response.ok && data.access_token) {
        cachedAccessToken = data.access_token;
        // expires_in is normally 3600 seconds
        tokenExpiresAt = now + (data.expires_in * 1000);
        console.log("Spotify: Token refreshed successfully. Expires at:", new Date(tokenExpiresAt).toLocaleTimeString());
    } else {
        console.error("Spotify Token Fetch Error:", data);
    }
    return data;
};

async function getRedisFallbackPayload(
    now: number,
    extraFields: Partial<SpotifyPayload> = {}
): Promise<SpotifyPayload | null> {
    if (!redis) return null;
    try {
        const cachedSong = await redis.get("last_played_song");
        if (!cachedSong) return null;

        const parsed = (typeof cachedSong === 'string' ? JSON.parse(cachedSong) : cachedSong) as SpotifyPayload;
        if (!parsed.youtubeVideoId && parsed.title && parsed.artist) {
            parsed.youtubeVideoId = await resolveYoutubeVideoId(parsed.title, parsed.artist);
            redis.set("last_played_song", JSON.stringify(parsed)).catch(e => console.error("Upstash Save Background Error:", e));
        }

        const offlinePayload: SpotifyPayload = {
            ...parsed,
            isPlaying: false,
            progressMs: 0,
            ...extraFields,
        };
        globalCache = {
            timestamp: now,
            data: offlinePayload,
        };
        return offlinePayload;
    } catch (dbError) {
        console.error("Upstash Redis Cache Fetch Error:", dbError);
        return null;
    }
}

export async function GET() {
    const now = Date.now();

    // 1. Check if we are in a rate-limiting or auth cooldown window
    if (now < cooldownUntil) {
        console.warn(`[Spotify API] In Cooldown. Skipping request. Remaining: ${Math.round((cooldownUntil - now) / 1000)}s`);
        if (globalCache) {
            return NextResponse.json(globalCache.data, { status: 200 });
        }
        const redisFallback = await getRedisFallbackPayload(now);
        if (redisFallback) {
            return NextResponse.json(redisFallback, { status: 200 });
        }
        return NextResponse.json({ isPlaying: false, rateLimited: true }, { status: 200 });
    }

    // 2. Check if the memory cache is fresh (within CACHE_TTL_MS)
    if (globalCache && (now - globalCache.timestamp < CACHE_TTL_MS)) {
        return NextResponse.json(globalCache.data, { status: 200 });
    }

    try {
        console.log("Spotify Fetching Access Token...");
        const tokenData = await getAccessToken();
        const access_token = tokenData?.access_token as string | undefined;
        if (!access_token) {
            if (tokenData?.error === 'invalid_grant' || tokenData?.error === 'invalid_client') {
                cooldownUntil = now + COOLDOWN_DURATION_MS;
            }
            const redisFallback = await getRedisFallbackPayload(now, { authError: true });
            if (redisFallback) {
                return NextResponse.json(redisFallback, { status: 200 });
            }
            return NextResponse.json({ isPlaying: false, authError: true }, { status: 200 });
        }

        const response = await fetch(NOW_PLAYING_ENDPOINT, {
            headers: { Authorization: `Bearer ${access_token}` },
            cache: 'no-store', // Prevent Next.js from aggressively caching the song data
        });

        console.log("Spotify Currently Playing response status:", response.status);

        // 3. Handle Rate Limiting (429) from Spotify
        if (response.status === 429) {
            console.warn(`[Spotify API] Hit 429 Rate Limit. Initiating cooldown of ${COOLDOWN_DURATION_MS / 1000}s.`);
            cooldownUntil = now + COOLDOWN_DURATION_MS;

            if (globalCache) {
                return NextResponse.json(globalCache.data, { status: 200 });
            }
            const redisFallback = await getRedisFallbackPayload(now, { rateLimited: true });
            if (redisFallback) {
                return NextResponse.json(redisFallback, { status: 200 });
            }
            return NextResponse.json({ isPlaying: false, rateLimited: true }, { status: 200 });
        }

        let songObj: {
            is_playing: boolean;
            progress_ms?: number;
            item: {
                id?: string;
                name: string;
                duration_ms?: number;
                external_urls?: { spotify?: string };
                album: { name: string; images: Array<{ url: string }> };
                artists: Array<{ name: string }>;
            };
        } | null = null;

        if (response.status === 204 || response.status > 400) {
            // Fallback to Recently Played
            console.log("No live track playing (or error status), checking recently played...");
            const recentRes = await fetch(RECENTLY_PLAYED_ENDPOINT, {
                headers: { Authorization: `Bearer ${access_token}` },
                cache: 'no-store',
            });
            console.log("Spotify Recently Played response status:", recentRes.status);

            if (recentRes.status === 429) {
                console.warn(`[Spotify API] Hit 429 on recently played. Initiating cooldown.`);
                cooldownUntil = now + COOLDOWN_DURATION_MS;
                if (globalCache) {
                    return NextResponse.json(globalCache.data, { status: 200 });
                }
            }

            if (recentRes.status === 200) {
                const recentData = await recentRes.json();
                if (recentData.items && recentData.items.length > 0) {
                    songObj = { item: recentData.items[0].track, is_playing: false };
                    console.log("Spotify Fallback to recently played track:", songObj.item.name);
                }
            }
        } else {
            const liveData = await response.json();
            console.log("Spotify Live playing response data:", liveData.item ? liveData.item.name : "none");
            if (liveData.item) {
                songObj = liveData;
            }
        }

        if (songObj && songObj.item) {
            const isPlaying = songObj.is_playing;
            const title = songObj.item.name;
            const artist = songObj.item.artists.map((_artist) => _artist.name).join(', ');
            const album = songObj.item.album.name;
            const albumArt = songObj.item.album.images[0]?.url;
            const spotifyUrl = songObj.item.external_urls?.spotify || '';
            const progressMs = songObj.progress_ms || 0;
            const durationMs = songObj.item.duration_ms || 0;
            const id = songObj.item.id || '';

            let tempo = 120;
            let energy = 0.5;
            let danceability = 0.5;

            if (id) {
                if (featuresCache[id]) {
                    tempo = featuresCache[id].tempo;
                    energy = featuresCache[id].energy;
                    danceability = featuresCache[id].danceability;
                } else {
                    try {
                        const featuresRes = await fetch(`https://api.spotify.com/v1/audio-features/${id}`, {
                            headers: { Authorization: `Bearer ${access_token}` },
                        });
                        if (featuresRes.ok) {
                            const featuresData = await featuresRes.json();
                            tempo = featuresData.tempo || 120;
                            energy = featuresData.energy || 0.5;
                            danceability = featuresData.danceability || 0.5;
                            featuresCache[id] = { tempo, energy, danceability };
                        }
                    } catch (e) {
                        console.error("Spotify Features Fetch Error:", e);
                    }
                }
            }

            // Resolve YouTube Video ID server-side (handles cache/search/fallbacks)
            const youtubeVideoId = await resolveYoutubeVideoId(title, artist);

            const payload: SpotifyPayload = {
                id,
                album,
                albumArt,
                artist,
                isPlaying,
                spotifyUrl,
                title,
                progressMs,
                durationMs,
                tempo,
                energy,
                danceability,
                youtubeVideoId,
            };

            // Save to memory cache
            globalCache = {
                timestamp: now,
                data: payload
            };

            // Fire and forget cache save to Redis
            try {
                if (redis) {
                    redis.set("last_played_song", JSON.stringify(payload)).catch(e => console.error("Upstash Save Background Error:", e));
                }
            } catch {}

            return NextResponse.json(payload, { status: 200 });
        } else {
            // Entirely Offline - Dig into Redis Cache
            const redisFallback = await getRedisFallbackPayload(now);
            if (redisFallback) {
                return NextResponse.json(redisFallback, { status: 200 });
            }
            return NextResponse.json({ isPlaying: false }, { status: 200 });
        }
    } catch (error) {
        console.error("Spotify API Route Catch Block:", error);
        if (globalCache) {
            return NextResponse.json(globalCache.data, { status: 200 });
        }
        const redisFallback = await getRedisFallbackPayload(now);
        if (redisFallback) {
            return NextResponse.json(redisFallback, { status: 200 });
        }
        return NextResponse.json({ isPlaying: false }, { status: 200 });
    }
}

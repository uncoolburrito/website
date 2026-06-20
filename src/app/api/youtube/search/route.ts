import { NextResponse } from 'next/server';
import { Redis } from '@upstash/redis';

const redisUrl = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

const redis = (redisUrl && redisToken)
  ? new Redis({
      url: redisUrl,
      token: redisToken,
    })
  : null;

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const title = searchParams.get('title');
    const artist = searchParams.get('artist');

    if (!title || !artist) {
        return NextResponse.json({ error: 'Missing title or artist' }, { status: 400 });
    }

    const query = `${artist} ${title} official audio -live -remix -cover`;
    const cleanQuery = query.toLowerCase().trim().replace(/\s+/g, '_');
    const cacheKey = `youtube_search:${cleanQuery}`;

    // 1. Try fetching from Redis cache first
    if (redis) {
        try {
            const cachedVideoId = await redis.get<string>(cacheKey);
            if (cachedVideoId) {
                console.log(`[YouTube Search API] Cache Hit for "${query}":`, cachedVideoId);
                return NextResponse.json({ videoId: cachedVideoId }, {
                    headers: {
                        'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=172800'
                    }
                });
            }
        } catch (cacheError) {
            console.error("[YouTube Search API] Redis read error:", cacheError);
        }
    }

    const apiKey = process.env.YOUTUBE_API_KEY;

    if (!apiKey) {
        console.error("Missing process.env.YOUTUBE_API_KEY. Add it to .env.local.");
        return NextResponse.json({ error: 'Missing YouTube API Key' }, { status: 500 });
    }

    try {
        const res = await fetch(`https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=1&q=${encodeURIComponent(query)}&type=video&videoCategoryId=10&key=${apiKey}`);

        if (!res.ok) {
            const ytError = await res.text();
            console.error(`YouTube API Error [${res.status}]:`, ytError);
            return NextResponse.json({ error: 'YouTube API Rejected Request', details: ytError }, { status: res.status });
        }

        const data = await res.json();

        if (data.items && data.items.length > 0) {
            const videoId = data.items[0].id.videoId;

            // Save to Redis Cache (expire in 30 days)
            if (redis && videoId) {
                try {
                    await redis.set(cacheKey, videoId, { ex: 30 * 24 * 60 * 60 });
                    console.log(`[YouTube Search API] Cached videoId for "${query}"`);
                } catch (cacheError) {
                    console.error("[YouTube Search API] Redis write error:", cacheError);
                }
            }

            return NextResponse.json({ videoId }, {
                headers: {
                    'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=1200'
                }
            });
        }

        return NextResponse.json({ videoId: null }, { status: 404 });
    } catch (error: any) {
        console.error("YouTube search error:", error);
        return NextResponse.json({ error: 'Internal Server Error', message: error.message }, { status: 500 });
    }
}

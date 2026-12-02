import { NextResponse } from "next/server";
import { Redis } from "@upstash/redis";
import { fetchNearestAircraftWithStatus, AircraftInfo } from "../../lib/airplanes";

const redisUrl = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

const redis = (redisUrl && redisToken)
    ? new Redis({
        url: redisUrl,
        token: redisToken,
    })
    : null;

export const dynamic = "force-dynamic";

interface EnrichedRoute {
    airlineName?: string;
    originIata?: string;
    destinationIata?: string;
    iataFlightNumber?: string;
    notFound?: boolean;
}

interface EnrichedAircraft {
    manufacturer?: string;
    friendlyType?: string;
    registration?: string;
    photoUrl?: string;
    notFound?: boolean;
}

// Extend base AircraftInfo to include enriched fields
export interface EnrichedAircraftInfo extends AircraftInfo {
    airlineName?: string;
    originIata?: string;
    destinationIata?: string;
    iataFlightNumber?: string;
    manufacturer?: string;
    friendlyType?: string;
    photoUrl?: string;
}

// Server-side fallback memory cache if Redis is down/unavailable
const localCache: {
    lastAircraft: EnrichedAircraftInfo | null;
    lastPollTime: number;
} = {
    lastAircraft: null,
    lastPollTime: 0
};

// In-memory caching for adsbdb calls to prevent redundant network hits if Redis is down
const localRouteCache: Record<string, { data: EnrichedRoute; expiresAt: number }> = {};
const localAircraftCache: Record<string, EnrichedAircraft> = {};

async function getEnrichedRoute(callsign: string): Promise<EnrichedRoute | null> {
    if (!callsign || callsign === "Unknown Callsign") return null;

    const cacheKey = `plane_route:${callsign}`;
    const now = Date.now();

    // 1. Try local memory cache
    if (localRouteCache[callsign]) {
        const cached = localRouteCache[callsign];
        if (now < cached.expiresAt) {
            return cached.data;
        }
    }

    // 2. Try Redis cache
    if (redis) {
        try {
            const stored = await redis.get(cacheKey);
            if (stored) {
                const parsed = typeof stored === "string" ? JSON.parse(stored) : stored;
                // Save to local cache
                localRouteCache[callsign] = {
                    data: parsed,
                    expiresAt: now + 5 * 3600 * 1000
                };
                return parsed;
            }
        } catch (e) {
            console.error("[Last Overhead API] Redis route cache read error:", e);
        }
    }

    // 3. Request adsbdb callsign API
    try {
        const url = `https://api.adsbdb.com/v0/callsign/${callsign}`;
        console.log(`[Last Overhead API] Querying route from adsbdb: ${url}`);
        const res = await fetch(url, {
            headers: { "User-Agent": "ramiz-website-plane-tracker" },
            next: { revalidate: 18000 } // 5 hours cache hint
        });

        let data: EnrichedRoute = { notFound: true };

        if (res.ok) {
            const json = await res.json();
            if (json && json.response && json.response.flightroute) {
                const route = json.response.flightroute;
                data = {
                    airlineName: route.airline?.name || undefined,
                    originIata: route.origin?.iata_code || undefined,
                    destinationIata: route.destination?.iata_code || undefined,
                    iataFlightNumber: route.callsign_iata || undefined
                };
            }
        } else if (res.status === 404) {
            console.warn(`[Last Overhead API] Route not found (404) for ${callsign}`);
        }

        // Cache response locally and in Redis (5 hours TTL)
        const ttlSeconds = 5 * 3600;
        localRouteCache[callsign] = {
            data,
            expiresAt: now + ttlSeconds * 1000
        };

        if (redis) {
            try {
                await redis.set(cacheKey, JSON.stringify(data), { ex: ttlSeconds });
            } catch (e) {
                console.error("[Last Overhead API] Redis route cache write error:", e);
            }
        }

        return data;
    } catch (e) {
        console.error(`[Last Overhead API] Error fetching route for ${callsign}:`, e);
        return null;
    }
}

async function getEnrichedAircraft(hex: string): Promise<EnrichedAircraft | null> {
    if (!hex) return null;

    const cacheKey = `plane_aircraft:${hex}`;

    // 1. Try local memory cache
    if (localAircraftCache[hex]) {
        return localAircraftCache[hex];
    }

    // 2. Try Redis cache
    if (redis) {
        try {
            const stored = await redis.get(cacheKey);
            if (stored) {
                const parsed = typeof stored === "string" ? JSON.parse(stored) : stored;
                localAircraftCache[hex] = parsed;
                return parsed;
            }
        } catch (e) {
            console.error("[Last Overhead API] Redis aircraft cache read error:", e);
        }
    }

    // 3. Request adsbdb aircraft API
    try {
        const url = `https://api.adsbdb.com/v0/aircraft/${hex}`;
        console.log(`[Last Overhead API] Querying aircraft details from adsbdb: ${url}`);
        const res = await fetch(url, {
            headers: { "User-Agent": "ramiz-website-plane-tracker" },
            next: { revalidate: 86400 }
        });

        let data: EnrichedAircraft = { notFound: true };

        if (res.ok) {
            const json = await res.json();
            if (json && json.response && json.response.aircraft) {
                const ac = json.response.aircraft;
                data = {
                    manufacturer: ac.manufacturer || undefined,
                    friendlyType: ac.type || undefined,
                    registration: ac.registration || undefined,
                    photoUrl: ac.url_photo || undefined
                };
            }
        } else if (res.status === 404) {
            console.warn(`[Last Overhead API] Aircraft not found (404) for hex ${hex}`);
        }

        // Cache indefinitely
        localAircraftCache[hex] = data;

        if (redis) {
            try {
                await redis.set(cacheKey, JSON.stringify(data));
            } catch (e) {
                console.error("[Last Overhead API] Redis aircraft cache write error:", e);
            }
        }

        return data;
    } catch (e) {
        console.error(`[Last Overhead API] Error fetching aircraft for hex ${hex}:`, e);
        return null;
    }
}

export async function GET() {
    const now = Date.now();
    const throttleSeconds = parseInt(process.env.POLL_THROTTLE_SECONDS || "45", 10);
    const throttleMs = throttleSeconds * 1000;

    try {
        let lastPollTime = 0;
        let lastAircraft: EnrichedAircraftInfo | null = null;

        // 1. Try to load from Redis
        if (redis) {
            try {
                const storedTime = await redis.get<number>("last_overhead_poll_time");
                if (storedTime) lastPollTime = Number(storedTime);

                const storedAircraft = await redis.get("last_overhead_aircraft");
                if (storedAircraft) {
                    lastAircraft = typeof storedAircraft === "string" 
                        ? JSON.parse(storedAircraft) 
                        : storedAircraft as EnrichedAircraftInfo;
                }
            } catch (e) {
                console.error("[Last Overhead API] Redis read error, using local memory fallback:", e);
                lastPollTime = localCache.lastPollTime;
                lastAircraft = localCache.lastAircraft;
            }
        } else {
            lastPollTime = localCache.lastPollTime;
            lastAircraft = localCache.lastAircraft;
        }

        // 2. Check if the throttle period has expired
        if (now - lastPollTime >= throttleMs) {
            console.log("[Last Overhead API] Throttle expired. Fetching fresh plane data...");
            const { aircraft: freshAircraft, providerSucceeded } = await fetchNearestAircraftWithStatus();

            // Update poll timestamp on successful provider query (or back off briefly by 10s if all failed)
            lastPollTime = providerSucceeded ? now : now - Math.max(0, throttleMs - 10000);

            if (freshAircraft) {
                // Enrich on-the-fly during polling
                const enriched: EnrichedAircraftInfo = { ...freshAircraft };

                if (freshAircraft.callsign) {
                    const route = await getEnrichedRoute(freshAircraft.callsign);
                    if (route && !route.notFound) {
                        enriched.airlineName = route.airlineName;
                        enriched.originIata = route.originIata;
                        enriched.destinationIata = route.destinationIata;
                        enriched.iataFlightNumber = route.iataFlightNumber;
                    }
                }

                if (freshAircraft.hex) {
                    const ac = await getEnrichedAircraft(freshAircraft.hex);
                    if (ac && !ac.notFound) {
                        enriched.manufacturer = ac.manufacturer;
                        enriched.friendlyType = ac.friendlyType;
                        enriched.registration = ac.registration || freshAircraft.registration;
                        enriched.photoUrl = ac.photoUrl;
                    }
                }

                lastAircraft = enriched;
            }

            // Write back to store
            if (redis) {
                try {
                    await redis.set("last_overhead_poll_time", lastPollTime);
                    if (lastAircraft) {
                        await redis.set("last_overhead_aircraft", JSON.stringify(lastAircraft));
                    }
                } catch (e) {
                    console.error("[Last Overhead API] Redis write error:", e);
                }
            }

            // Also update local memory cache
            localCache.lastPollTime = lastPollTime;
            if (lastAircraft) {
                localCache.lastAircraft = lastAircraft;
            }
        }

        // 3. Fallback: If loaded from cache but not fully enriched (e.g. from legacy structure)
        if (lastAircraft && !lastAircraft.airlineName && lastAircraft.hex) {
            if (lastAircraft.callsign) {
                const route = await getEnrichedRoute(lastAircraft.callsign);
                if (route && !route.notFound) {
                    lastAircraft.airlineName = route.airlineName;
                    lastAircraft.originIata = route.originIata;
                    lastAircraft.destinationIata = route.destinationIata;
                    lastAircraft.iataFlightNumber = route.iataFlightNumber;
                }
            }
            const ac = await getEnrichedAircraft(lastAircraft.hex);
            if (ac && !ac.notFound) {
                lastAircraft.manufacturer = ac.manufacturer;
                lastAircraft.friendlyType = ac.friendlyType;
                lastAircraft.registration = ac.registration || lastAircraft.registration;
                lastAircraft.photoUrl = ac.photoUrl;
            }
        }

        // 4. Return public data to client, stripping out exact coords and hex for privacy
        const settings = {
            nowThreshold: parseInt(process.env.OVERHEAD_NOW_THRESHOLD_SECONDS || "150", 10),
            quietThreshold: parseInt(process.env.QUIET_SKIES_THRESHOLD_SECONDS || "1800", 10)
        };

        if (lastAircraft) {
            const { hex: _hex, ...publicAircraft } = lastAircraft;
            void _hex;
            return NextResponse.json({
                ...publicAircraft,
                settings
            }, { status: 200 });
        }

        return NextResponse.json({ 
            callsign: "Clear Skies", 
            idle: true,
            settings 
        }, { status: 200 });

    } catch (error) {
        console.error("[Last Overhead API] GET Route Error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

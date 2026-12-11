import { NextRequest, NextResponse } from "next/server";
import { Redis } from "@upstash/redis";
import {
    calculateDistance,
    checkAircraftFlightStatus,
    fetchNearestAircraftWithStatus,
    AircraftInfo,
} from "../../lib/airplanes";

const redisUrl = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

const redis =
    redisUrl && redisToken
        ? new Redis({
              url: redisUrl,
              token: redisToken,
          })
        : null;

export const dynamic = "force-dynamic";

interface EnrichedRoute {
    airlineName?: string;
    originIata?: string;
    originCity?: string;
    originCountry?: string;
    originLat?: number;
    originLon?: number;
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

export interface EnrichedAircraftInfo extends AircraftInfo {
    airlineName?: string;
    originIata?: string;
    originCity?: string;
    originCountry?: string;
    originDistanceKm?: number;
    destinationIata?: string;
    iataFlightNumber?: string;
    manufacturer?: string;
    friendlyType?: string;
    photoUrl?: string;
    flightStatus?: "airborne" | "landed";
    landedAt?: number;
}

export interface LoggedFlight {
    id: string;
    callsign: string;
    iataFlightNumber?: string;
    airlineName?: string;
    originIata?: string;
    originCity?: string;
    originCountry?: string;
    destinationIata?: string;
    distanceKm?: number;
    type: string;
    friendlyType?: string;
    registration: string;
    altitudeFt: number | string;
    seenAt: number;
}

export interface DailyFlightStats {
    date: string;
    countToday: number;
    farthestToday: {
        callsign: string;
        iataFlightNumber?: string;
        airlineName?: string;
        originCity: string;
        originIata?: string;
        originCountry?: string;
        distanceKm: number;
    } | null;
    flightsToday: LoggedFlight[];
}

const LOG_TTL_SECONDS = 7 * 24 * 3600;

function getLocalDateKey(timestampMs: number = Date.now()): string {
    const timeZone = process.env.ANCHOR_TIMEZONE || "Asia/Kolkata";
    return new Intl.DateTimeFormat("en-CA", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date(timestampMs));
}

// Server-side fallback memory cache if Redis is down/unavailable
const localCache: {
    lastAircraft: EnrichedAircraftInfo | null;
    lastPollTime: number;
} = {
    lastAircraft: null,
    lastPollTime: 0,
};

// In-memory daily log fallback
const localDailyFlights: Record<string, Record<string, LoggedFlight>> = {};

// In-memory caching for adsbdb calls to prevent redundant network hits if Redis is down
const localRouteCache: Record<string, { data: EnrichedRoute; expiresAt: number }> = {};
const localAircraftCache: Record<string, EnrichedAircraft> = {};

async function getEnrichedRoute(callsign: string): Promise<EnrichedRoute | null> {
    if (!callsign || callsign === "Unknown Callsign") return null;

    const cacheKey = `plane_route_v2:${callsign}`;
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
                const parsed = (typeof stored === "string" ? JSON.parse(stored) : stored) as EnrichedRoute;
                localRouteCache[callsign] = {
                    data: parsed,
                    expiresAt: now + 5 * 3600 * 1000,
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
            signal: AbortSignal.timeout(4000),
            next: { revalidate: 18000 },
        });

        let data: EnrichedRoute = { notFound: true };

        if (res.ok) {
            const json = await res.json();
            if (json && json.response && json.response.flightroute) {
                const route = json.response.flightroute;
                data = {
                    airlineName: route.airline?.name || undefined,
                    originIata: route.origin?.iata_code || undefined,
                    originCity: route.origin?.municipality || route.origin?.name || undefined,
                    originCountry: route.origin?.country_name || undefined,
                    originLat: typeof route.origin?.latitude === "number" ? route.origin.latitude : undefined,
                    originLon: typeof route.origin?.longitude === "number" ? route.origin.longitude : undefined,
                    destinationIata: route.destination?.iata_code || undefined,
                    iataFlightNumber: route.callsign_iata || undefined,
                };
            }
        } else if (res.status === 404) {
            console.warn(`[Last Overhead API] Route not found (404) for ${callsign}`);
        }

        const ttlSeconds = 5 * 3600;
        localRouteCache[callsign] = {
            data,
            expiresAt: now + ttlSeconds * 1000,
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

    if (localAircraftCache[hex]) {
        return localAircraftCache[hex];
    }

    if (redis) {
        try {
            const stored = await redis.get(cacheKey);
            if (stored) {
                const parsed = (typeof stored === "string" ? JSON.parse(stored) : stored) as EnrichedAircraft;
                localAircraftCache[hex] = parsed;
                return parsed;
            }
        } catch (e) {
            console.error("[Last Overhead API] Redis aircraft cache read error:", e);
        }
    }

    try {
        const url = `https://api.adsbdb.com/v0/aircraft/${hex}`;
        console.log(`[Last Overhead API] Querying aircraft details from adsbdb: ${url}`);
        const res = await fetch(url, {
            headers: { "User-Agent": "ramiz-website-plane-tracker" },
            signal: AbortSignal.timeout(4000),
            next: { revalidate: 86400 },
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
                    photoUrl: ac.url_photo || undefined,
                };
            }
        } else if (res.status === 404) {
            console.warn(`[Last Overhead API] Aircraft not found (404) for hex ${hex}`);
        }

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

async function enrichAircraft(base: AircraftInfo, anchorLat: number, anchorLon: number): Promise<EnrichedAircraftInfo> {
    const enriched: EnrichedAircraftInfo = { ...base };

    if (base.callsign) {
        const route = await getEnrichedRoute(base.callsign);
        if (route && !route.notFound) {
            enriched.airlineName = route.airlineName;
            enriched.originIata = route.originIata;
            enriched.originCity = route.originCity;
            enriched.originCountry = route.originCountry;
            enriched.destinationIata = route.destinationIata;
            enriched.iataFlightNumber = route.iataFlightNumber;

            if (typeof route.originLat === "number" && typeof route.originLon === "number") {
                const nm = calculateDistance(anchorLat, anchorLon, route.originLat, route.originLon);
                enriched.originDistanceKm = Math.round(nm * 1.852);
            }
        }
    }

    if (base.hex) {
        const ac = await getEnrichedAircraft(base.hex);
        if (ac && !ac.notFound) {
            enriched.manufacturer = ac.manufacturer;
            enriched.friendlyType = ac.friendlyType;
            enriched.registration = ac.registration || base.registration;
            enriched.photoUrl = ac.photoUrl;
        }
    }

    return enriched;
}

function toFlightId(ac: EnrichedAircraftInfo): string | null {
    if (ac.callsign && ac.callsign !== "Unknown Callsign") return ac.callsign;
    if (ac.registration && ac.registration !== "Unknown") return ac.registration;
    if (ac.hex) return ac.hex;
    return null;
}

function toLoggedFlight(ac: EnrichedAircraftInfo, id: string): LoggedFlight {
    return {
        id,
        callsign: ac.callsign,
        iataFlightNumber: ac.iataFlightNumber,
        airlineName: ac.airlineName,
        originIata: ac.originIata,
        originCity: ac.originCity,
        originCountry: ac.originCountry,
        destinationIata: ac.destinationIata,
        distanceKm: ac.originDistanceKm,
        type: ac.type,
        friendlyType: ac.friendlyType,
        registration: ac.registration,
        altitudeFt: ac.altitudeFt,
        seenAt: ac.seenAt,
    };
}

async function recordFlightsForDay(flights: EnrichedAircraftInfo[], dateKey: string): Promise<void> {
    if (flights.length === 0) return;

    const setKey = `planes_day_set:${dateKey}`;
    const hashKey = `planes_day_flights:${dateKey}`;
    const ids: string[] = [];
    const hashUpdates: Record<string, string> = {};

    if (!localDailyFlights[dateKey]) {
        localDailyFlights[dateKey] = {};
    }

    for (const ac of flights) {
        const id = toFlightId(ac);
        if (!id) continue;
        const entry = toLoggedFlight(ac, id);
        ids.push(id);
        hashUpdates[id] = JSON.stringify(entry);
        localDailyFlights[dateKey][id] = entry;
    }

    if (ids.length === 0 || !redis) return;

    try {
        await Promise.all([
            redis.sadd(setKey, ids[0], ...ids.slice(1)),
            redis.hset(hashKey, hashUpdates),
            redis.expire(setKey, LOG_TTL_SECONDS),
            redis.expire(hashKey, LOG_TTL_SECONDS),
        ]);
    } catch (e) {
        console.error("[Last Overhead API] Redis daily flight log write error:", e);
    }
}

async function getDailyStats(dateKey: string): Promise<DailyFlightStats> {
    const setKey = `planes_day_set:${dateKey}`;
    const hashKey = `planes_day_flights:${dateKey}`;

    let countToday = 0;
    let flights: LoggedFlight[] = [];

    if (redis) {
        try {
            const [scardRes, rawHash] = await Promise.all([
                redis.scard(setKey),
                redis.hgetall<Record<string, unknown>>(hashKey),
            ]);
            countToday = Number(scardRes || 0);

            if (rawHash) {
                flights = Object.values(rawHash)
                    .map((val) => {
                        try {
                            return (typeof val === "string" ? JSON.parse(val) : val) as LoggedFlight;
                        } catch {
                            return null;
                        }
                    })
                    .filter((item): item is LoggedFlight => Boolean(item));
            }
        } catch (e) {
            console.error("[Last Overhead API] Redis daily stats read error:", e);
        }
    }

    if (flights.length === 0 && localDailyFlights[dateKey]) {
        flights = Object.values(localDailyFlights[dateKey]);
        countToday = Math.max(countToday, flights.length);
    }

    countToday = Math.max(countToday, flights.length);
    flights.sort((a, b) => b.seenAt - a.seenAt);

    let farthest: DailyFlightStats["farthestToday"] = null;
    for (const f of flights) {
        if (f.originCity && typeof f.distanceKm === "number" && f.distanceKm > 0) {
            if (!farthest || f.distanceKm > farthest.distanceKm) {
                farthest = {
                    callsign: f.callsign,
                    iataFlightNumber: f.iataFlightNumber,
                    airlineName: f.airlineName,
                    originCity: f.originCity,
                    originIata: f.originIata,
                    originCountry: f.originCountry,
                    distanceKm: f.distanceKm,
                };
            }
        }
    }

    return {
        date: dateKey,
        countToday,
        farthestToday: farthest,
        flightsToday: flights.slice(0, 60),
    };
}

const isNumericFlightCode = (code?: string) =>
    Boolean(code && /^[a-z0-9]{2,3}\d+$/i.test(code.trim()));

function buildFlightLinks(ac: EnrichedAircraftInfo): {
    liveMapUrl: string | null;
    historyUrl: string | null;
    isCommercial: boolean;
} {
    const iata = ac.iataFlightNumber?.trim();
    const callsign = ac.callsign && ac.callsign !== "Unknown Callsign" ? ac.callsign.trim() : "";
    const reg = ac.registration && ac.registration !== "Unknown" ? ac.registration.trim() : "";
    const isCommercial = Boolean(
        ac.airlineName ||
            isNumericFlightCode(iata) ||
            isNumericFlightCode(callsign)
    );

    let liveMapUrl: string | null = null;
    let historyUrl: string | null = null;

    if (isCommercial) {
        // Direct-to-map on FR24 works with ATC callsign (e.g. IGO734K) or numeric flight code
        const mapCode = callsign || (isNumericFlightCode(iata) ? iata : "");
        if (mapCode) {
            liveMapUrl = `https://www.flightradar24.com/${encodeURIComponent(mapCode.toUpperCase())}`;
        } else if (reg) {
            liveMapUrl = `https://www.flightradar24.com/${encodeURIComponent(reg.toUpperCase())}`;
        } else if (ac.hex) {
            liveMapUrl = `https://adsb.lol/?icao=${encodeURIComponent(ac.hex)}`;
        }

        if (iata && isNumericFlightCode(iata)) {
            historyUrl = `https://www.flightradar24.com/data/flights/${iata.toLowerCase()}`;
        } else if (callsign && isNumericFlightCode(callsign)) {
            historyUrl = `https://www.flightradar24.com/data/flights/${callsign.toLowerCase()}`;
        } else if (reg) {
            historyUrl = `https://www.flightradar24.com/data/aircraft/${reg.toLowerCase().replace(/[^a-z0-9-]/g, "")}`;
        }
    } else {
        // Private / unscheduled aircraft (often hidden on FR24) -> send live tracking to ADS-B
        if (ac.hex) {
            liveMapUrl = `https://adsb.lol/?icao=${encodeURIComponent(ac.hex)}`;
        } else if (callsign) {
            liveMapUrl = `https://www.flightradar24.com/${encodeURIComponent(callsign.toUpperCase())}`;
        }
        historyUrl = null;
    }

    return { liveMapUrl, historyUrl, isCommercial };
}

export async function GET(request: NextRequest) {
    const isSlim = request.nextUrl.searchParams.get("slim") === "1";
    const now = Date.now();
    const todayKey = getLocalDateKey(now);
    const anchorLat = parseFloat(process.env.ANCHOR_LAT || "22.734338");
    const anchorLon = parseFloat(process.env.ANCHOR_LON || "88.508322");
    const throttleSeconds = parseInt(process.env.POLL_THROTTLE_SECONDS || "45", 10);
    const throttleMs = throttleSeconds * 1000;
    const nowThresholdMs = parseInt(process.env.OVERHEAD_NOW_THRESHOLD_SECONDS || "150", 10) * 1000;
    const quietThresholdMs = parseInt(process.env.QUIET_SKIES_THRESHOLD_SECONDS || "1800", 10) * 1000;

    try {
        let lastPollTime = 0;
        let lastAircraft: EnrichedAircraftInfo | null = null;
        let polled = false;

        // 1. Try to load from Redis
        if (redis) {
            try {
                const storedTime = await redis.get<number>("last_overhead_poll_time");
                if (storedTime) lastPollTime = Number(storedTime);

                const storedAircraft = await redis.get("last_overhead_aircraft");
                if (storedAircraft) {
                    lastAircraft =
                        typeof storedAircraft === "string"
                            ? JSON.parse(storedAircraft)
                            : (storedAircraft as EnrichedAircraftInfo);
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
            polled = true;
            console.log("[Last Overhead API] Throttle expired. Fetching fresh plane data...");
            const { aircraft: freshAircraft, allAirborne, groundedHexes, providerSucceeded } =
                await fetchNearestAircraftWithStatus();

            lastPollTime = providerSucceeded ? now : now - Math.max(0, throttleMs - 10000);

            if (freshAircraft) {
                const toEnrich = allAirborne.slice(0, 5);
                const enrichedList = await Promise.all(
                    toEnrich.map((ac) => enrichAircraft(ac, anchorLat, anchorLon))
                );
                for (const item of enrichedList) {
                    item.flightStatus = "airborne";
                    item.landedAt = undefined;
                }

                lastAircraft = enrichedList[0];
                await recordFlightsForDay(enrichedList, todayKey);
            } else if (
                providerSucceeded &&
                lastAircraft &&
                lastAircraft.flightStatus !== "landed" &&
                now - lastAircraft.seenAt <= quietThresholdMs
            ) {
                const lastHex = lastAircraft.hex?.trim().toLowerCase();
                if (lastHex && groundedHexes.includes(lastHex)) {
                    lastAircraft = { ...lastAircraft, flightStatus: "landed", landedAt: now };
                } else if (lastHex) {
                    const liveStatus = await checkAircraftFlightStatus(lastHex);
                    if (liveStatus === "landed") {
                        lastAircraft = { ...lastAircraft, flightStatus: "landed", landedAt: now };
                    } else if (liveStatus === "airborne") {
                        lastAircraft = { ...lastAircraft, flightStatus: "airborne", landedAt: undefined };
                    } else if (liveStatus === "gone") {
                        const wasLow =
                            typeof lastAircraft.altitudeFt === "number" && lastAircraft.altitudeFt <= 3500;
                        if (wasLow || now - lastAircraft.seenAt > nowThresholdMs) {
                            lastAircraft = { ...lastAircraft, flightStatus: "landed", landedAt: now };
                        }
                    }
                }
            }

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

            localCache.lastPollTime = lastPollTime;
            if (lastAircraft) {
                localCache.lastAircraft = lastAircraft;
            }
        }

        // 3. Backfill originCity / enrichment if cached aircraft lacks v2 route fields
        if (lastAircraft && lastAircraft.callsign && !lastAircraft.originCity) {
            const route = await getEnrichedRoute(lastAircraft.callsign);
            if (route && !route.notFound) {
                lastAircraft.airlineName = route.airlineName || lastAircraft.airlineName;
                lastAircraft.originIata = route.originIata || lastAircraft.originIata;
                lastAircraft.originCity = route.originCity;
                lastAircraft.originCountry = route.originCountry;
                lastAircraft.destinationIata = route.destinationIata || lastAircraft.destinationIata;
                lastAircraft.iataFlightNumber = route.iataFlightNumber || lastAircraft.iataFlightNumber;
                if (typeof route.originLat === "number" && typeof route.originLon === "number") {
                    const nm = calculateDistance(anchorLat, anchorLon, route.originLat, route.originLon);
                    lastAircraft.originDistanceKm = Math.round(nm * 1.852);
                }
            }
        }

        if (isSlim) {
            return NextResponse.json(
                {
                    ok: true,
                    polled,
                    date: todayKey,
                    callsign: lastAircraft?.callsign ?? null,
                    status: lastAircraft?.flightStatus ?? null,
                },
                { status: 200 }
            );
        }

        // 4. Fetch today's stats (and seed today's lastAircraft if it flew over today and log is empty)
        let stats = await getDailyStats(todayKey);
        if (
            stats.countToday === 0 &&
            lastAircraft &&
            getLocalDateKey(lastAircraft.seenAt) === todayKey
        ) {
            await recordFlightsForDay([lastAircraft], todayKey);
            stats = await getDailyStats(todayKey);
        }

        // 5. Return public data to client, stripping out exact coords and hex for privacy
        const settings = {
            nowThreshold: parseInt(process.env.OVERHEAD_NOW_THRESHOLD_SECONDS || "150", 10),
            quietThreshold: parseInt(process.env.QUIET_SKIES_THRESHOLD_SECONDS || "1800", 10),
        };

        if (lastAircraft) {
            const { liveMapUrl, historyUrl, isCommercial } = buildFlightLinks(lastAircraft);
            const { hex: _hex, ...publicAircraft } = lastAircraft;
            void _hex;
            return NextResponse.json(
                {
                    ...publicAircraft,
                    liveMapUrl,
                    historyUrl,
                    isCommercial,
                    settings,
                    stats,
                },
                { status: 200 }
            );
        }

        return NextResponse.json(
            {
                callsign: "Clear Skies",
                idle: true,
                settings,
                stats,
            },
            { status: 200 }
        );
    } catch (error) {
        console.error("[Last Overhead API] GET Route Error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

export interface AircraftInfo {
    hex?: string;
    callsign: string;
    type: string;
    registration: string;
    altitudeFt: number | string;
    groundSpeedKt: number;
    track: number;
    seenAt: number;
}

// Great-Circle distance using Haversine formula (returns distance in Nautical Miles)
export function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 3440.065; // Earth radius in nautical miles
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((lat1 * Math.PI) / 180) *
            Math.cos((lat2 * Math.PI) / 180) *
            Math.sin(dLon / 2) *
            Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

interface RawAircraft {
    hex?: string;
    flight?: string;
    t?: string;
    r?: string;
    alt_baro?: number | string;
    gs?: number;
    track?: number;
    lat?: number;
    lon?: number;
    on_ground?: boolean;
}

type ProviderFetcher = (lat: number, lon: number, radiusNm: number) => Promise<RawAircraft[] | null>;

const FETCH_TIMEOUT_MS = 5000;
const REQUEST_HEADERS = {
    "User-Agent": "ramiz-website-plane-tracker",
    Accept: "application/json",
};

async function fetchJsonProvider(url: string, label: string): Promise<RawAircraft[] | null> {
    try {
        console.log(`[Airplanes SDK] Fetching from ${url}`);
        const res = await fetch(url, {
            headers: REQUEST_HEADERS,
            signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
            next: { revalidate: 0 },
        });

        if (!res.ok) {
            console.warn(`[Airplanes SDK] Fail response status ${res.status} from ${label}`);
            return null;
        }

        const data = (await res.json()) as { ac?: RawAircraft[]; aircraft?: RawAircraft[] };
        const list = Array.isArray(data?.ac)
            ? data.ac
            : Array.isArray(data?.aircraft)
                ? data.aircraft
                : null;

        if (!list) {
            console.warn(`[Airplanes SDK] Unexpected payload shape from ${label}`);
            return null;
        }

        console.log(`[Airplanes SDK] Successfully loaded ${list.length} aircraft from ${label}`);
        return list;
    } catch (err) {
        console.error(`[Airplanes SDK] Error querying ${label}:`, err);
        return null;
    }
}

async function fetchOpenSky(lat: number, lon: number, radiusNm: number): Promise<RawAircraft[] | null> {
    try {
        const dLat = radiusNm / 60;
        const cosLat = Math.max(0.1, Math.cos((lat * Math.PI) / 180));
        const dLon = radiusNm / (60 * cosLat);
        const url = `https://opensky-network.org/api/states/all?lamin=${(lat - dLat).toFixed(4)}&lomin=${(lon - dLon).toFixed(4)}&lamax=${(lat + dLat).toFixed(4)}&lomax=${(lon + dLon).toFixed(4)}`;
        console.log(`[Airplanes SDK] Fetching from ${url}`);

        const res = await fetch(url, {
            headers: REQUEST_HEADERS,
            signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
            next: { revalidate: 0 },
        });

        if (!res.ok) {
            console.warn(`[Airplanes SDK] Fail response status ${res.status} from opensky-network.org`);
            return null;
        }

        const data = (await res.json()) as { states?: unknown[][] | null };
        if (!Array.isArray(data?.states)) {
            return [];
        }

        const mapped: RawAircraft[] = data.states.map((s) => {
            const onGround = Boolean(s[8]);
            const baroAltMeters = typeof s[7] === "number" ? s[7] : null;
            const velocityMs = typeof s[9] === "number" ? s[9] : 0;
            const headingDeg = typeof s[10] === "number" ? s[10] : 0;
            return {
                hex: typeof s[0] === "string" ? s[0] : undefined,
                flight: typeof s[1] === "string" ? s[1] : undefined,
                lon: typeof s[5] === "number" ? s[5] : undefined,
                lat: typeof s[6] === "number" ? s[6] : undefined,
                on_ground: onGround,
                alt_baro: onGround
                    ? "ground"
                    : baroAltMeters !== null
                        ? Math.round(baroAltMeters * 3.28084)
                        : undefined,
                gs: velocityMs * 1.94384,
                track: headingDeg,
            };
        });

        console.log(`[Airplanes SDK] Successfully loaded ${mapped.length} aircraft from opensky-network.org`);
        return mapped;
    } catch (err) {
        console.error("[Airplanes SDK] Error querying opensky-network.org:", err);
        return null;
    }
}

const PROVIDERS: ProviderFetcher[] = [
    (lat, lon, radius) =>
        fetchJsonProvider(
            `https://opendata.adsb.fi/api/v3/lat/${lat}/lon/${lon}/dist/${radius}`,
            "opendata.adsb.fi"
        ),
    (lat, lon, radius) =>
        fetchJsonProvider(
            `https://api.adsb.lol/v2/point/${lat}/${lon}/${radius}`,
            "api.adsb.lol"
        ),
    fetchOpenSky,
];

export interface AircraftFetchResult {
    aircraft: AircraftInfo | null;
    providerSucceeded: boolean;
}

export async function fetchNearestAircraftWithStatus(): Promise<AircraftFetchResult> {
    const anchorLat = parseFloat(process.env.ANCHOR_LAT || "22.734338");
    const anchorLon = parseFloat(process.env.ANCHOR_LON || "88.508322");
    const radius = parseFloat(process.env.SEARCH_RADIUS_NM || "8");

    let aircraftList: RawAircraft[] | null = null;

    // Try primary and fallback endpoints sequentially
    for (const fetchProvider of PROVIDERS) {
        const result = await fetchProvider(anchorLat, anchorLon, radius);
        if (result !== null) {
            aircraftList = result;
            break;
        }
    }

    if (aircraftList === null) {
        return { aircraft: null, providerSucceeded: false };
    }

    if (aircraftList.length === 0) {
        return { aircraft: null, providerSucceeded: true };
    }

    let nearestAircraft: RawAircraft | null = null;
    let minDistance = Infinity;

    for (const aircraft of aircraftList) {
        // Skip aircraft on the ground
        if (aircraft.on_ground || aircraft.alt_baro === "ground") {
            continue;
        }

        // Must have valid coordinates
        if (typeof aircraft.lat !== "number" || typeof aircraft.lon !== "number") {
            continue;
        }

        const distance = calculateDistance(anchorLat, anchorLon, aircraft.lat, aircraft.lon);
        if (distance <= radius && distance < minDistance) {
            minDistance = distance;
            nearestAircraft = aircraft;
        }
    }

    if (!nearestAircraft) {
        return { aircraft: null, providerSucceeded: true };
    }

    // Format & trim data defensively
    const hex = (nearestAircraft.hex || "").trim().toLowerCase();
    const callsign = (nearestAircraft.flight || "").trim();
    const type = (nearestAircraft.t || "Unknown").trim();
    const registration = (nearestAircraft.r || "Unknown").trim();
    const altitudeFt = nearestAircraft.alt_baro ?? "Unknown";
    const groundSpeedKt = Math.round(nearestAircraft.gs || 0);
    const track = Math.round(nearestAircraft.track || 0);

    return {
        providerSucceeded: true,
        aircraft: {
            hex: hex || undefined,
            callsign: callsign || "Unknown Callsign",
            type,
            registration,
            altitudeFt,
            groundSpeedKt,
            track,
            seenAt: Date.now(),
        },
    };
}

export async function fetchNearestAircraft(): Promise<AircraftInfo | null> {
    const { aircraft } = await fetchNearestAircraftWithStatus();
    return aircraft;
}

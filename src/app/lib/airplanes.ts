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

const ENDPOINTS = [
    "https://api.airplanes.live/v2/point",
    "https://api.adsb.fi/v2/point",
    "https://api.adsb.one/v2/point"
];

export async function fetchNearestAircraft(): Promise<AircraftInfo | null> {
    const anchorLat = parseFloat(process.env.ANCHOR_LAT || "22.734338");
    const anchorLon = parseFloat(process.env.ANCHOR_LON || "88.508322");
    const radius = parseFloat(process.env.SEARCH_RADIUS_NM || "8");

    let responseData: any = null;

    // Try primary and fallback endpoints sequentially
    for (const baseUrl of ENDPOINTS) {
        try {
            const url = `${baseUrl}/${anchorLat}/${anchorLon}/${radius}`;
            console.log(`[Airplanes SDK] Fetching from ${url}`);
            
            const res = await fetch(url, {
                headers: { "User-Agent": "ramiz-website-plane-tracker" },
                next: { revalidate: 0 } // Bypass Next.js fetch caching
            });
            
            if (res.ok) {
                responseData = await res.json();
                console.log(`[Airplanes SDK] Successfully loaded data from ${baseUrl}`);
                break;
            } else {
                console.warn(`[Airplanes SDK] Fail response status ${res.status} from ${baseUrl}`);
            }
        } catch (err) {
            console.error(`[Airplanes SDK] Error querying ${baseUrl}:`, err);
        }
    }

    if (!responseData || !responseData.ac || responseData.ac.length === 0) {
        return null;
    }

    let nearestAircraft: any = null;
    let minDistance = Infinity;

    for (const aircraft of responseData.ac) {
        // Skip aircraft on the ground if alt_baro is "ground" or missing
        if (aircraft.alt_baro === "ground") {
            continue;
        }

        // Must have valid coordinates
        if (typeof aircraft.lat !== "number" || typeof aircraft.lon !== "number") {
            continue;
        }

        const distance = calculateDistance(anchorLat, anchorLon, aircraft.lat, aircraft.lon);
        if (distance < minDistance) {
            minDistance = distance;
            nearestAircraft = aircraft;
        }
    }

    if (!nearestAircraft) {
        return null;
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
        hex: hex || undefined,
        callsign: callsign || "Unknown Callsign",
        type,
        registration,
        altitudeFt,
        groundSpeedKt,
        track,
        seenAt: Date.now()
    };
}

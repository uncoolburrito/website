"use client";

import { useEffect, useState } from "react";
import { Plane } from "lucide-react";

interface AircraftSettings {
    nowThreshold: number;
    quietThreshold: number;
}

interface EnrichedAircraftInfo {
    callsign: string;
    type: string;
    registration: string;
    altitudeFt: number | string;
    groundSpeedKt: number;
    track: number;
    seenAt: number;
    airlineName?: string;
    originIata?: string;
    destinationIata?: string;
    friendlyType?: string;
    photoUrl?: string;
    iataFlightNumber?: string;
    idle?: boolean;
    settings?: AircraftSettings;
}

interface LastOverheadProps {
    onPlaybackChange?: (isLive: boolean) => void;
}

export default function LastOverhead({ onPlaybackChange }: LastOverheadProps) {
    const [data, setData] = useState<EnrichedAircraftInfo | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [timeAgo, setTimeAgo] = useState<string>("");
    const [imageError, setImageError] = useState(false);

    // Reset image error when the photoUrl changes (e.g. on new aircraft detected)
    useEffect(() => {
        setImageError(false);
    }, [data?.photoUrl]);

    const fetchLastOverhead = async () => {
        try {
            const res = await fetch("/api/last-overhead", { cache: "no-store" });
            if (res.ok) {
                const json = await res.json();
                if (json && !json.error) {
                    setData(json);
                }
            }
        } catch (e) {
            console.error("Failed to fetch last overhead flight:", e);
        } finally {
            setIsLoading(false);
        }
    };

    // Calculate relative time ago string
    useEffect(() => {
        if (!data || data.idle || !data.seenAt) {
            setTimeAgo("");
            return;
        }

        const updateTime = () => {
            const diff = Date.now() - data.seenAt;
            const mins = Math.floor(diff / 60000);
            if (mins < 1) {
                setTimeAgo("Just now");
            } else if (mins === 1) {
                setTimeAgo("1 min ago");
            } else if (mins < 60) {
                setTimeAgo(`${mins} min ago`);
            } else {
                const hours = Math.floor(mins / 60);
                if (hours === 1) {
                    setTimeAgo("1 hr ago");
                } else if (hours < 24) {
                    setTimeAgo(`${hours} hrs ago`);
                } else {
                    const days = Math.floor(hours / 24);
                    setTimeAgo(days === 1 ? "1 day ago" : `${days} days ago`);
                }
            }
        };

        updateTime();
        const interval = setInterval(updateTime, 15000); // Check every 15s to match fast state boundaries
        return () => clearInterval(interval);
    }, [data]);

    // Poll the API route every 45 seconds to fetch fresh aircraft tracking data
    useEffect(() => {
        fetchLastOverhead();
        const interval = setInterval(fetchLastOverhead, 45000);
        return () => clearInterval(interval);
    }, []);

    const isIdle = !data || data.idle;
    const callsign = data?.callsign || "Clear Skies";
    const iata = data?.iataFlightNumber;
    const airlineName = data?.airlineName;
    const origin = data?.originIata;
    const dest = data?.destinationIata;
    const type = data?.friendlyType || data?.type || "No aircraft";
    const registration = data?.registration;
    const altitudeFt = data?.altitudeFt;
    const speedKt = data?.groundSpeedKt;
    const track = data?.track ?? 0;
    const photoUrl = data?.photoUrl;

    // Threshold state check
    const nowThreshold = data?.settings?.nowThreshold ?? 150;
    const quietThreshold = data?.settings?.quietThreshold ?? 1800;
    const diffSeconds = data?.seenAt ? (Date.now() - data.seenAt) / 1000 : Infinity;

    let state: "live" | "recent" | "quiet" = "quiet";
    if (data && !data.idle) {
        if (diffSeconds <= nowThreshold) {
            state = "live";
        } else if (diffSeconds <= quietThreshold) {
            state = "recent";
        }
    }

    useEffect(() => {
        if (onPlaybackChange) {
            onPlaybackChange(state === "live");
        }
    }, [state, onPlaybackChange]);

    // Format altitude presentation
    const formattedAltitude = typeof altitudeFt === "number"
        ? `${altitudeFt.toLocaleString()} ft`
        : altitudeFt === "ground" ? "Ground" : `${altitudeFt || "---"}`;

    // Display mappings
    let displayTitle = isIdle ? "Clear Skies" : callsign;
    if (!isIdle && airlineName) {
        displayTitle = `${airlineName} ${iata || callsign}`;
    }

    let displayDetails = "Quiet airspace";
    if (!isIdle) {
        if (origin && dest) {
            displayDetails = `${origin} → ${dest} • ${type}`;
        } else {
            displayDetails = `${type} • ${formattedAltitude}`;
        }
    }

    let displaySubtext = isLoading ? "Fetching ADSB feeds..." : "No recent flights";
    if (!isIdle) {
        if (state === "live") {
            displaySubtext = `${formattedAltitude} • ${speedKt} kt`;
        } else {
            displaySubtext = `flew over ${timeAgo}`;
        }
    }

    // Flightradar24 Link generation
    let flightradarUrl: string | null = null;
    if (!isIdle) {
        // Commercial flight numbers have a 2-3 character airline prefix followed by digits only (e.g. AI127, 6E654, IGO376).
        // ATC callsigns contain letters in the flight code (e.g. 6E2KY, IGO2KY, BAW17C) and must use registration fallback.
        const isCommercialFlightNumber = (code: string) => /^[a-z0-9]{2,3}\d+$/i.test(code);
        
        if (iata && iata !== "Unknown" && isCommercialFlightNumber(iata)) {
            flightradarUrl = `https://www.flightradar24.com/data/flights/${iata.toLowerCase().trim()}`;
        } else if (callsign && callsign !== "Unknown Callsign" && isCommercialFlightNumber(callsign)) {
            flightradarUrl = `https://www.flightradar24.com/data/flights/${callsign.toLowerCase().trim()}`;
        } else if (registration && registration !== "Unknown" && registration.trim().length > 0) {
            flightradarUrl = `https://www.flightradar24.com/data/aircraft/${registration.toLowerCase().trim().replace(/[^a-z0-9-]/g, "")}`;
        }
    }

    const cardContent = (
        <>
            {/* Visual Aircraft Icon / Photo Container */}
            <div className="relative w-12 h-12 rounded-full flex items-center justify-center shadow-[0_0_15px_rgba(0,0,0,0.2)] shrink-0 bg-zinc-900 border border-white/10 overflow-hidden">
                <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-transparent via-white/5 to-transparent pointer-events-none z-10" />
                
                {!isIdle && photoUrl && !imageError ? (
                    <img
                        src={photoUrl}
                        alt="Aircraft photo"
                        className="absolute inset-0 w-full h-full object-cover rounded-full"
                        onError={() => setImageError(true)}
                    />
                ) : (
                    <Plane
                        className={`w-5 h-5 transition-transform duration-1000 ${
                            isIdle || state === "quiet" ? "text-white/40" : "text-[#c084fc]"
                        }`}
                        style={{
                            // Lucide's default plane icon points to 45 deg, offset it so 0 deg track points straight north
                            transform: `rotate(${isIdle ? 0 : track - 45}deg)`
                        }}
                    />
                )}
            </div>

            {/* Details Section */}
            <div className="flex flex-col max-w-[150px] sm:max-w-[200px] z-10 transition-colors duration-300">
                <div className="flex items-center gap-2 mb-0.5">
                    {state === "live" ? (
                        <span className="text-[9px] sm:text-[10px] font-bold text-[#c084fc] uppercase tracking-widest flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#c084fc] animate-pulse" />
                            overhead now
                        </span>
                    ) : state === "recent" ? (
                        <span className="text-[9px] sm:text-[10px] font-bold text-[#c084fc]/70 uppercase tracking-widest flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#c084fc]/50" />
                            last overhead
                        </span>
                    ) : (
                        <span className="text-[9px] sm:text-[10px] font-bold text-foreground/40 uppercase tracking-widest">
                            {isIdle ? "Radar Status" : "quiet skies"}
                        </span>
                    )}
                </div>

                <span
                    className={`text-sm font-bold text-foreground truncate leading-tight transition-colors ${
                        !isIdle && state !== "quiet" ? "group-hover:text-[#c084fc]" : ""
                    }`}
                >
                    {displayTitle}
                </span>

                <span className={`text-xs truncate font-medium mt-0.5 ${
                    state === "quiet" ? "text-foreground/40" : "text-foreground/80"
                }`}>
                    {displayDetails}
                </span>
                
                <span className={`text-[10px] truncate font-medium mt-0.5 ${
                    state === "quiet" ? "text-foreground/30" : "text-foreground/50"
                }`}>
                    {displaySubtext}
                </span>
            </div>
        </>
    );

    const baseClasses = `group flex items-center gap-4 bg-foreground/5 p-3 pr-6 rounded-[28px] border border-foreground/10 transition-all duration-500 min-w-[240px] sm:min-w-[280px] relative overflow-hidden`;

    if (flightradarUrl) {
        return (
            <div className="flex flex-col gap-2.5 w-fit pointer-events-auto">
                <a
                    href={flightradarUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${baseClasses} ${
                        state === "quiet"
                            ? "opacity-50 grayscale hover:opacity-100 hover:grayscale-0 hover:border-[#c084fc]/50 hover:bg-[#c084fc]/10"
                            : "hover:border-[#c084fc]/50 hover:bg-[#c084fc]/10"
                    }`}
                >
                    {cardContent}
                </a>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-2.5 w-fit pointer-events-auto">
            <div
                className={`${baseClasses} ${
                    state === "quiet" ? "opacity-50" : ""
                }`}
            >
                {cardContent}
            </div>
        </div>
    );
}

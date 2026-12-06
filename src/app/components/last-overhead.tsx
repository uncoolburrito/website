"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Compass, Plane, Radio, X } from "lucide-react";

interface AircraftSettings {
    nowThreshold: number;
    quietThreshold: number;
}

interface LoggedFlight {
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

interface DailyFlightStats {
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
    flightStatus?: "airborne" | "landed";
    landedAt?: number;
    liveMapUrl?: string | null;
    historyUrl?: string | null;
    isCommercial?: boolean;
    idle?: boolean;
    settings?: AircraftSettings;
    stats?: DailyFlightStats;
}

interface LastOverheadProps {
    onPlaybackChange?: (isLive: boolean) => void;
}

const isCommercialFlightNumber = (code: string) => /^[a-z0-9]{2,3}\d+$/i.test(code);

function getFlightradarUrl(
    iata?: string,
    callsign?: string,
    registration?: string
): string | null {
    if (iata && iata !== "Unknown" && isCommercialFlightNumber(iata)) {
        return `https://www.flightradar24.com/data/flights/${iata.toLowerCase().trim()}`;
    }
    if (callsign && callsign !== "Unknown Callsign" && isCommercialFlightNumber(callsign)) {
        return `https://www.flightradar24.com/data/flights/${callsign.toLowerCase().trim()}`;
    }
    if (registration && registration !== "Unknown" && registration.trim().length > 0) {
        return `https://www.flightradar24.com/data/aircraft/${registration
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9-]/g, "")}`;
    }
    return null;
}

function formatRelativeTime(timestampMs: number): string {
    const diff = Math.max(0, Date.now() - timestampMs);
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "just now";
    if (mins === 1) return "1 min ago";
    if (mins < 60) return `${mins} min ago`;
    const hours = Math.floor(mins / 60);
    if (hours === 1) return "1 hr ago";
    if (hours < 24) return `${hours} hrs ago`;
    const days = Math.floor(hours / 24);
    return days === 1 ? "1 day ago" : `${days} days ago`;
}

function formatSeenTime(seenAt: number): string {
    return new Date(seenAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
    });
}

export default function LastOverhead({ onPlaybackChange }: LastOverheadProps) {
    const [data, setData] = useState<EnrichedAircraftInfo | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [timeAgo, setTimeAgo] = useState<string>("");
    const [landedAgo, setLandedAgo] = useState<string>("");
    const [imageError, setImageError] = useState(false);
    const [isHovering, setIsHovering] = useState(false);
    const [logOpen, setLogOpen] = useState(false);

    const wrapperRef = useRef<HTMLDivElement>(null);
    const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null);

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

    useEffect(() => {
        if (!logOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") setLogOpen(false);
        };
        const onPointerDown = (e: PointerEvent) => {
            if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
                setLogOpen(false);
            }
        };
        window.addEventListener("keydown", onKeyDown);
        document.addEventListener("pointerdown", onPointerDown);
        return () => {
            window.removeEventListener("keydown", onKeyDown);
            document.removeEventListener("pointerdown", onPointerDown);
        };
    }, [logOpen]);

    useEffect(() => {
        if (!data || data.idle || !data.seenAt) {
            setTimeAgo("");
            setLandedAgo("");
            return;
        }

        const updateTime = () => {
            setTimeAgo(formatRelativeTime(data.seenAt));
            setLandedAgo(data.landedAt ? formatRelativeTime(data.landedAt) : "");
        };

        updateTime();
        const interval = setInterval(updateTime, 15000);
        return () => clearInterval(interval);
    }, [data]);

    useEffect(() => {
        fetchLastOverhead();
        const interval = setInterval(fetchLastOverhead, 45000);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        return () => {
            if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
        };
    }, []);

    const handleMouseEnter = () => {
        if (typeof window !== "undefined" && !window.matchMedia("(hover: hover)").matches) return;
        if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
        setIsHovering(true);
    };

    const handleMouseLeave = () => {
        if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
        hoverTimeoutRef.current = setTimeout(() => {
            setIsHovering(false);
        }, 160);
    };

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
    const stats = data?.stats;

    const nowThreshold = data?.settings?.nowThreshold ?? 150;
    const quietThreshold = data?.settings?.quietThreshold ?? 1800;
    const diffSeconds = data?.seenAt ? (Date.now() - data.seenAt) / 1000 : Infinity;

    let state: "live" | "landed" | "recent" | "quiet" = "quiet";
    if (data && !data.idle) {
        if (diffSeconds > quietThreshold) {
            state = "quiet";
        } else if (data.flightStatus === "landed") {
            state = "landed";
        } else if (diffSeconds <= nowThreshold) {
            state = "live";
        } else {
            state = "recent";
        }
    }

    useEffect(() => {
        if (onPlaybackChange) {
            onPlaybackChange(state === "live");
        }
    }, [state, onPlaybackChange]);

    const formattedAltitude =
        typeof altitudeFt === "number"
            ? `${altitudeFt.toLocaleString()} ft`
            : altitudeFt === "ground"
              ? "Ground"
              : `${altitudeFt || "---"}`;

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
        } else if (state === "landed") {
            displaySubtext = `landed ${landedAgo || timeAgo}`;
        } else {
            displaySubtext = `flew over ${timeAgo}`;
        }
    }

    const isAirborne = state === "live" || (state === "recent" && data?.flightStatus === "airborne");
    const fallbackHistoryUrl = !isIdle ? getFlightradarUrl(iata, callsign, registration) : null;
    const liveMapUrl = data?.liveMapUrl || null;
    const historyUrl = data?.historyUrl !== undefined ? data.historyUrl : fallbackHistoryUrl;
    const primaryUrl = isAirborne ? liveMapUrl || historyUrl : historyUrl;

    const cardInner = (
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
                            transform: `rotate(${isIdle ? 0 : track - 45}deg)`,
                        }}
                    />
                )}
            </div>

            {/* Details Section */}
            <div className="flex flex-col min-w-0 flex-1 z-10 transition-colors duration-300">
                <div className="flex items-center gap-2 mb-0.5">
                    {state === "live" ? (
                        <span className="text-[9px] sm:text-[10px] font-bold text-[#c084fc] uppercase tracking-widest flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#c084fc] animate-pulse" />
                            overhead now
                        </span>
                    ) : state === "landed" ? (
                        <span className="text-[9px] sm:text-[10px] font-bold text-[#c084fc]/75 uppercase tracking-widest flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#c084fc]/55" />
                            landed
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
                        !isIdle ? "group-hover:text-[#c084fc]" : ""
                    }`}
                >
                    {displayTitle}
                </span>

                <span
                    className={`text-xs truncate font-medium mt-0.5 ${
                        state === "quiet" ? "text-foreground/40" : "text-foreground/80"
                    }`}
                >
                    {displayDetails}
                </span>

                <span
                    className={`text-[10px] truncate font-medium mt-0.5 ${
                        state === "quiet" ? "text-foreground/30" : "text-foreground/50"
                    }`}
                >
                    {displaySubtext}
                </span>
            </div>
        </>
    );

    const cardStateClasses =
        state === "quiet"
            ? "opacity-50 grayscale hover:opacity-100 hover:grayscale-0 hover:border-[#c084fc]/50 hover:bg-[#c084fc]/10"
            : "hover:border-[#c084fc]/50 hover:bg-[#c084fc]/10";

    return (
        <div
            ref={wrapperRef}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            className="relative flex flex-col gap-2.5 w-full pointer-events-auto"
        >
            <div
                className={`group flex items-center gap-3 bg-foreground/5 p-3 pr-4 rounded-[28px] border border-foreground/10 transition-all duration-500 w-full min-w-[220px] relative overflow-hidden ${cardStateClasses}`}
            >
                {primaryUrl ? (
                    <a
                        href={primaryUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-4 flex-1 min-w-0"
                    >
                        {cardInner}
                    </a>
                ) : (
                    <button
                        type="button"
                        onClick={() => {
                            if (stats) {
                                setLogOpen((prev) => !prev);
                                setIsHovering(false);
                            }
                        }}
                        className="flex items-center gap-4 flex-1 min-w-0 text-left cursor-pointer"
                    >
                        {cardInner}
                    </button>
                )}

                {stats && (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setLogOpen((prev) => !prev);
                            setIsHovering(false);
                        }}
                        aria-label="Open daily overhead plane log"
                        className="shrink-0 z-10 flex items-center gap-1 px-2 py-1 rounded-full bg-[#c084fc]/10 hover:bg-[#c084fc]/20 border border-[#c084fc]/25 text-[10px] font-bold text-[#c084fc] transition-all active:scale-95 cursor-pointer"
                    >
                        <Radio className="w-2.5 h-2.5" />
                        <span className="tabular-nums">{stats.countToday}</span>
                    </button>
                )}
            </div>

            {/* Hover Action Card: 1) Track live or view landed history, 2) Today's Log Summary */}
            <AnimatePresence>
                {isHovering && !logOpen && (!isIdle || stats) && (
                    <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.95, rotate: -1.5 }}
                        animate={{ opacity: 1, y: 0, scale: 1, rotate: 1 }}
                        exit={{ opacity: 0, y: 6, scale: 0.95, rotate: -1.5 }}
                        transition={{ type: "spring", stiffness: 320, damping: 24 }}
                        className="absolute left-1/2 -translate-x-1/2 top-full mt-2 z-[80] w-[min(300px,calc(100vw-3rem))] bg-background/95 backdrop-blur-xl text-foreground border border-foreground/15 rounded-2xl p-2 shadow-[0_18px_40px_rgba(0,0,0,0.38)] flex flex-col gap-1 origin-top"
                    >
                        {!isIdle && isAirborne && liveMapUrl && (
                            <a
                                href={liveMapUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-[#c084fc]/15 transition-colors text-xs font-semibold text-foreground group/fr"
                            >
                                <span className="flex items-center gap-2 truncate">
                                    <Plane className="w-3.5 h-3.5 text-[#c084fc] shrink-0" />
                                    <span className="truncate">
                                        {data?.isCommercial
                                            ? `show ${iata || callsign} live on flightradar`
                                            : `track ${callsign} live on adsb`}
                                    </span>
                                </span>
                                <ArrowUpRight className="w-3.5 h-3.5 text-[#c084fc] shrink-0 transition-transform group-hover/fr:translate-x-0.5 group-hover/fr:-translate-y-0.5" />
                            </a>
                        )}

                        {!isIdle && !isAirborne && historyUrl && (
                            <a
                                href={historyUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-[#c084fc]/15 transition-colors text-xs font-semibold text-foreground group/fr"
                            >
                                <span className="flex items-center gap-2 truncate">
                                    <Plane className="w-3.5 h-3.5 text-[#c084fc] shrink-0" />
                                    <span className="truncate">
                                        {state === "landed"
                                            ? "flight landed · view history on fr24"
                                            : `view ${iata || callsign} history on fr24`}
                                    </span>
                                </span>
                                <ArrowUpRight className="w-3.5 h-3.5 text-[#c084fc] shrink-0 transition-transform group-hover/fr:translate-x-0.5 group-hover/fr:-translate-y-0.5" />
                            </a>
                        )}

                        {!isIdle && !isAirborne && !historyUrl && (
                            <button
                                type="button"
                                onClick={() => {
                                    setLogOpen(true);
                                    setIsHovering(false);
                                }}
                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-[#c084fc]/15 transition-colors text-xs font-semibold text-foreground/85 text-left cursor-pointer"
                            >
                                <span className="flex items-center gap-2 truncate">
                                    <Plane className="w-3.5 h-3.5 text-[#c084fc] shrink-0" />
                                    <span className="truncate">
                                        landed · private flight (saved in log)
                                    </span>
                                </span>
                            </button>
                        )}

                        {stats && (
                            <button
                                type="button"
                                onClick={() => {
                                    setLogOpen(true);
                                    setIsHovering(false);
                                }}
                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-foreground/10 transition-colors text-left cursor-pointer"
                            >
                                <div className="flex flex-col min-w-0">
                                    <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                                        <Compass className="w-3.5 h-3.5 text-[#c084fc] shrink-0" />
                                        planes over my house today:{" "}
                                        <span className="text-[#c084fc] tabular-nums">
                                            {stats.countToday}
                                        </span>
                                    </span>
                                    {stats.farthestToday && (
                                        <span className="text-[11px] text-foreground/65 truncate pl-5 mt-0.5">
                                            farthest one came from:{" "}
                                            <span className="font-semibold text-foreground/90">
                                                {stats.farthestToday.originCity}
                                            </span>
                                            {stats.farthestToday.distanceKm
                                                ? ` (${stats.farthestToday.distanceKm.toLocaleString()} km)`
                                                : ""}
                                        </span>
                                    )}
                                </div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-[#c084fc] shrink-0">
                                    log →
                                </span>
                            </button>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Saved Daily Overhead Log Popover */}
            <AnimatePresence>
                {logOpen && stats && (
                    <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.94, rotate: 3 }}
                        animate={{ opacity: 1, y: 0, scale: 1, rotate: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.94, rotate: 3 }}
                        transition={{ type: "spring", stiffness: 300, damping: 22 }}
                        className="absolute left-1/2 -translate-x-1/2 top-full mt-3 z-[85] w-[min(340px,calc(100vw-2.5rem))] bg-background/95 backdrop-blur-xl text-foreground border border-foreground/15 rounded-2xl p-4 shadow-[0_22px_50px_rgba(0,0,0,0.45)] origin-top"
                    >
                        <button
                            type="button"
                            onClick={() => setLogOpen(false)}
                            aria-label="Close flight log"
                            className="absolute top-3 right-3 w-6 h-6 rounded-full bg-foreground/5 hover:bg-foreground/15 border border-foreground/10 flex items-center justify-center text-foreground/60 hover:text-foreground transition-colors cursor-pointer"
                        >
                            <X className="w-3 h-3" />
                        </button>

                        <div className="flex items-center gap-2 pr-7">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#c084fc]" />
                            <span className="text-[10px] font-bold text-[#c084fc] uppercase tracking-widest">
                                ramiz&apos;s airspace · {stats.date}
                            </span>
                        </div>

                        <div className="mt-2.5 grid grid-cols-2 gap-2">
                            <div className="bg-foreground/5 border border-foreground/10 rounded-xl px-3 py-2">
                                <div className="text-[10px] text-foreground/55 font-medium">
                                    planes today
                                </div>
                                <div className="text-lg font-bold text-foreground tabular-nums leading-tight mt-0.5">
                                    {stats.countToday}
                                </div>
                            </div>

                            <div className="bg-foreground/5 border border-foreground/10 rounded-xl px-3 py-2 min-w-0">
                                <div className="text-[10px] text-foreground/55 font-medium">
                                    farthest origin
                                </div>
                                <div className="text-sm font-bold text-foreground truncate leading-tight mt-1">
                                    {stats.farthestToday ? stats.farthestToday.originCity : "—"}
                                </div>
                                {stats.farthestToday && (
                                    <div className="text-[10px] text-foreground/50 truncate">
                                        {stats.farthestToday.distanceKm.toLocaleString()} km ·{" "}
                                        {stats.farthestToday.iataFlightNumber ||
                                            stats.farthestToday.callsign}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="mt-3 max-h-[210px] overflow-y-auto pr-1 flex flex-col gap-1.5">
                            {stats.flightsToday.length === 0 ? (
                                <div className="text-xs text-foreground/50 py-4 text-center">
                                    No flights logged yet today.
                                </div>
                            ) : (
                                stats.flightsToday.map((flight) => {
                                    const url = getFlightradarUrl(
                                        flight.iataFlightNumber,
                                        flight.callsign,
                                        flight.registration
                                    );
                                    const altText =
                                        typeof flight.altitudeFt === "number"
                                            ? `${flight.altitudeFt.toLocaleString()} ft`
                                            : `${flight.altitudeFt}`;

                                    return (
                                        <div
                                            key={flight.id}
                                            className="flex items-center justify-between gap-2 bg-foreground/[0.03] hover:bg-foreground/[0.07] border border-foreground/10 rounded-xl px-2.5 py-2 transition-colors"
                                        >
                                            <div className="flex flex-col min-w-0">
                                                <div className="flex items-center gap-1.5">
                                                    <span className="text-xs font-bold text-foreground truncate">
                                                        {flight.airlineName
                                                            ? `${flight.airlineName} ${flight.iataFlightNumber || flight.callsign}`
                                                            : flight.callsign}
                                                    </span>
                                                    <span className="text-[10px] font-mono text-foreground/45 shrink-0">
                                                        {formatSeenTime(flight.seenAt)}
                                                    </span>
                                                </div>
                                                <div className="text-[10px] text-foreground/65 truncate mt-0.5">
                                                    {flight.originCity
                                                        ? `from ${flight.originCity}${
                                                              flight.originIata
                                                                  ? ` (${flight.originIata})`
                                                                  : ""
                                                          }`
                                                        : flight.friendlyType || flight.type}
                                                    {flight.distanceKm
                                                        ? ` · ${flight.distanceKm.toLocaleString()} km`
                                                        : ""}
                                                    {` · ${altText}`}
                                                </div>
                                            </div>

                                            {url && (
                                                <a
                                                    href={url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    aria-label={`Track ${flight.callsign} on Flightradar24`}
                                                    className="w-6 h-6 rounded-full bg-foreground/5 hover:bg-[#c084fc]/20 border border-foreground/10 flex items-center justify-center text-foreground/60 hover:text-[#c084fc] shrink-0 transition-colors"
                                                >
                                                    <ArrowUpRight className="w-3 h-3" />
                                                </a>
                                            )}
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

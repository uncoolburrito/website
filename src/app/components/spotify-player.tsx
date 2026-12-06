"use client";

import { useEffect, useState, useRef, useSyncExternalStore } from "react";
import { Disc3, GripVertical } from "lucide-react";

const subscribeTouch = (cb: () => void) => {
    if (typeof window === "undefined") return () => {};
    const mq = window.matchMedia("(pointer: coarse)");
    mq.addEventListener("change", cb);
    return () => mq.removeEventListener("change", cb);
};
const getIsTouch = () => (typeof window !== "undefined" ? window.matchMedia("(pointer: coarse)").matches : false);

interface SpotifyData {
    isPlaying: boolean;
    title?: string;
    artist?: string;
    album?: string;
    albumArt?: string;
    spotifyUrl?: string;
    progressMs?: number;
    durationMs?: number;
    tempo?: number;
    energy?: number;
    danceability?: number;
}

interface SpotifyPlayerProps {
    onPlaybackChange?: (isPlaying: boolean) => void;
}

export default function SpotifyPlayer({ onPlaybackChange }: SpotifyPlayerProps = {}) {
    const isTouch = useSyncExternalStore(subscribeTouch, getIsTouch, () => false);
    const [data, setData] = useState<SpotifyData | null>(null);
    const rotationRef = useRef(0);
    const requestRef = useRef<number>(0);
    const lastUpdateRef = useRef<number>(Date.now());
    const progressRef = useRef<number>(0);
    const isAmbientPlayingRef = useRef(false);

    // Drag and drop states
    const cardRef = useRef<HTMLDivElement>(null);
    const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
    const [isDragging, setIsDragging] = useState(false);
    const [isPlayedOnVinyl, setIsPlayedOnVinyl] = useState(() => {
        if (typeof window !== 'undefined') {
            return sessionStorage.getItem('spotify-played-on-vinyl') === 'true';
        }
        return false;
    });
    const [targetPlatterPos, setTargetPlatterPos] = useState<{ dx: number; dy: number } | null>(null);
    const [isVinylWaiting, setIsVinylWaiting] = useState(false);

    const dragStartRef = useRef({ x: 0, y: 0 });
    const dragOffsetRef = useRef({ x: 0, y: 0 });
    const isDraggingRef = useRef(false);
    const hasDraggedRef = useRef(false);
    const isPlayedOnVinylRef = useRef(false);
    const targetPlatterPosRef = useRef<{ dx: number; dy: number } | null>(null);

    useEffect(() => {
        isPlayedOnVinylRef.current = isPlayedOnVinyl;
        if (typeof window !== 'undefined') {
            sessionStorage.setItem('spotify-played-on-vinyl', isPlayedOnVinyl ? 'true' : 'false');
        }
    }, [isPlayedOnVinyl]);

    useEffect(() => {
        targetPlatterPosRef.current = targetPlatterPos;
    }, [targetPlatterPos]);

    const recalculatePlatterPosition = () => {
        const cardEl = cardRef.current;
        const platterEl = document.getElementById("vinyl-record-platter");
        if (cardEl && platterEl) {
            const platterRect = platterEl.getBoundingClientRect();
            const cardRect = cardEl.getBoundingClientRect();
            
            const currentDx = targetPlatterPosRef.current ? targetPlatterPosRef.current.dx : 0;
            const currentDy = targetPlatterPosRef.current ? targetPlatterPosRef.current.dy : 0;
            
            const homeLeft = cardRect.left - currentDx;
            const homeTop = cardRect.top - currentDy;
            
            const homeCenterX = homeLeft + cardRect.width / 2;
            const homeCenterY = homeTop + cardRect.height / 2;
            
            const platterCenterX = platterRect.left + platterRect.width / 2;
            const platterCenterY = platterRect.top + platterRect.height / 2;
            
            const dx = platterCenterX - homeCenterX;
            const dy = platterCenterY - homeCenterY;
            
            setTargetPlatterPos({ dx, dy });
        }
    };

    useEffect(() => {
        if (!isPlayedOnVinyl) return;
        
        const update = () => {
            recalculatePlatterPosition();
        };
        
        const timer1 = setTimeout(update, 50);
        const timer2 = setTimeout(update, 350);
        const timer3 = setTimeout(update, 800);
        
        window.addEventListener('resize', update);
        window.addEventListener('scroll', update);
        return () => {
            clearTimeout(timer1);
            clearTimeout(timer2);
            clearTimeout(timer3);
            window.removeEventListener('resize', update);
            window.removeEventListener('scroll', update);
        };
    }, [isPlayedOnVinyl]);

    useEffect(() => {
        const handleAmbient = (e: any) => { isAmbientPlayingRef.current = e.detail; };
        window.addEventListener('ambient-audio-state', handleAmbient);
        return () => window.removeEventListener('ambient-audio-state', handleAmbient);
    }, []);

    useEffect(() => {
        const handleWaiting = (e: any) => {
            setIsVinylWaiting(e.detail.waiting);
        };
        window.addEventListener('vinyl-waiting-for-card', handleWaiting);
        return () => window.removeEventListener('vinyl-waiting-for-card', handleWaiting);
    }, []);

    const fetchNowPlaying = async () => {
        try {
            const startTime = Date.now();
            const res = await fetch("/api/spotify/now-playing", { cache: "no-store" });
            const json: SpotifyData = await res.json();
            const latency = Date.now() - startTime;

            setData((prev) => {
                if (json.isPlaying && json.progressMs !== undefined) {
                    progressRef.current = json.progressMs + latency;
                }
                return json;
            });
            lastUpdateRef.current = Date.now();

            // Share Spotify track data with DeskScene!
            window.dispatchEvent(new CustomEvent('spotify-data-updated', { detail: json }));
        } catch (e) {
            console.error("Failed to fetch Spotify status", e);
        }
    };

    useEffect(() => {
        fetchNowPlaying();
        const interval = setInterval(fetchNowPlaying, 5000);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        if (data) onPlaybackChange?.(data.isPlaying);
    }, [data?.isPlaying, onPlaybackChange]);

    const animate = () => {
        const isSpinning = data?.isPlaying || isAmbientPlayingRef.current;
        
        if (isSpinning) {
            const now = Date.now();
            const delta = now - lastUpdateRef.current;
            lastUpdateRef.current = now;

            const cappedDelta = Math.min(delta, 100);
            const degreesPerMs = 90 / 1000;
            rotationRef.current = (rotationRef.current + cappedDelta * degreesPerMs) % 360;

            const el = document.getElementById('spotify-vinyl');
            if (el) el.style.transform = `rotate(${rotationRef.current}deg)`;

            if (data?.isPlaying && data.durationMs) {
                progressRef.current += cappedDelta;
                const percentage = Math.min(1, progressRef.current / data.durationMs);
                const radius = 26;
                const circumference = 2 * Math.PI * radius;
                const offset = circumference - (percentage * circumference);

                const progEl = document.getElementById('spotify-progress');
                if (progEl) {
                    progEl.style.strokeDashoffset = `${offset}`;
                }
            }
        } else {
            lastUpdateRef.current = Date.now();
        }
        
        requestRef.current = requestAnimationFrame(animate);
    };

    useEffect(() => {
        lastUpdateRef.current = Date.now();
        requestRef.current = requestAnimationFrame(animate);
        return () => {
            cancelAnimationFrame(requestRef.current);
        };
    }, [data?.isPlaying, data?.durationMs]);

    // Handle play on vinyl / stop on vinyl events from DeskScene
    useEffect(() => {
        const handlePlayOnVinyl = (e: any) => {
            const platterCenter = e.detail.platterCenter;
            const cardEl = cardRef.current;
            if (cardEl && platterCenter) {
                const rect = cardEl.getBoundingClientRect();
                const homeLeft = rect.left - dragOffsetRef.current.x;
                const homeTop = rect.top - dragOffsetRef.current.y;
                const homeCenterX = homeLeft + rect.width / 2;
                const homeCenterY = homeTop + rect.height / 2;
                
                const dx = platterCenter.x - homeCenterX;
                const dy = platterCenter.y - homeCenterY;
                
                setTargetPlatterPos({ dx, dy });
                setIsPlayedOnVinyl(true);
                
                window.dispatchEvent(new CustomEvent('request-ambient-play'));
            }
        };

        const handleStopOnVinyl = () => {
            setIsPlayedOnVinyl(false);
            setTargetPlatterPos(null);
            setDragOffset({ x: 0, y: 0 });
            dragOffsetRef.current = { x: 0, y: 0 };
            window.dispatchEvent(new CustomEvent('request-ambient-stop'));
        };

        window.addEventListener('spotify-play-on-vinyl', handlePlayOnVinyl);
        window.addEventListener('spotify-stop-on-vinyl', handleStopOnVinyl);
        return () => {
            window.removeEventListener('spotify-play-on-vinyl', handlePlayOnVinyl);
            window.removeEventListener('spotify-stop-on-vinyl', handleStopOnVinyl);
        };
    }, []);

    // Pointer events for dragging (desktop & touch)
    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        if (isPlayedOnVinyl) return;
        if (e.button !== 0 && e.pointerType === 'mouse') return; // left click for mouse, allow touch/pen
        
        const el = e.currentTarget;
        el.setPointerCapture(e.pointerId);
        
        setIsDragging(true);
        isDraggingRef.current = true;
        hasDraggedRef.current = false;
        dragStartRef.current = { x: e.clientX, y: e.clientY };
        
        window.dispatchEvent(new CustomEvent('spotify-hover-change', { detail: { hovering: false } }));
        window.dispatchEvent(new CustomEvent('spotify-drag-start'));
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!isDraggingRef.current) return;
        
        const dx = e.clientX - dragStartRef.current.x;
        const dy = e.clientY - dragStartRef.current.y;
        
        if (Math.hypot(dx, dy) > 5) {
            hasDraggedRef.current = true;
        }
        
        const newOffset = {
            x: dragOffsetRef.current.x + dx,
            y: dragOffsetRef.current.y + dy
        };
        
        setDragOffset(newOffset);
        
        const rect = e.currentTarget.getBoundingClientRect();
        window.dispatchEvent(new CustomEvent('spotify-drag-move', {
            detail: { rect }
        }));
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!isDraggingRef.current) return;
        isDraggingRef.current = false;
        setIsDragging(false);
        
        e.currentTarget.releasePointerCapture(e.pointerId);
        
        const rect = e.currentTarget.getBoundingClientRect();
        
        window.dispatchEvent(new CustomEvent('spotify-drag-end', {
            detail: { rect }
        }));
        
        dragOffsetRef.current = { x: dragOffset.x, y: dragOffset.y };

        // Spring back if not playing on vinyl
        setTimeout(() => {
            if (!isPlayedOnVinylRef.current) {
                setDragOffset({ x: 0, y: 0 });
                dragOffsetRef.current = { x: 0, y: 0 };
            }
        }, 50);
    };

    const handleCardClick = (e: React.MouseEvent) => {
        if (hasDraggedRef.current || isPlayedOnVinyl) {
            e.preventDefault();
            e.stopPropagation();
            return;
        }
        
        if (isVinylWaiting) {
            e.preventDefault();
            e.stopPropagation();
            window.dispatchEvent(new CustomEvent('spotify-drag-end', {
                detail: {
                    rect: cardRef.current?.getBoundingClientRect(),
                    forcePlay: true
                }
            }));
        }
    };

    const isLoading = !data;
    const isPlaying = data?.isPlaying || false;
    const title = data?.title || (isLoading ? "Connecting to Spotify..." : "No recent tracks");
    const artist = data?.artist || (isLoading ? "Please wait" : "Offline");
    const album = data?.album || "";
    const albumArt = data?.albumArt || "";
    const durationMs = data?.durationMs || 0;
    const spotifyUrl = data?.spotifyUrl || "#";

    // Build transforms
    let cardStyle: React.CSSProperties = {};
    if (isPlayedOnVinyl && targetPlatterPos) {
        cardStyle = {
            transform: `translate3d(${targetPlatterPos.dx}px, ${targetPlatterPos.dy}px, 0) scale(0.18) rotate(160deg)`,
            opacity: 0,
            transition: 'transform 0.6s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.5s',
        };
    } else if (isDragging) {
        cardStyle = {
            transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)`,
            transition: 'none',
        };
    } else {
        cardStyle = {
            transform: 'translate3d(0px, 0px, 0)',
            transition: 'transform 0.5s cubic-bezier(0.2, 1, 0.3, 1), opacity 0.5s',
        };
    }

    return (
        <div
            ref={cardRef}
            id="spotify-player-card"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onMouseEnter={() => {
                if (!isPlayedOnVinyl && !isDraggingRef.current) {
                    window.dispatchEvent(new CustomEvent('spotify-hover-change', { detail: { hovering: true } }));
                }
            }}
            onMouseLeave={() => {
                window.dispatchEvent(new CustomEvent('spotify-hover-change', { detail: { hovering: false } }));
            }}
            onClick={handleCardClick}
            onDragStart={(e) => e.preventDefault()}
            className={`flex flex-col gap-2.5 w-full ${isPlayedOnVinyl ? 'pointer-events-none' : 'pointer-events-auto'}`}
            style={{
                position: 'relative',
                touchAction: isPlayedOnVinyl ? 'auto' : 'none',
                zIndex: isDragging ? 100 : (isPlayedOnVinyl ? -1 : 10),
                ...cardStyle
            }}
        >
            <div
                className={`group flex items-center gap-3 bg-foreground/5 p-3 pr-4 rounded-[28px] border border-foreground/10 ${
                    isLoading
                        ? 'opacity-60 grayscale'
                        : !isPlaying
                            ? 'opacity-65 grayscale hover:opacity-100 hover:grayscale-0 hover:border-[#1DB954]/50 hover:bg-[#1DB954]/10 hover:-translate-y-0.5 hover:shadow-[0_10px_25px_-10px_rgba(29,185,84,0.28)]'
                            : 'hover:border-[#1DB954]/50 hover:bg-[#1DB954]/10 hover:-translate-y-0.5 hover:shadow-[0_10px_25px_-10px_rgba(29,185,84,0.28)]'
                } ${isDragging ? 'cursor-grabbing' : (!isPlayedOnVinyl && !isLoading ? 'cursor-grab' : '')} transition-all duration-500 w-full min-w-[220px] relative overflow-hidden`}
            >
                <a
                    href={spotifyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    draggable="false"
                    className="flex items-center gap-4 flex-1 min-w-0"
                    style={{
                        pointerEvents: isDragging || isPlayedOnVinyl ? 'none' : 'auto'
                    }}
                >
                <div className="relative w-12 h-12 rounded-full flex items-center justify-center shadow-[0_0_15px_rgba(0,0,0,0.2)] shrink-0">
                    {isPlaying && durationMs > 0 && (
                        <svg width="100%" height="100%" viewBox="0 0 56 56" className="absolute -inset-[4px] w-[56px] h-[56px] z-20 pointer-events-none drop-shadow-md">
                            <circle cx="28" cy="28" r="26" fill="none" stroke="currentColor" strokeWidth="2" className="text-foreground/10" />
                            <circle
                                id="spotify-progress"
                                cx="28" cy="28" r="26" fill="none" stroke="#1DB954" strokeWidth="2"
                                className="-rotate-90 origin-center transition-none"
                                strokeDasharray={2 * Math.PI * 26}
                                strokeDashoffset={2 * Math.PI * 26}
                                strokeLinecap="round"
                            />
                        </svg>
                    )}

                    <div className="absolute inset-0 rounded-full bg-zinc-900" />

                    {albumArt ? (
                        <img
                            id={!isLoading ? "spotify-vinyl" : undefined}
                            src={albumArt}
                            alt="Album art"
                            draggable="false"
                            className={`absolute inset-0 w-full h-full object-cover rounded-full transition-transform ${!isPlaying ? 'duration-500 group-hover:rotate-[28deg]' : 'duration-0'}`}
                            style={{
                                maskImage: 'radial-gradient(circle, transparent 15%, black 16%)',
                                WebkitMaskImage: 'radial-gradient(circle, transparent 15%, black 16%)'
                            }}
                        />
                    ) : (
                        <Disc3 className="w-5 h-5 text-white/50 z-10 transition-transform duration-500 group-hover:rotate-[28deg]" />
                    )}
                    <div className="absolute w-2.5 h-2.5 bg-background rounded-full z-10 shadow-inner border border-white/10" />
                    <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-transparent via-white/10 to-transparent pointer-events-none mix-blend-overlay" />
                </div>

                <div className="flex flex-col min-w-0 flex-1 z-10 transition-colors duration-300">
                    <div className="flex items-center gap-2 mb-0.5">
                        {isPlaying ? (
                            <span className="text-[9px] sm:text-[10px] font-bold text-[#1DB954] uppercase tracking-widest flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#1DB954] animate-pulse" />
                                Live
                            </span>
                        ) : (
                            <span className="text-[9px] sm:text-[10px] font-bold text-foreground/50 uppercase tracking-widest flex items-center gap-1.5">
                                {isLoading ? "Loading" : "Last Played"}
                            </span>
                        )}
                    </div>
                    <span className="text-sm font-bold text-foreground truncate leading-tight transition-colors group-hover:text-[#1DB954]">{title}</span>
                    <span className="text-xs text-foreground/80 truncate font-medium mt-0.5">{artist}</span>
                    {album && <span className="text-[10px] text-foreground/50 truncate font-medium mt-0.5">{album}</span>}
                </div>
                </a>

                {!isLoading && !isPlayedOnVinyl && (
                    isTouch ? (
                        <button
                            type="button"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                window.dispatchEvent(new CustomEvent('spotify-toggle-vinyl'));
                            }}
                            aria-label="Play on record player"
                            className="shrink-0 z-10 flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#e7a3e6]/15 border border-[#e7a3e6]/30 text-[10px] font-bold uppercase tracking-wider text-[#e7a3e6] active:scale-95 transition-transform cursor-pointer"
                        >
                            <Disc3 className="w-3.5 h-3.5" />
                            <span>spin</span>
                        </button>
                    ) : (
                        <GripVertical className="w-3.5 h-3.5 text-foreground/0 group-hover:text-foreground/35 transition-all duration-300 shrink-0 -ml-1" />
                    )
                )}
            </div>
        </div>
    );
}

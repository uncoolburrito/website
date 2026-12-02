"use client";

import { useEffect, useState, useRef, useCallback } from "react";

interface SpotifyData {
    isPlaying: boolean;
    title?: string;
    artist?: string;
    progressMs?: number;
    durationMs?: number;
    youtubeVideoId?: string;
}

interface YTPlayerInstance {
    mute: () => void;
    unMute: () => void;
    setVolume: (v: number) => void;
    getVolume: () => number;
    playVideo: () => void;
    pauseVideo: () => void;
    seekTo: (seconds: number, allowSeekAhead: boolean) => void;
    loadVideoById: (videoId: string) => void;
    getCurrentTime: () => number;
}

declare global {
    interface Window {
        YT: {
            Player: new (
                el: HTMLElement,
                options: Record<string, unknown>
            ) => YTPlayerInstance;
        };
        onYouTubeIframeAPIReady: () => void;
    }
}

const FALLBACK_VIDEO_ID = "jfKfPfyJRdk";

export default function YouTubeAmbientEngine() {
    const [spotifyData, setSpotifyData] = useState<SpotifyData | null>(null);
    const [videoId, setVideoId] = useState<string | null>(null);
    const [isPlayingAudio, setIsPlayingAudio] = useState(false);
    const [isReady, setIsReady] = useState(false);

    const containerRef = useRef<HTMLDivElement>(null);
    const playerRef = useRef<YTPlayerInstance | null>(null);
    const intervalRef = useRef<NodeJS.Timeout | null>(null);
    const fadeIntervalRef = useRef<NodeJS.Timeout | null>(null);
    const stopTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const lastExternalUpdateRef = useRef<number>(0);

    const isPlayingAudioRef = useRef(isPlayingAudio);
    const spotifyDataRef = useRef(spotifyData);

    useEffect(() => {
        isPlayingAudioRef.current = isPlayingAudio;
    }, [isPlayingAudio]);

    useEffect(() => {
        spotifyDataRef.current = spotifyData;
    }, [spotifyData]);

    const fadeVolume = useCallback((target: number, duration: number) => {
        if (!playerRef.current || typeof playerRef.current.getVolume !== "function") return;
        if (fadeIntervalRef.current) clearInterval(fadeIntervalRef.current);

        let currentVol = playerRef.current.getVolume() || 0;
        const steps = 20;
        const stepTime = duration / steps;
        const volumeStep = (target - currentVol) / steps;

        fadeIntervalRef.current = setInterval(() => {
            currentVol += volumeStep;
            if ((volumeStep > 0 && currentVol >= target) || (volumeStep < 0 && currentVol <= target)) {
                currentVol = target;
                clearInterval(fadeIntervalRef.current!);
                fadeIntervalRef.current = null;
            }
            playerRef.current?.setVolume(currentVol);
        }, stepTime);
    }, []);

    // Listen to SpotifyPlayer updates and poll as backup on non-player pages
    useEffect(() => {
        const applySpotifyData = (data: SpotifyData) => {
            setSpotifyData(data);
            if (data.youtubeVideoId) {
                setVideoId(data.youtubeVideoId);
            }
        };

        const handleExternalUpdate = (e: Event) => {
            const detail = (e as CustomEvent<SpotifyData>).detail;
            if (detail) {
                lastExternalUpdateRef.current = Date.now();
                applySpotifyData(detail);
            }
        };

        const fetchNowPlaying = async () => {
            // Skip duplicate polling if SpotifyPlayer updated us within the last 6 seconds
            if (Date.now() - lastExternalUpdateRef.current < 6000) return;

            try {
                const startTime = Date.now();
                const res = await fetch("/api/spotify/now-playing", { cache: "no-store" });
                if (!res.ok) return;
                const data: SpotifyData = await res.json();
                const latency = Date.now() - startTime;

                if (data.isPlaying && data.progressMs !== undefined) {
                    data.progressMs += latency;
                }
                applySpotifyData(data);
            } catch (e) {
                console.error("Failed to fetch Spotify status", e);
            }
        };

        window.addEventListener("spotify-data-updated", handleExternalUpdate);
        fetchNowPlaying();
        intervalRef.current = setInterval(fetchNowPlaying, 5000);

        return () => {
            window.removeEventListener("spotify-data-updated", handleExternalUpdate);
            if (intervalRef.current) clearInterval(intervalRef.current);
        };
    }, []);

    // Load YouTube IFrame API
    useEffect(() => {
        if (!document.getElementById("youtube-iframe-script")) {
            const tag = document.createElement("script");
            tag.id = "youtube-iframe-script";
            tag.src = "https://www.youtube.com/iframe_api";
            document.head.appendChild(tag);
        }

        const prevReady = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
            if (typeof prevReady === "function") prevReady();
            setIsReady(true);
        };

        if (window.YT && window.YT.Player) {
            queueMicrotask(() => setIsReady(true));
        }
    }, []);

    // Sync YouTube Player
    useEffect(() => {
        if (!isReady || !videoId || !containerRef.current) return;

        if (!playerRef.current) {
            const ytDiv = document.createElement("div");
            ytDiv.id = "youtube-ambient-player";
            containerRef.current.innerHTML = "";
            containerRef.current.appendChild(ytDiv);

            playerRef.current = new window.YT.Player(ytDiv, {
                height: "200",
                width: "200",
                videoId: videoId,
                playerVars: {
                    autoplay: 1,
                    controls: 0,
                    disablekb: 1,
                    fs: 0,
                    modestbranding: 1,
                    playsinline: 1,
                    enablejsapi: 1,
                },
                events: {
                    onReady: (event: { target: YTPlayerInstance }) => {
                        const live = spotifyDataRef.current;
                        const listening = isPlayingAudioRef.current;

                        if (listening) {
                            event.target.unMute();
                            event.target.setVolume(60);
                            event.target.playVideo();
                            if (live?.isPlaying && live.progressMs) {
                                event.target.seekTo(live.progressMs / 1000, true);
                            }
                        } else {
                            event.target.mute();
                            if (live?.isPlaying) {
                                event.target.playVideo();
                                if (live.progressMs) {
                                    event.target.seekTo(live.progressMs / 1000, true);
                                }
                            } else {
                                event.target.pauseVideo();
                            }
                        }
                    },
                    onError: (event: { target: YTPlayerInstance; data: number }) => {
                        console.warn("[YouTube Ambient Engine] Player error code:", event.data);
                        if (videoId !== FALLBACK_VIDEO_ID && typeof event.target.loadVideoById === "function") {
                            event.target.loadVideoById(FALLBACK_VIDEO_ID);
                            if (isPlayingAudioRef.current) {
                                event.target.unMute();
                                event.target.setVolume(60);
                                event.target.playVideo();
                            } else {
                                event.target.mute();
                            }
                        }
                    },
                },
            });
        } else if (typeof playerRef.current.loadVideoById === "function") {
            const live = spotifyDataRef.current;
            const listening = isPlayingAudioRef.current;

            playerRef.current.loadVideoById(videoId);

            if (listening) {
                playerRef.current.setVolume(0);
                playerRef.current.unMute();
                playerRef.current.playVideo();
                if (live?.isPlaying && live.progressMs) {
                    playerRef.current.seekTo(live.progressMs / 1000, true);
                }
                fadeVolume(60, 500);
            } else {
                playerRef.current.mute();
                if (live?.isPlaying) {
                    playerRef.current.playVideo();
                    if (live.progressMs) {
                        playerRef.current.seekTo(live.progressMs / 1000, true);
                    }
                } else {
                    playerRef.current.pauseVideo();
                    playerRef.current.seekTo(0, true);
                }
            }
        }
    }, [videoId, isReady, fadeVolume]);

    // Handle Play/Pause + Drift Correction
    useEffect(() => {
        if (!playerRef.current || typeof playerRef.current.playVideo !== "function") return;

        if (spotifyData?.isPlaying) {
            playerRef.current.playVideo();

            const currentYtTime = playerRef.current.getCurrentTime();
            const expectedTime = Math.max(0, (spotifyData.progressMs || 0) / 1000);

            if (Math.abs(currentYtTime - expectedTime) > 3) {
                playerRef.current.seekTo(expectedTime, true);
            }
        } else if (!isPlayingAudio && typeof playerRef.current.pauseVideo === "function") {
            playerRef.current.pauseVideo();
        }
    }, [spotifyData, isPlayingAudio]);

    // Handle external playback events (from vinyl turntable)
    useEffect(() => {
        const handleRequestPlay = () => {
            if (stopTimeoutRef.current) {
                clearTimeout(stopTimeoutRef.current);
                stopTimeoutRef.current = null;
            }
            if (!isPlayingAudioRef.current) {
                isPlayingAudioRef.current = true;
                setIsPlayingAudio(true);
                const live = spotifyDataRef.current;
                if (playerRef.current && typeof playerRef.current.unMute === "function") {
                    playerRef.current.unMute();
                    playerRef.current.setVolume(0);
                    playerRef.current.playVideo();
                    if (live?.isPlaying && live.progressMs) {
                        playerRef.current.seekTo(live.progressMs / 1000, true);
                    }
                    fadeVolume(60, 500);
                }
                window.dispatchEvent(new CustomEvent("ambient-audio-state", { detail: true }));
            }
        };

        const handleRequestStop = () => {
            if (isPlayingAudioRef.current) {
                fadeVolume(0, 500);
                stopTimeoutRef.current = setTimeout(() => {
                    if (playerRef.current && typeof playerRef.current.mute === "function") {
                        playerRef.current.mute();
                    }
                    if (!spotifyDataRef.current?.isPlaying && typeof playerRef.current?.pauseVideo === "function") {
                        playerRef.current.pauseVideo();
                    }
                    isPlayingAudioRef.current = false;
                    setIsPlayingAudio(false);
                    window.dispatchEvent(new CustomEvent("ambient-audio-state", { detail: false }));
                }, 500);
            }
        };

        window.addEventListener("request-ambient-play", handleRequestPlay);
        window.addEventListener("request-ambient-stop", handleRequestStop);
        return () => {
            window.removeEventListener("request-ambient-play", handleRequestPlay);
            window.removeEventListener("request-ambient-stop", handleRequestStop);
            if (stopTimeoutRef.current) clearTimeout(stopTimeoutRef.current);
        };
    }, [fadeVolume]);

    if (!spotifyData && !videoId) return null;

    return (
        <div
            ref={containerRef}
            className="fixed top-0 left-0 w-[200px] h-[200px] opacity-0 pointer-events-none -z-50 overflow-hidden"
        />
    );
}

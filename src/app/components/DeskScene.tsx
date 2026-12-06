"use client";

import { useEffect, useRef, useState, useCallback, JSX } from "react";
import Link from "next/link";
import { ArrowUpRight, Share2, Lock } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import RotaryPhone from "./RotaryPhone";

interface PolaroidItem {
  id: string;
  url: string;
  caption: string;
  timestamp: string;
  author: string;
  date?: string;
  link?: string;
}

const mockPolaroidsData: PolaroidItem[] = [
  {
    id: "ntecu3tw0",
    url: "https://res.cloudinary.com/db9iahmd4/image/upload/v1781959788/qwy2jmmgtgeydqbndqao.jpg",
    caption: "testing with a redbull",
    timestamp: "10 min ago",
    author: "stranger_89",
  },
  {
    id: "u7i769zrj",
    url: "https://res.cloudinary.com/db9iahmd4/image/upload/v1781960027/g3rxnpkpthxn2zpzxr0r.jpg",
    caption: "first polaroid",
    timestamp: "15 min ago",
    author: "stranger_41",
  },
];

interface SpotifyData {
  id?: string;
  title?: string;
  artist?: string;
  album?: string;
  albumArt?: string;
  isPlaying?: boolean;
  spotifyUrl?: string;
  tempo?: number;
  energy?: number;
  danceability?: number;
}

interface BeatProfile {
  bpm: number;
  energy: number;
  spin: number;
  col: string;
}

interface PhotoModel {
  id: string;
  el: HTMLDivElement;
  wrap: HTMLDivElement;
  img: HTMLImageElement;
  chem: HTMLDivElement;
  grain: HTMLDivElement;
  cap: HTMLDivElement;
  dl: HTMLDivElement;
  clip: HTMLDivElement;
  W: number;
  PH: number;
  slotX: number;
  slotTopY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  tx: number;
  ty: number;
  trot: number;
  mode: 'print' | 'throw' | 'settle' | 'fling' | 'drag' | 'rest';
  printT: number;
  throwT?: number;
  printDur: number;
  develop: number;
  shake: number;
  seed: number;
  captionText: string;
  fromCapture: boolean;
  dateText?: string;
  dDone?: boolean;
  px?: number;
  py?: number;
  lx?: number;
  ly?: number;
  lt?: number;
}

function shuffleArray<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const sortGalleryPhotos = (photos: PolaroidItem[]): PolaroidItem[] => {
  const first = photos.find(p => p.caption.toLowerCase().trim() === 'first polaroid');
  const rest = photos.filter(p => p.caption.toLowerCase().trim() !== 'first polaroid');
  const shuffledRest = shuffleArray(rest);
  return first ? [first, ...shuffledRest] : shuffledRest;
};

export default function DeskScene({ showRotaryPhone = false }: { showRotaryPhone?: boolean } = {}) {
  const [phase, setPhase] = useState<'idle' | 'viewfinder' | 'capturing' | 'printing'>('idle');
  const [hasPhotos, setHasPhotos] = useState(false);
  const [camLabel, setCamLabel] = useState('smile :)');
  const [fullscreen, setFullscreen] = useState(false);
  const [isBW, setIsBW] = useState(false);
  const [playing, setPlaying] = useState(() => {
    if (typeof window !== 'undefined') {
      return sessionStorage.getItem('spotify-played-on-vinyl') === 'true';
    }
    return false;
  });
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraPermission, setCameraPermission] = useState<'prompt' | 'granted' | 'denied'>('prompt');
  const [retryFailed, setRetryFailed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [camPos, setCamPos] = useState({ x: 0, y: 0 });
  const [isCamDragging, setIsCamDragging] = useState(false);
  const camDragStartRef = useRef({ startX: 0, startY: 0, posX: 0, posY: 0 });

  // Custom states for switches, views, and consent flow
  const [lcdMode, setLcdMode] = useState<'live' | 'gallery'>('live');
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [galleryPhotos, setGalleryPhotos] = useState<PolaroidItem[]>(() => sortGalleryPhotos(mockPolaroidsData));
  const [isConsentOpen, setIsConsentOpen] = useState(false);
  const [consentPhoto, setConsentPhoto] = useState<PhotoModel | null>(null);
  const [simulatedStatus, setSimulatedStatus] = useState<string | null>(null);
  const [authorName, setAuthorName] = useState('');
  const [authorLink, setAuthorLink] = useState('');

  const triggerConsent = (m: PhotoModel) => {
    setConsentPhoto(m);
    setAuthorName('');
    setAuthorLink('');
    setIsConsentOpen(true);
  };

  const handlePublishConsent = async (agree: boolean) => {
    setIsConsentOpen(false);
    if (!consentPhoto) return;
    
    if (agree) {
      setSimulatedStatus("published");
      
      const finalAuthor = authorName.trim() || `stranger_${Math.floor(10 + Math.random() * 90)}`;
      const newPolaroid = {
        url: consentPhoto.img.src,
        caption: consentPhoto.captionText || "my polaroid shot",
        author: finalAuthor,
        date: consentPhoto.dateText || undefined,
        link: authorLink.trim() || undefined
      };

      try {
        const res = await fetch("/api/polaroids", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(newPolaroid)
        });
        if (res.ok) {
          const savedPhoto = await res.json();
          setGalleryPhotos(prev => {
            const nextPhotos = [...prev, savedPhoto];
            setGalleryIndex(nextPhotos.length - 1);
            return nextPhotos;
          });
          
          // Remove tools menu and delete button from card permanently after successful upload
          const delBtn = consentPhoto.el.querySelector('.pol-del-btn');
          if (delBtn) delBtn.remove();
          
          const tools = consentPhoto.el.querySelector('.pol-tools-menu');
          if (tools) tools.remove();

          // Write custom author handle in bottom left corner if not a default stranger handle
          const isCustomAuthor = !finalAuthor.match(/^stranger_\d+$/);
          if (isCustomAuthor) {
            const nameEl = document.createElement(authorLink ? 'a' : 'div') as HTMLAnchorElement | HTMLDivElement;
            nameEl.className = 'pol-author-name';
            nameEl.style.cssText = `position:absolute;bottom:4px;left:6px;font-family:'Shadows Into Light Two',cursive;font-size:${Math.round(consentPhoto.W*0.065)}px;color:rgba(28,26,30,0.55);user-select:none;z-index:50;text-decoration:none;transition:color .2s`;
            nameEl.textContent = `@${finalAuthor}`;
            
            if (authorLink) {
              const anchor = nameEl as HTMLAnchorElement;
              anchor.href = authorLink.trim();
              anchor.target = '_blank';
              anchor.rel = 'noopener noreferrer';
              anchor.style.cursor = 'pointer';
              
              anchor.addEventListener('pointerdown', (e) => {
                e.stopPropagation();
              });
              anchor.addEventListener('mouseenter', () => {
                anchor.style.textDecoration = 'underline';
                anchor.style.color = '#1c1a1e';
              });
              anchor.addEventListener('mouseleave', () => {
                anchor.style.textDecoration = 'none';
                anchor.style.color = 'rgba(28,26,30,0.55)';
              });
            }
            consentPhoto.el.appendChild(nameEl);
          }
        }
      } catch (e) {
        console.error("Failed to publish polaroid to community:", e);
      }
      
      setTimeout(() => setSimulatedStatus(null), 4000);
    } else {
      setSimulatedStatus("private");
      setTimeout(() => setSimulatedStatus(null), 4000);
    }
  };

  const printAllGallery = () => {
    galleryPhotos.forEach((photo, idx) => {
      setTimeout(() => {
        spawnPhoto(photo.url, false, 800, photo.caption, true, photo.date, photo.author, photo.link);
      }, idx * 250);
    });
  };

  const onCamPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cameraActive) return;
    if (e.button !== 0) return;
    setIsCamDragging(true);
    camDragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      posX: camPos.x,
      posY: camPos.y
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (err) {}
  };

  const onCamPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isCamDragging) return;
    const dx = e.clientX - camDragStartRef.current.startX;
    const dy = e.clientY - camDragStartRef.current.startY;
    setCamPos({
      x: camDragStartRef.current.posX + dx,
      y: camDragStartRef.current.posY + dy
    });
  };

  const onCamPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isCamDragging) return;
    setIsCamDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch (err) {}
  };

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 720);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Fetch community polaroids from Redis on mount
  useEffect(() => {
    const fetchPhotos = async () => {
      try {
        const res = await fetch("/api/polaroids");
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && data.length > 0) {
            setGalleryPhotos(sortGalleryPhotos(data));
          }
        }
      } catch (e) {
        console.error("Failed to fetch community polaroids:", e);
      }
    };
    fetchPhotos();
  }, []);
  
  // Rotary Phone active state
  const [phoneActive, setPhoneActive] = useState(false);

  // Spotify Poll State
  const [spotifyData, setSpotifyData] = useState<SpotifyData>({
    title: "Intriguing Possibilities",
    artist: "Trent Reznor and Atticus Ross",
    album: "The Social Network",
    albumArt: "",
    isPlaying: false,
    tempo: 108,
    energy: 0.58,
    danceability: 0.5,
  });

  // Refs for elements
  const sceneRef = useRef<HTMLDivElement>(null);
  const photoLayerRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const flipInnerRef = useRef<HTMLDivElement>(null);
  const clearRef = useRef<HTMLDivElement>(null);
  const vinylWrapRef = useRef<HTMLDivElement>(null);
  const vinylDiscRef = useRef<HTMLDivElement>(null);
  const vinylLabelRef = useRef<HTMLDivElement>(null);
  const tonearmRef = useRef<HTMLDivElement>(null);
  const vinylHintRef = useRef<HTMLDivElement>(null);
  const galleryHintRef = useRef<HTMLDivElement>(null);
  const galleryHintTimerRef = useRef<NodeJS.Timeout | null>(null);
  const uploadHintRef = useRef<HTMLDivElement>(null);
  const uploadHintTimerRef = useRef<NodeJS.Timeout | null>(null);
  const camTiltRef = useRef<HTMLDivElement>(null);
  const vinylTiltRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const flashRef = useRef<HTMLDivElement>(null);
  const fsVideoRef = useRef<HTMLVideoElement>(null);
  const fsFlashRef = useRef<HTMLDivElement>(null);

  // Audio & Animation Refs
  const actxRef = useRef<AudioContext | null>(null);
  const vCrackleRef = useRef<NodeJS.Timeout | null>(null);
  const vGainRef = useRef<GainNode | null>(null);
  const vOscsRef = useRef<OscillatorNode[] | null>(null);
  const beatTimerRef = useRef<NodeJS.Timeout | null>(null);
  const pulseTimerRef = useRef<NodeJS.Timeout | null>(null);
  const flipTimerRef = useRef<NodeJS.Timeout | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const synthTimerRef = useRef<NodeJS.Timeout | null>(null);
  const photosRef = useRef<PhotoModel[]>([]);
  const rafRef = useRef<number | null>(null);
  const zTopRef = useRef<number>(40);
  const lastTimeRef = useRef<number | null>(null);
  const beatRef = useRef<BeatProfile | null>(null);
  const facingRef = useRef<'user' | 'environment'>('user');
  const consentCardRef = useRef<HTMLDivElement>(null);

  // Constants
  const REST_TILT = 'rotateX(56deg) rotateZ(-9deg) scale(.6)';
  const UP_TILT = 'rotateX(0deg) rotateZ(0deg) translateY(-28px) translateZ(72px)';

  // 1. Sync Spotify data from global widget events
  useEffect(() => {
    const handleSpotifyUpdate = (e: any) => {
      if (e.detail) {
        setSpotifyData(e.detail);
      }
    };
    window.addEventListener('spotify-data-updated', handleSpotifyUpdate);
    return () => window.removeEventListener('spotify-data-updated', handleSpotifyUpdate);
  }, []);

  // 1.5. Dynamic vinyl player adjustment based on Spotify features
  useEffect(() => {
    if (!playing) return;
    
    const bpm = spotifyData.tempo || 108;
    const energy = spotifyData.energy || 0.58;
    const spin = Math.max(1.0, Math.min(4.0, 240 / bpm));

    let col = '231,163,230'; // fallback pink
    if (energy <= 0.4) {
      col = '150,185,215'; // Mellow blue
    } else if (energy <= 0.7) {
      col = '231,163,230'; // Groove pink
    } else if (energy <= 0.85) {
      col = '120,222,170'; // Upbeat green
    } else {
      col = '255,150,118'; // Frantic orange/red
    }

    const p: BeatProfile = { bpm, energy, spin, col };
    beatRef.current = p;

    if (vinylDiscRef.current) {
      vinylDiscRef.current.style.animation = `spin ${p.spin}s linear infinite`;
    }

    // Set album art inside vinyl label
    if (vinylLabelRef.current) {
      const artUrl = spotifyData.albumArt || "";
      vinylLabelRef.current.style.background = artUrl 
        ? `radial-gradient(circle, transparent 20%, rgba(0,0,0,0.6) 21%), url(${artUrl}) center/cover`
        : 'radial-gradient(62% 72% at 42% 36%,#62758e 0%,#2e3b4c 42%,#11151e 82%,#070a10 100%)';
    }

    startBeat(p);
  }, [spotifyData, playing]);

  // 2. Extrusion builder helper
  const renderExtrusion = (w: number, h: number, radius: number, layers: number, dz: number, z0: number, top: string, bot: string) => {
    const mixColors = (a: string, b: string, t: number) => {
      const p = (hex: string) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
      const A = p(a), B = p(b);
      const c = (i: number) => Math.round(A[i] + (B[i] - A[i]) * t);
      return `rgb(${c(0)},${c(1)},${c(2)})`;
    };

    return Array.from({ length: layers }, (_, idx) => {
      const i = layers - idx;
      const t = i / layers;
      const zValue = ((z0 || 0) - dz * i).toFixed(2);
      return (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: `${w}px`,
            height: `${h}px`,
            borderRadius: `${radius}px`,
            backgroundColor: mixColors(top, bot, t),
            transform: `translateZ(${zValue}px)`,
            pointerEvents: 'none'
          }}
        />
      );
    });
  };

  // 3. Audio helpers (synthesized via Web Audio)
  const ensureAudio = () => {
    if (typeof window === 'undefined') return null;
    if (!actxRef.current) {
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        actxRef.current = new AudioContextClass();
      } catch (e) {
        console.error("Web Audio API not supported", e);
      }
    }
    if (actxRef.current && actxRef.current.state === 'suspended') {
      actxRef.current.resume();
    }
    return actxRef.current;
  };

  const noiseBurst = (dur: number, freq: number, q: number, gain: number, when: number) => {
    const ctx = actxRef.current;
    if (!ctx) return;
    const n = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) {
      d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(gain, when + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(ctx.destination);
    src.start(when);
    src.stop(when + dur);
  };

  const thunk = (freq: number, dur: number, gain: number, when?: number) => {
    const ctx = actxRef.current;
    if (!ctx) return;
    const t = when || ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * 0.5, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(t);
    o.stop(t + dur);
  };

  const pickupSound = () => {
    const ctx = ensureAudio();
    if (!ctx) return;
    const t = ctx.currentTime;
    noiseBurst(0.15, 850, 0.7, 0.05, t);
    thunk(300, 0.09, 0.16, t + 0.05);
    thunk(450, 0.06, 0.11, t + 0.11);
  };

  const shutterSound = () => {
    const ctx = ensureAudio();
    if (!ctx) return;
    const t = ctx.currentTime;
    noiseBurst(0.05, 2600, 1.2, 0.5, t);
    thunk(180, 0.06, 0.5, t);
    noiseBurst(0.06, 1500, 1.0, 0.35, t + 0.07);
    thunk(120, 0.08, 0.4, t + 0.07);
  };

  const clickSound = () => {
    const ctx = ensureAudio();
    if (!ctx) return;
    const t = ctx.currentTime;
    noiseBurst(0.015, 3200, 1.5, 0.15, t);
    thunk(600, 0.02, 0.12, t);
  };

  const printSound = (dur: number) => {
    const ctx = ensureAudio();
    if (!ctx) return;
    const t = ctx.currentTime + 0.05;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(54, t);
    o.frequency.linearRampToValueAtTime(86, t + 0.25);
    o.frequency.linearRampToValueAtTime(78, t + dur - 0.3);
    o.frequency.linearRampToValueAtTime(50, t + dur);

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 30;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 7;
    lfo.connect(lfoG);
    lfoG.connect(o.frequency);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 380;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.11, t + 0.12);
    g.gain.setValueAtTime(0.11, t + dur - 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    o.connect(lp);
    lp.connect(g);
    g.connect(ctx.destination);
    o.start(t);
    lfo.start(t);
    o.stop(t + dur);
    lfo.stop(t + dur);

    for (let x = 0.1; x < dur - 0.2; x += 0.12 + Math.random() * 0.05) {
      noiseBurst(0.014, 2800 + Math.random() * 900, 2.2, 0.045, t + x);
    }
  };

  const quickPrintSound = (dur: number) => {
    const ctx = ensureAudio();
    if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(90, t);
    o.frequency.linearRampToValueAtTime(140, t + 0.15);
    o.frequency.linearRampToValueAtTime(120, t + dur - 0.15);
    o.frequency.linearRampToValueAtTime(75, t + dur);

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 55;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 12;
    lfo.connect(lfoG);
    lfoG.connect(o.frequency);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 550;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09, t + 0.05);
    g.gain.setValueAtTime(0.09, t + dur - 0.1);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    o.connect(lp);
    lp.connect(g);
    g.connect(ctx.destination);
    o.start(t);
    lfo.start(t);
    o.stop(t + dur);
    lfo.stop(t + dur);

    thunk(480, 0.02, 0.12, t + dur);

    for (let x = 0.05; x < dur - 0.1; x += 0.08) {
      noiseBurst(0.008, 3500 + Math.random() * 1200, 2.5, 0.035, t + x);
    }
  };

  const vinylAudioStart = () => {
    const ctx = ensureAudio();
    if (!ctx) return;
    vCrackleRef.current = setInterval(() => {
      if (Math.random() < 0.4) {
        noiseBurst(0.007, 1700 + Math.random() * 2200, 4, 0.014, ctx.currentTime);
      }
    }, 130);
  };

  const vinylAudioStop = () => {
    const ctx = actxRef.current;
    if (vCrackleRef.current) {
      clearInterval(vCrackleRef.current);
      vCrackleRef.current = null;
    }
    if (vGainRef.current && ctx) {
      try {
        vGainRef.current.gain.cancelScheduledValues(ctx.currentTime);
        vGainRef.current.gain.setValueAtTime(vGainRef.current.gain.value, ctx.currentTime);
        vGainRef.current.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
      } catch (e) {}
    }
    if (vOscsRef.current) {
      const os = vOscsRef.current;
      setTimeout(() => os.forEach(o => {
        try { o.stop(); } catch (e) {}
      }), 420);
      vOscsRef.current = null;
    }
  };

  // 4. Polaroid Cam Flow
  const setCamTilt = (up: boolean) => {
    if (camTiltRef.current) {
      camTiltRef.current.style.transform = up ? UP_TILT : REST_TILT;
    }
  };

  const setFlip = (open: boolean) => {
    if (flipInnerRef.current) {
      flipInnerRef.current.style.transform = open ? 'rotateY(180deg)' : 'rotateY(0deg)';
    }
    if (flipTimerRef.current) clearTimeout(flipTimerRef.current);
    flipTimerRef.current = setTimeout(() => {
      if (cameraRef.current) cameraRef.current.style.opacity = open ? '0' : '1';
      if (backRef.current) backRef.current.style.opacity = open ? '1' : '0';
    }, 380) as any;
  };

  const tapCamera = () => {
    if (phase !== 'idle') return;
    if (!cameraActive) {
      pickupSound();
      setCameraActive(true);
      setCamTilt(true);
      if (cameraPermission === 'denied') {
        // Transition to the viewfinder back face without requesting the stream automatically.
        // This avoids a failed, non-user-gesture call in setTimeout, preventing permanent browser block.
        setFlip(true);
        setPhase('viewfinder');
        setCamLabel('camera blocked');
      } else {
        setTimeout(() => openViewfinder(), 640);
      }
    } else {
      openViewfinder();
    }
  };

  const layCamera = () => {
    setCameraActive(false);
    setCamTilt(false);
    setCamPos({ x: 0, y: 0 });
  };

  const stopStream = () => {
    if (synthTimerRef.current) {
      clearInterval(synthTimerRef.current);
      synthTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
  };

  const openViewfinder = async () => {
    ensureAudio();
    setFlip(true);
    setPhase('viewfinder');
    setCamLabel('starting camera…');

    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facingRef.current || 'user', width: 1280, height: 1600 },
        audio: false
      });
      streamRef.current = mediaStream;
      setCameraPermission('granted');
      setCamLabel('tap the shutter');
    } catch (e: any) {
      console.error("Webcam access failed:", e);
      setCameraPermission('denied');
      setCamLabel('camera blocked');
      streamRef.current = null;

      // Trigger a brief visual "shake/retry failed" feedback on the screen
      setRetryFailed(true);
      setTimeout(() => setRetryFailed(false), 1500);
    }
    
    // Attach stream to video tag
    if (videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  };

  const makeSyntheticStream = () => {
    if (typeof document === 'undefined') return null as any;
    const c = document.createElement('canvas');
    c.width = 720;
    c.height = 900;
    const ctx = c.getContext('2d');
    if (!ctx) return null as any;
    let f = 0;
    synthTimerRef.current = setInterval(() => {
      f += 0.02;
      const g = ctx.createLinearGradient(0, 0, 720, 900);
      g.addColorStop(0, `hsl(${290 + Math.sin(f) * 18},45%,${24 + Math.sin(f * 1.3) * 6}%)`);
      g.addColorStop(1, `hsl(${265 + Math.cos(f) * 18},40%,12%)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 720, 900);

      // Noise grain
      for (let i = 0; i < 1400; i++) {
        ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.04})`;
        ctx.fillRect(Math.random() * 720, Math.random() * 900, 1, 1);
      }

      // Target reticle
      const cx = 360, cy = 450, r = 90 + Math.sin(f * 2) * 6;
      ctx.strokeStyle = 'rgba(231,163,230,.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx - 26, cy);
      ctx.lineTo(cx + 26, cy);
      ctx.moveTo(cx, cy - 26);
      ctx.lineTo(cx, cy + 26);
      ctx.stroke();

      // Framing lines
      const cl = 34;
      ctx.strokeStyle = 'rgba(255,255,255,.35)';
      [[70, 120], [650, 120], [70, 780], [650, 780]].forEach(([x, y], i) => {
        const dx = i % 2 ? -cl : cl;
        const dy = i < 2 ? cl : -cl;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + dx, y);
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + dy);
        ctx.stroke();
      });
    }, 66) as any;

    return (c as any).captureStream(15);
  };

  const closeViewfinder = () => {
    setFlip(false);
    stopStream();
    setPhase('idle');
    setFullscreen(false);
    setTimeout(() => layCamera(), 360);
  };

  const enterFullscreen = () => {
    if (phase !== 'viewfinder') return;
    setFullscreen(true);
    setTimeout(() => {
      if (fsVideoRef.current && streamRef.current) {
        fsVideoRef.current.srcObject = streamRef.current;
        fsVideoRef.current.play().catch(() => {});
      }
    }, 30);
  };

  const exitFullscreen = () => {
    setFullscreen(false);
  };

  const flipCamera = async () => {
    facingRef.current = facingRef.current === 'environment' ? 'user' : 'environment';
    stopStream();
    try {
      streamRef.current = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facingRef.current, width: 1280, height: 1600 },
        audio: false
      });
      setCameraPermission('granted');
    } catch (e) {
      console.error("Webcam flip access failed:", e);
      setCameraPermission('denied');
      streamRef.current = null;
    }
    if (videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  };

  const capture = () => {
    if (phase !== 'viewfinder') return;
    if (cameraPermission !== 'granted') return;
    const fs = fullscreen;
    const v = (fs && fsVideoRef.current) ? fsVideoRef.current : videoRef.current;
    if (!v) return;
    const fl = (fs && fsFlashRef.current) ? fsFlashRef.current : flashRef.current;
    setPhase('capturing');
    if (fl) {
      fl.style.transition = 'none';
      fl.style.opacity = '1';
      requestAnimationFrame(() => {
        fl.style.transition = 'opacity .55s ease-out';
        fl.style.opacity = '0';
      });
    }
    shutterSound();

    const w = v.videoWidth || 720;
    const h = v.videoHeight || 900;
    const side = Math.min(w, h);
    const sx = (w - side) / 2;
    const sy = (h - side) / 2;
    const c = document.createElement('canvas');
    c.width = 600;
    c.height = 600;
    const ctx = c.getContext('2d');
    if (ctx) {
      if (isBW) {
        ctx.filter = 'grayscale(100%)';
      }
      if (facingRef.current === 'user') {
        ctx.translate(600, 0);
        ctx.scale(-1, 1);
      }
      try {
        ctx.drawImage(v, sx, sy, side, side, 0, 0, 600, 600);
      } catch (e) {}
    }
    const url = c.toDataURL('image/jpeg', 0.9);
    setFullscreen(false);
    setTimeout(() => {
      setPhase('printing');
      spawnPhoto(url, true);
    }, 640);
  };

  // 5. Draggable & inertia physics binders
  // 5. Drag handling for printed photos
  const bindDrag = (m: PhotoModel) => {
    const el = m.el;
    
    const onPointerDown = (e: PointerEvent) => {
      if (m.mode === 'print') return;
      m.mode = 'drag';
      m.vx = 0;
      m.vy = 0;
      m.vr = 0;
      m.px = e.clientX;
      m.py = e.clientY;
      m.lx = e.clientX;
      m.ly = e.clientY;
      m.lt = performance.now();
      try {
        el.setPointerCapture(e.pointerId);
      } catch (er) {}
      el.style.cursor = 'grabbing';
      bringFront(m);
      ensureLoop();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (m.mode !== 'drag') return;
      const now = performance.now();
      const dt = Math.max(8, now - (m.lt || 0));
      m.x += e.clientX - (m.px || 0);
      m.y += e.clientY - (m.py || 0);
      
      const containerRect = sceneRef.current ? sceneRef.current.getBoundingClientRect() : { left: 0, top: 0 };
      const minX = -containerRect.left + 12;
      const maxX = window.innerWidth - containerRect.left - m.W - 12;
      const minY = -containerRect.top - window.scrollY + 12;
      const maxY = document.documentElement.scrollHeight - (containerRect.top + window.scrollY) - m.PH - 12;
      
      m.x = Math.max(minX, Math.min(maxX, m.x));
      m.y = Math.max(minY, Math.min(maxY, m.y));

      m.vx = (e.clientX - (m.lx || 0)) / dt * 16;
      m.vy = (e.clientY - (m.ly || 0)) / dt * 16;
      const speed = Math.hypot(e.clientX - (m.lx || 0), e.clientY - (m.ly || 0));
      if (m.develop < 1) {
        m.shake = Math.min(6, m.shake + speed * 0.12);
      }
      m.px = e.clientX;
      m.py = e.clientY;
      m.lx = e.clientX;
      m.ly = e.clientY;
      m.lt = now;
      el.style.transform = `translate(${m.x}px,${m.y}px) rotate(${m.rot}deg)`;
    };

    const release = () => {
      if (m.mode !== 'drag') return;
      m.mode = 'fling';
      el.style.cursor = 'grab';
      m.vr = (Math.random() - 0.5) * 2;
      ensureLoop();
    };

    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
  };

  // Wire elements when mounted & listen to Spotify widget drag/drop
  useEffect(() => {
    const handleDragStart = () => {
      if (!playing) {
        setVinylZone(true);
        if (vinylHintRef.current) {
          vinylHintRef.current.textContent = 'drop here to play';
          vinylHintRef.current.style.opacity = '1';
        }
        window.dispatchEvent(new CustomEvent('vinyl-waiting-for-card', { detail: { waiting: true } }));
      }
    };

    const handleDragMove = (e: any) => {
      const rect = e.detail.rect;
      setVinylZone(!playing && overVinyl(rect));
    };

    const handleDragEnd = (e: any) => {
      setVinylZone(false);
      if (vinylHintRef.current) {
        vinylHintRef.current.style.opacity = '0';
      }
      window.dispatchEvent(new CustomEvent('vinyl-waiting-for-card', { detail: { waiting: false } }));
      const rect = e.detail.rect;
      const forcePlay = e.detail.forcePlay;
      if (!playing && (forcePlay || overVinyl(rect))) {
        playVinyl();
      }
    };

    const handleHoverChange = (e: Event) => {
      const hovering = Boolean((e as CustomEvent<{ hovering?: boolean }>).detail?.hovering);
      if (playing) return;
      if (vinylDiscRef.current) {
        vinylDiscRef.current.style.boxShadow = hovering
          ? '0 8px 20px -4px rgba(0,0,0,.6),inset 0 0 22px rgba(0,0,0,.6),0 0 0 1.5px rgba(231,163,230,.28),0 0 18px rgba(231,163,230,.18)'
          : '0 5px 12px rgba(0,0,0,.5),inset 0 0 22px rgba(0,0,0,.6)';
      }
      if (tonearmRef.current) {
        tonearmRef.current.style.transform = hovering ? 'rotate(34deg)' : 'rotate(40deg)';
      }
    };

    const handleToggleVinyl = () => {
      if (playing) {
        stopVinyl();
      } else {
        playVinyl();
      }
    };

    window.addEventListener('spotify-hover-change', handleHoverChange);
    window.addEventListener('spotify-toggle-vinyl', handleToggleVinyl);
    window.addEventListener('spotify-drag-start', handleDragStart);
    window.addEventListener('spotify-drag-move', handleDragMove);
    window.addEventListener('spotify-drag-end', handleDragEnd);

    return () => {
      window.removeEventListener('spotify-hover-change', handleHoverChange);
      window.removeEventListener('spotify-toggle-vinyl', handleToggleVinyl);
      window.removeEventListener('spotify-drag-start', handleDragStart);
      window.removeEventListener('spotify-drag-move', handleDragMove);
      window.removeEventListener('spotify-drag-end', handleDragEnd);
    };
  }, [playing, spotifyData]);

  // Turn off webcam when switching to GALLERY mode, and turn it on when switching back to LIVE
  useEffect(() => {
    if (phase !== 'viewfinder') return;

    if (lcdMode === 'gallery') {
      stopStream();
    } else if (lcdMode === 'live' && !streamRef.current && cameraPermission !== 'denied') {
      openViewfinder();
    }
  }, [lcdMode, phase, cameraPermission]);

  // Close consent card popup when clicking anywhere outside of it
  useEffect(() => {
    if (!isConsentOpen) return;
    const handleClickOutside = (e: PointerEvent) => {
      if (consentCardRef.current && !consentCardRef.current.contains(e.target as Node)) {
        // Skip closing if the click was on the upload button menu or delete button of the polaroid card
        const isControlClick = (e.target as HTMLElement).closest('.pol-tools-menu') || (e.target as HTMLElement).closest('.pol-del-btn');
        if (!isControlClick) {
          setIsConsentOpen(false);
        }
      }
    };
    document.addEventListener('pointerdown', handleClickOutside);
    return () => document.removeEventListener('pointerdown', handleClickOutside);
  }, [isConsentOpen]);

  // Re-attach camera stream to video tag when switching back to LIVE mode or when permission is granted
  useEffect(() => {
    if (lcdMode === 'live' && phase === 'viewfinder' && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [lcdMode, phase, cameraPermission]);

  useEffect(() => {
    return () => {
      stopStream();
      vinylAudioStop();
      if (beatTimerRef.current) clearInterval(beatTimerRef.current);
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
      if (flipTimerRef.current) clearTimeout(flipTimerRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = sessionStorage.getItem('spotify-played-on-vinyl');
      if (stored === 'true') {
        setPlaying(true);
        vinylAudioStart();
        
        setTimeout(() => {
          if (tonearmRef.current) {
            tonearmRef.current.style.transform = 'rotate(-4deg)';
          }
          if (vinylWrapRef.current) {
            const vr = vinylWrapRef.current.getBoundingClientRect();
            const platterCenter = {
              x: vr.left + vr.width / 2,
              y: vr.top + vr.height / 2
            };
            window.dispatchEvent(new CustomEvent('spotify-play-on-vinyl', {
              detail: { platterCenter }
            }));
          }
        }, 300);
      }
    }
  }, []);

  const overVinyl = (rect: DOMRect) => {
    if (!vinylWrapRef.current || !rect) return false;
    const v = vinylWrapRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return cx > v.left - 36 && cx < v.right + 36 && cy > v.top - 36 && cy < v.bottom + 36;
  };

  const setVinylZone = (on: boolean) => {
    if (vinylDiscRef.current) {
      vinylDiscRef.current.style.boxShadow = on
        ? '0 20px 40px -12px rgba(0,0,0,.72),inset 0 0 28px rgba(0,0,0,.6),0 0 0 3px rgba(231,163,230,.5),0 0 26px rgba(231,163,230,.35)'
        : '0 20px 40px -12px rgba(0,0,0,.72),inset 0 0 28px rgba(0,0,0,.6),inset 0 2px 3px rgba(255,255,255,.06)';
    }
  };

  const tapRecord = () => {
    if (playing) {
      stopVinyl();
      return;
    }
    if (vinylHintRef.current) {
      vinylHintRef.current.textContent = 'drag the spotify widget here';
      vinylHintRef.current.style.opacity = '1';
      window.dispatchEvent(new CustomEvent('vinyl-waiting-for-card', { detail: { waiting: true } }));
      
      setTimeout(() => {
        if (!playing) {
          if (vinylHintRef.current) vinylHintRef.current.style.opacity = '0';
          window.dispatchEvent(new CustomEvent('vinyl-waiting-for-card', { detail: { waiting: false } }));
        }
      }, 5000);
    }
  };

  const showGalleryHint = useCallback(() => {
    if (uploadHintRef.current) {
      uploadHintRef.current.style.opacity = '0';
    }
    if (galleryHintRef.current) {
      galleryHintRef.current.style.opacity = '1';
      if (galleryHintTimerRef.current) {
        clearTimeout(galleryHintTimerRef.current);
      }
      galleryHintTimerRef.current = setTimeout(() => {
        if (galleryHintRef.current) {
          galleryHintRef.current.style.opacity = '0';
        }
      }, 5000);
    }
  }, []);

  const showUploadHint = useCallback(() => {
    if (galleryHintRef.current) {
      galleryHintRef.current.style.opacity = '0';
    }
    if (uploadHintRef.current) {
      uploadHintRef.current.style.opacity = '1';
      if (uploadHintTimerRef.current) {
        clearTimeout(uploadHintTimerRef.current);
      }
      uploadHintTimerRef.current = setTimeout(() => {
        if (uploadHintRef.current) {
          uploadHintRef.current.style.opacity = '0';
        }
      }, 7000);
    }
  }, []);

  useEffect(() => {
    if (lcdMode === 'gallery') {
      const timer = setTimeout(() => {
        showGalleryHint();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [lcdMode, showGalleryHint]);

  // 6. Turntable audio & beat scheduler
  const playVinyl = () => {
    if (playing) return;
    setPlaying(true);
    
    if (vinylHintRef.current) {
      vinylHintRef.current.style.opacity = '0';
    }

    if (tonearmRef.current) {
      tonearmRef.current.style.transform = 'rotate(-4deg)';
    }

    setVinylZone(false);
    vinylAudioStart();

    // Notify SpotifyPlayer to transition to the platter center
    if (vinylWrapRef.current) {
      const vr = vinylWrapRef.current.getBoundingClientRect();
      const platterCenter = {
        x: vr.left + vr.width / 2,
        y: vr.top + vr.height / 2
      };
      window.dispatchEvent(new CustomEvent('spotify-play-on-vinyl', {
        detail: { platterCenter }
      }));
    }
  };

  const stopVinyl = () => {
    setPlaying(false);
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('spotify-played-on-vinyl', 'false');
    }
    if (tonearmRef.current) {
      tonearmRef.current.style.transform = 'rotate(34deg)';
    }
    if (vinylDiscRef.current) {
      vinylDiscRef.current.style.animation = '';
    }
    if (vinylLabelRef.current) {
      vinylLabelRef.current.style.background = 'radial-gradient(circle at 42% 36%,#312c3a,#1a1722 78%)';
      vinylLabelRef.current.style.transform = '';
    }
    if (beatTimerRef.current) {
      clearInterval(beatTimerRef.current);
      beatTimerRef.current = null;
    }
    vinylAudioStop();

    // Tell SpotifyPlayer to return home
    window.dispatchEvent(new CustomEvent('spotify-stop-on-vinyl'));
  };

  const startBeat = (p: BeatProfile) => {
    if (beatTimerRef.current) clearInterval(beatTimerRef.current);
    beatTick(p);
    beatTimerRef.current = setInterval(() => beatTick(p), 60000 / p.bpm);
  };

  const beatTick = (p: BeatProfile) => {
    // Set dynamic beat scale CSS variable for notes & parent elements to pulse in sync
    if (sceneRef.current) {
      sceneRef.current.style.setProperty('--beat-scale', (1 + 0.18 * p.energy).toFixed(3));
      setTimeout(() => {
        if (sceneRef.current) {
          sceneRef.current.style.setProperty('--beat-scale', '1');
        }
      }, 95);
    }

    if (vinylLabelRef.current) {
      vinylLabelRef.current.style.transition = 'transform .07s ease-out, background .5s';
      vinylLabelRef.current.style.transform = `scale(${(1 + 0.16 * p.energy).toFixed(3)})`;
      
      pulseTimerRef.current = setTimeout(() => {
        if (vinylLabelRef.current) {
          vinylLabelRef.current.style.transition = 'transform .26s ease-out, background .5s';
          vinylLabelRef.current.style.transform = 'scale(1)';
        }
      }, 90);
    }
    if (vinylWrapRef.current) {
      vinylWrapRef.current.style.transition = 'transform .07s ease-out';
      vinylWrapRef.current.style.transform = `scale(${(1 + 0.04 * p.energy).toFixed(3)})`;
      setTimeout(() => {
        if (vinylWrapRef.current) {
          vinylWrapRef.current.style.transition = 'transform .26s ease-out';
          vinylWrapRef.current.style.transform = 'scale(1)';
        }
      }, 90);
    }
    emitRing(p);
    
    // Notes spawning
    const n = 1 + Math.round(p.energy * 2);
    for (let i = 0; i < n; i++) {
      setTimeout(() => emitNote(p), i * (60000 / p.bpm) / (n + 1));
    }
  };

  const emitRing = (p: BeatProfile) => {
    if (!sceneRef.current || !vinylWrapRef.current) return;
    const v = vinylWrapRef.current.getBoundingClientRect();
    const sz = v.width * (0.55 + 0.25 * p.energy);
    
    const ring = document.createElement('div');
    ring.style.cssText = `position:fixed;left:${v.left + v.width / 2 - sz / 2}px;top:${v.top + v.height / 2 - sz / 2}px;width:${sz}px;height:${sz}px;border-radius:50%;border:${(1 + 2 * p.energy).toFixed(1)}px solid rgba(${p.col},${(0.35 + 0.4 * p.energy).toFixed(2)});z-index:17;pointer-events:none;animation:ringOut ${(1.4 - 0.5 * p.energy).toFixed(2)}s ease-out forwards`;
    
    sceneRef.current.appendChild(ring);
    setTimeout(() => ring.remove(), 1500);
  };

  const emitNote = (p: BeatProfile) => {
    if (!sceneRef.current || !vinylWrapRef.current) return;
    const v = vinylWrapRef.current.getBoundingClientRect();
    const glyphs = ['\u266a', '\u266b', '\u2669', '\u266c'];
    
    const note = document.createElement('div');
    note.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
    
    const x = v.left + v.width * 0.5 + (Math.random() - 0.5) * (40 + 40 * p.energy);
    const drift = (Math.random() - 0.5) * (24 + 30 * p.energy);
    const wiggle = (Math.random() - 0.5) * (30 + 20 * p.energy);
    
    // Scale rise duration based on BPM (tempo) and energy
    const baseDur = 240 / p.bpm;
    const dur = (baseDur * (1.2 - 0.4 * p.energy) + Math.random() * 0.4).toFixed(2);
    
    note.style.cssText = `position:fixed;left:${x}px;top:${v.top + 4}px;z-index:40;pointer-events:none;color:rgba(${p.col},${(0.55 + Math.random() * 0.4).toFixed(2)});font-size:${(15 + 12 * p.energy + Math.random() * 8).toFixed(0)}px;--nr:${drift}deg;--nx:${wiggle}px;animation:noteRise ${dur}s ease-out forwards`;
    
    sceneRef.current.appendChild(note);
    setTimeout(() => note.remove(), parseFloat(dur) * 1000 + 200);
  };

  // 7. Polaroid Photo printing, developing, dragging, downloading
  const seededRand = (n: number) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  const esc = (ch: string) => {
    return ch === '&' ? '&amp;' : ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch;
  };

  const renderCaption = (m: PhotoModel) => {
    const t = m.captionText || '';
    if (!m.cap) return;
    if (!t) {
      m.cap.innerHTML = '';
      return;
    }
    let html = '';
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (ch === ' ') {
        html += '<span>&nbsp;</span>';
        continue;
      }
      const rot = ((seededRand(m.seed + i) * 2 - 1) * 5.5).toFixed(2);
      const dy = ((seededRand(m.seed + i + 91) * 2 - 1) * 2.6).toFixed(2);
      const sc = (1 + (seededRand(m.seed + i + 17) * 2 - 1) * 0.09).toFixed(3);
      html += `<span style="display:inline-block;transform:rotate(${rot}deg) translateY(${dy}px) scale(${sc})">${esc(ch)}</span>`;
    }
    m.cap.innerHTML = html;
  };

  const placeCaretEnd = (el: HTMLElement) => {
    try {
      const r = document.createRange();
      r.selectNodeContents(el);
      r.collapse(false);
      const s = window.getSelection();
      if (s) {
        s.removeAllRanges();
        s.addRange(r);
      }
    } catch (e) {}
  };

  const spawnPhoto = (url: string, fromCapture?: boolean, customDuration?: number, customCaption?: string, isPreUploaded?: boolean, initialDate?: string, author?: string, link?: string) => {
    if (typeof document === 'undefined') return;
    const modelId = Math.random().toString(36).substr(2, 9);
    const isMobile = window.innerWidth < 720;
    const W = isMobile ? 150 : 196;
    const PH = Math.round(W * 1.26);
    const rect = cameraRef.current 
      ? cameraRef.current.getBoundingClientRect() 
      : { left: window.innerWidth - 200, top: window.innerHeight - 120, width: 200, bottom: window.innerHeight - 120 };
    const slotX = rect.left + rect.width / 2 - W / 2;
    const slotTopY = rect.top + 8;

    const el = document.createElement('div');
    el.style.cssText = `position:absolute;left:0;top:0;width:${W}px;background:linear-gradient(#fcf9f2,#efe9dc);padding:${Math.round(W*0.055)}px ${Math.round(W*0.055)}px ${Math.round(W*0.21)}px;border-radius:3px;box-shadow:0 20px 42px -14px rgba(0,0,0,.72),0 3px 8px rgba(0,0,0,.4);pointer-events:auto;cursor:grab;touch-action:none;will-change:transform`;
    
    const wrap = document.createElement('div');
    wrap.style.cssText = `position:relative;width:100%;aspect-ratio:1/1;overflow:hidden;background:#0b0b0d;pointer-events:none`;
    
    const img = document.createElement('img');
    img.src = url;
    img.draggable = false;
    img.style.cssText = `width:100%;height:100%;object-fit:cover;display:block;filter:${devFilter(0)}`;
    
    const chem = document.createElement('div');
    chem.style.cssText = `position:absolute;inset:0;pointer-events:none;background:linear-gradient(160deg,rgba(60,90,80,.55),rgba(40,55,80,.4));mix-blend-mode:screen`;
    
    const grain = document.createElement('div');
    grain.style.cssText = `position:absolute;inset:0;pointer-events:none;opacity:.6;mix-blend-mode:overlay;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;
    
    wrap.appendChild(img);
    wrap.appendChild(chem);
    wrap.appendChild(grain);
    
    const cap = document.createElement('div');
    cap.className = 'pol-cap';
    cap.setAttribute('contenteditable', 'true');
    cap.setAttribute('data-ph', 'type a caption…');
    cap.setAttribute('spellcheck', 'false');
    cap.style.cssText = `width:100%;min-height:1em;outline:none;text-align:center;font-family:'Shadows Into Light Two',cursive;font-size:${Math.round(W*0.135)}px;line-height:1.1;color:#1c1a1e;padding-top:${Math.round(W*0.06)}px;cursor:text`;
    
    const isTouchDevice = typeof window !== 'undefined' && (window.matchMedia('(hover: none)').matches || window.innerWidth < 720);
    const tools = document.createElement('div');
    tools.className = 'pol-tools-menu';
    tools.style.cssText = `position:absolute;top:6px;right:6px;display:flex;gap:5px;opacity:${isTouchDevice ? '1' : '0'};transition:opacity .2s`;
    
    const dl = document.createElement('div');
    dl.title = 'download';
    dl.style.cssText = `width:26px;height:26px;border-radius:13px;background:rgba(20,18,22,.85);color:#fbf8f1;display:flex;align-items:center;padding:0 8px;font-size:12px;cursor:pointer;overflow:hidden;white-space:nowrap;transition:width 0.2s cubic-bezier(0.4, 0, 0.2, 1);font-family:sans-serif;font-weight:bold;gap:4px`;
    
    const dlIcon = document.createElement('span');
    dlIcon.textContent = '↓';
    dlIcon.style.cssText = `font-size:14px;width:10px;display:flex;justify-content:center;align-items:center`;
    dl.appendChild(dlIcon);
    
    const dlText = document.createElement('span');
    dlText.textContent = 'download';
    dlText.style.cssText = `opacity:0;transition:opacity 0.12s;font-size:8px;text-transform:uppercase;letter-spacing:0.5px`;
    dl.appendChild(dlText);

    dl.addEventListener('mouseenter', () => {
      dl.style.width = '84px';
      dlText.style.opacity = '1';
    });
    dl.addEventListener('mouseleave', () => {
      dl.style.width = '26px';
      dlText.style.opacity = '0';
    });
    tools.appendChild(dl);
    
    const sh = document.createElement('div');
    sh.title = 'share to community';
    sh.style.cssText = `width:26px;height:26px;border-radius:13px;background:rgba(192,132,252,.85);color:#fbf8f1;display:flex;align-items:center;padding:0 8px;font-size:12px;cursor:pointer;overflow:hidden;white-space:nowrap;transition:width 0.2s cubic-bezier(0.4, 0, 0.2, 1);font-family:sans-serif;font-weight:bold;gap:4px`;
    
    const shIcon = document.createElement('span');
    shIcon.textContent = '↑';
    shIcon.style.cssText = `font-size:14px;width:10px;display:flex;justify-content:center;align-items:center`;
    sh.appendChild(shIcon);
    
    const shText = document.createElement('span');
    shText.textContent = 'upload';
    shText.style.cssText = `opacity:0;transition:opacity 0.12s;font-size:8px;text-transform:uppercase;letter-spacing:0.5px`;
    sh.appendChild(shText);

    sh.addEventListener('mouseenter', () => {
      sh.style.width = '72px';
      shText.style.opacity = '1';
    });
    sh.addEventListener('mouseleave', () => {
      sh.style.width = '26px';
      shText.style.opacity = '0';
    });
    tools.appendChild(sh);

    const delBtn = document.createElement('div');
    delBtn.className = 'pol-del-btn';
    delBtn.title = 'delete from desk';
    delBtn.style.cssText = `position:absolute;top:6px;left:6px;width:26px;height:26px;border-radius:13px;background:rgba(239,68,68,.85);color:#fbf8f1;display:flex;align-items:center;justify-content:center;cursor:pointer;opacity:${isTouchDevice ? '1' : '0'};transition:opacity .2s, background-color .2s;z-index:90`;
    
    const delIcon = document.createElement('span');
    delIcon.style.cssText = `width:10px;height:10px;display:flex;justify-content:center;align-items:center;line-height:1`;
    delIcon.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3 6h18"></path>
        <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>
        <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>
      </svg>
    `;
    delBtn.appendChild(delIcon);

    delBtn.addEventListener('mouseenter', () => {
      delBtn.style.backgroundColor = 'rgba(220,38,38,1)'; // Darken slightly on hover
    });
    delBtn.addEventListener('mouseleave', () => {
      delBtn.style.backgroundColor = 'rgba(239,68,68,.85)';
    });
    delBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });
    delBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      
      el.style.transition = 'opacity 0.3s, transform 0.3s';
      el.style.opacity = '0';
      el.style.transform += ' scale(0.8)';
      
      // Close the consent card if this photo is currently being published
      setConsentPhoto(current => {
        if (current && current.id === modelId) {
          setIsConsentOpen(false);
          return null;
        }
        return current;
      });
      
      setTimeout(() => {
        if (clip && clip.parentNode) {
          clip.parentNode.removeChild(clip);
        } else if (el.parentNode) {
          el.parentNode.removeChild(el);
        }
        
        photosRef.current = photosRef.current.filter(p => p.id !== modelId);
        if (photosRef.current.length === 0) {
          setHasPhotos(false);
        }
      }, 300);
    });
    
    el.appendChild(wrap);
    el.appendChild(cap);
    el.appendChild(delBtn);
    if (!isPreUploaded) {
      el.appendChild(tools);
    }

    let dateText = '';
    if (fromCapture) {
      const today = new Date();
      const dd = String(today.getDate()).padStart(2, '0');
      const mm = String(today.getMonth() + 1).padStart(2, '0');
      const yyyy = today.getFullYear();
      dateText = `${dd}/${mm}/${yyyy}`;
    } else if (initialDate) {
      dateText = initialDate;
    }

    if (dateText) {
      const dateEl = document.createElement('div');
      dateEl.className = 'pol-date';
      dateEl.style.cssText = `position:absolute;bottom:4px;right:6px;font-family:'Shadows Into Light Two',cursive;font-size:${Math.round(W*0.065)}px;color:rgba(28,26,30,0.55);cursor:pointer;user-select:none;transition:opacity 0.2s, color 0.2s;z-index:50`;
      dateEl.textContent = dateText;
      dateEl.title = 'Click to remove date';

      dateEl.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
      });
      dateEl.addEventListener('mouseenter', () => {
        dateEl.style.color = '#ef4444';
        dateEl.textContent = '× remove';
      });
      dateEl.addEventListener('mouseleave', () => {
        dateEl.style.color = 'rgba(28,26,30,0.55)';
        dateEl.textContent = dateText;
      });
      dateEl.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        dateEl.style.opacity = '0';
        model.dateText = '';
        setTimeout(() => {
          dateEl.remove();
        }, 200);
      });
      el.appendChild(dateEl);
    }

    const isCustomAuthor = author && !author.match(/^stranger_\d+$/);
    if (isCustomAuthor) {
      const nameEl = document.createElement(link ? 'a' : 'div') as HTMLAnchorElement | HTMLDivElement;
      nameEl.className = 'pol-author-name';
      nameEl.style.cssText = `position:absolute;bottom:4px;left:6px;font-family:'Shadows Into Light Two',cursive;font-size:${Math.round(W*0.065)}px;color:rgba(28,26,30,0.55);user-select:none;z-index:50;text-decoration:none;transition:color .2s`;
      nameEl.textContent = `@${author}`;
      
      if (link) {
        const anchor = nameEl as HTMLAnchorElement;
        anchor.href = link;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        anchor.style.cursor = 'pointer';
        
        anchor.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
        });
        anchor.addEventListener('mouseenter', () => {
          anchor.style.textDecoration = 'underline';
          anchor.style.color = '#1c1a1e';
        });
        anchor.addEventListener('mouseleave', () => {
          anchor.style.textDecoration = 'none';
          anchor.style.color = 'rgba(28,26,30,0.55)';
        });
      }
      
      el.appendChild(nameEl);
    }

    const roomH = PH + 80;
    el.style.top = 'auto';
    el.style.bottom = '0';
    el.style.transform = `translateY(${PH}px)`;
    
    const clip = document.createElement('div');
    clip.style.cssText = `position:fixed;left:${slotX}px;top:${slotTopY - roomH}px;width:${W}px;height:${roomH}px;overflow:hidden;pointer-events:none;z-index:15`;
    clip.appendChild(el);
    if (sceneRef.current) {
      sceneRef.current.appendChild(clip);
    }

    const model: PhotoModel = {
      id: modelId,
      el,
      wrap,
      img,
      chem,
      grain,
      cap,
      dl,
      clip,
      W,
      PH,
      slotX,
      slotTopY,
      x: slotX,
      y: slotTopY - PH,
      vx: 0,
      vy: 0,
      rot: 0,
      vr: 0,
      tx: 0,
      ty: 0,
      trot: 0,
      mode: 'print',
      printT: 0,
      printDur: customDuration || 2800,
      develop: 0,
      shake: 0,
      seed: Math.floor(Math.random() * 10000),
      captionText: customCaption || '',
      fromCapture: !!fromCapture,
      dateText: dateText
    };
    
    photosRef.current.push(model);

    if (customCaption) {
      renderCaption(model);
    }

    cap.addEventListener('pointerdown', e => e.stopPropagation());
    cap.addEventListener('focus', () => {
      cap.textContent = model.captionText || '';
      placeCaretEnd(cap);
    });
    cap.addEventListener('input', () => {
      let t = cap.textContent || '';
      if (t.length > 30) {
        t = t.slice(0, 30);
        cap.textContent = t;
        placeCaretEnd(cap);
      }
      model.captionText = t;
    });
    cap.addEventListener('blur', () => {
      renderCaption(model);
    });
    dl.addEventListener('pointerdown', e => {
      e.stopPropagation();
      downloadPhoto(model);
    });
    sh.addEventListener('pointerdown', e => {
      e.stopPropagation();
      triggerConsent(model);
    });
    el.addEventListener('mouseenter', () => {
      tools.style.opacity = '1';
      delBtn.style.opacity = '1';
    });
    el.addEventListener('mouseleave', () => {
      if (!isTouchDevice) {
        tools.style.opacity = '0';
        delBtn.style.opacity = '0';
      }
    });

    bindDrag(model);
    if (customDuration && customDuration < 2000) {
      quickPrintSound(model.printDur / 1000);
    } else {
      printSound(model.printDur / 1000);
    }
    setHasPhotos(true);
    ensureLoop();
  };

  const devFilter = (d: number) => {
    const b = (2.15 - 1.15 * d).toFixed(3);
    const c = (0.34 + 0.66 * d).toFixed(3);
    const s = (Math.min(1, d * 1.05)).toFixed(3);
    const blur = ((1 - d) * 2.6).toFixed(2);
    const sep = ((1 - d) * 0.55).toFixed(3);
    return `brightness(${b}) contrast(${c}) saturate(${s}) sepia(${sep}) blur(${blur}px)`;
  };

  const updateDevelop = (m: PhotoModel) => {
    if (m.develop < 1) {
      m.img.style.filter = devFilter(m.develop);
      m.chem.style.opacity = String((1 - m.develop) * 0.85);
      m.grain.style.opacity = String((1 - m.develop) * 0.6);
    } else if (!m.dDone) {
      m.dDone = true;
      m.img.style.filter = 'none';
      m.chem.style.opacity = '0';
      m.grain.style.opacity = '0.12';
    }
  };

  const bringFront = (m: PhotoModel) => {
    zTopRef.current = zTopRef.current + 1;
    m.el.style.zIndex = String(zTopRef.current);
  };

  const finishPrint = (m: PhotoModel) => {
    const sceneRect = sceneRef.current ? sceneRef.current.getBoundingClientRect() : { left: 0, top: 0 };
    const sx = m.slotX - sceneRect.left;
    const sy = m.slotTopY - m.PH - sceneRect.top;
    
    if (m.clip && m.clip.parentNode) {
      m.clip.parentNode.removeChild(m.clip);
    }
    m.el.style.left = '0';
    m.el.style.bottom = 'auto';
    m.el.style.top = '0';
    if (photoLayerRef.current) {
      photoLayerRef.current.appendChild(m.el);
    }
    m.x = sx;
    m.y = sy;
    m.rot = 0;
    m.el.style.transform = `translate(${sx}px,${sy}px) rotate(0deg)`;
    const containerEl = sceneRef.current;
    const cWidth = containerEl ? containerEl.clientWidth : window.innerWidth;
    const cHeight = containerEl ? containerEl.clientHeight : window.innerHeight;
    
    const isMobile = cWidth < 720;
    const targetX = isMobile ? cWidth * 0.5 : cWidth * 0.5 - 200;
    const targetY = isMobile ? cHeight - m.PH - 220 : cHeight - m.PH - 75;
    
    const isFastPrint = m.printDur < 2000;
    if (isFastPrint) {
      // Scatter around the centered desk area (bounded for ultrawide monitors)
      const scatterW = Math.min(cWidth, 1000);
      const offsetX = (cWidth - scatterW) / 2;
      m.tx = offsetX + Math.random() * (scatterW - m.W - 28) + 14;
      m.ty = Math.random() * Math.max(40, cHeight - m.PH - 28) + 14;
      m.trot = (Math.random() - 0.5) * 50; // wider rotation angles (-25 to 25 deg)
      
      // Eject upwards and spread out horizontally (like throwing papers!)
      m.vx = (Math.random() - 0.5) * 16; // horizontal spread (-8 to +8)
      m.vy = -18 - Math.random() * 8;    // strong upward velocity (-18 to -26)
      m.vr = (Math.random() - 0.5) * 15; // spinning momentum
    } else {
      m.tx = Math.min(cWidth - m.W - 14, Math.max(14, targetX - m.W * 0.5 + (Math.random() - 0.5) * 50));
      m.ty = Math.min(cHeight - m.PH - 14, Math.max(14, targetY + (Math.random() - 0.5) * 30));
      m.trot = (Math.random() - 0.5) * 11;
      
      // Gentle upward pop and settle near camera
      m.vx = (Math.random() - 0.5) * 3;
      m.vy = -6 - Math.random() * 3;     // gentle upward pop
      m.vr = (Math.random() - 0.5) * 1.5;
    }
    m.mode = 'throw';
    m.throwT = 0;
    bringFront(m);
    thunk(66, 0.13, 0.28);
    
    if (m.fromCapture) {
      m.fromCapture = false;
      setPhase('viewfinder');
      const isDemo = camLabel === 'no camera — demo frame';
      setCamLabel(isDemo ? 'no camera — demo frame' : 'tap the shutter');
      setTimeout(() => {
        showUploadHint();
      }, 1000);
    }
  };

  const ensureLoop = () => {
    if (!rafRef.current) {
      rafRef.current = requestAnimationFrame(tick);
    }
  };

  const tick = (now: number) => {
    const last = lastTimeRef.current || now;
    const dt = Math.min(40, now - last);
    lastTimeRef.current = now;
    const f = dt / 16.667;
    let active = false;
    const photos = photosRef.current || [];
    const containerEl = sceneRef.current;
    const Wd = containerEl ? containerEl.clientWidth : window.innerWidth;
    const Hd = containerEl ? containerEl.clientHeight : window.innerHeight;

    for (const m of photos) {
      if (m.mode === 'print') {
        m.printT += dt;
        const p = Math.min(1, m.printT / m.printDur);
        const e = 1 - Math.pow(1 - p, 2.6);
        m.el.style.transform = `translateY(${(m.PH * (1 - e)).toFixed(2)}px)`;
        if (p >= 1) finishPrint(m);
        active = true;
      } else if (m.mode === 'throw') {
        m.throwT = (m.throwT || 0) + dt;
        
        // Constant downward gravity acceleration
        const gravity = 0.55;
        m.vy += gravity * f;
        
        // Air resistance damping
        m.vx *= Math.pow(0.97, f);
        m.vy *= Math.pow(0.97, f);
        m.vr *= Math.pow(0.95, f);
        
        m.x += m.vx * f;
        m.y += m.vy * f;
        m.rot += m.vr * f;
        
        m.el.style.transform = `translate(${m.x}px,${m.y}px) rotate(${m.rot}deg)`;
        
        if (m.throwT >= 600) {
          m.mode = 'settle';
        }
        active = true;
      } else if (m.mode === 'settle') {
        const k = 0.05;
        m.vx = (m.vx + (m.tx - m.x) * k) * 0.85;
        m.vy = (m.vy + (m.ty - m.y) * k) * 0.85;
        m.vr = (m.vr + (m.trot - m.rot) * 0.05) * 0.85;
        m.x += m.vx * f;
        m.y += m.vy * f;
        m.rot += m.vr * f;
        
        if (Math.abs(m.tx - m.x) < 0.5 && Math.abs(m.ty - m.y) < 0.5 && Math.hypot(m.vx, m.vy) < 0.22) {
          m.mode = 'rest';
          m.rot = m.trot;
        }
        m.el.style.transform = `translate(${m.x}px,${m.y}px) rotate(${m.rot}deg)`;
        active = true;
      } else if (m.mode === 'fling') {
        m.x += m.vx * f;
        m.y += m.vy * f;
        m.rot += m.vr * f;
        m.vx *= Math.pow(0.95, f);
        m.vy *= Math.pow(0.95, f);
        m.vr *= Math.pow(0.92, f);
        
        const containerRect = containerEl ? containerEl.getBoundingClientRect() : { left: 0, top: 0 };
        const minX = -containerRect.left + 12;
        const maxX = window.innerWidth - containerRect.left - m.W - 12;
        const minY = -containerRect.top - window.scrollY + 12;
        const maxY = document.documentElement.scrollHeight - (containerRect.top + window.scrollY) - m.PH - 12;

        if (m.x < minX) {
          m.x = minX;
          m.vx = -m.vx * 0.42;
        }
        if (m.x > maxX) {
          m.x = maxX;
          m.vx = -m.vx * 0.42;
        }
        if (m.y < minY) {
          m.y = minY;
          m.vy = -m.vy * 0.42;
        }
        if (m.y > maxY) {
          m.y = maxY;
          m.vy = -m.vy * 0.42;
        }
        if (Math.hypot(m.vx, m.vy) < 0.25 && Math.abs(m.vr) < 0.15) {
          m.mode = 'rest';
        }
        m.el.style.transform = `translate(${m.x}px,${m.y}px) rotate(${m.rot}deg)`;
        active = true;
      } else if (m.mode === 'drag') {
        active = true;
      }

      if (m.develop < 1) {
        m.develop = Math.min(1, m.develop + (dt / 13000) + (m.shake * dt / 4000));
        m.shake *= Math.pow(0.9, f);
        active = true;
      }
      updateDevelop(m);
    }

    if (active) {
      rafRef.current = requestAnimationFrame(tick);
    } else {
      rafRef.current = null;
      lastTimeRef.current = null;
    }
  };

  const downloadPhoto = async (m: PhotoModel) => {
    if (typeof document === 'undefined') return;
    try {
      await (document as any).fonts.ready;
    } catch (e) {}
    
    const W = 720;
    const pad = 44;
    const imgS = W - pad * 2;
    const capH = 168;
    const H = pad + imgS + capH;
    
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#fcf9f2');
    g.addColorStop(1, '#efe9dc');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    
    const im = new Image();
    im.crossOrigin = "anonymous";
    await new Promise<void>(resolve => {
      im.onload = () => resolve();
      im.onerror = () => resolve();
      im.src = m.img.src;
    });
    
    ctx.fillStyle = '#0b0b0d';
    ctx.fillRect(pad, pad, imgS, imgS);
    try {
      ctx.drawImage(im, pad, pad, imgS, imgS);
    } catch (e) {}
    
    const text = (m.captionText || '').trim();
    if (text) {
      const fs = 58;
      ctx.fillStyle = '#1c1a1e';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.font = `${fs}px 'Shadows Into Light Two', cursive`;
      
      const widths = [];
      let total = 0;
      for (const ch of text) {
        const wch = ctx.measureText(ch).width;
        widths.push(wch);
        total += wch;
      }
      
      let x = (W - total) / 2;
      const baseY = pad + imgS + capH * 0.56;
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        const wch = widths[i];
        const rot = (seededRand(m.seed + i) * 2 - 1) * 5.5 * Math.PI / 180;
        const dy = (seededRand(m.seed + i + 91) * 2 - 1) * fs * 0.11;
        ctx.save();
        ctx.translate(x + wch / 2, baseY + dy);
        ctx.rotate(rot);
        ctx.fillText(ch, -wch / 2, 0);
        ctx.restore();
        x += wch;
      }
    }

    // Check if the card has the date element still attached
    const dateEl = m.el.querySelector('.pol-date');
    if (dateEl) {
      const dateText = dateEl.textContent || '';
      if (dateText && !dateText.includes('remove')) {
        const fsDate = 28;
        ctx.fillStyle = 'rgba(28, 26, 30, 0.55)';
        ctx.textBaseline = 'bottom';
        ctx.textAlign = 'right';
        ctx.font = `${fsDate}px 'Shadows Into Light Two', cursive`;
        ctx.fillText(dateText, W - 32, H - 24);
      }
    }

    // Check if the card has the custom author name element still attached
    const authorEl = m.el.querySelector('.pol-author-name');
    if (authorEl) {
      const authorText = authorEl.textContent || '';
      if (authorText) {
        const fsAuthor = 28;
        ctx.fillStyle = 'rgba(28, 26, 30, 0.55)';
        ctx.textBaseline = 'bottom';
        ctx.textAlign = 'left';
        ctx.font = `${fsAuthor}px 'Shadows Into Light Two', cursive`;
        ctx.fillText(authorText, 32, H - 24);
      }
    }
    
    const a = document.createElement('a');
    a.download = 'polaroid.png';
    a.href = c.toDataURL('image/png');
    a.click();
  };

  const clearDesk = () => {
    photosRef.current.forEach(m => {
      if (m.clip && m.clip.parentNode) {
        m.clip.parentNode.removeChild(m.clip);
      } else if (m.el && m.el.parentNode) {
        m.el.parentNode.removeChild(m.el);
      }
    });
    photosRef.current = [];
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTimeRef.current = null;
    setHasPhotos(false);
  };

  return (
    <div
      ref={sceneRef}
      className="relative text-[#e7a3e6] select-none mt-2"
      style={{
        width: '100vw',
        marginLeft: 'calc(-50vw + 50%)',
        height: isMobile ? (showRotaryPhone ? '480px' : '185px') : (showRotaryPhone ? '350px' : '250px')
      }}
    >

      <div 
        className="absolute z-[18]"
        style={{
          left: isMobile ? (showRotaryPhone ? '50%' : '31%') : (showRotaryPhone ? 'calc(50% - 320px)' : 'calc(50% - 280px)'),
          transform: 'translateX(-50%)',
          bottom: isMobile ? (showRotaryPhone ? '300px' : '16px') : (showRotaryPhone ? '45px' : '24px'),
          width: '252px'
        }}
      >
        <div style={{ perspective: '1500px' }}>
          <div
            ref={vinylTiltRef}
            style={{
              position: 'relative',
              transformStyle: 'preserve-3d',
              transform: isMobile && !showRotaryPhone ? 'rotateX(56deg) rotateZ(4deg) scale(0.62)' : 'rotateX(56deg) rotateZ(4deg)',
              transition: 'transform .6s cubic-bezier(.4,0,.2,1)'
            }}
          >
            {/* Shadows & Extrusions */}
            <div className="absolute left-[-8px] top-[10px] width-[268px] height-[218px] rounded-[22px] bg-black/55 blur-[22px]" style={{ width: '268px', height: '218px', transform: 'translateZ(-8px)' }} />
            {renderExtrusion(252, 210, 16, 13, 2.2, 0, '#211e29', '#08080c')}
            
            {/* Turntable Plinth */}
            <div 
              style={{
                position: 'relative',
                width: '252px',
                height: '210px',
                borderRadius: '16px',
                background: 'linear-gradient(152deg,#272430 0%,#1a1820 60%,#121017 100%)',
                border: '1px solid rgba(255,255,255,.06)',
                boxShadow: 'inset 0 2px 1px rgba(255,255,255,.06),inset 0 -8px 16px rgba(0,0,0,.55),0 6px 14px rgba(0,0,0,.4)'
              }}
            >
              {/* Platter Recess */}
              <div style={{ position: 'absolute', left: '13px', top: '13px', width: '184px', height: '184px', borderRadius: '50%', background: 'radial-gradient(circle at 50% 45%,#201f25,#0c0c10)', boxShadow: 'inset 0 0 16px rgba(0,0,0,.85),0 1px 0 rgba(255,255,255,.04)' }} />
              
              {/* Vinyl record disc */}
              <div ref={vinylWrapRef} id="vinyl-record-platter" style={{ position: 'absolute', left: '18px', top: '18px', width: '174px', height: '174px' }}>
                <div
                  ref={vinylDiscRef}
                  onClick={tapRecord}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: '50%',
                    cursor: 'pointer',
                    background: 'repeating-radial-gradient(circle at 50% 50%,#161618 0 1.5px,#0b0b0d 1.5px 3.5px),radial-gradient(circle at 40% 32%,#2b2b31,#07070a 74%)',
                    boxShadow: '0 5px 12px rgba(0,0,0,.5),inset 0 0 22px rgba(0,0,0,.6)',
                    transition: 'box-shadow 0.4s ease'
                  }}
                >
                  {/* Glossy Reflection Sheen */}
                  <div style={{ position: 'absolute', inset: '7%', borderRadius: '50%', background: 'conic-gradient(from 210deg,rgba(255,255,255,0) 0deg,rgba(255,255,255,.09) 36deg,rgba(255,255,255,0) 84deg,rgba(255,255,255,0) 360deg)', pointerEvents: 'none' }} />
                  
                  {/* Label containing cover art */}
                  <div
                    ref={vinylLabelRef}
                    style={{
                      position: 'absolute',
                      inset: '34%',
                      borderRadius: '50%',
                      background: 'radial-gradient(circle at 42% 36%,#312c3a,#1a1722 78%)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: 'inset 0 0 7px rgba(0,0,0,.6)',
                      transition: 'background .5s'
                    }}
                  >
                    <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#0a090d', boxShadow: 'inset 0 0 2px rgba(0,0,0,.9)' }} />
                  </div>
                </div>
              </div>

              {/* Tonearm */}
              <div
                ref={tonearmRef}
                style={{
                  position: 'absolute',
                  top: '8px',
                  right: '8px',
                  width: '102px',
                  height: '18px',
                  transformOrigin: 'calc(100% - 9px) 9px',
                  transform: 'rotate(40deg)',
                  transition: 'transform .9s cubic-bezier(.5,.05,.2,1)',
                  zIndex: 5,
                  pointerEvents: 'none'
                }}
              >
                <div style={{ position: 'absolute', right: 0, top: '-2px', width: '22px', height: '22px', borderRadius: '50%', background: 'radial-gradient(circle at 38% 30%,#43434c,#1c1c22)', boxShadow: '0 2px 4px rgba(0,0,0,.6)' }} />
                <div style={{ position: 'absolute', right: '8px', top: '7px', width: '86px', height: '4px', borderRadius: '2px', background: 'linear-gradient(#d4d4da,#8c8c94)', boxShadow: '0 1px 2px rgba(0,0,0,.5)' }} />
                <div style={{ position: 'absolute', left: 0, top: '3px', width: '13px', height: '11px', borderRadius: '2px', background: 'linear-gradient(#2a2a30,#15151a)' }} />
              </div>
              
              {/* Controls detail */}
              <div style={{ position: 'absolute', right: '13px', bottom: '13px', width: '28px', height: '28px', borderRadius: '50%', background: 'radial-gradient(circle at 38% 32%,#48444f,#23212a)', boxShadow: '0 2px 3px rgba(0,0,0,.55),inset 0 1px 1px rgba(255,255,255,.12)' }} />
              <div style={{ position: 'absolute', right: '50px', bottom: '18px', width: '30px', height: '8px', borderRadius: '4px', background: '#0e0d12', boxShadow: 'inset 0 1px 2px rgba(0,0,0,.85)' }} />
            </div>
          </div>
        </div>
        <div
          ref={vinylHintRef}
          className={`absolute left-0 right-0 ${isMobile && !showRotaryPhone ? 'bottom-[82%] text-[11px]' : 'bottom-[calc(100%+14px)] text-[13px]'} text-center font-semibold tracking-wider text-foreground/45 opacity-0 transition-opacity duration-300 pointer-events-none select-none`}
        >
          drag the spotify widget here
        </div>
      </div>

      {/* 5.5. Rotary Phone desk object (prototype only) */}
      {showRotaryPhone && (
        <div
          className={`absolute transition-all duration-500 ease-[cubic-bezier(0.34,1.04,0.5,1)] ${
            phoneActive ? "z-[45]" : "z-[18]"
          }`}
          style={{
            left: "50%",
            transform: "translateX(-50%)",
            bottom: isMobile ? (phoneActive ? "60px" : "160px") : "35px",
          }}
        >
          <RotaryPhone onStateChange={setPhoneActive} />
        </div>
      )}

      {/* 6. Desk Clear / Tidy up button */}
      <div
        ref={clearRef}
        onClick={clearDesk}
        className="absolute top-[-36px] right-7 text-[13px] font-semibold tracking-wide text-foreground/50 border border-foreground/15 rounded-full p-[8px_14px] cursor-pointer transition-all duration-300 hover:text-foreground hover:border-foreground/40 z-[50]"
        style={{
          opacity: hasPhotos ? 1 : 0,
          pointerEvents: hasPhotos ? 'auto' : 'none'
        }}
      >
        clean up the polaroid mess
      </div>

      {/* 7. Developing photo output layer */}
      <div ref={photoLayerRef} className="absolute inset-0 pointer-events-none z-[30]" />

      {/* 8. Polaroid Camera block */}
      <div 
        onPointerDown={onCamPointerDown}
        onPointerMove={onCamPointerMove}
        onPointerUp={onCamPointerUp}
        onPointerCancel={onCamPointerUp}
        className={`absolute ${cameraActive ? 'z-[60]' : 'z-[20]'} ${isCamDragging ? 'cursor-grabbing' : (cameraActive ? 'cursor-grab' : '')}`}
        style={{
          left: isMobile ? (showRotaryPhone ? '50%' : (cameraActive ? '50%' : '74%')) : 'auto',
          right: isMobile ? 'auto' : (cameraActive ? '28px' : (showRotaryPhone ? 'calc(50% - 310px)' : 'calc(50% - 370px)')),
          transform: isMobile 
            ? `translateX(-50%) translate3d(${camPos.x}px, ${camPos.y}px, 0)` 
            : `translate3d(${camPos.x}px, ${camPos.y}px, 0)`,
          bottom: isMobile ? (showRotaryPhone ? '20px' : (cameraActive ? '16px' : '10px')) : (cameraActive ? '24px' : (showRotaryPhone ? '45px' : '24px')),
          perspective: '1500px',
          transition: isCamDragging 
            ? 'none' 
            : 'left 0.7s cubic-bezier(0.34, 1.56, 0.64, 1), right 0.7s cubic-bezier(0.34, 1.56, 0.64, 1), bottom 0.7s cubic-bezier(0.34, 1.56, 0.64, 1), transform 0.7s cubic-bezier(0.34, 1.56, 0.64, 1)',
          touchAction: cameraActive ? 'none' : 'auto'
        }}
      >
        <div
          ref={camTiltRef}
          style={{
            position: 'relative',
            width: '200px',
            height: '244px',
            transformStyle: 'preserve-3d',
            transform: REST_TILT,
            transition: 'transform .7s cubic-bezier(.34,1.06,.5,1)'
          }}
        >
          {/* Shadow & Extrusions */}
          <div className="absolute left-[-14px] top-[14px] rounded-[22px] bg-black/55 blur-[22px]" style={{ width: '228px', height: '262px', transform: 'translateZ(-12px)' }} />
          <div
            ref={flipInnerRef}
            style={{
              position: 'relative',
              width: '200px',
              height: '244px',
              transformStyle: 'preserve-3d',
              transition: 'transform .8s cubic-bezier(.6,.02,.15,1)'
            }}
          >
            {renderExtrusion(200, 244, 18, 12, 1, 6, '#ece5d4', '#ddd4bf')}

            {/* A. Front Face */}
            <div
              ref={cameraRef}
              onClick={tapCamera}
              className="absolute inset-0 bg-gradient-to-br from-[#f7f4ec] via-[#ece6d8] to-[#ddd5c4] border border-black/15 shadow-[inset_0_2px_1px_rgba(255,255,255,0.7),inset_0_-2px_5px_rgba(0,0,0,0.06)] hover:translate-z-[16px] hover:translate-y-[-5px] transition-transform duration-350 cursor-pointer"
              style={{
                borderRadius: '18px',
                transform: 'translateZ(8px)',
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
              }}
            >
              {/* Rainbow Stripe */}
              <div className="absolute left-3.5 top-4 bottom-7.5 w-3.25 rounded-sm bg-gradient-to-b from-[#2c9fd6] via-[#54b85a] to-[#df4e39] shadow-[inset_0_0_2px_rgba(0,0,0,0.25),0_1px_1px_rgba(0,0,0,0.1)]" style={{ width: '13px', bottom: '30px' }} />
              {/* Viewfinder bump */}
              <div className="absolute top-3.25 left-1/2 -translate-x-[26%] w-5 h-2.75 rounded-sm bg-[#16151a] shadow-[inset_0_0_3px_rgba(255,255,255,0.12)]" style={{ width: '20px', height: '11px' }} />
              {/* Flash window */}
              <div className="absolute top-4 right-4 w-9 h-3.75 rounded-sm bg-gradient-to-b from-[#dfe6ea] to-[#aeb7bd] border border-black/18 shadow-[inset_0_1px_2px_rgba(255,255,255,0.6)]" style={{ width: '36px', height: '15px' }} />
              {/* Led Dot */}
              <div className="absolute top-[19px] right-[58px] w-1.5 h-1.5 rounded-full bg-[#e0503a] shadow-[0_0_5px_rgba(224,80,58,0.7)]" style={{ width: '6px', height: '6px' }} />
              
              {/* Lens */}
              <div className="absolute top-7.5 left-1/2 -translate-x-[22%] w-[92px] h-[92px] rounded-full bg-radial from-[#34343a] via-[#16161a_58%] to-[#09090c] border-2 border-[#0c0c0e] shadow-[0_6px_12px_rgba(0,0,0,0.5),inset_0_2px_7px_rgba(255,255,255,0.1),inset_0_-5px_12px_rgba(0,0,0,0.7)]" style={{ top: '30px' }}>
                <div className="absolute inset-[11px] rounded-full bg-radial from-[#52525a] to-[#222226_72%] shadow-[inset_0_0_9px_rgba(0,0,0,0.75)]" />
                <div className="absolute inset-[23px] rounded-full bg-radial from-[#3d4f6e] to-[#0b0f18_70%]" />
                <div className="absolute inset-[23px] rounded-full bg-radial from-[rgba(231,163,230,0.45)] to-[rgba(231,163,230,0)_55%] animate-[lensGlow_3.6s_ease-in-out_infinite]" />
                <div className="absolute top-8.5 left-7.5 w-3.25 h-3.25 rounded-full bg-white/40 blur-[1.5px]" style={{ top: '34px', left: '30px', width: '13px', height: '13px' }} />
              </div>
              
              {/* Shutter */}
              <div className="absolute bottom-7.5 right-5.5 w-5.5 h-5.5 rounded-full bg-radial from-[#ff6b54] to-[#c5331f] border border-black/30 shadow-[0_2px_4px_rgba(0,0,0,0.4),inset_0_1px_2px_rgba(255,255,255,0.4)]" style={{ bottom: '30px', right: '22px', width: '22px', height: '22px' }} />
              
              {/* Wordmark */}
              <div className="absolute left-[18px] bottom-3.5 text-[8px] tracking-[3px] font-bold text-black/40 uppercase font-sans" style={{ bottom: '14px' }}>
                instant
              </div>
              {/* Film slot */}
              <div className="absolute bottom-[7px] left-4 w-[168px] h-1.5 rounded-sm bg-[#0a0a0c] shadow-[inset_0_2px_3px_rgba(0,0,0,0.9),0_1px_0_rgba(255,255,255,0.4)]" style={{ left: '16px' }} />
            </div>

            {/* B. Back Face (Selfie Viewfinder screen) */}
            <div
              ref={backRef}
              className="absolute inset-0 bg-gradient-to-br from-[#f5f1e8] via-[#e7e0d1] to-[#d6cdbb] border border-black/16 shadow-[inset_0_2px_1px_rgba(255,255,255,0.7),inset_0_-2px_5px_rgba(0,0,0,0.08)] transition-opacity duration-200"
              style={{
                borderRadius: '18px',
                transform: 'rotateY(180deg) translateZ(8px)',
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                opacity: 0,
                overflow: 'hidden'
              }}
            >
              <div className="absolute top-[23px] left-[23px] w-[154px] h-[154px] rounded-lg bg-[#0a0a0e] p-[5px] shadow-[inset_0_2px_9px_rgba(0,0,0,0.9),0_1px_0_rgba(255,255,255,0.55)] border border-black/50">
                <div className="relative w-full h-full rounded-[3px] overflow-hidden bg-[#05050a]">
                  
                  {/* Mode 1: Live Viewfinder */}
                  {lcdMode === 'live' && (
                    <>
                      {cameraPermission === 'denied' ? (
                        <div 
                          onClick={(e) => {
                            e.stopPropagation();
                            openViewfinder();
                          }}
                          className={`absolute inset-0 bg-[#0c0b0f] flex flex-col items-center justify-center p-3 text-center cursor-pointer select-none hover:bg-[#16141a] transition-colors ${retryFailed ? 'wiggle-shake' : ''}`}
                        >
                          <Lock className="w-5 h-5 text-[#ff4b3a] mb-1.5 animate-pulse" />
                          <span className="text-[8px] font-extrabold tracking-wider text-white/90 uppercase">Camera Blocked</span>
                          <span className="text-[6.25px] leading-[1.3] text-white/60 mt-1 font-medium max-w-[125px] mb-2">
                            Click the lock/camera icon in your address bar to allow access.
                          </span>
                          {retryFailed ? (
                            <span className="text-[5.5px] font-bold text-white uppercase tracking-wider bg-[#ff4b3a] px-2 py-0.5 rounded shadow-sm">
                              Still Blocked! 🔒
                            </span>
                          ) : (
                            <span className="text-[5.5px] font-bold text-[#c084fc]/95 uppercase tracking-wider bg-white/5 px-2 py-0.5 rounded shadow-sm">
                              Tap to try again
                            </span>
                          )}
                        </div>
                      ) : (
                        <video ref={videoRef} autoPlay playsInline muted className={`absolute inset-0 w-full h-full object-cover scale-x-[-1] transition-[filter] duration-300 ${isBW ? 'grayscale' : ''}`} />
                      )}
                      <div ref={flashRef} className="absolute inset-0 bg-white opacity-0 pointer-events-none" />
                      <div className="absolute inset-0 pointer-events-none bg-gradient-to-b from-white/10 via-transparent to-black/24" />
                      <div className="absolute inset-0 pointer-events-none bg-[repeating-linear-gradient(0deg,rgba(0,0,0,0.13)_0_1px,rgba(0,0,0,0)_1px_3px)] opacity-40" />
                      <div className="absolute inset-0 pointer-events-none shadow-[inset_0_0_20px_rgba(0,0,0,0.65)]" />
                      
                      {/* REC indicator */}
                      {cameraPermission === 'granted' && (
                        <div className="absolute top-[6px] left-[7px] flex items-center gap-[4px]">
                          <div className="w-[6px] h-[6px] rounded-full bg-[#ff4b3a] shadow-[0_0_6px_rgba(255,75,58,0.9)] animate-[recBlink_1.4s_steps(1)_infinite]" />
                          <span className="text-[8px] font-bold tracking-wider text-white/85">REC</span>
                        </div>
                      )}
                      
                      {/* Flip button in top-right */}
                      {cameraPermission === 'granted' && (
                        <div 
                          onClick={(e) => {
                            e.stopPropagation();
                            flipCamera();
                          }}
                          onPointerDown={(e) => e.stopPropagation()}
                          className="absolute top-[6px] right-[8px] text-[8px] font-bold tracking-wider text-white/75 bg-white/10 hover:bg-white/20 active:scale-95 transition-all p-[2px_6px] rounded cursor-pointer select-none"
                        >
                          ⇄ FLIP
                        </div>
                      )}
                      
                      {/* Mode selector: Color / B&W */}
                      {cameraPermission === 'granted' && (
                        <div 
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsBW(prev => !prev);
                          }}
                          onPointerDown={(e) => e.stopPropagation()}
                          className="absolute bottom-[6px] left-[7px] flex items-center gap-[4px] text-[8px] font-bold tracking-wider text-white/75 bg-white/10 hover:bg-white/20 active:scale-95 transition-all p-[2px_6px] rounded cursor-pointer select-none"
                        >
                          <span className={isBW ? "text-white/45" : "text-[#54b85a]"}>COLOR</span>
                          <span className="text-white/30">/</span>
                          <span className={isBW ? "text-[#ff6f58]" : "text-white/45"}>B&W</span>
                        </div>
                      )}

                      {/* Demo label if applicable */}
                      {camLabel.includes('demo') && (
                        <div className="absolute bottom-[6px] right-[8px] text-[8px] font-bold text-white/40 tracking-wider">
                          DEMO
                        </div>
                      )}
                    </>
                  )}

                   {/* Mode 2: Gallery Carousel */}
                  {lcdMode === 'gallery' && (
                    <div 
                      onClick={showGalleryHint}
                      className="absolute inset-0 bg-[#0e0d12] text-white cursor-pointer"
                    >
                      <img 
                        src={galleryPhotos[galleryIndex].url} 
                        alt="" 
                        className="absolute inset-0 w-full h-full object-cover" 
                      />
                      
                      {/* Dark gradient overlay for caption readability */}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-1.5 pt-4 flex flex-col gap-0.5 select-none text-left">
                        <span className="text-[7.5px] font-semibold text-white tracking-wide truncate">
                          @{galleryPhotos[galleryIndex].author} • <span className="opacity-60 text-[6.5px]">{galleryPhotos[galleryIndex].timestamp}</span>
                        </span>
                        <span className="text-[8px] italic text-[#f3e8ff] leading-tight line-clamp-2">
                          "{galleryPhotos[galleryIndex].caption}"
                        </span>
                      </div>

                      {/* Header overlay */}
                      <div className="absolute top-1.5 left-1.5 bg-black/60 backdrop-blur-sm px-1.5 py-0.5 rounded text-[5.5px] font-bold text-[#c084fc] border border-[#c084fc]/20 select-none">
                        GALLERY {galleryIndex + 1}/{galleryPhotos.length}
                      </div>

                      {/* Print button overlay */}
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          printAllGallery();
                        }}
                        onPointerDown={(e) => e.stopPropagation()}
                        className="absolute top-1.5 right-1.5 bg-black/85 backdrop-blur-sm px-1.5 py-0.5 rounded text-[5.5px] font-bold text-[#e7a3e6] border border-[#e7a3e6]/30 hover:bg-[#e7a3e6]/20 hover:text-white transition-all active:scale-95 cursor-pointer flex items-center gap-0.5 z-10 animate-pulse"
                      >
                        🖨️ PRINT ALL
                      </button>

                      {/* Interactive next/prev overlays on left & right sides of LCD */}
                      <div 
                        onClick={(e) => {
                          e.stopPropagation();
                          setGalleryIndex(prev => (prev > 0 ? prev - 1 : galleryPhotos.length - 1));
                          clickSound();
                        }}
                        onPointerDown={(e) => e.stopPropagation()}
                        className="absolute left-0 top-0 bottom-0 w-6 flex items-center justify-center bg-gradient-to-r from-black/35 to-transparent cursor-pointer opacity-70 hover:opacity-100 transition-opacity duration-200"
                      >
                        <span className="text-[8px] text-white/95">◀</span>
                      </div>
                      
                      <div 
                        onClick={(e) => {
                          e.stopPropagation();
                          setGalleryIndex(prev => (prev < galleryPhotos.length - 1 ? prev + 1 : 0));
                          clickSound();
                        }}
                        onPointerDown={(e) => e.stopPropagation()}
                        className="absolute right-0 top-0 bottom-0 w-6 flex items-center justify-center bg-gradient-to-l from-black/35 to-transparent cursor-pointer opacity-70 hover:opacity-100 transition-opacity duration-200"
                      >
                        <span className="text-[8px] text-white/95">▶</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Custom Physical Toggle Switch (LIVE / GALLERY) */}
              <div 
                className="absolute bottom-[42px] left-[15px] right-[15px] h-[16px] flex items-center justify-center gap-3.5 z-30 select-none"
                onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
              >
                <span 
                  onClick={() => { setLcdMode('live'); clickSound(); }}
                  className="text-[6.5px] font-extrabold font-mono transition-colors duration-150 cursor-pointer"
                  style={{ color: lcdMode === 'live' ? '#e0503a' : '#65615a' }}
                >
                  LIVE
                </span>

                {/* Slider Track */}
                <div 
                  onClick={(e) => {
                    e.stopPropagation();
                    setLcdMode(prev => prev === 'live' ? 'gallery' : 'live');
                    clickSound();
                  }}
                  style={{
                    width: '36px',
                    height: '10px',
                    background: '#121115',
                    borderRadius: '5px',
                    border: '1px solid rgba(255,255,255,0.1)',
                    boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.8)',
                    position: 'relative',
                    cursor: 'pointer',
                  }}
                >
                  {/* Sliding Knob */}
                  <div 
                    style={{
                      width: '14px',
                      height: '8px',
                      background: 'linear-gradient(#ece6d8, #cdc4af)',
                      borderRadius: '4px',
                      border: '1.5px solid #16151a',
                      boxShadow: '0 1px 2.5px rgba(0,0,0,0.65)',
                      position: 'absolute',
                      top: '0px',
                      left: lcdMode === 'live' ? '1px' : '19px',
                      transition: 'left 0.18s cubic-bezier(0.25, 1, 0.5, 1)',
                    }}
                  />
                </div>

                <span 
                  onClick={() => { setLcdMode('gallery'); clickSound(); }}
                  className="text-[6.5px] font-extrabold font-mono transition-colors duration-150 cursor-pointer"
                  style={{ color: lcdMode === 'gallery' ? '#9c66d9' : '#65615a' }}
                >
                  GALLERY
                </span>
              </div>
              
              {/* Back Face Button deck */}
              <div className="absolute left-0 right-0 bottom-0 h-[40px] flex items-center justify-between px-[15px]">
                <div 
                  onClick={(e) => {
                    e.stopPropagation();
                    if (cameraPermission === 'denied') {
                      openViewfinder();
                      return;
                    }
                    if (cameraPermission !== 'granted' || lcdMode !== 'live') return;
                    enterFullscreen();
                  }}
                  onPointerDown={(e) => e.stopPropagation()}
                  className={`w-[28px] h-[28px] rounded-[6px] bg-gradient-to-b from-[#f4efe4] to-[#d4ccba] border border-black/24 shadow-[0_2px_3px_rgba(0,0,0,0.32),inset_0_1px_1px_rgba(255,255,255,0.85),inset_0_-2px_3px_rgba(0,0,0,0.16)] flex items-center justify-center text-[#34302a] text-[13px] font-bold active:translate-y-[1.5px] active:shadow-[0_1px_1px_rgba(0,0,0,0.3),inset_0_1px_3px_rgba(0,0,0,0.25)] ${(cameraPermission === 'granted' || cameraPermission === 'denied') && lcdMode === 'live' ? 'cursor-pointer opacity-100' : 'cursor-not-allowed opacity-40 pointer-events-none'}`}
                >
                  ⤢
                </div>
                
                <div 
                  onClick={(e) => {
                    e.stopPropagation();
                    if (cameraPermission === 'denied') {
                      openViewfinder();
                      return;
                    }
                    if (cameraPermission !== 'granted' || lcdMode !== 'live') return;
                    capture();
                  }} 
                  onPointerDown={(e) => e.stopPropagation()}
                  className={`w-[36px] h-[36px] rounded-full bg-radial from-[#ff6f58] to-[#c2311d] border-2 border-[#efe7d8] shadow-[0_3px_6px_rgba(0,0,0,0.42),inset_0_1px_2px_rgba(255,255,255,0.5),0_0_0_2px_rgba(0,0,0,0.2)] active:scale-[0.88] transition-transform ${(cameraPermission === 'granted' || cameraPermission === 'denied') && lcdMode === 'live' ? 'cursor-pointer opacity-100' : 'cursor-not-allowed opacity-40 pointer-events-none'}`}
                />
                
                <div 
                  onClick={(e) => {
                    e.stopPropagation();
                    closeViewfinder();
                  }} 
                  onPointerDown={(e) => e.stopPropagation()}
                  className="w-[28px] h-[28px] rounded-[6px] bg-gradient-to-b from-[#f4efe4] to-[#d4ccba] border border-black/24 shadow-[0_2px_3px_rgba(0,0,0,0.32),inset_0_1px_1px_rgba(255,255,255,0.85),inset_0_-2px_3px_rgba(0,0,0,0.16)] flex items-center justify-center text-[#34302a] text-[11px] font-bold cursor-pointer active:translate-y-[1.5px]"
                >
                  ✕
                </div>
              </div>

            </div>
          </div>
        </div>

        {/* Gallery Print All Hint */}
        <div 
          ref={galleryHintRef} 
          className="absolute left-0 right-0 bottom-[calc(100%+76px)] text-center text-[13px] font-semibold tracking-wider text-foreground/45 opacity-0 transition-opacity duration-300 pointer-events-none select-none"
        >
          click on "🖨️Print all" button for a better viewing experience
        </div>

        {/* Upload Hint */}
        <div 
          ref={uploadHintRef} 
          className="absolute left-0 right-0 bottom-[calc(100%+76px)] text-center text-[13px] font-semibold tracking-wider text-foreground/45 opacity-0 transition-opacity duration-300 pointer-events-none select-none px-4"
        >
          you look nice today! now, pls click "upload" on the photo to share it with me ✨
        </div>
      </div>

      {/* 9. Fullscreen viewfinder overlay */}
      {fullscreen && (
        <div className="fixed inset-0 z-[70] bg-[#08070a] overflow-hidden w-screen h-screen flex items-center justify-center p-4">
          <div className="relative w-[85vw] max-w-[600px] md:max-w-[75vh] aspect-square rounded-2xl overflow-hidden border border-white/10 shadow-2xl bg-black">
            <video ref={fsVideoRef} autoPlay playsInline muted className={`absolute inset-0 w-full h-full object-cover scale-x-[-1] transition-[filter] duration-300 ${isBW ? 'grayscale' : ''}`} />
            <div ref={fsFlashRef} className="absolute inset-0 bg-white opacity-0 pointer-events-none" />
            <div className="absolute inset-0 pointer-events-none shadow-[inset_0_0_80px_rgba(0,0,0,0.65)]" />
            <div className="absolute inset-0 pointer-events-none bg-[repeating-linear-gradient(0deg,rgba(0,0,0,0.07)_0_1px,rgba(0,0,0,0)_1px_3px)] opacity-50" />
          </div>
          
          <div className="absolute top-0 inset-x-0 p-[clamp(16px,3vh,28px)_clamp(18px,4vw,40px)] flex items-center justify-between z-10">
            <div className="flex items-center gap-[8px]">
              <div className="w-[9px] h-[9px] rounded-full bg-[#ff4b3a] shadow-[0_0_8px_rgba(255,75,58,0.9)] animate-[recBlink_1.4s_steps(1)_infinite]" />
              <span className="text-[13px] font-extrabold tracking-widest text-white/90">REC</span>
            </div>
            
            <div onClick={exitFullscreen} className="flex items-center gap-[8px] p-[9px_16px] rounded-lg bg-[#141218]/55 border border-white/18 text-white text-[13px] font-semibold tracking-wide cursor-pointer backdrop-blur-md hover:bg-[#1c1a22]/70 transition-colors">
              ⤡ minimize
            </div>
          </div>

          {/* Fullscreen Mode selector (Color / B&W) */}
          <div 
            onClick={(e) => {
              e.stopPropagation();
              setIsBW(prev => !prev);
            }}
            className="absolute bottom-[clamp(36px,6vh,60px)] left-[calc(50%-110px)] -translate-x-1/2 z-10 p-[10px_16px] rounded-full bg-black/60 border border-white/15 text-white/95 text-[12px] font-bold tracking-wider cursor-pointer backdrop-blur-md hover:bg-black/80 transition-all active:scale-95 select-none"
          >
            <span className={isBW ? "text-white/40" : "text-[#54b85a]"}>COLOR</span>
            <span className="mx-1.5 text-white/20">|</span>
            <span className={isBW ? "text-[#ff6f58]" : "text-white/40"}>B&W</span>
          </div>

          <div
            onClick={capture}
            className="absolute bottom-[clamp(28px,5vh,52px)] left-1/2 -translate-x-1/2 rounded-full bg-radial from-[#ff6f58] to-[#c2311d] border-4 border-white/85 cursor-pointer shadow-[0_8px_26px_rgba(0,0,0,0.55),inset_0_2px_4px_rgba(255,255,255,0.5),0_0_0_6px_rgba(255,255,255,0.12)] active:scale-90 transition-transform z-10"
            style={{
              width: 'clamp(68px,10vw,88px)',
              height: 'clamp(68px,10vw,88px)',
            }}
          />

          {/* Fullscreen Flip button */}
          <div 
            onClick={(e) => {
              e.stopPropagation();
              flipCamera();
            }}
            className="absolute bottom-[clamp(36px,6vh,60px)] right-[calc(50%-110px)] translate-x-1/2 z-10 p-[10px_18px] rounded-full bg-black/60 border border-white/15 text-white/95 text-[12px] font-bold tracking-wider cursor-pointer backdrop-blur-md hover:bg-black/80 transition-all active:scale-95 select-none"
          >
            ⇄ FLIP
          </div>
        </div>
      )}



      {/* Consent Flow Card Dialog */}
      <AnimatePresence>
        {isConsentOpen && consentPhoto && (
          <motion.div
            ref={consentCardRef}
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={{ type: "spring", duration: 0.4 }}
            className="absolute bg-gradient-to-b from-[#fcf9f2] to-[#efe9dc] border-2 border-[#1c1a1e]/10 p-5 rounded-xl flex flex-col gap-4 shadow-[0_15px_35px_rgba(0,0,0,0.3)] z-[150] text-center text-[#1c1a1e]"
            style={{
              width: '210px',
              left: isMobile
                ? Math.max(10, Math.min(window.innerWidth - 230, consentPhoto.x))
                : consentPhoto.x + consentPhoto.W + 12,
              top: isMobile
                ? Math.max(10, consentPhoto.y + 20)
                : Math.max(10, consentPhoto.y - 20),
            }}
          >
            <div className="flex flex-col gap-1.5">
              <h3 className="text-lg font-bold leading-tight font-['Shadows_Into_Light_Two']">
                Upload to community gallery?
              </h3>
              <p className="text-[10px] text-[#1c1a1e]/85 leading-relaxed text-left font-sans">
                This will publish your polaroid to the community gallery, letting other visitors view it.
              </p>

              {/* Author name input field */}
              <div className="flex flex-col gap-1 mt-1 text-left font-sans">
                <label className="text-[8px] uppercase tracking-wider text-[#1c1a1e]/60 font-semibold">Your Name (optional)</label>
                <input
                  type="text"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="stranger_42"
                  maxLength={15}
                  className="w-full bg-[#1c1a1e]/5 border border-[#1c1a1e]/15 text-[#1c1a1e] px-3 py-1 rounded-lg text-xs outline-none focus:border-[#1c1a1e]/30 font-mono text-center placeholder:opacity-40"
                />
              </div>

              {/* Author link input field */}
              <div className="flex flex-col gap-1 mt-0.5 text-left font-sans">
                <label className="text-[8px] uppercase tracking-wider text-[#1c1a1e]/60 font-semibold">Your Link (optional)</label>
                <input
                  type="url"
                  value={authorLink}
                  onChange={(e) => setAuthorLink(e.target.value)}
                  placeholder="https://yourwebsite.com"
                  className="w-full bg-[#1c1a1e]/5 border border-[#1c1a1e]/15 text-[#1c1a1e] px-3 py-1 rounded-lg text-xs outline-none focus:border-[#1c1a1e]/30 font-mono text-center placeholder:opacity-40"
                />
              </div>

              <div className="bg-[#1c1a1e]/5 p-2 rounded-lg border border-[#1c1a1e]/5 text-[8.5px] text-[#1c1a1e]/75 leading-relaxed text-left flex gap-1.5 mt-1 font-sans">
                <Lock className="w-3 h-3 text-[#1c1a1e]/60 shrink-0 mt-0.5" />
                <span>
                  Only the photo and the caption you wrote are public.
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-1.5 font-sans">
              <button
                onClick={() => handlePublishConsent(true)}
                className="w-full bg-[#1c1a1e] hover:bg-[#2c2a2e] text-[#fbf8f1] font-semibold py-2 rounded-lg transition-colors cursor-pointer text-xs"
              >
                Yes, publish to the community gallery
              </button>
              <button
                onClick={() => handlePublishConsent(false)}
                className="w-full bg-[#1c1a1e]/10 hover:bg-[#1c1a1e]/20 text-[#1c1a1e] font-semibold py-2 rounded-lg transition-colors cursor-pointer text-xs"
              >
                Keep Private
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Simulated Upload Status Toasts */}
      <AnimatePresence>
        {simulatedStatus === "published" && (
          <motion.div
            initial={{ opacity: 0, y: -20, x: 20 }}
            animate={{ opacity: 1, y: 0, x: 0 }}
            exit={{ opacity: 0, y: -20, x: 20 }}
            className="fixed top-24 right-6 z-[80] bg-[#f0f9eb] border-2 border-[#2b5d27] p-4 rounded-none text-xs text-[#2b5d27] max-w-xs flex items-start gap-3 shadow-[4px_4px_0px_0px_#2b5d27] font-mono"
          >
            <span className="text-sm select-none leading-none mt-0.5">✓</span>
            <div className="text-left leading-relaxed">
              <strong className="block text-[#1c3a19] mb-1 text-[13px]">SUCCESS!</strong>
              Your polaroid has been added to the Community Gallery. Switch the camera to "GALLERY" mode to see it.
            </div>
          </motion.div>
        )}
        {simulatedStatus === "private" && (
          <motion.div
            initial={{ opacity: 0, y: -20, x: 20 }}
            animate={{ opacity: 1, y: 0, x: 0 }}
            exit={{ opacity: 0, y: -20, x: 20 }}
            className="fixed top-24 right-6 z-[80] bg-[#fdfaf2] border-2 border-[#4b3c2a] p-4 rounded-none text-xs text-[#4b3c2a] max-w-xs flex items-start gap-3 shadow-[4px_4px_0px_0px_#4b3c2a] font-mono"
          >
            <span className="text-sm select-none leading-none mt-0.5">🔒</span>
            <div className="text-left leading-relaxed">
              <strong className="block text-[#2f251a] mb-1 text-[13px]">SAVED PRIVATELY.</strong>
              Photo is stored only on your local device.
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 10. Global Custom CSS Animations in style tag */}
      <style dangerouslySetInnerHTML={{
        __html: `
          @keyframes lensGlow {
            0%, 100% { opacity: 0.45; }
            50% { opacity: 0.85; }
          }
          @keyframes recBlink {
            0%, 50% { opacity: 1; }
            51%, 100% { opacity: 0.12; }
          }
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
          @keyframes noteRise {
            0% { opacity: 0; transform: translateY(0) translateX(0) rotate(0deg) scale(calc(var(--beat-scale, 1) * 0.6)); }
            16% { opacity: 1; }
            50% { transform: translateY(-46px) translateX(var(--nx, 10px)) rotate(calc(var(--nr, 8deg) * 0.5)) scale(calc(var(--beat-scale, 1) * 1)); }
            100% { opacity: 0; transform: translateY(-92px) translateX(calc(var(--nx, 10px) * -0.5)) rotate(var(--nr, 8deg)) scale(calc(var(--beat-scale, 1) * 1.25)); }
          }
          @keyframes ringOut {
            0% { opacity: 0.45; transform: scale(0.35); }
            100% { opacity: 0; transform: scale(1.9); }
          }
          .wiggle-shake {
            animation: shake 0.15s ease-in-out 3;
          }
          @keyframes shake {
            0%, 100% { transform: translateX(0); }
            25% { transform: translateX(-3px); }
            75% { transform: translateX(3px); }
          }
          .pol-cap:empty:before {
            content: attr(data-ph);
            color: rgba(20,18,22,.32);
          }
          .pol-cap:focus:empty:before {
            content: '';
          }
        `
      }} />
    </div>
  );
}

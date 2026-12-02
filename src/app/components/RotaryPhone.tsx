"use client";

import { useEffect, useRef, useState, useCallback } from "react";

interface RotaryPhoneProps {
  onStateChange?: (active: boolean) => void;
  className?: string;
}

export default function RotaryPhone({ onStateChange, className = "" }: RotaryPhoneProps) {
  const [active, setActive] = useState(false);
  const activeRef = useRef(false);

  useEffect(() => {
    activeRef.current = active;
    if (onStateChange) onStateChange(active);
  }, [active, onStateChange]);

  // References
  const sceneRef = useRef<HTMLDivElement>(null);
  const phoneTiltRef = useRef<HTMLDivElement>(null);
  const dialAssemblyRef = useRef<HTMLDivElement>(null);
  const numberPlateRef = useRef<HTMLDivElement>(null);
  const fingerWheelRef = useRef<HTMLDivElement>(null);
  const fingerStopRef = useRef<HTMLDivElement>(null);
  const handsetRef = useRef<HTMLDivElement>(null);
  const handsetCueRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const readoutRef = useRef<HTMLDivElement>(null);
  const numberRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);

  // Audio Context Ref
  const actxRef = useRef<AudioContext | null>(null);
  const toneNodesRef = useRef<{ g: GainNode; os: OscillatorNode[] } | null>(null);

  // Mutable Instance Variables
  const stateRef = useRef({
    num: "",
    offHook: false,
    returning: false,
    dragging: false,
    moved: false,
    queuedDigit: null as number | null,
    rot: 0,
    maxRot: 0,
    dragDigit: 0,
    lastAng: 0,
    lastClickStep: 0,
    grabHole: null as HTMLElement | null,
    raf: null as number | null,
    connectAnim: null as NodeJS.Timeout | null,
    toneT: null as NodeJS.Timeout | null,
  });

  const REST_TILT = "rotateX(62deg) rotateZ(-7deg) scale(.62)";
  const UP_TILT = "rotateX(6deg) rotateZ(0deg) scale(1)";

  // Dial Geometry Constants
  const ST = 118;
  const UNIT = 30;
  const CX = 84;
  const CY = 84;
  const HOLE_R = 56;
  const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];

  const digN = (d: number) => (d === 0 ? 10 : d);
  const holeAngle = (d: number) => ST - digN(d) * UNIT;

  const polar = (ang: number, r: number) => {
    const a = (ang * Math.PI) / 180;
    return {
      x: CX + r * Math.sin(a),
      y: CY - r * Math.cos(a),
    };
  };

  /* ==================== Audio Synthesizer ==================== */
  const ensureAudio = useCallback(() => {
    if (!actxRef.current) {
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        actxRef.current = new AudioCtx();
      } catch (e) {
        console.error("Web Audio initialization error:", e);
      }
    }
    if (actxRef.current && actxRef.current.state === "suspended") {
      actxRef.current.resume();
    }
    return actxRef.current;
  }, []);

  const stopTone = useCallback(() => {
    const ctx = actxRef.current;
    if (toneNodesRef.current && ctx) {
      const { g, os } = toneNodesRef.current;
      try {
        g.gain.cancelScheduledValues(ctx.currentTime);
        g.gain.setValueAtTime(g.gain.value, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
      } catch {}
      setTimeout(() => {
        os.forEach((o) => {
          try {
            o.stop();
          } catch {}
        });
      }, 160);
      toneNodesRef.current = null;
    }
  }, []);

  const noise = useCallback((dur: number, freq: number, q: number, gain: number, when: number) => {
    const ctx = actxRef.current;
    if (!ctx) return;
    const n = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const da = buf.getChannelData(0);
    for (let i = 0; i < n; i++) da[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = ctx.createBufferSource();
    s.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = freq;
    bp.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(gain, when + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    s.connect(bp);
    bp.connect(g);
    g.connect(ctx.destination);
    s.start(when);
    s.stop(when + dur);
  }, []);

  const tone = useCallback((freq: number, dur: number, gain: number, when?: number, type: OscillatorType = "sine") => {
    const ctx = actxRef.current;
    if (!ctx) return;
    const t = when || ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
    g.gain.setValueAtTime(gain, t + dur - 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }, []);

  const click = useCallback(() => {
    const ctx = ensureAudio();
    if (!ctx) return;
    const t = ctx.currentTime;
    noise(0.018, 2400, 1.4, 0.4, t);
    tone(150, 0.03, 0.18, t, "square");
  }, [ensureAudio, noise, tone]);

  const pickupSound = useCallback(() => {
    const ctx = ensureAudio();
    if (!ctx) return;
    const t = ctx.currentTime;
    noise(0.05, 500, 0.7, 0.18, t);
    tone(240, 0.05, 0.16, t + 0.02, "sine");
  }, [ensureAudio, noise, tone]);

  const dialTone = useCallback(() => {
    const ctx = ensureAudio();
    if (!ctx) return;
    stopTone();
    const g = ctx.createGain();
    g.gain.value = 0.0001;
    g.connect(ctx.destination);
    const t = ctx.currentTime;
    g.gain.exponentialRampToValueAtTime(0.045, t + 0.08);
    g.gain.setValueAtTime(0.045, t + 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
    const o1 = ctx.createOscillator();
    o1.type = "sine";
    o1.frequency.value = 350;
    const o2 = ctx.createOscillator();
    o2.type = "sine";
    o2.frequency.value = 440;
    o1.connect(g);
    o2.connect(g);
    o1.start();
    o2.start();
    o1.stop(t + 0.95);
    o2.stop(t + 0.95);
    toneNodesRef.current = { g, os: [o1, o2] };
  }, [ensureAudio, stopTone]);

  const ringback = useCallback(() => {
    const ctx = ensureAudio();
    if (!ctx) return;
    let t = ctx.currentTime + 0.2;
    for (let r = 0; r < 2; r++) {
      tone(440, 0.9, 0.13, t, "sine");
      tone(480, 0.9, 0.1, t, "sine");
      t += 2.0;
    }
  }, [ensureAudio, tone]);

  /* ==================== Pointer Event Listeners ==================== */
  useEffect(() => {
    const handleMove = (e: PointerEvent) => move(e);
    const handleUp = () => release();

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);

    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
      if (stateRef.current.raf) cancelAnimationFrame(stateRef.current.raf);
      if (stateRef.current.connectAnim) clearTimeout(stateRef.current.connectAnim);
      if (stateRef.current.toneT) clearTimeout(stateRef.current.toneT);
      stopTone();
    };
  }, []);

  /* ==================== Dial Physics & Drag Engine ==================== */
  const angOf = (e: MouseEvent | PointerEvent) => {
    if (!fingerWheelRef.current) return 0;
    const r = fingerWheelRef.current.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    return (Math.atan2(e.clientX - cx, -(e.clientY - cy)) * 180) / Math.PI;
  };

  const grab = (e: React.PointerEvent, digit: number) => {
    const s = stateRef.current;
    if (s.offHook) return;
    if (s.returning) {
      s.queuedDigit = digit;
      return;
    }

    if (!activeRef.current) {
      tapPhone();
      return;
    }

    e.preventDefault();
    e.stopPropagation();
    stopTone();

    s.dragDigit = digit;
    s.dragging = true;
    s.moved = false;
    s.rot = 0;
    s.lastAng = angOf(e.nativeEvent);
    s.maxRot = digN(digit) * UNIT;
    s.lastClickStep = 0;
    const targetEl = e.currentTarget as HTMLElement;
    targetEl.style.cursor = "grabbing";
    s.grabHole = targetEl;
  };

  const move = (e: PointerEvent) => {
    const s = stateRef.current;
    if (!s.dragging) return;
    const a = angOf(e);
    let d = a - s.lastAng;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    s.rot = Math.max(0, Math.min(s.maxRot, s.rot + d));
    if (s.rot > 6) s.moved = true;
    s.lastAng = a;
    if (fingerWheelRef.current) {
      fingerWheelRef.current.style.transform = `rotate(${s.rot}deg)`;
    }
    const step = Math.floor(s.rot / UNIT);
    if (step > s.lastClickStep) {
      s.lastClickStep = step;
      click();
    }
  };

  const release = () => {
    const s = stateRef.current;
    if (!s.dragging) return;
    s.dragging = false;
    if (s.grabHole) {
      s.grabHole.style.cursor = "grab";
      s.grabHole = null;
    }
    const digit = s.dragDigit;
    const engaged = s.rot >= s.maxRot - UNIT * 0.5;
    if (engaged) {
      spinBack(digit, s.rot, true);
    } else if (!s.moved) {
      autoDial(digit);
    } else {
      spinBack(digit, s.rot, false);
    }
  };

  const autoDial = (digit: number) => {
    const s = stateRef.current;
    if (s.returning) return;
    s.returning = true;
    const maxRot = digN(digit) * UNIT;
    const t0 = performance.now();
    const dur = 90 + maxRot * 0.9;

    const fwd = (now: number) => {
      const p = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - p, 2);
      s.rot = maxRot * e;
      if (fingerWheelRef.current) {
        fingerWheelRef.current.style.transform = `rotate(${s.rot}deg)`;
      }
      if (p < 1) {
        s.raf = requestAnimationFrame(fwd);
      } else {
        s.returning = false;
        spinBack(digit, maxRot, true);
      }
    };
    s.raf = requestAnimationFrame(fwd);
  };

  const spinBack = (digit: number, startRot: number, doRegister: boolean) => {
    const s = stateRef.current;
    const pulses = digN(digit);
    if (doRegister) registerDigit(digit);
    s.returning = true;
    const dur = 130 + pulses * 95;
    const t0 = performance.now();
    let clicksDone = 0;

    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / dur);
      s.rot = startRot * (1 - p);
      if (fingerWheelRef.current) {
        fingerWheelRef.current.style.transform = `rotate(${s.rot}deg)`;
      }
      if (doRegister) {
        const want = Math.floor((1 - s.rot / (startRot || 1)) * pulses);
        while (clicksDone < want && clicksDone < pulses) {
          click();
          clicksDone++;
        }
      }
      if (p < 1) {
        s.raf = requestAnimationFrame(tick);
      } else {
        s.rot = 0;
        if (fingerWheelRef.current) {
          fingerWheelRef.current.style.transform = "rotate(0deg)";
        }
        s.returning = false;
        if (s.queuedDigit != null) {
          const q = s.queuedDigit;
          s.queuedDigit = null;
          autoDial(q);
        }
      }
    };
    s.raf = requestAnimationFrame(tick);
  };

  /* ==================== Digit Registration & UI Updates ==================== */
  const renderNumber = () => {
    const s = stateRef.current;
    if (!numberRef.current) return;
    const str = s.num || "";
    let out = str;
    if (str.length > 3) out = str.slice(0, 3) + " " + str.slice(3);
    numberRef.current.textContent = out || "\u00a0";
  };

  const armHandset = () => {
    if (statusRef.current) {
      statusRef.current.textContent = "lift handset to call \u2191";
    }
    if (handsetRef.current) {
      handsetRef.current.style.cursor = "grab";
      handsetRef.current.style.filter = "drop-shadow(0 0 12px rgba(231,163,230,.7))";
    }
    if (handsetCueRef.current) {
      handsetCueRef.current.style.opacity = "1";
      handsetCueRef.current.style.animation = "hintPulse 1.8s ease-in-out infinite";
    }
  };

  const registerDigit = (d: number) => {
    const s = stateRef.current;
    if (s.offHook) return;
    if (!s.num) s.num = "";
    if (s.num.length >= 10) s.num = "";
    s.num += String(d);
    renderNumber();

    if (s.num.length >= 3) {
      armHandset();
    } else if (statusRef.current) {
      statusRef.current.textContent = "dial at least 3 digits\u2026";
    }
  };

  /* ==================== Activation & Call Connection ==================== */
  const tapPhone = () => {
    ensureAudio();
    if (activeRef.current) return;
    setActive(true);
    if (phoneTiltRef.current) {
      phoneTiltRef.current.style.transform = UP_TILT;
    }
    pickupSound();
    if (hintRef.current) hintRef.current.style.opacity = "0";
    if (readoutRef.current) readoutRef.current.style.opacity = "1";
    stateRef.current.toneT = setTimeout(() => dialTone(), 240);
  };

  const liftHandset = () => {
    const s = stateRef.current;
    if (!activeRef.current) {
      tapPhone();
      return;
    }
    if (s.offHook) {
      hangUp();
      return;
    }
    if (!s.num || s.num.length < 3) {
      if (handsetRef.current) {
        handsetRef.current.style.animation = "rpRing .12s linear 3";
        setTimeout(() => {
          if (handsetRef.current) handsetRef.current.style.animation = "";
        }, 400);
      }
      if (statusRef.current) {
        statusRef.current.textContent = "dial a number first";
      }
      return;
    }

    s.offHook = true;
    stopTone();
    if (handsetCueRef.current) {
      handsetCueRef.current.style.opacity = "0";
      handsetCueRef.current.style.animation = "";
    }
    if (handsetRef.current) {
      handsetRef.current.style.filter = "";
      handsetRef.current.style.transition = "transform .5s cubic-bezier(.34,1.04,.5,1)";
      handsetRef.current.style.transform = "translateZ(150px) translateY(-58px) rotateX(-22deg) rotate(-5deg)";
    }
    pickupSound();
    connectCall();
  };

  const hangUp = () => {
    const s = stateRef.current;
    s.offHook = false;
    if (handsetRef.current) {
      handsetRef.current.style.transition = "transform .42s cubic-bezier(.5,.02,.3,1)";
      handsetRef.current.style.transform = "translateZ(80px)";
      handsetRef.current.style.cursor = "grab";
    }
    if (statusRef.current) {
      statusRef.current.textContent = s.num && s.num.length >= 3 ? "lift handset to call \u2191" : "";
    }
    if (s.connectAnim) clearTimeout(s.connectAnim);
  };

  const connectCall = async () => {
    const s = stateRef.current;
    if (!s.num || s.num.length < 3) return;

    try {
      const res = await fetch("/api/call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: s.num }),
      });
      const data = await res.json().catch(() => ({ ok: false }));

      if (!data.ok || !data.room) {
        if (statusRef.current) statusRef.current.textContent = "ringing\u2026";
        if (handsetRef.current) handsetRef.current.style.animation = "rpRing .14s linear 6";
        ringback();
        s.connectAnim = setTimeout(() => {
          if (handsetRef.current) handsetRef.current.style.animation = "";
          if (s.offHook && statusRef.current) {
            statusRef.current.textContent = "nobody answers. wrong code?";
          }
        }, 4200);
        return;
      }

      if (statusRef.current) statusRef.current.textContent = "connecting you to ramiz\u2026";
      ringback();
      s.connectAnim = setTimeout(() => {
        if (!s.offHook) return;
        if (statusRef.current) statusRef.current.textContent = "you\u2019re on the line \u260e";
        const jitsiHost = data.jitsiHost || "meet.jit.si";
        const url = `https://${jitsiHost}/${encodeURIComponent(data.room)}#config.prejoinPageEnabled=false`;
        try {
          window.open(url, "_blank", "noopener");
        } catch (e) {
          console.error("Error opening Jitsi window:", e);
        }
      }, 1800);
    } catch (err) {
      console.error("[Rotary Phone] Connect route error:", err);
      if (statusRef.current) statusRef.current.textContent = "nobody answers. wrong code?";
    }
  };

  const clearNumber = (e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
    }
    const s = stateRef.current;
    s.num = "";
    renderNumber();
    if (statusRef.current) statusRef.current.textContent = "";
    stopTone();
    s.offHook = false;
    s.queuedDigit = null;

    if (handsetRef.current) {
      handsetRef.current.style.transition = "transform .42s cubic-bezier(.5,.02,.3,1)";
      handsetRef.current.style.transform = "translateZ(80px)";
      handsetRef.current.style.filter = "";
      handsetRef.current.style.cursor = "default";
    }
    if (handsetCueRef.current) {
      handsetCueRef.current.style.opacity = "0";
      handsetCueRef.current.style.animation = "";
    }
    if (s.connectAnim) clearTimeout(s.connectAnim);

    setActive(false);
    if (phoneTiltRef.current) phoneTiltRef.current.style.transform = REST_TILT;
    if (readoutRef.current) readoutRef.current.style.opacity = "0";
    if (hintRef.current) hintRef.current.style.opacity = "1";
  };

  // Finger stop position (ST + 16 = 134 deg)
  const stopPos = polar(ST + 16, HOLE_R + 6);

  // Helper 3D Rotary Phone Assembly JSX function
  const renderPhone3D = () => (
    <div className="relative w-[360px] h-[300px] [perspective:1600px] select-none">
      <div
        ref={phoneTiltRef}
        onClick={tapPhone}
        className="relative w-[360px] h-[300px] [transform-style:preserve-3d] transition-transform duration-750 ease-[cubic-bezier(.34,1.04,.5,1)] cursor-pointer"
        style={{ transform: active ? UP_TILT : REST_TILT }}
      >
        {/* Base slab (depth / shadow) */}
        <div
          className="absolute left-[14px] top-[148px] w-[332px] h-[156px] bg-gradient-to-br from-[#3a0d10] to-[#240608] shadow-[0_26px_44px_-16px_rgba(0,0,0,.78)]"
          style={{
            borderRadius: "46% 46% 40% 40%/56% 56% 44% 44%",
            transform: "translateZ(-12px)",
          }}
        />

        {/* Main body shell */}
        <div
          className="absolute left-[22px] top-[142px] w-[316px] h-[160px] bg-gradient-to-br from-[#9a2a2d] via-[#732023] via-[62%] to-[#3c0d10] shadow-[inset_0_4px_3px_rgba(255,255,255,.22),inset_0_-22px_36px_rgba(0,0,0,.55),inset_14px_0_26px_-14px_rgba(0,0,0,.4),inset_-14px_0_26px_-14px_rgba(0,0,0,.4)]"
          style={{
            borderRadius: "46% 46% 38% 38%/58% 58% 42% 42%",
            transform: "translateZ(0)",
          }}
        />

        {/* Glossy shoulder */}
        <div
          className="absolute left-[30px] top-[146px] w-[300px] h-[58px] bg-gradient-to-b from-white/28 to-transparent pointer-events-none"
          style={{
            borderRadius: "46% 46% 0 0/100% 100% 0 0",
            transform: "translateZ(2px)",
          }}
        />

        {/* Front number-card window */}
        <div
          className="absolute left-1/2 top-[268px] -translate-x-1/2 w-[96px] h-[24px] rounded-md bg-gradient-to-b from-[#f4ead2] to-[#ddcdab] shadow-[inset_0_0_0_2px_rgba(255,255,255,.5),0_2px_4px_rgba(0,0,0,.4)] flex items-center justify-center text-[11px] text-[#5a3c14] tracking-widest font-bold"
          style={{
            transform: "translate(-50%,0) translateZ(6px)",
            fontFamily: "var(--font-special-elite), 'Special Elite', monospace",
          }}
        >
          RAMIZ
        </div>

        {/* Cradle hooks */}
        <div
          className="absolute left-[120px] top-[150px] w-[26px] h-[22px] rounded-t-md bg-gradient-to-b from-[#e9ebf1] via-[#8a8c95_70%] to-[#5c5d65] shadow-[0_3px_5px_rgba(0,0,0,.5),inset_0_1px_1px_rgba(255,255,255,.8)]"
          style={{ transform: "translateZ(52px)" }}
        />
        <div
          className="absolute left-[214px] top-[150px] w-[26px] h-[22px] rounded-t-md bg-gradient-to-b from-[#e9ebf1] via-[#8a8c95_70%] to-[#5c5d65] shadow-[0_3px_5px_rgba(0,0,0,.5),inset_0_1px_1px_rgba(255,255,255,.8)]"
          style={{ transform: "translateZ(52px)" }}
        />

        {/* Dial assembly (168px x 168px, center 84,84) */}
        <div
          ref={dialAssemblyRef}
          className="absolute left-[96px] top-[150px] w-[168px] h-[168px]"
          style={{ transform: "translateZ(34px)" }}
        >
          {/* Outer dark bezel ring */}
          <div className="absolute inset-0 rounded-full bg-radial from-[#2a2a30] to-[#0c0c10_78%] shadow-[0_6px_12px_rgba(0,0,0,.55),inset_0_2px_4px_rgba(255,255,255,.08)]" />

          {/* Cream number plate (inset 14px -> size 140x140, origin 14,14) */}
          <div
            ref={numberPlateRef}
            className="absolute inset-[14px] rounded-full bg-radial from-[#fdf8eb] to-[#e4d4b3_82%] shadow-[inset_0_0_10px_rgba(90,60,20,.35)] overflow-visible"
          >
            {DIGITS.map((d) => {
              const p = polar(holeAngle(d), HOLE_R);
              const plateX = p.x - 14;
              const plateY = p.y - 14;
              return (
                <div
                  key={`plate-${d}`}
                  onPointerDown={(e) => grab(e, d)}
                  style={{
                    position: "absolute",
                    left: `${plateX}px`,
                    top: `${plateY}px`,
                    transform: "translate(-50%, -50%)",
                    fontFamily: "var(--font-special-elite), 'Special Elite', monospace",
                    fontSize: "18px",
                    fontWeight: 800,
                    color: "#1c1206",
                    userSelect: "none",
                    cursor: "pointer",
                    pointerEvents: "auto",
                    zIndex: 2,
                  }}
                >
                  {d}
                </div>
              );
            })}
          </div>

          {/* Finger wheel disc (inset 6px -> size 156x156, origin 6,6) */}
          <div
            ref={fingerWheelRef}
            className="absolute inset-[6px] rounded-full will-change-transform z-10"
          >
            {/* Chrome outer bezel ring around finger wheel */}
            <div className="absolute inset-0 rounded-full border-[7px] border-[#b4b6bf] shadow-[0_2px_5px_rgba(0,0,0,.4),inset_0_2px_3px_rgba(255,255,255,.75),inset_0_-3px_4px_rgba(0,0,0,.35)] pointer-events-none" />

            {DIGITS.map((d) => {
              const p = polar(holeAngle(d), HOLE_R);
              const wheelX = p.x - 6;
              const wheelY = p.y - 6;
              return (
                <div
                  key={`hole-${d}`}
                  data-digit={d}
                  onPointerDown={(e) => grab(e, d)}
                  style={{
                    position: "absolute",
                    left: `${wheelX}px`,
                    top: `${wheelY}px`,
                    transform: "translate(-50%, -50%)",
                    width: "32px",
                    height: "32px",
                    borderRadius: "50%",
                    background:
                      "radial-gradient(circle at 40% 34%, rgba(255,255,255,0.18), rgba(0,0,0,0.15))",
                    boxShadow:
                      "inset 0 2px 4px rgba(0,0,0,0.4), 0 1px 0 rgba(255,255,255,0.3)",
                    cursor: "grab",
                    touchAction: "none",
                    pointerEvents: "auto",
                  }}
                />
              );
            })}
          </div>

          {/* Chrome finger stop nub */}
          <div
            ref={fingerStopRef}
            className="absolute w-[20px] h-[20px] rounded-md bg-radial from-[#fafbff] via-[#8a8c95_70%] to-[#5a5b63] shadow-[0_2px_4px_rgba(0,0,0,.5),inset_0_1px_1px_rgba(255,255,255,.7)] z-20 pointer-events-none"
            style={{
              left: `${stopPos.x - 10}px`,
              top: `${stopPos.y - 10}px`,
            }}
          />

          {/* Central dark hub cap */}
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[40px] h-[40px] rounded-full bg-radial from-[#3a3a42] to-[#16161b] shadow-[inset_0_1px_2px_rgba(255,255,255,.12),0_1px_2px_rgba(0,0,0,.5)] z-20 pointer-events-none" />
        </div>

        {/* Coiled cord */}
        <div
          className="absolute left-[8px] top-[150px] w-[34px] h-[150px] z-10 pointer-events-none rounded-2xl opacity-90 shadow-[0_4px_8px_-3px_rgba(0,0,0,.6)]"
          style={{
            transform: "translateZ(30px)",
            background: "repeating-linear-gradient(145deg,#1a1316 0 4px,#3a2c30 4px 7px,#0e0a0c 7px 11px)",
          }}
        />

        {/* Handset */}
        <div
          ref={handsetRef}
          onClick={liftHandset}
          className="absolute left-[18px] top-[100px] w-[324px] h-[66px] z-30 cursor-default"
          style={{ transform: "translateZ(80px)" }}
        >
          {/* Grip bar */}
          <div className="absolute left-[44px] right-[44px] top-[22px] h-[22px] rounded-full bg-gradient-to-b from-[#2c242a] to-[#140f12] shadow-[0_8px_12px_-3px_rgba(0,0,0,.6),inset_0_2px_1px_rgba(255,255,255,.14)]" />

          {/* Left earpiece capsule */}
          <div
            className="absolute left-0 top-[2px] w-[84px] h-[62px] bg-radial from-[#2a1f23] to-[#0c080a_78%] shadow-[0_10px_16px_-4px_rgba(0,0,0,.62),inset_0_3px_3px_rgba(255,255,255,.16),inset_0_-6px_10px_rgba(0,0,0,.5)]"
            style={{ borderRadius: "46% 46% 50% 50%/52% 52% 48% 48%" }}
          />
          {/* Right mouthpiece capsule */}
          <div
            className="absolute right-0 top-[2px] w-[84px] h-[62px] bg-radial from-[#2a1f23] to-[#0c080a_78%] shadow-[0_10px_16px_-4px_rgba(0,0,0,.62),inset_0_3px_3px_rgba(255,255,255,.16),inset_0_-6px_10px_rgba(0,0,0,.5)]"
            style={{ borderRadius: "46% 46% 50% 50%/52% 52% 48% 48%" }}
          />

          {/* Inset ring left & right */}
          <div className="absolute left-[14px] top-[16px] w-[42px] h-[42px] rounded-full bg-radial from-[#241a1e] to-[#0a0708] shadow-[inset_0_0_8px_rgba(0,0,0,.8),0_1px_0_rgba(255,255,255,.08)]" />
          <div className="absolute right-[14px] top-[16px] w-[42px] h-[42px] rounded-full bg-radial from-[#241a1e] to-[#0a0708] shadow-[inset_0_0_8px_rgba(0,0,0,.8),0_1px_0_rgba(255,255,255,.08)]" />

          {/* Speaker/mic dot pattern left & right */}
          <div
            className="absolute left-[22px] top-[24px] w-[26px] h-[26px] rounded-full"
            style={{
              background: "repeating-radial-gradient(circle at 50% 50%,#0a0708 0 2px,#1c1417 2px 3px)",
            }}
          />
          <div
            className="absolute right-[22px] top-[24px] w-[26px] h-[26px] rounded-full"
            style={{
              background: "repeating-radial-gradient(circle at 50% 50%,#0a0708 0 2px,#1c1417 2px 3px)",
            }}
          />
        </div>

        {/* Contact shadow on desk */}
        <div
          className="absolute left-[60px] top-[284px] w-[240px] h-[22px] rounded-full bg-black/50 blur-[10px]"
          style={{ transform: "translateZ(-6px)" }}
        />
      </div>
    </div>
  );

  return (
    <>
      <style jsx global>{`
        @keyframes hintPulse {
          0%, 100% { opacity: 0.4; }
          50% { opacity: 0.85; }
        }
        @keyframes rpRing {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-2px) rotate(-1.5deg); }
          75% { transform: translateX(2px) rotate(1.5deg); }
        }
      `}</style>

      {/* 1. Resting Desk Object Representation */}
      <div
        ref={sceneRef}
        onClick={tapPhone}
        className={`relative text-[#e7a3e6] select-none cursor-pointer group ${className}`}
        style={{
          width: "360px",
          height: "220px",
        }}
      >
        {/* Pulsing Desk Hint */}
        <div
          ref={hintRef}
          className="absolute left-1/2 -bottom-2 -translate-x-1/2 z-20 text-[13px] font-semibold tracking-wider text-[#9a7e98] pointer-events-none group-hover:text-[#e7a3e6] transition-colors animate-[hintPulse_2.6s_ease-in-out_infinite] whitespace-nowrap"
        >
          the rotary line (tap to dial)
        </div>

        {/* 3D Phone on Desk Stage */}
        <div className="absolute left-1/2 bottom-2 -translate-x-1/2 z-20">
          {renderPhone3D()}
        </div>
      </div>

      {/* 2. Interactive Modal Focus Overlay when Phone is Active */}
      {active && (
        <div
          className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-xl flex flex-col items-center justify-center p-4 sm:p-6 animate-[fadeIn_0.3s_ease-out]"
          onClick={clearNumber}
        >
          <div
            className="relative w-full max-w-[460px] bg-gradient-to-b from-[#241a20]/95 via-[#181014]/95 to-[#0e070a]/98 border border-white/15 rounded-3xl p-6 sm:p-8 shadow-[0_30px_90px_rgba(0,0,0,0.95)] flex flex-col items-center select-none"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header bar */}
            <div className="w-full flex items-center justify-between border-b border-white/10 pb-3 mb-2">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#e7a3e6] animate-ping" />
                <span className="font-mono text-xs font-bold tracking-widest text-[#e7a3e6] uppercase">
                  Rotary Line • Vintage 1970
                </span>
              </div>
              <button
                onClick={clearNumber}
                className="text-xs font-semibold text-white/60 hover:text-white bg-white/5 hover:bg-white/15 border border-white/10 hover:border-white/30 rounded-full px-3 py-1 transition-all"
              >
                Close ✕
              </button>
            </div>

            {/* Readout panel (dialed digits & live status) */}
            <div className="text-center my-3 w-full">
              <div className="text-[11px] tracking-[3px] font-bold text-[#e7a3e6]/80 uppercase">
                DIALING NUMBER
              </div>
              <div
                ref={numberRef}
                className="text-[clamp(32px,5vw,48px)] text-[#f4ead2] tracking-[6px] min-h-[1.2em] my-1 font-mono drop-shadow-[0_2px_12px_rgba(231,163,230,0.35)]"
                style={{ fontFamily: "var(--font-special-elite), 'Special Elite', monospace" }}
              >
                &nbsp;
              </div>
              <div ref={statusRef} className="text-[13px] font-medium text-[#a59bb0] h-[20px] drop-shadow-sm" />
            </div>

            {/* Lift handset cue */}
            <div
              ref={handsetCueRef}
              className="text-[12px] font-bold tracking-wider text-[#e7a3e6] opacity-0 transition-opacity duration-300 pointer-events-none mb-1 shadow-sm"
              style={{ textShadow: "0 2px 8px rgba(0,0,0,.8)" }}
            >
              &#8593; lift handset to call
            </div>

            {/* Centered 3D Rotary Phone Assembly inside Modal */}
            <div className="w-[360px] h-[300px] flex items-center justify-center my-2">
              {renderPhone3D()}
            </div>

            {/* Bottom Actions & Controls */}
            <div className="w-full flex items-center justify-between border-t border-white/10 pt-4 mt-2">
              <span className="text-[11px] font-medium text-white/40">
                Drag or tap digits to dial
              </span>
              <button
                onClick={clearNumber}
                className="text-xs font-semibold text-[#e7a3e6] hover:text-white bg-[#e7a3e6]/10 hover:bg-[#e7a3e6]/25 border border-[#e7a3e6]/30 hover:border-[#e7a3e6]/60 rounded-full px-4 py-1.5 transition-all shadow-md"
              >
                Hang Up &amp; Clear
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

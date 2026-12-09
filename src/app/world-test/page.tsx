"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Monitor,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  Smartphone,
  Sparkles,
  Zap,
} from "lucide-react";

interface SlideItem {
  id: string;
  chapter: number;
  label: string;
}

const CHAPTERS: Array<{ chapter: number; title: string; colour: string }> = [
  { chapter: 0, title: "0. The question", colour: "#2B2B2B" },
  { chapter: 1, title: "1. Stuff", colour: "#D9A441" },
  { chapter: 2, title: "2. People", colour: "#E8735A" },
  { chapter: 3, title: "3. Know-how", colour: "#C99A18" },
  { chapter: 4, title: "4. Work", colour: "#4A90D9" },
  { chapter: 5, title: "5. Coordination", colour: "#4FA36B" },
  { chapter: 6, title: "6. Rules & power", colour: "#D9534F" },
  { chapter: 7, title: "7. Belief", colour: "#8E6BBF" },
  { chapter: 8, title: "8. Press play", colour: "#2B2B2B" },
  { chapter: 9, title: "9. The ending", colour: "#2B2B2B" },
];

const SLIDES: SlideItem[] = [
  // Ch 0
  { id: "c0_title", chapter: 0, label: "Title screen" },
  { id: "c0_story", chapter: 0, label: "Toaster parts (£3.94)" },
  { id: "c0_try", chapter: 0, label: "Toaster from rocks melts" },
  { id: "c0_q", chapter: 0, label: "Empty lot → 7 floors" },
  // Ch 1
  { id: "c1_field", chapter: 1, label: "Tap field to 10 sacks" },
  { id: "c1_work", chapter: 1, label: "Hard limit bet + wasted taps" },
  { id: "c1_recipe", chapter: 1, label: "Fertilizer hold to harvest" },
  { id: "c1_valve", chapter: 1, label: "Natural gas valve dial" },
  { id: "c1_crank", chapter: 1, label: "Hand crank vs diesel spoon" },
  { id: "c1_wrap", chapter: 1, label: "Stamp 3 rules + place Floor 1" },
  // Ch 2
  { id: "c2_meet", chapter: 2, label: "Village + Malthus bet intro" },
  { id: "c2_malthus", chapter: 2, label: "Malthus 7-generation run" },
  { id: "c2_levers", chapter: 2, label: "Deaths & Births levers" },
  { id: "c2_bomb", chapter: 2, label: "Paul Ehrlich bet" },
  { id: "c2_wrap", chapter: 2, label: "Place Floor 2" },
  // Ch 3
  { id: "c3_alone", chapter: 3, label: "Creek fern (eat vs ask)" },
  { id: "c3_copy", chapter: 3, label: "Hoe vs sharing a recipe" },
  { id: "c3_size", chapter: 3, label: "10 vs 100 vs 1,000 bet" },
  { id: "c3_stick", chapter: 3, label: "Hockey stick hold chart" },
  { id: "c3_loss", chapter: 3, label: "60 seasons network loss" },
  { id: "c3_wrap", chapter: 3, label: "Place Floor 3" },
  // Ch 4
  { id: "c4_alone", chapter: 4, label: "18 steps to make one pin" },
  { id: "c4_split", chapter: 4, label: "10 pinmakers bet (48,000)" },
  { id: "c4_market", chapter: 4, label: "Market size dial" },
  { id: "c4_break", chapter: 4, label: "Send one worker home" },
  { id: "c4_web", chapter: 4, label: "Global web + place Floor 4" },
  // Ch 5
  { id: "c5_stranger", chapter: 5, label: "Trade with stranger choice" },
  { id: "c5_cheat", chapter: 5, label: "Cheat in village of 30 bet" },
  { id: "c5_town", chapter: 5, label: "Town size 30 → 1M dial" },
  { id: "c5_ring", chapter: 5, label: "Barter ring + drop one coin" },
  { id: "c5_bank", chapter: 5, label: "Deposits & lending to works" },
  { id: "c5_run", chapter: 5, label: "Bank run dilemma" },
  { id: "c5_patch", chapter: 5, label: "Lender & deposit insurance" },
  { id: "c5_wrap", chapter: 5, label: "Promises + place Floor 5" },
  // Ch 6
  { id: "c6_raid", chapter: 6, label: "Roving bandit raids granary" },
  { id: "c6_take", chapter: 6, label: "Stationary bandit take dial" },
  { id: "c6_sheriff", chapter: 6, label: "Sheriff enforces deals" },
  { id: "c6_hands", chapter: 6, label: "Tie the Sheriff's hands" },
  { id: "c6_pond", chapter: 6, label: "Pond commons + rules" },
  { id: "c6_wrap", chapter: 6, label: "Gaze limit + place Floor 6" },
  // Ch 7
  { id: "c7_clock", chapter: 7, label: "Midnight banknote demonetized" },
  { id: "c7_sort", chapter: 7, label: "Rock vs Tuesday card sort" },
  { id: "c7_ladder", chapter: 7, label: "Threshold cascade (30 peeps)" },
  { id: "c7_stuck", chapter: 7, label: "Pluralistic ignorance (stuck)" },
  { id: "c7_dial", chapter: 7, label: "Turn belief down dial" },
  { id: "c7_wants", chapter: 7, label: "Wants + place Floor 7" },
  // Ch 8
  { id: "c8_loop", chapter: 8, label: "9-step loop + hockey chart" },
  { id: "c8_switch", chapter: 8, label: "Xiaogang rule switch" },
  { id: "c8_slack", chapter: 8, label: "Supply slack dial & shock" },
  { id: "c8_toast", chapter: 8, label: "Push lever & pop the toast" },
  // Ch 9
  { id: "c9_which", chapter: 9, label: "Which floor? 8-card quiz" },
  { id: "c9_sandbox", chapter: 9, label: "Interactive sandbox menu" },
  { id: "c9_three", chapter: 9, label: "Stamp the 3 summary lines" },
  { id: "c9_big", chapter: 9, label: "Tap the giant 7-floor tower" },
  { id: "c9_quiet", chapter: 9, label: "Quiet honest footnote" },
  { id: "c9_breath", chapter: 9, label: "Hold to say it in one breath" },
];

const STORAGE_KEY = "seven_floors_v1";

export default function WorldTestPage() {
  const [selectedId, setSelectedId] = useState<string>("c0_title");
  const [search, setSearch] = useState<string>("");
  const [fastMode, setFastMode] = useState<boolean>(false);
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [reloadNonce, setReloadNonce] = useState<number>(0);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const selectedIndex = useMemo(
    () => Math.max(0, SLIDES.findIndex((s) => s.id === selectedId)),
    [selectedId],
  );
  const currentSlide = SLIDES[selectedIndex] ?? SLIDES[0]!;

  const filteredSlides = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return SLIDES;
    return SLIDES.filter(
      (s) =>
        s.id.toLowerCase().includes(q) ||
        s.label.toLowerCase().includes(q) ||
        String(s.chapter).includes(q),
    );
  }, [search]);

  const iframeSrc = useMemo(() => {
    const params = new URLSearchParams();
    params.set("slide", selectedId);
    if (fastMode) params.set("fast", "1");
    params.set("_r", String(reloadNonce));
    return `/world/?${params.toString()}`;
  }, [selectedId, fastMode, reloadNonce]);

  const stepSlide = useCallback(
    (delta: number) => {
      const nextIdx = Math.max(0, Math.min(SLIDES.length - 1, selectedIndex + delta));
      const target = SLIDES[nextIdx];
      if (target) setSelectedId(target.id);
    },
    [selectedIndex],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowLeft" || e.key === "[") {
        e.preventDefault();
        stepSlide(-1);
      } else if (e.key === "ArrowRight" || e.key === "]") {
        e.preventDefault();
        stepSlide(1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stepSlide]);

  const handleResetSave = () => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }
    setReloadNonce((n) => n + 1);
  };

  const handleUnlockSix = () => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          version: 1,
          currentSlideId: selectedId,
          currentChapter: currentSlide.chapter,
          furthestChapter: Math.max(7, currentSlide.chapter),
          placedFloors: [1, 2, 3, 4, 5, 6],
          bets: {},
          choices: {},
          soundEnabled: true,
        }),
      );
    } catch {
      // Ignore storage access errors
    }
    setReloadNonce((n) => n + 1);
  };

  const handleIframeLoad = () => {
    try {
      const sp = new URLSearchParams(iframeRef.current?.contentWindow?.location.search ?? "");
      const liveId = sp.get("slide");
      if (liveId && SLIDES.some((s) => s.id === liveId) && liveId !== selectedId) {
        setSelectedId(liveId);
      }
    } catch {
      // Ignore cross-origin edge cases
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-[#FBF7EE] text-[#2B2B2B] font-sans">
      {/* Top navigator toolbar */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2B2B2B]/15 bg-[#F4EFE2] px-3 py-2 text-sm">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded border border-[#2B2B2B]/25 bg-[#FBF7EE] px-2.5 py-1.5 font-medium hover:bg-white cursor-pointer"
            title="Toggle slide sidebar"
          >
            {sidebarOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
            <span className="hidden sm:inline">Slides</span>
          </button>

          <div className="flex items-center rounded border border-[#2B2B2B]/25 bg-[#FBF7EE]">
            <button
              type="button"
              onClick={() => stepSlide(-1)}
              disabled={selectedIndex <= 0}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 font-medium hover:bg-white disabled:opacity-35 cursor-pointer disabled:cursor-default"
              title="Previous slide (ArrowLeft / [)"
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </button>
            <span className="border-x border-[#2B2B2B]/15 px-2.5 py-1.5 font-mono text-xs">
              {selectedIndex + 1}/{SLIDES.length} · {currentSlide.id}
            </span>
            <button
              type="button"
              onClick={() => stepSlide(1)}
              disabled={selectedIndex >= SLIDES.length - 1}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 font-medium hover:bg-white disabled:opacity-35 cursor-pointer disabled:cursor-default"
              title="Next slide (ArrowRight / ])"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFastMode((v) => !v)}
            className={`inline-flex items-center gap-1 rounded border px-2.5 py-1.5 font-medium cursor-pointer ${
              fastMode
                ? "border-[#2B2B2B] bg-[#F2C230]/45 text-[#2B2B2B]"
                : "border-[#2B2B2B]/25 bg-[#FBF7EE] hover:bg-white"
            }`}
            title="Toggle 10x fast timers (?fast=1)"
          >
            <Zap className="h-3.5 w-3.5" />
            Fast 10×
          </button>

          <div className="inline-flex rounded border border-[#2B2B2B]/25 bg-[#FBF7EE]">
            <button
              type="button"
              onClick={() => setViewport("desktop")}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                viewport === "desktop" ? "bg-[#2B2B2B] text-[#FBF7EE]" : "hover:bg-white"
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              Desktop
            </button>
            <button
              type="button"
              onClick={() => setViewport("mobile")}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                viewport === "mobile" ? "bg-[#2B2B2B] text-[#FBF7EE]" : "hover:bg-white"
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              390×844
            </button>
          </div>

          <button
            type="button"
            onClick={handleUnlockSix}
            className="inline-flex items-center gap-1 rounded border border-[#2B2B2B]/25 bg-[#FBF7EE] px-2.5 py-1.5 text-xs font-medium hover:bg-white cursor-pointer"
            title="Mark floors 1-6 placed in localStorage and reload"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Unlock 1–6
          </button>

          <button
            type="button"
            onClick={handleResetSave}
            className="inline-flex items-center gap-1 rounded border border-[#2B2B2B]/25 bg-[#FBF7EE] px-2.5 py-1.5 text-xs font-medium hover:bg-white cursor-pointer"
            title="Clear localStorage save and reload"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear save
          </button>

          <a
            href={iframeSrc}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded border border-[#2B2B2B]/25 bg-[#FBF7EE] px-2.5 py-1.5 text-xs font-medium hover:bg-white"
          >
            Open tab
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </header>

      {/* Main split view */}
      <div className="flex min-h-0 flex-1">
        {sidebarOpen && (
          <aside className="flex w-64 shrink-0 flex-col border-r border-[#2B2B2B]/15 bg-[#F7F2E6]">
            <div className="border-b border-[#2B2B2B]/10 p-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#8A857B]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter slide id or topic…"
                  className="w-full rounded border border-[#2B2B2B]/20 bg-[#FBF7EE] py-1.5 pl-8 pr-2 text-xs outline-none focus:border-[#2B2B2B]"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-3">
              {CHAPTERS.map((ch) => {
                const items = filteredSlides.filter((s) => s.chapter === ch.chapter);
                if (items.length === 0) return null;
                return (
                  <div key={ch.chapter}>
                    <div className="mb-1 flex items-center gap-1.5 px-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6F6A61]">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-sm border border-[#2B2B2B]/40"
                        style={{ backgroundColor: ch.colour }}
                      />
                      {ch.title}
                    </div>
                    <div className="space-y-0.5">
                      {items.map((slide) => {
                        const globalIdx = SLIDES.findIndex((s) => s.id === slide.id) + 1;
                        const active = slide.id === selectedId;
                        return (
                          <button
                            key={slide.id}
                            type="button"
                            onClick={() => setSelectedId(slide.id)}
                            className={`flex w-full items-start gap-2 rounded px-2 py-1.5 text-left text-xs transition cursor-pointer ${
                              active
                                ? "bg-[#2B2B2B] text-[#FBF7EE] font-semibold"
                                : "hover:bg-[#EAE3D2] text-[#2B2B2B]"
                            }`}
                          >
                            <span
                              className={`mt-0.5 font-mono text-[10px] ${
                                active ? "text-[#FBF7EE]/75" : "text-[#8A857B]"
                              }`}
                            >
                              {String(globalIdx).padStart(2, "0")}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate">{slide.label}</span>
                              <span
                                className={`block truncate font-mono text-[10px] ${
                                  active ? "text-[#FBF7EE]/70" : "text-[#8A857B]"
                                }`}
                              >
                                {slide.id}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>
        )}

        {/* Live slide viewport */}
        <section className="flex min-w-0 flex-1 items-center justify-center overflow-auto bg-[#EFE9DA] p-2 sm:p-4">
          {viewport === "desktop" ? (
            <iframe
              ref={iframeRef}
              key={iframeSrc}
              src={iframeSrc}
              onLoad={handleIframeLoad}
              title={`Seven Floors — ${currentSlide.id}`}
              className="h-full w-full rounded border border-[#2B2B2B]/20 bg-[#FBF7EE] shadow-sm"
            />
          ) : (
            <div className="flex h-[844px] max-h-full w-[390px] shrink-0 overflow-hidden rounded-[26px] border-4 border-[#2B2B2B] bg-[#FBF7EE] shadow-xl">
              <iframe
                ref={iframeRef}
                key={iframeSrc}
                src={iframeSrc}
                onLoad={handleIframeLoad}
                title={`Seven Floors Mobile — ${currentSlide.id}`}
                className="h-full w-full border-0 bg-[#FBF7EE]"
              />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

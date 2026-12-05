"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Star, X } from "lucide-react";

const FAVORITE_PHOTO = {
    url: "https://res.cloudinary.com/db9iahmd4/image/upload/v1796424161/widgets/wmuknb5fnu7g6ufd121z.jpg",
    title: "Rajabai Clock Tower",
    place: "& Bombay Stock Exchange",
    fullTitle: "Rajabai Clock Tower & Bombay Stock Exchange",
    caption:
        "two eras, two visions of progress. one seemed to care about being remembered.",
    hint: "tap to view photo",
};

export default function FavoritePhotoWidget() {
    const [open, setOpen] = useState(false);
    const wrapperRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") setOpen(false);
        };
        const onPointerDown = (e: PointerEvent) => {
            if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        window.addEventListener("keydown", onKeyDown);
        document.addEventListener("pointerdown", onPointerDown);
        return () => {
            window.removeEventListener("keydown", onKeyDown);
            document.removeEventListener("pointerdown", onPointerDown);
        };
    }, [open]);

    return (
        <div ref={wrapperRef} className="relative w-full pointer-events-auto">
            <button
                type="button"
                onClick={() => setOpen((prev) => !prev)}
                aria-expanded={open}
                className={`group flex items-center gap-4 bg-foreground/5 p-3 pr-5 rounded-[28px] border transition-all duration-500 w-full relative overflow-hidden text-left cursor-pointer ${
                    open
                        ? "border-[#f59e0b]/60 bg-[#f59e0b]/10"
                        : "border-foreground/10 hover:border-[#f59e0b]/50 hover:bg-[#f59e0b]/10"
                }`}
            >
                <div className="relative w-12 h-12 rounded-full flex items-center justify-center shadow-[0_0_15px_rgba(0,0,0,0.2)] shrink-0 bg-zinc-900 border border-white/10 overflow-hidden">
                    <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-transparent via-white/5 to-transparent pointer-events-none z-10" />
                    <img
                        src={FAVORITE_PHOTO.url}
                        alt={FAVORITE_PHOTO.fullTitle}
                        className="absolute inset-0 w-full h-full object-cover rounded-full transition-transform duration-500 group-hover:scale-110"
                    />
                </div>

                <div className="flex flex-col min-w-0 flex-1 z-10 transition-colors duration-300">
                    <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-[9px] sm:text-[10px] font-bold text-[#f59e0b] uppercase tracking-widest flex items-center gap-1.5">
                            <Star className="w-2.5 h-2.5 fill-current" />
                            favourited
                        </span>
                    </div>

                    <span className="text-sm font-bold text-foreground truncate leading-tight transition-colors group-hover:text-[#f59e0b]">
                        {FAVORITE_PHOTO.title}
                    </span>

                    <span className="text-xs truncate font-medium mt-0.5 text-foreground/80">
                        {FAVORITE_PHOTO.place}
                    </span>

                    <span className="text-[10px] truncate font-medium mt-0.5 text-foreground/50">
                        {FAVORITE_PHOTO.hint}
                    </span>
                </div>
            </button>

            <AnimatePresence>
                {open && (
                    <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.94, rotate: 5 }}
                        animate={{ opacity: 1, y: 0, scale: 1, rotate: 2 }}
                        exit={{ opacity: 0, y: 8, scale: 0.94, rotate: 5 }}
                        transition={{ type: "spring", stiffness: 300, damping: 22 }}
                        className="absolute left-0 md:left-auto md:right-0 top-full mt-3 z-[80] w-[min(300px,calc(100vw-3rem))] bg-background/95 backdrop-blur-xl text-foreground border border-foreground/15 rounded-2xl p-3 shadow-[0_20px_45px_rgba(0,0,0,0.42)] origin-top-right"
                    >
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            aria-label="Close photo preview"
                            className="absolute top-4.5 right-4.5 z-10 w-6 h-6 rounded-full bg-black/60 hover:bg-black/80 border border-white/15 flex items-center justify-center text-white/85 hover:text-white transition-colors cursor-pointer backdrop-blur-sm"
                        >
                            <X className="w-3 h-3" />
                        </button>

                        <div className="w-full aspect-[4/3] overflow-hidden rounded-xl bg-zinc-950 border border-foreground/10">
                            <img
                                src={FAVORITE_PHOTO.url}
                                alt={FAVORITE_PHOTO.fullTitle}
                                className="w-full h-full object-cover"
                            />
                        </div>

                        <div className="mt-2.5 px-1 flex flex-col gap-1">
                            <span className="text-[9px] font-bold text-[#f59e0b] uppercase tracking-widest flex items-center gap-1">
                                <Star className="w-2.5 h-2.5 fill-current" />
                                favourited shot
                            </span>
                            <h2 className="text-xs font-bold tracking-tight text-foreground leading-snug">
                                {FAVORITE_PHOTO.fullTitle}
                            </h2>
                            <p className="text-[11px] text-foreground/75 italic leading-relaxed">
                                &ldquo;{FAVORITE_PHOTO.caption}&rdquo;
                            </p>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

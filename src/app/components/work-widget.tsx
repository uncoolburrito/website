"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, X } from "lucide-react";

const WORK_SUMMARY = {
    badge: "currently",
    title: "Director - CodeDay Labs",
    subtitle: "tech, education & open source",
    hint: "tap to read more",
    location: "Seattle, Washington, USA",
    description:
        "As the Director of CodeDay Labs, I lead Labs, conduct research, and develop partnerships at the intersection of technology, education, and open source. My work spans engineering, product development, and program strategy, with a focus on creating meaningful opportunities for people.",
};

export default function WorkWidget() {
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
                className={`group flex items-center gap-4 bg-foreground/5 p-3 pr-5 rounded-[28px] border transition-all duration-500 w-full min-w-[220px] relative overflow-hidden text-left cursor-pointer ${
                    open
                        ? "border-[#38bdf8]/60 bg-[#38bdf8]/10"
                        : "border-foreground/10 hover:border-[#38bdf8]/50 hover:bg-[#38bdf8]/10"
                }`}
            >
                <div className="relative w-12 h-12 rounded-full flex items-center justify-center shadow-[0_0_15px_rgba(0,0,0,0.2)] shrink-0 bg-zinc-900 border border-white/10 overflow-hidden">
                    <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-transparent via-white/5 to-transparent pointer-events-none z-10" />
                    <Image
                        src="/ramiz-rahman.jpg"
                        alt="Ramiz Rahman"
                        width={48}
                        height={48}
                        priority
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                    />
                </div>

                <div className="flex flex-col min-w-0 flex-1 z-10 transition-colors duration-300">
                    <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-[9px] sm:text-[10px] font-bold text-[#38bdf8] uppercase tracking-widest flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#38bdf8]" />
                            {WORK_SUMMARY.badge}
                        </span>
                    </div>

                    <span className="text-sm font-bold text-foreground truncate leading-tight transition-colors group-hover:text-[#38bdf8]">
                        {WORK_SUMMARY.title}
                    </span>

                    <span className="text-xs truncate font-medium mt-0.5 text-foreground/80">
                        {WORK_SUMMARY.subtitle}
                    </span>

                    <span className="text-[10px] truncate font-medium mt-0.5 text-foreground/50">
                        {WORK_SUMMARY.hint}
                    </span>
                </div>
            </button>

            <motion.div
                initial={{
                    opacity: 0,
                    y: 8,
                    scale: 0.94,
                    rotate: -4.5,
                    display: "none",
                }}
                animate={
                    open
                        ? {
                              opacity: 1,
                              y: 0,
                              scale: 1,
                              rotate: -1.5,
                              display: "block",
                          }
                        : {
                              opacity: 0,
                              y: 8,
                              scale: 0.94,
                              rotate: -4.5,
                              transitionEnd: { display: "none" },
                          }
                }
                transition={{ type: "spring", stiffness: 300, damping: 22 }}
                aria-hidden={!open}
                className={`absolute left-0 top-full mt-3 z-[80] w-[min(320px,calc(100vw-3rem))] bg-background/95 backdrop-blur-xl text-foreground border border-foreground/15 rounded-2xl p-4 shadow-[0_20px_45px_rgba(0,0,0,0.38)] origin-top-left ${
                    open ? "pointer-events-auto" : "pointer-events-none"
                }`}
            >
                <button
                    type="button"
                    tabIndex={open ? 0 : -1}
                    onClick={() => setOpen(false)}
                    aria-label="Close work details"
                    className="absolute top-3 right-3 w-6 h-6 rounded-full bg-foreground/5 hover:bg-foreground/15 border border-foreground/10 flex items-center justify-center text-foreground/60 hover:text-foreground transition-colors cursor-pointer"
                >
                    <X className="w-3 h-3" />
                </button>

                <div className="flex items-center gap-2 pr-7">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#38bdf8]" />
                    <span className="text-[10px] font-bold text-[#38bdf8] uppercase tracking-widest">
                        {WORK_SUMMARY.badge}
                    </span>
                </div>

                <h2 className="mt-1 text-sm font-bold tracking-tight text-foreground">
                    {WORK_SUMMARY.title}
                </h2>

                <p className="mt-2 text-xs leading-relaxed text-foreground/80">
                    {WORK_SUMMARY.description}
                </p>

                <div className="mt-3 pt-2.5 border-t border-foreground/10 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-foreground/60 truncate">
                        {WORK_SUMMARY.location}
                    </span>
                    <Link
                        href="/work"
                        tabIndex={open ? 0 : -1}
                        onClick={() => setOpen(false)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-foreground/80 hover:bg-foreground hover:text-background border border-foreground/15 px-2.5 py-1 rounded-full transition-all shrink-0"
                    >
                        timeline <ArrowUpRight className="w-3 h-3" />
                    </Link>
                </div>
            </motion.div>
        </div>
    );
}

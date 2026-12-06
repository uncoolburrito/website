"use client";

import { useState } from "react";
import { motion, Variants } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import SpotifyPlayer from "./components/spotify-player";
import DeskScene from "./components/DeskScene";
import LastOverhead from "./components/last-overhead";
import WorkWidget from "./components/work-widget";
import FavoritePhotoWidget from "./components/favorite-photo-widget";

export default function Home() {
  const [isPlaying, setIsPlaying] = useState<boolean | null>(null);
  const [isOverhead, setIsOverhead] = useState<boolean | null>(null);

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.2,
      },
    },
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        type: "spring",
        stiffness: 100,
        damping: 20,
      },
    },
  };

  return (
    <div className="w-full max-w-4xl flex flex-col px-6 mx-auto">
      {/* First-screen stage: hero + widgets centered, desk anchored at bottom */}
      <div className="min-h-[calc(100svh-80px)] sm:min-h-[calc(100svh-96px)] flex flex-col justify-between pt-6 sm:pt-8">
        <motion.section
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="relative flex-1 flex flex-col justify-center gap-5 pb-6"
        >
          <motion.h1
            variants={itemVariants}
            className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-foreground"
          >
            Ramiz Rahman
          </motion.h1>
          <motion.p
            variants={itemVariants}
            className="text-lg sm:text-xl text-foreground/80 font-medium max-w-xl"
          >
            i do things. some main quests, mostly side quests.
          </motion.p>

          {/* 1 over 1-1-1 widget grid */}
          <div className="mt-1 flex flex-col gap-5">
            <motion.div variants={itemVariants} className="relative grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5">
              <div className="flex flex-col gap-2 min-w-0">
                <span className="text-sm sm:text-base text-foreground/50 font-medium">
                  what i do:
                </span>
                <WorkWidget />
              </div>
            </motion.div>

            {/* 3 x 1 widget row directly above the desk (on mobile, Spotify sits last right above the turntable) */}
            <motion.div variants={itemVariants} className="relative grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5 items-stretch">
              <div className="order-3 md:order-1 flex flex-col gap-2 min-w-0">
                <span className={`text-sm sm:text-base text-foreground/50 font-medium transition-opacity duration-300 ${isPlaying === null ? 'opacity-0' : 'opacity-100'}`}>
                  {isPlaying ? "what i'm listening to rn:" : "i last listened to:"}
                </span>
                <SpotifyPlayer onPlaybackChange={setIsPlaying} />
              </div>

              <div className="order-1 md:order-2 flex flex-col gap-2 min-w-0">
                <span className={`text-sm sm:text-base text-foreground/50 font-medium transition-opacity duration-300 ${isOverhead === null ? 'opacity-0' : 'opacity-100'}`}>
                  {isOverhead ? "what's flying above me rn:" : "the last plane that passed by:"}
                </span>
                <LastOverhead onPlaybackChange={setIsOverhead} />
              </div>

              <div className="order-2 md:order-3 flex flex-col gap-2 min-w-0">
                <span className="text-sm sm:text-base text-foreground/50 font-medium">
                  last photo i favourited:
                </span>
                <FavoritePhotoWidget />
              </div>
            </motion.div>
          </div>
        </motion.section>

        {/* Desk Scene anchored at the bottom of the first viewport */}
        <motion.div
          variants={itemVariants}
          initial="hidden"
          animate="visible"
          className="relative w-full shrink-0"
        >
          <DeskScene />
        </motion.div>
      </div>

      {/* Footer Section (revealed on scroll) */}
      <motion.footer
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-8 py-12 border-t border-foreground/10"
      >
        <motion.div variants={itemVariants} className="flex gap-2 sm:gap-4 flex-wrap">
          <a href="https://twitter.com/kramizr" target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-foreground/60 hover:bg-foreground hover:text-background px-3 py-1.5 rounded-full transition-all duration-300 ease-out hover:scale-105 active:scale-95 flex items-center gap-1">
            Twitter <ArrowUpRight className="w-3 h-3" />
          </a>
          <a href="https://www.linkedin.com/in/ramizr/" target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-foreground/60 hover:bg-foreground hover:text-background px-3 py-1.5 rounded-full transition-all duration-300 ease-out hover:scale-105 active:scale-95 flex items-center gap-1">
            LinkedIn <ArrowUpRight className="w-3 h-3" />
          </a>
          <a href="https://www.instagram.com/philonoistr/" target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-foreground/60 hover:bg-foreground hover:text-background px-3 py-1.5 rounded-full transition-all duration-300 ease-out hover:scale-105 active:scale-95 flex items-center gap-1">
            Instagram <ArrowUpRight className="w-3 h-3" />
          </a>
        </motion.div>

        <motion.p variants={itemVariants} className="text-sm text-foreground/40 font-medium tracking-tight">
          © {new Date().getFullYear()} Ramiz Rahman
        </motion.p>
      </motion.footer>
    </div>
  );
}

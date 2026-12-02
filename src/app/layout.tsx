import type { Metadata } from "next";
import { Geist, Geist_Mono, Hanken_Grotesk, Shadows_Into_Light_Two, Special_Elite } from "next/font/google";
// import CustomCursor from "./components/custom-cursor";
import YouTubeAmbientEngine from "./components/youtube-ambient-engine";
import Header from "./components/header";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const hankenGrotesk = Hanken_Grotesk({
  variable: "--font-hanken-grotesk",
  subsets: ["latin"],
});

const shadowsIntoLightTwo = Shadows_Into_Light_Two({
  weight: "400",
  variable: "--font-shadows-into-light-two",
  subsets: ["latin"],
});

const specialElite = Special_Elite({
  weight: "400",
  variable: "--font-special-elite",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ramiz",
  description: "Personal Website",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                var theme = localStorage.getItem('theme') || 'theme1';
                document.documentElement.setAttribute('data-theme', theme);
              } catch (e) {}
            `,
          }}
        />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${hankenGrotesk.variable} ${shadowsIntoLightTwo.variable} ${specialElite.variable} antialiased`}
        suppressHydrationWarning
      >
        {/* <CustomCursor /> */}
        <YouTubeAmbientEngine />
        <Header />
        <main className="w-full flex flex-col items-center">
          {children}
        </main>
      </body>
    </html>
  );
}

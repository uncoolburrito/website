import { NextRequest, NextResponse } from "next/server";
import { Redis } from "@upstash/redis";
import crypto from "crypto";

const redisUrl = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

const redis = (redisUrl && redisToken)
  ? new Redis({
      url: redisUrl,
      token: redisToken,
    })
  : null;

export const dynamic = "force-dynamic";

// Seed data using high-quality Unsplash URLs (cozy desk, vinyl player, rainy London window)
const seedPolaroids = [
  {
    id: "p1",
    url: "https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=600&q=80",
    caption: "cozy afternoon desk vibes...",
    timestamp: "2 min ago",
    author: "stranger_45",
  },
  {
    id: "p2",
    url: "https://images.unsplash.com/photo-1515694346937-94d85e41e6f0?auto=format&fit=crop&w=600&q=80",
    caption: "watching the rain in London.",
    timestamp: "1 hr ago",
    author: "lucid_dreamer",
  },
  {
    id: "p3",
    url: "https://images.unsplash.com/photo-1539635278303-d4002c07eae3?auto=format&fit=crop&w=600&q=80",
    caption: "vinyl and warm spotlights",
    timestamp: "3 hrs ago",
    author: "analog_soul",
  },
];

export async function GET() {
  try {
    if (!redis) {
      console.warn("[Polaroid API] Redis is not configured. Returning static seed data.");
      return NextResponse.json(seedPolaroids, { status: 200 });
    }

    const cached = await redis.lrange("community_polaroids", 0, -1);
    if (!cached || cached.length === 0) {
      console.log("[Polaroid API] Redis cache is empty. Seeding defaults...");
      // Seed the Redis list with default photos
      for (const photo of [...seedPolaroids].reverse()) {
        await redis.lpush("community_polaroids", JSON.stringify(photo));
      }
      return NextResponse.json(seedPolaroids, { status: 200 });
    }

    const photos = cached.map((item) => (typeof item === "string" ? JSON.parse(item) : item));
    return NextResponse.json(photos, { status: 200 });
  } catch (error) {
    console.error("[Polaroid API] GET Route Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { url, caption, author } = await req.json();

    if (!url) {
      return NextResponse.json({ error: "Missing image URL data" }, { status: 400 });
    }

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    let imageUrl = url;

    // 1. Attempt Cloudinary upload if configured
    if (cloudName && apiKey && apiSecret && url.startsWith("data:")) {
      try {
        const timestamp = Math.round(new Date().getTime() / 1000);
        const signature = crypto
          .createHash("sha1")
          .update(`timestamp=${timestamp}${apiSecret}`)
          .digest("hex");

        const formData = new URLSearchParams();
        formData.append("file", url);
        formData.append("timestamp", String(timestamp));
        formData.append("api_key", apiKey);
        formData.append("signature", signature);

        const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
          method: "POST",
          body: formData,
        });

        if (response.ok) {
          const resData = await response.json();
          if (resData.secure_url) {
            imageUrl = resData.secure_url;
            console.log("[Polaroid API] Successfully uploaded photo to Cloudinary:", imageUrl);
          }
        } else {
          const errText = await response.text();
          console.error("[Polaroid API] Cloudinary API upload error details:", errText);
        }
      } catch (uploadError) {
        console.error("[Polaroid API] Failed to upload to Cloudinary, falling back to base64:", uploadError);
      }
    }

    // 2. Format community polaroid metadata
    const userAuthor = author || `stranger_${Math.floor(10 + Math.random() * 90)}`;
    const newPhoto = {
      id: Math.random().toString(36).substr(2, 9),
      url: imageUrl,
      caption: caption || "my polaroid shot",
      timestamp: "Just now",
      author: userAuthor,
    };

    // 3. Write back to Upstash Redis
    if (redis) {
      await redis.lpush("community_polaroids", JSON.stringify(newPhoto));
      await redis.ltrim("community_polaroids", 0, 49); // Keep latest 50 submissions
    } else {
      console.warn("[Polaroid API] Redis not configured. Photo saved in memory context only.");
    }

    return NextResponse.json(newPhoto, { status: 201 });
  } catch (error) {
    console.error("[Polaroid API] POST Route Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

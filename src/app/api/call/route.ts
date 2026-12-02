import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

export const dynamic = "force-dynamic";

// Default demo codes if environment variables are not configured
const DEFAULT_CODES: Record<string, string> = {
  "247": "ramiz-rotary-line-247",
  "1979": "ramiz-rotary-line-1979",
};

// In-memory rate limiting map (IP -> timestamps)
const rateLimitMap = new Map<string, number[]>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const MAX_ATTEMPTS_PER_WINDOW = 10;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = rateLimitMap.get(ip) || [];
  const recent = timestamps.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  
  if (recent.length >= MAX_ATTEMPTS_PER_WINDOW) {
    return true;
  }
  
  recent.push(now);
  rateLimitMap.set(ip, recent);
  return false;
}

function parseEnvCodes(): Record<string, string> {
  const envCodes = process.env.CALL_CODES;
  if (!envCodes) return DEFAULT_CODES;
  
  try {
    // Format: "code1:room1,code2:room2" or JSON string
    if (envCodes.startsWith("{")) {
      return JSON.parse(envCodes);
    }
    const map: Record<string, string> = {};
    const pairs = envCodes.split(",");
    for (const pair of pairs) {
      const [k, v] = pair.split(":").map((s) => s.trim());
      if (k && v) map[k] = v;
    }
    return Object.keys(map).length > 0 ? map : DEFAULT_CODES;
  } catch (e) {
    console.error("[Call API] Error parsing CALL_CODES env variable:", e);
    return DEFAULT_CODES;
  }
}

// Constant-time string comparison to prevent timing side-channel attacks
function safeCompare(a: string, b: string): boolean {
  try {
    const bufA = Buffer.from(a, "utf-8");
    const bufB = Buffer.from(b, "utf-8");
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  const startTime = Date.now();

  try {
    // Rate-limiting check per client IP
    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
    if (isRateLimited(clientIp)) {
      console.warn(`[Call API] Rate limit exceeded for IP ${clientIp}`);
      return NextResponse.json({ ok: false, error: "Too many attempts" }, { status: 429 });
    }

    const body = await req.json().catch(() => ({}));
    const { code } = body;

    // Validate code shape: digits only, length 3 to 10
    if (!code || typeof code !== "string" || !/^\d{3,10}$/.test(code)) {
      return NextResponse.json({ ok: false }, { status: 200 });
    }

    const codeMap = parseEnvCodes();
    let matchedRoom: string | null = null;

    for (const [validCode, roomName] of Object.entries(codeMap)) {
      if (safeCompare(code, validCode)) {
        matchedRoom = roomName;
        break;
      }
    }

    // Uniform timing target to prevent timing side-channels
    const elapsed = Date.now() - startTime;
    const targetDelay = 300 + Math.random() * 150;
    if (elapsed < targetDelay) {
      await new Promise((r) => setTimeout(r, targetDelay - elapsed));
    }

    if (!matchedRoom) {
      return NextResponse.json({ ok: false }, { status: 200 });
    }

    // Unique single-use ephemeral room name suffix
    const ephemeralSuffix = crypto.randomBytes(4).toString("hex");
    const finalRoom = `${matchedRoom}-${ephemeralSuffix}`;

    // Optional server-side push notification (e.g. ntfy.sh)
    const ntfyTopic = process.env.NTFY_TOPIC;
    if (ntfyTopic) {
      try {
        fetch(`https://ntfy.sh/${ntfyTopic}`, {
          method: "POST",
          body: `Incoming rotary line call (Code: ${code})`,
          headers: {
            Title: "Incoming Call ☎",
            Priority: "high",
            Tags: "phone",
          },
        }).catch((err) => console.error("[Call API] ntfy push error:", err));
      } catch (e) {
        console.error("[Call API] Notification error:", e);
      }
    }

    const jitsiHost = process.env.JITSI_HOST || "meet.jit.si";
    return NextResponse.json({
      ok: true,
      room: finalRoom,
      jitsiHost,
    }, { status: 200 });

  } catch (error) {
    console.error("[Call API] Handler error:", error);
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}

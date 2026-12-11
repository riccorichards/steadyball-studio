// Gemini TTS, shared by pnpm voice (lessons) and pnpm voice-cinematic (cinematic reels): the same
// coach's voice, model and style everywhere. The key is sent only in the request header; it is
// never printed, logged or written to a file.

export const TTS_VOICE = "Achird";
export const TTS_MODEL = "gemini-3.8-flash-tts";
/** The calm coach: the lessons (pnpm voice) and the posted cinematic reels (`style: "calm"`). Never
 *  edit it: it is part of every existing take's hash. */
export const STYLE =
  "one warm, encouraging youth football coach explaining a move to 9 to 13 year olds: clear, friendly, calm and steady, a little slow, the same voice and energy from the first line to the last, a short pause between lines";

/** The lively coach (docs/pm/specs/reel-energy.md 7): the same man and voice, his energy following the words. */
export const LIVELY =
  "one warm, encouraging youth football coach (the same man in every line) talking to 9 to 13 year olds: clear and friendly, lively and expressive, his energy rising and falling with what he says, never shouting, a short pause between lines";

/** A voice line's mood (the shot list's voice.mood): a short direction added to the lively coach. */
export const MOODS = {
  curious: "This line is a real question to the viewer: curious and intrigued, the voice lifting at the end.",
  excited: "This line is the action: excited and quick, the energy going up as if a goal is coming.",
  disappointed: "This line shows a mistake: a little disappointed, a soft sigh, slower, never harsh.",
  dramatic: "This line is a slow-motion build-up: dramatic, lower and slower, holding the tension.",
  punchy: "This line is the rule: punchy, short and firm, each word landing on the beat.",
  playful: "This line asks the viewer to answer: playful, with a smile in the voice, a friendly tease.",
  proud: "This line is the slogan: proud, warm and confident, a strong finish.",
} as const;
export type Mood = keyof typeof MOODS;

/** The style prompt of one line: calm (the old STYLE, unchanged), or the lively coach plus his mood's direction. */
export function voiceStyle(style?: "calm" | "lively", mood?: Mood): string {
  if (style === "calm") return STYLE;
  return mood ? `${LIVELY}. ${MOODS[mood]}` : LIVELY;
}

/** A WAV's length from its header (the data chunk's size over the byte rate). */
export function wavMs(buf: Buffer): number {
  const byteRate = buf.readUInt32LE(28);
  let p = 12;
  while (p + 8 <= buf.length) {
    const id = buf.toString("ascii", p, p + 4);
    const size = buf.readUInt32LE(p + 4);
    if (id === "data")
      return Math.round((Math.min(size, buf.length - p - 8) / byteRate) * 1000);
    p += 8 + size + (size % 2);
  }
  throw new Error("not a WAV file (no data chunk)");
}

/** One Gemini take of a script (a WAV). Busy or rate-limited: waits and tries again a few times. */
export async function speak(
  text: string,
  o: { key: string; model?: string; voice?: string; style?: string },
): Promise<Buffer> {
  const model = o.model ?? TTS_MODEL;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": o.key },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text, speech_metadata: { style: o.style ?? STYLE } }],
          },
        ],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: { voiceConfig: { voice: o.voice ?? TTS_VOICE } },
        },
      }),
    });
    const body = (await res.json().catch(() => ({}))) as {
      candidates?: {
        content?: { parts?: { inlineData?: { data?: string } }[] };
      }[];
      error?: { message?: string; status?: string };
    };
    if (res.ok) {
      const part = body.candidates?.[0]?.content?.parts?.find(
        (p) => p.inlineData?.data,
      );
      if (!part?.inlineData?.data) throw new Error("the answer has no audio");
      return Buffer.from(part.inlineData.data, "base64");
    }
    if ((res.status === 429 || res.status >= 500) && attempt < 5) {
      await new Promise((r) => setTimeout(r, 2000 * attempt));
      continue;
    }
    throw new Error(
      `Gemini ${String(res.status)} ${body.error?.status ?? ""}: ${body.error?.message ?? "no details"}`,
    );
  }
}

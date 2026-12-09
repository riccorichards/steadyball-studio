// Gemini TTS, shared by pnpm voice (lessons) and pnpm voice-cinematic (cinematic reels): the same
// coach's voice, model and style everywhere. The key is sent only in the request header; it is
// never printed, logged or written to a file.

export const TTS_VOICE = "Achird";
export const TTS_MODEL = "gemini-3.8-flash-tts";
/** How the coach sounds: the same direction in every language, for the whole script. */
export const STYLE =
  "one warm, encouraging youth football coach explaining a move to 9 to 13 year olds: clear, friendly, calm and steady, a little slow, the same voice and energy from the first line to the last, a short pause between lines";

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

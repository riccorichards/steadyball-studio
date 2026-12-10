// Gemini text with a JSON answer, shared by pnpm translate (lessons) and pnpm translate-copy
// (cinematic copy.json): the same model, temperature and retries. The key is sent only in the
// request header; it is never printed, logged or written to a file.

export const TEXT_MODEL = "gemini-3.8-flash";

/** One Gemini call whose answer is JSON. Busy or rate-limited: waits and tries again a few times. */
export async function askJson<T = unknown>(prompt: string, o: { key: string; model?: string }): Promise<T> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${o.model ?? TEXT_MODEL}:generateContent`;
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": o.key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.3 },
      }),
    });
    const body = (await res.json().catch(() => ({}))) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
      error?: { message?: string; status?: string };
    };
    if (res.ok) {
      const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      return JSON.parse(text) as T;
    }
    if ((res.status === 429 || res.status >= 500) && attempt < 4) {
      await new Promise((r) => setTimeout(r, 2000 * attempt));
      continue;
    }
    throw new Error(`Gemini ${res.status}: ${body.error?.status ?? ""} ${body.error?.message ?? ""}`.trim());
  }
}

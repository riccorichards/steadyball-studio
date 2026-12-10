"""Cut one recorded script into its lines, and find each line's key word (E314, E316).

    python scripts/align.py <request.json>

request.json: { "wav", "lang", "lines": [{ "text", "keyStart" | null }] }: the lines in the order
they were read, text without stars, keyStart the key's first character in its line. Prints
[{ "startMs", "endMs", "keyMs" | null } | null] per line as JSON on stdout (logs go to stderr);
keyMs counts from the line's own start.

Forced alignment with Meta's MMS aligner (torchaudio.pipelines.MMS_FA): we know every word, so the
model only has to find where each one is in the audio. Georgian, Russian and Turkish are romanised first
(uroman), and digits are spelled out, because the aligner knows only letters. Offline, CPU, about
20 ms precise; the model (~1.2 GB) downloads once into torch's cache.
"""

import json
import re
import sys
import wave

import numpy as np
import torch
import torchaudio
import uroman as ur

NUMBERS = {
    "en": ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven"],
    "ru": ["ноль", "один", "два", "три", "четыре", "пять", "шесть", "семь", "восемь", "девять", "десять", "одиннадцать"],
    "ka": ["ნული", "ერთი", "ორი", "სამი", "ოთხი", "ხუთი", "ექვსი", "შვიდი", "რვა", "ცხრა", "ათი", "თერთმეტი"],
    "tr": ["sıfır", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz", "on", "on bir"],
}
UROMAN_LANG = {"ka": "kat", "ru": "rus", "en": "eng", "tr": "tur"}
LEAD_MS = 120  # kept before a line's first sound
TAIL_MS = 300  # kept after its last


def log(*a):
    print(*a, file=sys.stderr)


def read_wav(path):
    with wave.open(path, "rb") as w:
        rate, n, width, ch = w.getframerate(), w.getnframes(), w.getsampwidth(), w.getnchannels()
        raw = w.readframes(n)
    if width != 2:
        raise ValueError(f"{path}: expected 16-bit PCM")
    a = np.frombuffer(raw, dtype="<i2").astype(np.float32) / 32768.0
    if ch > 1:
        a = a.reshape(-1, ch).mean(axis=1)
    return torch.from_numpy(a.copy()).unsqueeze(0), rate, len(a) / rate * 1000


def spell_digits(word, lang):
    names = NUMBERS.get(lang, NUMBERS["en"])
    return re.sub(r"\d+", lambda m: " " + (names[int(m.group())] if int(m.group()) < len(names) else m.group()) + " ", word)


def tokens_of(text, lang, roman, dictionary):
    """A line's words, and its words as the aligner's letters: [(token, word index)]."""
    words = [(m.start(), m.group()) for m in re.finditer(r"\S+", text)]
    out = []
    for i, (_, w) in enumerate(words):
        rom = roman.romanize_string(spell_digits(w, lang), lcode=UROMAN_LANG.get(lang)).lower()
        # "-" is the aligner's blank symbol, so a hyphen splits the word (მე-9 → me cxra)
        for part in rom.replace("-", " ").split():
            clean = "".join(c for c in part if c in dictionary and c != "-")
            if clean:
                out.append((clean, i))
    return words, out


def main():
    req = json.load(open(sys.argv[1], encoding="utf8"))
    bundle = torchaudio.pipelines.MMS_FA
    log("loading the aligner …")
    model = bundle.get_model(with_star=False, dl_kwargs={"progress": False})
    model.eval()
    dictionary = bundle.get_dict(star=None)
    aligner = bundle.get_aligner()
    roman = ur.Uroman()

    lang = req["lang"]
    tokens, where, key_word = [], [], []
    for li, line in enumerate(req["lines"]):
        words, toks = tokens_of(line["text"], lang, roman, dictionary)
        kw = None
        ks = line.get("keyStart")
        if ks is not None and words:
            kw = next((i for i, (s, w) in enumerate(words) if s <= ks < s + len(w)), None)
            if kw is None:
                kw = next((i for i, (s, _) in enumerate(words) if s >= ks), len(words) - 1)
        key_word.append(kw)
        for t, wi in toks:
            tokens.append(t)
            where.append((li, wi))

    wav, rate, total_ms = read_wav(req["wav"])
    if rate != bundle.sample_rate:
        wav = torchaudio.functional.resample(wav, rate, bundle.sample_rate)
    with torch.inference_mode():
        emission, _ = model(wav)
    spans = aligner(emission[0], [[dictionary[c] for c in t] for t in tokens])
    ms_per_frame = wav.size(1) / emission.size(1) / bundle.sample_rate * 1000

    first, last, key = {}, {}, {}
    for (li, wi), sp in zip(where, spans):
        s, e = sp[0].start * ms_per_frame, sp[-1].end * ms_per_frame
        first.setdefault(li, s)
        last[li] = e
        if wi == key_word[li] and li not in key:
            key[li] = s

    out = []
    for li in range(len(req["lines"])):
        if li not in first:
            out.append(None)
            continue
        prev_end = last.get(li - 1, 0.0)
        next_start = first.get(li + 1, total_ms)
        # a little air either side, never into the neighbouring line
        start = max(first[li] - LEAD_MS, (prev_end + first[li]) / 2, 0.0)
        end = min(last[li] + TAIL_MS, (last[li] + next_start) / 2, total_ms)
        k = key.get(li)
        out.append({
            "startMs": round(start),
            "endMs": round(end),
            "keyMs": round(k - start) if k is not None else None,
        })
    print(json.dumps(out))


if __name__ == "__main__":
    main()

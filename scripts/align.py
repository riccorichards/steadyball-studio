"""When does a caption's key word start in its voice file? (E314)

    python scripts/align.py <requests.json>

requests.json: [{ "id", "wav", "text", "lang", "keyStart" }], text without stars, keyStart the key's
first character in it. Prints { id: keyMs | null } as JSON on stdout (logs go to stderr).

Forced alignment with Meta's MMS aligner (torchaudio.pipelines.MMS_FA): we know every word, so the
model only has to find where each one is in the audio. Georgian and Russian are romanised first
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
}
UROMAN_LANG = {"ka": "kat", "ru": "rus", "en": "eng"}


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
    return torch.from_numpy(a.copy()).unsqueeze(0), rate


def spell_digits(word, lang):
    names = NUMBERS.get(lang, NUMBERS["en"])
    return re.sub(r"\d+", lambda m: " " + (names[int(m.group())] if int(m.group()) < len(names) else m.group()) + " ", word)


def main():
    reqs = json.load(open(sys.argv[1], encoding="utf8"))
    bundle = torchaudio.pipelines.MMS_FA
    log("loading the aligner …")
    model = bundle.get_model(with_star=False, dl_kwargs={"progress": False})
    model.eval()
    dictionary = bundle.get_dict(star=None)
    aligner = bundle.get_aligner()
    roman = ur.Uroman()
    out = {}
    for r in reqs:
        try:
            out[r["id"]] = key_ms(r, bundle, model, dictionary, aligner, roman)
        except Exception as e:  # one bad file doesn't stop the rest
            log(f"{r['id']}: {e}")
            out[r["id"]] = None
    print(json.dumps(out))


def key_ms(r, bundle, model, dictionary, aligner, roman):
    text, lang = r["text"], r["lang"]
    # words with where they start in the caption
    words = [(m.start(), m.group()) for m in re.finditer(r"\S+", text)]
    key_i = next((i for i, (s, w) in enumerate(words) if s <= r["keyStart"] < s + len(w)), None)
    if key_i is None:
        key_i = next((i for i, (s, _) in enumerate(words) if s >= r["keyStart"]), len(words) - 1)
    # each caption word → the letters the aligner knows (a word can become several, or none)
    tokens, owner = [], []
    for i, (_, w) in enumerate(words):
        spoken = spell_digits(w, lang)
        rom = roman.romanize_string(spoken, lcode=UROMAN_LANG.get(lang)).lower()
        # "-" is the aligner's blank symbol, so a hyphen splits the word (მე-9 → me cxra)
        for part in rom.replace("-", " ").split():
            clean = "".join(c for c in part if c in dictionary and c != "-")
            if clean:
                tokens.append(clean)
                owner.append(i)
    if not tokens:
        return None
    wav, rate = read_wav(r["wav"])
    if rate != bundle.sample_rate:
        wav = torchaudio.functional.resample(wav, rate, bundle.sample_rate)
    with torch.inference_mode():
        emission, _ = model(wav)
    spans = aligner(emission[0], [[dictionary[c] for c in t] for t in tokens])
    sec_per_frame = wav.size(1) / emission.size(1) / bundle.sample_rate
    # the first aligned piece of the key word; else the end of the word before it
    for t, i in enumerate(owner):
        if i == key_i:
            return round(spans[t][0].start * sec_per_frame * 1000)
    before = [t for t, i in enumerate(owner) if i < key_i]
    if before:
        return round(spans[before[-1]][-1].end * sec_per_frame * 1000)
    return 0


if __name__ == "__main__":
    main()

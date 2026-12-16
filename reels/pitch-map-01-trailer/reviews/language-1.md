REJECT

# Language review 1: `pitch-map-01-trailer` (copy.json, ka and ru)

Language reviewer, 9 Dec 2026. Checked every ka and ru line in `copy.json` (t1-t4, c1-c4,
ground, voice) against the English, `playbook/pitch-map.md` (zones, kid words, Decision 10),
the glossary in `ai/PITCH_GUIDE.md` and the old `steadyball-reels/zone-14/copy.json`. The slogans
and `end` are fixed and were not judged.

Georgian passes as written. Russian has two problems; both are for the **Localizer** to fix. No
known error applies (known errors 1-2 are about tactics).

## Problems

### 1. ru `ground.thirds` (beat 2, the map appears): the thirds' names
- **Rule:** 2 Natural, 3 Football terms.
- **Current:** `"Построение", "Середина", "Завершение"`
- **What is wrong:** these are word-for-word renderings of the English labels, not names Russian
  coaches give the thirds. Painted alone on the grass, a Russian 10-year-old reads «Построение»
  as lining up in PE and «Завершение» as "the end". They also break in the sentences later parts
  need ("in the build-up third, keep the ball safe": «в трети построения» is not Russian). Every
  Russian coach and commentator says «своя / средняя / чужая треть»; the old zone-14 reel already
  uses it, so the series stays consistent. The zone is the same: the playbook names the thirds from
  the team with the ball, and the build-up third is our own third, the finishing third theirs.
- **Replacement:** `"Своя треть", "Средняя треть", "Чужая треть"`

### 2. ru `voice.hook` (beat 1, 0-2 s): too long for the beat
- **Rule:** 6 Length (and 2 Natural).
- **Current:** `"Каждое поле прячет карту. Только никто тебе её не показывает."`
- **What is wrong:** about 25 syllables against the English 11 ("Every pitch hides a map. Nobody
  shows you."), more than twice as long; it won't fit a 2 s hook. «Только никто тебе её не
  показывает» is also flatter than the usual spoken form.
- **Replacement:** `"Каждое поле прячет карту. Никто тебе её не покажет."` (about 18
  syllables, the same as the ka line; «никто тебе не покажет» is how Russians say "nobody shows
  you" in a hook.)

## The Localizer's doubts, settled

- **ka thirds, full or short:** keep the full names `აგების მესამედი / შუა მესამედი / დასრულების
  მესამედი`. They are the playbook's approved words (Decision 10). The bare genitive (`აგების`) reads
  broken, and the bare noun `დასრულება` reads as "the end". The old reel painted full names of the
  same length (`დაცვის მესამედი`), so they fit.
- **ka c3, `ვერსია` or `ვარაუდი`:** keep `ვერსია`. «დაწერე შენი ვერსია კომენტარებში» is the
  everyday Georgian comment call a kid sees; `ვარაუდი` is correct but sounds like schoolwork.
- **ka t4.label, `1-ლი ნაწილი 10-დან` or `1/10`:** keep `1-ლი ნაწილი 10-დან`. It is correct (1 takes
  `-ლი`, not `მე-1`), a kid reads it, and the label is the small chapter line, not big type. It also
  matches the later labels (`მე-6 ნაწილი 10-დან`) and t4.l2 `მე-6 ნაწილშია`.
- **ka t1/c1, `მალავს`:** keep it. The hook needs the secret, and «ყველა მოედანი რუკას მალავს»
  reads naturally.
- **ru thirds:** see problem 1.
- **ru lanes `полосы`:** keep. It matches the zone-14 reel and the series rule ("lanes", never
  «коридоры»).
- **ru t4/c4, `в части 6` or `в шестой части`:** keep `в части 6`. It echoes the label «Часть 6»
  the kid will look for, it is short for big type, and no voice reads it.
- **ru c3, `вариант`:** keep. «Пиши свой вариант в комментариях» is the usual call; «догадку»
  is bookish.

## Checked and fine (no change)

- ka: t1-t4 and c1-c4. Meaning, grammar and numerals are right (`3 მესამედი`, `5 ზოლი`, `5 საიდუმლო
  ზონა`, `მე-6 ნაწილშია`). There is one starred key word per caption, and it is the right one
  (`რუკას`, `საიდუმლო`, `ვერსია`, `მე-6 ნაწილშია` = "part 6"). t3.sub is the playbook's kid line for
  Zone 14. Lanes use the glossary's `ფლანგი` and `ცენტრი`. The voice lines are natural; their
  length is normal for Georgian.
- ru: t1-t4 and c1-c4. Agreement is right (`3 трети`, `5 полос`, `5 секретных зон`), and the stars
  are right (`карту`, `секретных`, `вариант`, `части 6`). «Центр, прямо перед их штрафной»
  matches the old reel. `voice.question` is fine.

REJECT

# Language review 2: `pitch-map-01-trailer` (copy.json, brief v2, ka and ru)

Language reviewer, 9 Dec 2026. I checked the whole file: all nine beats (label, voice, screen,
l1/l2/sub), ground and the doubts in `_drafts`, against the English, `playbook/pitch-map.md`, the
glossary in `ai/PITCH_GUIDE.md` and the zone-14 reel. Slogans and `end` are fixed and were not
judged. The two fixes from language-1 are in and correct.

There are three problems. All are for the **Localizer**, and each is a word or a line. No known
error applies.

## Problems

### 1. ka `halfspace.screen` (beat 4): "dribble" reads as "score"
- **Rule:** 1 Meaning, 2 Natural.
- **Current:** `მიაწოდე, გაიტანე ან *დაარტყი*`
- **What is wrong:** on its own, `გაიტანე` means "score" to a kid (`გოლი გაიტანე`). The same reel
  says `გოლის გატანა` in the golden zone a few seconds later. The card then reads "pass, score or
  shoot". The playbook sentence keeps the word, but on a three-word card nothing around it
  shows that it means dribbling.
- **Replacement:** `მიაწოდე, მოატყუე ან *დაარტყი*` (`მოატყუე` = beat him with the ball, how Georgian
  kids say "dribble past").

### 2. ka voice numbers (beats 2, 3 and 9): write numbers as the voice says them
- **Rule:** 4 Grammar and spelling (numbers for the voice; playbook: "მე-14" is read
  "მეთოთხმეტე").
- **Current:** `thirds.voice` `3 მესამედი. …`, `lanes.voice` `5 ზოლი. …`, `outro.voice`
  `პასუხი მე-6 ნაწილშია. …`
- **What is wrong:** voice lines are spoken text. The TTS can read `მე-6` as "მე ექვსი". The ru
  voice lines already write numbers as words, so ka should too. On-screen text keeps the digits.
- **Replacement:**
  - `thirds.voice`: `სამი მესამედი. ხაზს გადახვალ და ამოცანა იცვლება.`
  - `lanes.voice`: `ხუთი ზოლი. საჯარიმოს ხაზები გაჩვენებს, სად გადის.`
  - `outro.voice`: `პასუხი მეექვსე ნაწილშია. გამოგვყევი, მთელ რუკას ნახავ.`

### 3. ru gap term (beat 6): «Щель» → «Разрыв»
- **Rule:** 3 Football terms, 2 Natural.
- **Current:** `gap.label` «Щель», `gap.voice` «Щель. Забегай. …», `ground.zones.gap` «Щель»
- **What is wrong:** Russian coaches call the space between two defenders a «разрыв»
  («открыться в разрыв», «забегание в разрыв»). To a 10-year-old, «щель» is a crack in a wall or a
  door; it isn't a zone name, and it reads oddly as a big label.
- **Replacement:**
  - `gap.label`: `Разрыв`
  - `gap.voice`: `Разрыв. Забегай. Защитники не знают, кто тебя берёт.`
  - `ground.zones.gap`: `Разрыв`

## The Localizer's doubts, settled

- **ka voice lengths:** at a calm pace (about 4.5 syllables/s) each ka zone line is 17-19
  syllables, about 3.8-4.3 s: thirds 18, lanes 17, half-space 17, pocket 19, gap 19, golden
  17. All fit the 3.5-4.5 s window; no cuts are needed. The ru lines are 14-17 syllables and fit too.
- **ka `pocket.voice`, keep `ის`:** yes. Without it, the line can be heard as "nobody moves".
  It still fits (19 syllables).
- **ka `gap.voice`, `მცველებმა არ იციან, ვინ დაგიჭიროს`:** keep it. It is correct (`იცის` takes
  the ergative), shorter than the playbook line, and says the same thing.
- **ka `golden.screen`, two-word star `*კარის მოედნამდე*`:** keep it. `კარის მოედანი` is one term
  (six-yard box), just as the English star covers "six-yard".
- **ka `halfspace.screen` `გაიტანე`:** changed; see problem 1.
- **ru half-space «Полуфланг»:** keep it everywhere (label, ground lanes, zones). It is what Russian
  coaches and kids say, and the zone-14 reel uses it. «Полупространство» is analysts' jargon.
- **ru gap «Щель»:** changed; see problem 3.
- **ru pocket «держит»:** keep. «Никто не держит» is the football word for marking.
- **ru voice numbers as words** («Три трети», «Пять полос», «в шестой части»), digits on screen
  («3 трети», «в части 6»): correct. Keep them.
- **ru «Пиши в комментариях»:** keep it in both the sub and the voice.

## Checked and fine (no change)

- **ka:** hook, thirds, lanes, pocket, gap, golden, zone14 and outro, apart from the fixes above.
  Each screen line has one star on the right word (`ამოცანა`, `საჯარიმოს`, `დაარტყი`, `მოძრაობს`,
  `განაპირა`, `კარის მოედნამდე`). The terms follow the playbook and glossary (`ზოლი`, `ფლანგი`,
  `ნახევარსივრცე`, `ჯიბე`, `ღიობი`, `ოქროს ზონა`, `გიმეურვებს`, `შეიჭერი`). `ეს კი? რა ჰქვია?`
  is natural. The ground thirds are as settled in language-1.
- **ru:** hook, thirds, lanes, half-space, pocket, golden, zone14 and outro. The meaning matches
  the English, and the stars are right (`задача`, `штрафной`, `удар`, `движется`, `крайний`,
  `вратарской`). «Кто тебя берёт», «от точки пенальти до вратарской» and «Своя / Средняя / Чужая
  треть» are all natural.

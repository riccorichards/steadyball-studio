REJECT

# Language review 1: `pitch-map-03-lanes-attack` (copy.json, ka and ru)

Language reviewer, 10 Dec 2026. I checked every ka and ru line (hook, lanes, widths, wrong, right,
rule with tease, ask with next, ground, end) against the English, `brief.md`, the page's kid words
and zone 2 lines in `playbook/pitch-map.md`, the app's `pos.W` / `pos.FB` (`packages/i18n`), and
the series choices settled in the trailer's language-1 and language-2 and in reel 2's language-1.

Timing uses the series' rate: about 4.5-5 syllables a second for ka and about 5 for ru. Each beat
has its own voice file that starts inside the beat (`cinematic.ts` VoiceSchema), so a line that runs
past its beat plays over the next beat's line.

There are two problems for the **Localizer** and one timing note for the **shot list**. No known
error applies (known errors 1-2 are about tactics).

## Problems

### 1. ka `widths.voice` (beat 3, ~4 s): too long for the beat
- **Rule:** 6 Length.
- **Current:** `სიგანე სხვადასხვაა. ცენტრი ყველაზე განიერია, ნახევარსივრცე ყველაზე ვიწრო.`
- **What is wrong:** it is 27 syllables (სი-გა-ნე 3, სხვა-და-სხვა-ა 4, ცენ-ტრი 2, ყვე-ლა-ზე 3,
  გა-ნი-ე-რი-ა 5, ნა-ხე-ვარ-სივ-რცე 5, ყვე-ლა-ზე 3, ვიწ-რო 2), not the 25 in `_decisions`. That is
  about 5.4-6 s in a ~4 s beat (English 3.5 s), so it would run about 1.5 s into the wrong beat's
  line. The first sentence is the one to cut. While the voice plays, the label (`ერთნაირი არაა`) and
  the screen line (`სიგანე *სხვადასხვაა*`) both already say "not the same width". The superlatives
  are the facts the painted metres prove, so they stay.
- **Replacement:** `ცენტრი ყველაზე განიერია, ნახევარსივრცე ყველაზე ვიწრო.` (20 syllables, about
  4.0-4.4 s; the wording is natural and unchanged.)

### 2. ru `wrong.screen` (beat 4): «Близко» loses "shortest"
- **Rule:** 1 Meaning (and 3: the same words for the same idea).
- **Current:** `Близко, но *тесно*`
- **What is wrong:** «Близко» means "near", not "the shortest way". Alone on a card it doesn't say
  what is near, and both superlatives are gone. The voice and the rule beat say «ближе всего …
  теснее всего», so the card should repeat them. That is how the English card repeats "shortest,
  but busiest". The card is still short.
- **Replacement:** `Ближе всего, но *теснее* всего` (the star is on «теснее», the word for
  "busiest". The painted rule word stays «Тесно».)

## Timing note for the shot list (not a Localizer fix)

### 3. ka `lanes.voice` (beat 2, ~5 s): fits only a ~6.5 s beat
- **Rule:** 6 Length.
- **Current:** `საჯარიმოს ხაზები ხუთ ზოლს გაჩვენებს. ფლანგი, ნახევარსივრცე, ცენტრი, ნახევარსივრცე, ფლანგი.`
- **What is wrong:** it is 28 syllables plus a sentence pause and four list pauses, about 6-6.5 s
  in a ~5 s beat. The words are right and natural, and the five names in order are the beat (the
  strips are named as they appear), so I don't cut them. The fix is time: **give beat 2 about
  6.5 s**. The en and ru lines (about 4.8 s and 21 syllables) will then end with a short hold. The
  Producer measures the ka take.
- **Fallback, only if the beat can't grow:** `საჯარიმოს ხაზები ხუთ ზოლს გაჩვენებს: ფლანგები, ნახევარსივრცეები და ცენტრი.`
  (25 syllables, two list pauses fewer). It loses the left-to-right order, so use it only if the
  strips are not named one by one.

## The Localizer's doubts, settled

1. **ka `lanes.voice` length:** see note 3. The words are kept and the beat gets the time.
2. **ka `სავსე` for BUSY:** keep it, both painted and in `ყველაზე სავსეც`. A Georgian coach says
   «ცენტრი სავსეა» the way people say a hall or a bus is full: full of people. A kid understands it
   at once, and it describes a state, not a ban. I rejected the alternatives:
   - `გადატვირთული` is the road word for "busy", but in football `ცენტრის გადატვირთვა` means
     overloading the centre with our own players, a tactic, so it would teach the wrong idea. It
     also adds 3 syllables to an 8 s line that is already full.
   - The playbook's `აქ ყველაზე მეტი მეტოქეა` is the clearest, but it adds 5 syllables.
   - `მჭიდრო` is a fair word, but it is no better than `სავსე`, and a change for taste is not a
     rejection.

   The `-ც` in `ყველაზე სავსეც` ("but the fullest too") is natural. The screen line
   `ყველაზე მოკლე, მაგრამ *სავსე*` and the rule voice keep `სავსე` without `ყველაზე`. That is
   acceptable, and adding it would push the rule line over 4 s.
3. **ru `wrong.screen`:** changed; see problem 2.
4. **ka lengths:** `widths` is too long (problem 1). `wrong` is about 35 syllables, about 7-7.8 s of
   ~8, so it fits, and «ჩაჭრეს» lands at the end, on the interception. `right` is about 32
   syllables, about 6.4-7 s of ~8, so it fits. `rule` is 19 syllables, about 3.8-4.2 s of ~4, which
   is tight but fits. If the take runs past 4 s, use the fallback
   `ფლანგებზე ფართოდ. ცენტრი: ყველაზე მოკლე, მაგრამ სავსე.` (16 syllables; it reads as a rule
   card). `hook` is 16 syllables with the shout read fast. The Localizer's fallback (drop
   `მაგრამ`) is fine. `ask` is 17 syllables and fits.
5. **ru «Полуфланг», «вингер», «Растяни поле»:** keep all three.
   - «Полуфланг» was settled in the trailer's language-2.
   - «Вингер» is the app's `pos.W` and what Russian kids say. It also keeps the winger apart from
     «крайний защитник» in the next beat.
   - «Растяни поле» is the coaches' phrase («растянуть поле / оборону»), and the star on «Растяни»
     is the word that carries "big".

## Also checked

- **Spoken naturally, for kids 9-13 heard through TTS:**
  - ka `მაგრამ კარი ხომ შუაშია`, `მათ განაპირა მცველს გამოსვლა მოუწევს` and `რომელ ზოლში
    თამაშობ?` sound like a coach talking.
  - ru «Но ворота же в центре. Зачем?», «их крайнему защитнику придётся выйти» and «Перемотаем»
    (as reel 2) sound like a coach too.
  - ru `widths.voice` is 21 syllables, about 4.2 s of ~4. That is tight but fits at TTS pace, so no
    change.
- **ka voice numbers are words:** `ხუთ ზოლს` (lanes) and `ხუთი ზოლი` (ask). There are no digits in
  any ka or ru voice line. Digits stay on screen and on the cards: `მე-3 ნაწილი`, `მე-4 ნაწილი:`,
  `5 ზოლი დაცვაში`, `მე-5 ნაწილი`, `14 მ`, «Часть 4», «5 полос в обороне».
- **Slogans and end card match reels 1 and 2 exactly**, compared character by character:
  - ka: `იფიქრე ერთი პასით წინ.` / `შემოგვიერთდი კვირის ლიგაში SteadyBall-ზე · ბმული პროფილშია`
  - ru: «Думай на пас вперёд.» / «Вступай в лигу этой недели в SteadyBall · ссылка в профиле»

  `rule.screen`, `ask.label` and `next.sub` also match reel 2.
- **Terms:**
  - ka `ზოლი`, `ფლანგი`, `ნახევარსივრცე`, `ცენტრი`, `საჯარიმოს ხაზები`, `ფლანგის შემტევი`
    (`pos.W`), `განაპირა მცველი` (`pos.FB`), `ხაზთან`, `მოედანი დიდი გახადე` and `იდექი ფართოდ`
    (playbook kid words).
  - `განიერი` keeps `ფართოდ` for the wing only.
  - ru «Фланг / Полуфланг / Центр», «Линии штрафной», «у бровки», «Перехват».
- **One star per screen line, on the right word:**
  - ka `კარიდან`, `სხვადასხვაა`, `სავსე`, `დიდი`, `მატჩისთვის`.
  - ru «ворот», «разная», «теснее» (after the fix), «Растяни», «матча».
- **Grammar:** ka `ხუთ ზოლს` (the dative takes the truncated numeral) and `მე-` ordinals on screen
  are correct. ru agreement is correct («пять полос», «В какой полосе», «Полуфланги? Часть 5»).

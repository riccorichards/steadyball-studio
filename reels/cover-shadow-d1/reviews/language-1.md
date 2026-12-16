REJECT

Language review, round 1, `reels/cover-shadow-d1/lesson.json` (version 14), animation step, ka and ru.
Reference: `ai/PITCH_GUIDE.md` glossary and `vendor/steadyball/supabase/seed/content/cover-shadow-d*/`.
Role that must fix: Localizer. Only ka changes; ru passes as it is.

## Problems

### 1. Beat 3 ("wrong"), `say`, ka: case ending
- Current: `მე-6-ისკენ *პირდაპირ* გარბიხარ და ბურთი შენს გვერდით მე-8-ს მიდის.`
- What is wrong: `მიდის` is intransitive and does not take a dative object, so `მე-8-ს მიდის` is a
  colloquial case error. A coach says the ball goes *to* the 8: `მე-8-თან მიდის`. Meaning, key word
  and length stay the same.
- Replacement: `მე-6-ისკენ *პირდაპირ* გარბიხარ და ბურთი შენს გვერდით მე-8-თან მიდის.`

## The Localizer's doubts, settled

- **ru shirt numbers as words (`восьмой`, `шестому`, `четвёртого`)**: correct. This is how the app's
  Russian writes them almost everywhere, a Russian coach says them this way, and the voice gets the
  case endings right. Keep them.
- **Beat 2 `sub`, ka `მე-6 მას ეძებს`**: accepted. "Looking for him" with a pass is normal Georgian
  football talk. The lane overlay makes it clear, and it pairs with `ვერ პოულობს` in beat 6 the same
  way "find" pairs in the English.
- **Beat 5 `say`, ka `ხაზზე დადექი`**: accepted. The run ends and stops on the line (the freeze
  follows), the sub names the line (`ბურთი, შენ, მათი მე-8 ერთ ხაზზე`), and the app already uses
  `ბურთიდან მე-8-მდე ხაზზე დადექი`.
- **Beat 6 `say`, ka `ვერ პოულობს`**: accepted. It is natural for a pass ("he can't find his
  teammate") and keeps the English "find".
- **ru `Теневое прикрытие` as the label**: accepted. It is the concept's name in every ru title
  and label in the app (`Теневое прикрытие: увидеть`, `: защита`, `: атака`). Changing it in one reel
  would break consistency, and the captions themselves use the plain `тень`.

## Checked and passing

All the other ka and ru lines: lesson title, labels, l1/l2, subs, tags, the question and its three
options, and every `say`. Meaning matches the English, terms are consistent (`ჩრდილი`/`тень`,
`რკალით`/`по дуге`, `დამალე`/`спрячь`), the ordinal suffixes are correct (`მე-4-ს`, `მე-6-ისკენ`,
`მე-8-ს`), each `say` has exactly one starred key word with the right meaning, and the lengths fit.
A minor note, not a reason to reject: in beat 2 ka `ერთი პასით მიაწოდოს` is a little redundant, but
it is natural when spoken.

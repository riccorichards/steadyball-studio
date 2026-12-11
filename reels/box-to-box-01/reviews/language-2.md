REJECT

Language review 2, box-to-box-01 copy.json v2 (ka, ru against en). Glossary: cinematic/pitch-map/glossary.md.
Nine fixes, all with exact replacement lines. Apply them as written and the copy passes; no new round is needed.
None of these is a known error (known-errors.md lists only tactics errors).

Answers to the writer's doubts:
- ka `stop`, `goal`: "cut-back" is missing or unclear. Fixed in 2 and 3.
- ka `go`: 13 words (about 38 syllables against the English's 26). With the dots that fits 10 s, so no shortening is needed. "still" was dropped, though: fixed in 4, which drops "ახლა" so the line stays the same length.
- ka `stop` label "უმეტესი ნახევარმცველი" is wrong Georgian. Fixed in 1.
- ru `stop` label "Обычный полузащитник" is fine. "Most" becomes "ordinary", which works on a plate. No change.

## Problems

1. **stop.label, ka.** Rule: grammar and meaning.
   Current: `უმეტესი ნახევარმცველი`
   Wrong: "უმეტესი" needs a plural genitive ("ნახევარმცველების უმეტესობა"). With a singular noun it means nothing ("the most-est midfielder"). Use the same idea as ru ("ordinary midfielder"), which is about the same length.
   Replace: `ჩვეულებრივი ნახევარმცველი`

2. **stop.voice, ka.** Rule: meaning (something is lost).
   Current: `ბურთს ართმევს, აწვდის... და ჩერდება. საჯარიმოში არავინაა. გააშორეს.`
   Wrong: "Cut-back." is missing. Without it the viewer doesn't know why the box matters.
   Replace: `ბურთს ართმევს, აწვდის... და ჩერდება. უკან ჩამოწოდება. საჯარიმოში არავინაა. გააშორეს.`

3. **goal.voice, ka.** Rule: natural speech and football terms.
   Current: `ბურთი უკან მოდის. გვიან იჭრება, თავისუფალია. დარტყმა... გოლი!`
   Wrong: "ბურთი უკან მოდის" ("the ball comes back") is vague. A kid hears the ball going backwards, not a cut-back from the byline. Use the same term as in stop.
   Replace: `უკან ჩამოწოდება. გვიან იჭრება, თავისუფალია. დარტყმა... გოლი!`

4. **go.voice, ka.** Rule: meaning (something is lost) and length.
   Current: `თავიდან. ახლა აწვდის... და გარბის! ოცდაათი მეტრი... ორმოცდაათი... სამოცდათხუთმეტი! მათი ექვსიანი ბურთს უყურებს.`
   Wrong: "still" is dropped, and it is the punchline (their six never saw him go). "ახლა" adds nothing after "თავიდან", so drop it to keep the length.
   Replace: `თავიდან. აწვდის... და გარბის! ოცდაათი მეტრი... ორმოცდაათი... სამოცდათხუთმეტი! მათი ექვსიანი ისევ ბურთს უყურებს.`

5. **what.screen, ka.** Rule: key word.
   Current: `ჩვენთან იცავს, *მათთან* გოლს იტანს`
   Wrong: the English key word is *scores*, but the star is on "theirs".
   Replace: `ჩვენთან იცავს, მათთან *გოლს* იტანს`

6. **rule.voice, ka.** Rule: football terms (one word for one idea).
   Current: `წაართვი. გაიქეცი. გვიან შეიჭერი. და თავიდან.`
   Wrong: "თავიდან" is the glossary word for "Rewind.", and it is already used that way in go. Here it would mean "do it again", so the same reel uses one word for two ideas.
   Replace: `წაართვი. გაიქეცი. გვიან შეიჭერი. და კიდევ ერთხელ.`

7. **end.cta, ka.** Rule: meaning.
   Current: `შემოგვიერთდი კვირის ლიგაში SteadyBall-ზე · ბმული პროფილშია`
   Wrong: "კვირის ლიგა" also reads as "Sunday league" (კვირა = Sunday). "This week's" needs "ამ".
   Replace: `შემოგვიერთდი ამ კვირის ლიგაში SteadyBall-ზე · ბმული პროფილშია`

8. **go.voice, ru.** Rule: meaning (something is lost).
   Current: `Перемотаем. Теперь он отдаёт... и БЕЖИТ! Тридцать метров... пятьдесят... семьдесят пять! Их шестёрка смотрит на мяч.`
   Wrong: "still" is dropped, the same punchline as in 4.
   Replace: `Перемотаем. Теперь он отдаёт... и БЕЖИТ! Тридцать метров... пятьдесят... семьдесят пять! Их шестёрка всё ещё смотрит на мяч.`

9. **answer.voice and answer.screen, ru.** Rule: grammar.
   Current voice: `Вот это Камавинга: из штрафной в штрафную, каждую атаку.`
   Current screen: `Из штрафной в штрафную, *каждая* атака`
   Wrong: with no verb, "каждую атаку" (accusative) and "каждая атака" (nominative) are left hanging, and the two lines use different cases. A coach says "в каждой атаке".
   Replace voice: `Вот это Камавинга: из штрафной в штрафную, в каждой атаке.`
   Replace screen: `Из штрафной в штрафную, в *каждой* атаке`

## Checked and fine
ka: open, what.voice, stop.screen, go.screen, goal.screen, answer, rule.screen, ground.rule, ask, counter, end (apart from cta).
ru: open, what, stop, go.screen, goal, rule, ground.rule, ask, counter, end.
Labels: the bare "ბოქსიდან ბოქსამდე" works as a plate caption; the full noun is used on cards and in the ask voice line.

## Glossary
Added: cut-back (ka უკან ჩამოწოდება / ru откат), "Most midfielders" plate (ჩვეულებრივი ნახევარმცველი / Обычный полузащитник), "Then do it again." (და კიდევ ერთხელ. / И снова.).

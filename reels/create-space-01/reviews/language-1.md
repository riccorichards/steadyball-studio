REJECT

Language review 1: create-space-01, copy.json (ka, ru), checked against en and cinematic/pitch-map/glossary.md.
None of these problems are in reels/known-errors.md (that table lists tactics errors only).

## Answers to the writer's questions
- **ka "გასავლელი ბურთი" (through ball): no.** It is not a football term. Georgian coaches and commentators say **გამჭოლი პასი**. Fixed in problem 6.
- **ru "пас в разрез" (through ball): yes.** It is the standard term. The ru screen line does not use it yet (problem 7).
- **ka "წაიყოლე მცველი" (drag a defender): change it.** Georgian football says **გაიყოლე** ("მეურვე გაიყოლა"). წაიყოლე sounds like carrying a thing off. Fixed in problems 8 and 9.
- **ru "оттягивается" (drop deep): yes, in a football context** (n2, where the picture shows it). With no context, bare "оттягиваться" is also teen slang for "to have fun/party". In the hook sub and the ask line add **назад** (problems 2 and 12).
- **ru plates "место / нет места": yes.** Clear and natural on the pitch, and they match "За спиной места нет".
- **Kane / Son:** ka კეინი / სონი (dative სონს) and ru Кейн / Сон (accusative Сона) are correct. Keep them.
- **Rule words:** ka გახსენი ერთი. is not idiomatic: you "open" a door, not a teammate (problem 8). ru Оттяни одного. shares its root with оттягивается (drop deep), so two different ideas sound the same to a kid. Use Утащи (problem 10).

## Problems

1. **n1, voice, ka.** Rule: meaning/natural. "ყველა მოდის ახლოს" is word-for-word, with odd word order. It doesn't say the players come *toward the ball*. "მათი ოთხიანი რჩება" on its own reads "their four remains", not "stays in place".
   - Current `ka notes.n1.voice`: `ყველა მოდის ახლოს. მათი ოთხიანი რჩება. ზურგში სივრცე არაა.`
   - Replace: `ყველა ბურთთან მოდის. მათი ოთხიანი ადგილზე რჩება. ზურგში სივრცე არაა.` (10 words, en 9)

2. **open, sub, ru.** Rule: natural. With no football context yet, "Как Кейн оттягивается" can be read as "How does Kane party". Adding "назад" makes it clearly football.
   - Current `ru open.sub`: `Как Кейн оттягивается, чтобы освободить Сона?`
   - Replace: `Как Кейн оттягивается назад, чтобы освободить Сона?`

3. **n1, voice, ru.** Rule: natural. "Все идут ближе" is a stiff translation of "comes short". A coach says "под мяч".
   - Current `ru notes.n1.voice`: `Все идут ближе. Их четвёрка стоит. За спиной места нет.`
   - Replace: `Все идут под мяч. Их четвёрка стоит. За спиной места нет.`

4. **n4, screen, ka.** Rule: meaning. "ჩვენი 10 ზურგში" has no verb and reads as "our 10 is at the back", which is static. The English "runs" is lost.
   - Current `ka notes.n4.screen`: `ჩვენი 10 *ზურგში*`
   - Replace: `ჩვენი 10 *ზურგში* გარბის` (same as the voice; 4 words like en)

5. **n4, voice, ru.** Rule: natural. "Не в офсайде" is translated word for word. A Russian coach says "Офсайда нет" (ka already says ოფსაიდი არაა).
   - Current `ru notes.n4.voice`: `Наша десятка врывается за спину. Не в офсайде.`
   - Replace: `Наша десятка врывается за спину. Офсайда нет.`

6. **n5, screen + voice, ka.** Rule: football term. The term for a through ball is გამჭოლი პასი. "გასავლელი ბურთი" is not used.
   - Current `ka notes.n5.screen`: `გასავლელი ბურთი. *გოლი*!`
   - Replace: `გამჭოლი პასი. *გოლი*!`
   - Current `ka notes.n5.voice`: `გასავლელი ბურთი... დარტყმა... გოლი!`
   - Replace: `გამჭოლი პასი... დარტყმა... გოლი!`

7. **n5, screen, ru.** Rule: meaning. "Пас, удар." drops "through" and adds "shot", which is not on the en screen.
   - Current `ru notes.n5.screen`: `Пас, удар. *ГОЛ*!`
   - Replace: `Пас в разрез. *ГОЛ*!`

8. **rule, l1 + l2, ka.** Rule: football term / natural. Use გაიყოლე for dragging a defender, as above. "გახსენი ერთი" (open one) is not said of a player. "Free one" is გაათავისუფლე, the same verb as the hook's ათავისუფლებს.
   - Current `ka rule.l1`: `წაიყოლე ერთი.`
   - Replace: `გაიყოლე ერთი.`
   - Current `ka rule.l2`: `გახსენი ერთი.`
   - Replace: `გაათავისუფლე ერთი.`
   - Current `ka end.sub`: `წაიყოლე ერთი. გახსენი ერთი.`
   - Replace: `გაიყოლე ერთი. გაათავისუფლე ერთი.`

9. **rule, voice, ka.** Rule: meaning/term. "სივრცე დაუთმე" means "give up space" (glossary დაუთმე = LET, a defending word), not "free a teammate". It also needs გაიყოლე, as above.
   - Current `ka rule.voice`: `წაიყოლე მცველი. თანაგუნდელს სივრცე დაუთმე.`
   - Replace: `გაიყოლე მცველი. გაათავისუფლე თანაგუნდელი.`

10. **rule, l1 + voice + end.sub, ru.** Rule: same term for the same idea, and different terms for different ideas. "Оттяни" (drag) and "оттягивается" (drop deep) come from one root in the same reel, so a kid hears the 9's move and the rule as the same thing. Russian commentary says "утащил защитника за собой".
    - Current `ru rule.l1`: `Оттяни одного.`
    - Replace: `Утащи одного.`
    - Current `ru rule.voice`: `Оттяни защитника. Освободи партнёру место.`
    - Replace: `Утащи защитника. Освободи партнёру место.`
    - Current `ru end.sub`: `Оттяни одного. Освободи другого.`
    - Replace: `Утащи одного. Освободи другого.`

11. **ask, voice, ka.** Rule: grammar/natural. Ending on "უკან" breaks up the verb phrase and does not match the screen.
    - Current `ka ask.voice`: `ვინ ჩამოდის ყველაზე კარგად უკან? დაწერე კომენტარებში.`
    - Replace: `ვინ ჩამოდის უკან ყველაზე კარგად? დაწერე კომენტარებში.`

12. **ask, l2 + voice, ru.** Rule: natural. Out of context, "Кто лучше всех оттягивается?" is the slang question "who parties best?", and 12–14-year-olds will read it that way.
    - Current `ru ask.l2`: `оттягивается? 👇`
    - Replace: `оттягивается назад? 👇`
    - Current `ru ask.voice`: `Кто лучше всех оттягивается? Пиши в комментариях.`
    - Replace: `Кто лучше всех оттягивается назад? Пиши в комментариях.`

## Checked and fine
Every other ka and ru line is correct in meaning, natural, uses the glossary terms and fits its beat. Each screen line has exactly one star, on the right word. Voice numbers are words and screen numbers are digits, and the shirt numbers use the -იანი / -ка forms. Note only, no change: ru "их четвёрка" can also mean "back four". The digit on screen and the single highlighted player make it clear, and it follows the glossary's shirt-number rule.

## Glossary
Updated cinematic/pitch-map/glossary.md: through ball (ka გამჭოლი პასი), drag a defender (ka გაიყოლე, ru утащить), drop deep (ru + назад with no context), offside voice (ru Офсайда нет), plates confirmed, and the create-space rule words row.

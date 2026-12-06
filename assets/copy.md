# Tamamoji: all texts the game shows

The game reads this file when it starts. It shows the texts in the language picked in the menu
("Sprache", remembered on the device); if none was picked, in the device's own language if this file has
it, otherwise in this one:

fallback: en

The menu's "Sprache" goes round the languages in the order they first appear below (de, en). A new
language is a new `### xx` block (two-letter code) under each text, plus its flag under `language.flag`.

Each text has a heading `## key` (the game finds the text by it: please don't change the keys) and one
block per language, `### de` (German) and `### en` (English). A text's lines are shown as separate lines.
If a text has nothing in the chosen language, its other version is shown. Lines starting with `>` are
notes for you and are not shown. Words between `**` are shown in bold, like **this**.

## loading
> The loading screen, under the spinner.
### de
Lädt...
### en
Loading...

## menu
> The menu's name for screen readers (tap the logo to open it).
### de
Menü
### en
Menu

## logo
> The logo's name for screen readers.
### de
Tamamoji: Menü
### en
Tamamoji: menu

## menu.mic
> Menu: switch on mic mode.
### de
Mic-Modus
### en
Mic mode

## menu.invite
> Menu: opens the phone's share dialog with the link to the game.
### de
Freunde einladen
### en
Invite friends

## menu.language
> Menu: below "Freunde einladen", with the language's flag as its icon; a tap switches to the next language.
### de
Sprache
### en
Language

## language.flag
> The flag emoji shown as the "Sprache" item's icon, one per language.
### de
🇩🇪
### en
🇬🇧

## menu.new
> Menu (in red): set the creature free and start over (asks first).
### de
Neues Tamamoji
### en
New Tamamoji

## share.title
> The title of the shared link.
### de
Tamamoji
### en
Tamamoji

## share.copied
> Shown in place of "Freunde einladen" for a moment when the device has no share dialog (the link was copied instead).
### de
Link kopiert
### en
Link copied

## release.question
> Asked in the menu after "Neues Tamamoji".
### de
Möchtest du dein Tamamoji in die Freiheit entlassen und ein neues beginnen? **Vorsicht, das lässt sich nicht rückgängig machen!**
### en
Do you want to set your Tamamoji free and start a new one? **Careful, this can't be undone!**

## release.yes
### de
Ja sicher
### en
Yes, sure

## release.no
### de
Nein, doch nicht
### en
No, not after all

## letter.text
> Below the farewell letter (a random pose of the creature and a dream of it); a tap starts the tutorial.
### de
Dein Tamamoji hat dir einen Abschiedsbrief geschrieben. Adieu!
### en
Your Tamamoji has written you a farewell letter. Adieu!

## sound.mute
> The speaker button (top right, always shown), for screen readers (sound is on).
### de
Ton aus
### en
Sound off

## sound.unmute
> The speaker button, for screen readers (sound is off).
### de
Ton an
### en
Sound on

## sound.hint
> Left of the speaker button when the game is opened again (the sound was turned off when it was left); fades after 10 s.
### de
Ton einschalten
### en
Turn sound on

## mic.switch
> The switch's label in mic mode (top left of the keyboard area).
### de
Mic
### en
Mic

## mic.hint
> Shown in mic mode next to the sound wave, fading away after 10 seconds.
### de
Nähere dich einem anderen Tamamoji im Mic-Modus und mach den Ton laut.
### en
Come close to another Tamamoji in mic mode and turn the sound up.

## mic.none
> Mic mode on a device or page without a microphone.
### de
Hier gibt es kein Mikrofon (dafür braucht es die https-Seite).
### en
No microphone here (it needs the https site).

## mic.denied
> Mic mode when the microphone isn't allowed.
### de
Das Mikrofon ist nicht erlaubt.
### en
The microphone is not allowed.

## tutorial.sound
> Tutorial step 1: a note above the egg (with a speaker icon), a little smaller than the step's text.
### de
Schalte den Ton ein!
### en
Turn the sound on!

## tutorial.1
> Tutorial step 1: tap the egg.
### de
Siehe da, ein Tamamoji-Ei!
Bald wird es schlüpfen. **Tippe das Ei an**, um es zu ermuntern.
### en
Look at that, a Tamamoji egg!
It will hatch soon. **Tap the egg** to cheer it on.

## tutorial.2
> Tutorial step 2: tap beside the egg.
### de
Tamamoji sind kleine Wesen, die in deinem Smartphone wohnen und sich von Emoji ernähren. **Tippe neben das Ei** und warte ein Lebenszeichen ab.
### en
Tamamoji are little creatures that live in your smartphone and feed on emoji. **Tap beside the egg** and wait for a sign of life.

## tutorial.3
> Tutorial step 3: it says 🥚; swipe.
### de
Huch? Es scheint sein Ei nicht verlassen zu wollen.
**Wische über den Bildschirm**, um mit dem Tamamoji zu schimpfen.
### en
Huh? It doesn't seem to want to leave its egg.
**Swipe across the screen** to scold the Tamamoji.

## tutorial.4
> Tutorial step 4: it says 🍳; the keyboard comes in with 16 × 🐣.
### de
Dein Tamamoji langweilt sich. **Füttere es** mit einem Emoji.
### en
Your Tamamoji is bored. **Feed it** an emoji.

## tutorial.5
> Tutorial step 5: it answers ⏲️; a key goes on (gestures do nothing here).
### de
Mit jedem Emoji lernt das Tamamoji dazu. Wenn du es regelmäßig fütterst, wächst es. Gib ihm **noch eins**!
### en
With every emoji, the Tamamoji learns something new. If you feed it regularly, it grows. Give it **another one**!

## tutorial.6
> Tutorial step 6: all three gestures.
### de
Dein Tamamoji lernt auch, wenn du es für Verhalten lobst, zurechtweist oder ihm einfach etwas zuhörst. **Versuch es**!
### en
Your Tamamoji also learns when you praise or scold its behaviour, or simply listen to it. **Give it a try**!

## tutorial.6.swipe
> Tutorial step 6: replaces its text when only the swipe is left and 5 seconds have passed without it.
### de
Wische von links nach rechts über den Bildschirm.
### en
Swipe across the screen from left to right.

## tutorial.praise
> Tutorial step 6: a little label above the green dot on the egg (tap the egg), the size of "Schalte den Ton ein!".
### de
Loben
### en
Praise

## tutorial.scold
> Tutorial step 6: the label above the red dot (swipe).
### de
Schimpfen
### en
Scold

## tutorial.listen
> Tutorial step 6: the label above the blue dot beside the egg (tap beside it).
### de
Zuhören
### en
Listen

## tutorial.7
> Tutorial step 7: it sleeps; tap it to wake it.
### de
Jetzt ist dein Tamamoji eingeschlafen. **Tipp es an**, um es zu wecken.
### en
Now your Tamamoji has fallen asleep. **Tap it** to wake it up.

## tutorial.8
> Tutorial step 8: it hatches by itself 5 seconds after this text appears (no input).
### de
Nanu? Es schlüpft!
### en
Oh? It's hatching!

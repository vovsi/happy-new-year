# Happy New Year

Countdown to the New Year: ice-illuminated timer, starry sky with a crescent moon, snowfall and a decorated tree
with two snowmen among deep drifts, in front of a village and wooded hills.
At zero the camera pans up to the sky, the year and "Happy New Year!" appear, fireworks launch,
bells ring and festive music plays (all sound is synthesized with WebAudio, no files).
When the celebration is over, the timer shows the current time instead of zeros.

Music during the countdown:

- more than 5 minutes left: light music-box tunes, 26 in random order ("O Tannenbaum", "Shchedryk",
  "The First Noel", "Greensleeves", "Auld Lang Syne", "We Three Kings", "Away in a Manger", "In dulci jubilo",
  "O Come, O Come, Emmanuel", the Brahms lullaby and others);
- 5 minutes: ringing bells, flute and harp with sleigh bells, 8 tunes in random order ("В лесу родилась ёлочка",
  "Jingle Bells", "We Wish You a Merry Christmas", "Deck the Halls", "Angels We Have Heard on High",
  "Hark! The Herald Angels Sing", "Jolly Old Saint Nicholas", "Ding Dong! Merrily on High");
- 1 minute: the same ringing ensemble, brighter ("Joy to the World");
- 10 seconds: only the ticking clock;
- after zero: the ringing ensemble at a fast tempo, in two voices and without bass;
- when the fireworks and music time is over: the last-minute music again ("Joy to the World").

## Run

Static site, no build step and no dependencies. Serve the folder with any static server:

```bash
python3 -m http.server 8765
```

Then open http://localhost:8765. Opening `index.html` directly from disk also works in most browsers.

Or run it in Docker (nginx):

```bash
docker compose up -d --build
```

Then open http://localhost:8766. Use another port with `PORT=9000 docker compose up -d --build`.
Stop it with `docker compose down`. After changing the files, run the `up` command again.

Browsers block audio until the first click/keypress on the page, so click anywhere once.

## Settings

Gear button (bottom right):

- language: English (default) or Russian;
- target date/time (or "nearest New Year" automatically);
- fireworks and music duration in minutes (default 15);
- volume;
- eco mode: no animation, snowfall or fireworks. The scene becomes a still picture, only the timer changes
  once a second, and the music keeps playing;
- "Test: in 10 sec" to start the countdown 10 seconds from now.

Settings are saved in `localStorage`. Quick URL overrides (not saved):

- `?in=10` — start in 10 seconds (`?in=305`, `?in=65`, `?in=15` to hear the countdown music change);
- `?target=2026-12-31T23:59:50` — start at a given local time;
- `?duration=1` — celebration length in minutes.

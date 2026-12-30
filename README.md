![To Scale: three rounds from the game](docs/cover.png)

# To Scale

**[Play it in your browser](https://mrpremio.github.io/to-scale/)**, on a phone or a computer. No sign-up.

To Scale is a daily guessing game I made for friends: five questions a day, the same five for everyone. **This is a demo of it**, with one of each of the eight kinds of question, so you can try them all in one go.

Every question has a real answer and its own way to guess: stretch a bar to the right size, match a color, draw the rest of a chart, find a place on a map. Then you see the real answer next to yours. The closer you are, the more points you get, up to 100 each.

**Built with:** plain JavaScript, HTML and CSS, Canvas and SVG for the drawing, Natural Earth map data, Playwright for browser testing, and frontier AI models. The full private version runs on Cloudflare Workers with a D1 database.

<img src="docs/phone.png" width="260" alt="A round on a phone: a bar split into three parts by two lines you can drag">

## Play it on your computer

Download this folder and open `index.html`. There is nothing to install or build.

It also runs from any static host, in any subfolder. It has no accounts, no tracking and no server. Your progress stays in your own browser.

## The eight kinds of round

| Round | What you do |
|---|---|
| To scale | You see one thing as a bar. Drag the second bar to the right length. |
| Color | Mix a real color until the picture looks right. |
| Order | Drag five strips into order. |
| Split | Move the lines that cut a whole into parts. |
| Draw the line | You see the first years of a chart. Draw the rest. |
| Slider | Land on a number, anywhere from millions to billions. |
| Timeline | Pick a year between 1000 and today. |
| Map | Slide the map until the pin is on the right place. |

## How it was designed

- **Each question gets one simple control and no hints.**
- **A point means the same in every round.** Each question has a tolerance: the miss that is worth half marks. A miss twice that big is worth a quarter. The tolerances were set by simulating thousands of blind guesses, so that guessing earns roughly 30 a round.
- **Every question has one answer and a source.** Good questions were dropped when reliable sources disagreed.
- **It was built with AI agents.** I decided what the game should be, played it, and turned down the versions I didn't like. The agents wrote the code and researched the questions, and other agents checked their work.

## What's in here

| Path | What it is |
|---|---|
| `src/rules.js` | Scoring |
| `src/controls.js`, `play.js`, `color.js`, `draw.js`, `map.js` | The rounds and their reveals |
| `src/game.js`, `card.js` | Start, results and the share card |
| `src/questions.js` | The eight questions (**spoilers**) |
| `docs/SOURCES-SPOILERS.md` | Where the answers come from (**spoilers**) |
| `test/rules.test.js` | `node --test test/rules.test.js` |

The code is plain JavaScript with no libraries.

## Credits and licence

- Font: [Archivo](https://github.com/Omnibus-Type/Archivo), SIL Open Font License, in `fonts/OFL.txt`. The copy here is cut down to the characters the game needs.
- Map: [Natural Earth](https://www.naturalearthdata.com/), public domain.
- Visitor figures: Japan National Tourism Organization.
- The bridge picture was drawn in code for the game.

No licence has been chosen for the code yet, so please ask before reusing it.

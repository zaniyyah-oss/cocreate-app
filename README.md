# CoCreate

Set up the visual foundation for a web app called CoCreate — a conversation and

publishing brand where believers engage with essays, teachings, podcasts, and

devotionals. The feel should be bright, warm, and inviting — easy to consume,

not heavy or corporate.

Typography: headers are Plus Jakarta Sans (400–800); everything else in the

signed-in app is Poppins (400, 500, 600, 700), on mobile and desktop. Headers

include page/day and note/document titles, card/tile titles, h1–h3 (including

editor headings), section badges and small all-caps eyebrows. Body text,

editors, prompts, annotations, controls, tabs, menus and settings use Poppins.

Existing sizes and weights stay unchanged. All-caps eyebrows are tracked out

about 0.12em. The serif appears only in the CoCreate logo/wordmark asset.

Public content pages and Studio keep their own fixed type and palette.

Signed-in app theme ("Default" skin): three modes — White (the default),

Off-white and Night — chosen in Profile → Theme and saved to the account, with

an option to match the device. Modes only redefine the semantic tokens in

src/styles.css (plus --highlight for Scripture highlights and --underline for

hand-drawn underlines). Primary buttons use --accent (#FFD23F). Hot pink, fire

red, lime and limelight are retired from the interface.

Color system (use as CSS variables):

--navy: #181A4D

--fire: #FF340C

--periwinkle: #8A96E0

--lime: #CAC307

--light-green: #DCE07A

--amber: #FFAE00

--teal: #0F4A42

--burgundy: #441B07

--blush: #E990A2

--cream: #FBF8ED

--ink: #20201C

--muted: #8A8678

Design rule that matters more than the palette itself: the base surface is

cream/white. Color shows up as small, deliberate pops — a tag, an icon

background, a left border accent, a tinted photo overlay — never as a large

solid-color panel or block. Do not build a dark navy sidebar or a solid

colored hero section. Do not use a yellow/orange checkerboard pattern

anywhere — it reads as visually overwhelming.

Build a simple style guide page showing: the color swatches, type scale,

button states, a content-type tag component (four variants: Teaching/amber,

Essay/light-green, Podcast/teal, Devotional/lime), and one example photo

card with a tinted color overlay. Nothing else yet.

Also see the attached HMTL file for the desktop and mobile views of the platform

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://cocreate-app.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/60b46e25-1586-4134-847b-bd92a07b1d28).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

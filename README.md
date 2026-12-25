# Subscription Calendar

A spiral-bound paper calendar for your recurring subscriptions: streaming,
software, insurance premiums, broadband, mobile recharges and everything else
that quietly renews. Each renewal sits on its day of the month with the
brand's logo, the month's remaining total is always at the top and a
home-screen widget keeps the next renewals one glance away.

<!--
  Screenshots: drop images in docs/screenshots/ and uncomment these lines.
  ![Calendar month view](docs/screenshots/calendar.png)
  ![Home-screen widget](docs/screenshots/widget.png)
-->

## Recreate it with Muse

This code runs inside Muse. Muse supplies the Space SDK and the database
and the widget host so a plain clone outside Muse will not run on its own.
If you use Muse you can still build your own version in minutes. Paste the
prompt below into Muse and it will recreate the whole app as your own
Space and then fill it with your own subscriptions.

```text
Build me a subscription calendar that looks like a spiral-bound paper
calendar.

Show one month at a time on a sheet of paper with spiral rings along the
top. Put each renewal on its date with the real brand logo for that service.
Detect the brand from the name I type so entries like Spotify and Netflix
and YouTube and Jio get their own marks automatically. Give unknown names a
coloured letter mark I can change.

At the top show how much is still to pay this month along with what has
already renewed and the full month total. Below the calendar show an
upcoming renewals list sorted by next renewal date with labels like Tomorrow
and in 12 days.

Let me add and edit and delete entries with a name and an amount and a
currency and a billing cycle. Support monthly and yearly and every N days
cycles. Anchor every N days cycles to a known renewal date so prepaid
recharges work properly. Handle short months and leap years correctly. Group
totals by currency instead of adding different currencies together.

Make moving between months feel like turning real paper. The sheet should
curl smoothly over the spiral binding with a soft shadow and a gentle
settle. Let me drag the page sideways to pull the turn with my finger and
tap arrows to move one month at a time. Respect reduced motion settings.

Add a home-screen widget that shows the current month and the amount
remaining and the next renewals with their logos. Tapping the widget should
open the full calendar.

Start with a few clearly labelled starter examples that I can edit or clear
in one tap. Then ask me for my own subscriptions and fill the calendar with
those instead. Ask for the name and the amount and the cycle and the renewal
date for each one. Do not invent any of my subscriptions.
```

After Muse builds it you can keep asking for changes in plain language.
New logos and new cycles and new layouts can all be added the same way.

## Features

- **Paper calendar, page-curl months**: a spiral-bound sheet that curls
  over the binding as you move month by month. Tap the arrows or drag the
  page sideways and it follows your finger, bends like real paper with a
  soft shadow underneath and settles gently on the new month. Renewals sit
  pinned to their dates. The paper stays paper in dark mode, sitting on a
  dark desk.
- **Brand logos, detected from the name**: type a name like "Spotify",
  "Netflix", "YouTube", "Jio", "Swiggy", "LIC", "ICICI" or "Policybazaar"
  and the entry automatically carries that brand's mark in the calendar, the
  upcoming list, the editor and the widget. Unknown names fall back to a
  coloured letter mark you can customise. All marks are hand-drawn inline
  SVG bundled with the app, with no hotlinked images to expire or break.
- **Monthly remaining total**: what's still to pay this month, what's
  already renewed and the full month's total. Amounts in different
  currencies are grouped, never silently summed together.
- **Upcoming renewals**: every subscription sorted by its next renewal
  date, with friendly relative labels ("Tomorrow", "in 12 days").
- **Flexible billing cycles**: monthly, yearly or every N days anchored
  to a known renewal date (handy for prepaid recharges and other
  non-calendar cycles). Short months and leap years are handled.
- **Multiple currencies**: USD, EUR, GBP, INR, JPY, AUD, CAD, CHF, SGD
  and AED, formatted with `Intl.NumberFormat`.
- **Add, edit, delete**: a simple editor sheet for every entry. A fresh
  calendar starts with a few clearly-labelled starter examples you can
  edit into your own or clear in one tap.
- **Home-screen widget**: the same paper page at small, medium, large
  and watch sizes, with the current month, amount remaining and the next
  renewals with logos. It reads the same live data as the app, so it is always
  current. Tapping it opens the full calendar.
- **Considerate details**: respects `prefers-reduced-motion`, follows the
  system light/dark setting and is designed phone-first.

## Tech stack

- **TypeScript** end to end, strict mode
- **React 19** with **TanStack Query** for data fetching and cache
  invalidation
- **Tailwind CSS v4** for styling, with semantic theme tokens in
  `client/src/theme.css`
- **Zod** schemas validating every server action's inputs and outputs
- **Drizzle ORM** over **SQLite** for storage
- **Bun** as the runtime and bundler
- **Muse Space SDK** (`@hatch/space-sdk`): the typed client/server
  action boundary, database access and widget hosting provided by
  [Muse](#built-with-muse)

## Project structure

```
client/
  index.html            Entry page
  src/
    App.tsx             Calendar, totals, upcoming list, editor sheet
    Widget.tsx          Home-screen widget view
    BrandMark.tsx       Brand detection + hand-drawn inline SVG logos
    lib.ts              Renewal-date maths, totals, money formatting
    api.ts              Typed RPC client for the server actions
    theme.css           Theme tokens, paper look, page-flip animation
    widget-kit/         Widget frame, sizing and layout primitives
server/
  src/
    actions.ts          Typed server actions (list/add/update/delete)
    schema.ts           Drizzle schema: subscriptions + meta tables
drizzle/                SQL migrations
space.json              Muse Space metadata (name, targets and widget)
```

## Running and developing

This app is a **Muse Space**: it runs inside Muse, which provides the
`@hatch/space-sdk` package, the SQLite database and the widget host. That
SDK is supplied by the Muse runtime rather than published to npm, so a
plain `bun install` outside Muse will not resolve it. The intended way to
run and evolve the app is from within Muse, where you can simply ask for
changes in plain language and they are built, verified and shipped for
you.

Within a Muse environment, the usual scripts apply:

```bash
bun run typecheck   # tsc --noEmit for client and server
bun run build       # bundle server actions and the client
```

To adapt the code to a standalone stack, the seams are small: replace the
`@hatch/space-sdk` action boundary in `server/src/actions.ts` and
`client/src/api.ts` with your own HTTP layer, point Drizzle at your own
SQLite (or other) database and drop the widget view or re-host it in your
platform's widget system. The calendar UI, date maths and brand marks are
plain React and TypeScript with no other platform coupling.

## Data and privacy

Subscriptions live in the app's own SQLite database (`app.db`), which is
**not** part of this repository. `.gitignore` excludes the database, build
output and other runtime artefacts, so no personal subscription data is
ever committed. The only entries in code are the generic starter examples
seeded once on first run.

Brand names and logos belong to their respective owners. The marks here are
approximations drawn for personal identification of subscriptions and this
project is not affiliated with or endorsed by any of those brands.

## Built with Muse

This app was built with **Muse**, Meta's personal AI agent. It was described in
plain language, inspired by a subscription calendar seen online, then
iterated conversationally: real brand logos instead of letter marks, a
home-screen widget and recurring expenses reconciled against email so the
amounts and dates are the real ones. Muse wrote the code, verified it in a
live audit and pushed it to GitHub.

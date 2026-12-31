# AIStylo — To do

Open work, in priority order. Architecture and backend choices live in
[ROADMAP.md](ROADMAP.md); this file is the checklist.

Effort: **S** under a day · **M** a few days · **L** a week or more.
**Backend** marks items that need the Phase 2 server.

## 1. Broken or half-finished

- [x] **Suggested size on the product page** — S
  The size picker always defaults to M. Preselect the profile's suggested
  size (`suggestSize` in `src/lib/sizing.ts`) and show its confidence, e.g.
  "M — from your chest measurement".
- [x] **Size guide next to the size buttons** — S
  Measurement table per slot, opened from a link beside the selector. The
  overlay must close on the browser Back button as well as its own Close.
- [x] **Saved items page** — S
  Hearted products are stored (`saved` in the shop store) but never shown.
  Add a "Pieces" tab alongside saved looks.
- [x] **Checkout flow** — M
  "Proceed to checkout" (`src/pages/Cart.tsx`) does nothing. Build
  address → delivery → review → confirmation, guest-first with sign-in
  optional. Real payment (Stripe) is a follow-up — **Backend**.
  *Done in demo mode (`src/lib/orders.ts`): records the order, takes no
  payment and says so. Set `VITE_ORDERS_API` for the real service.*
- [x] **Order history** — S after checkout
  "My orders" on the profile. The `orders` and `order_items` tables already
  exist in `docker/initdb/01-schema.sql`.

## 1b. Launching: Canada, then the US, then Europe

- [x] **US/Canada sizes** — shoes, size guide and the brand form, including
  plus sizes and jeans by waist (`src/data/us-sizes.ts`). Women's only.
- [ ] **Men's sizes** — S if we sell menswear. Shoe numbers differ from women's.
- [x] **Canadian checkout** — Canada by default, province or state, and postal
  codes checked for Canada and the US (`src/lib/regions.ts`).
- [x] **Prices in Canadian dollars** — in the shop and the admin.
- [ ] **US dollars** — before the US launch: separate US prices or conversion.
- [ ] **US import duty** — before the US launch: decide who pays it, and say so
  before the shopper orders. Today the checkout only says it may be charged.
- [ ] **Europe** — last: euro prices, VAT included in prices, 14-day withdrawal
  right, and other languages.
- [ ] **Sales tax by province** (GST, HST, PST, QST) — M · **Backend**
- [ ] **Shipping rates and times within Canada** — S, needs a decision on carriers
- [ ] **French** — M. Expected for selling in Quebec; confirm what the law
  requires before launching there.
- [ ] **Check the size numbers with real Canadian brands** — the general chart
  comes from one retailer, and brands differ.

## 2. Design consistency

- [x] **One button style** — S
  The older buttons are square and all caps ("ADD LOOK TO BAG", "VIEW ALL");
  the newer ones are rounded, sentence case. Move everything to the newer one.
- [ ] **Real product photography** — L
  The drawn placeholders hold the whole brand back. Consistent shots on an
  off-white background; on-model images where possible.
- [x] **Size animation on product pages** — the garment resizes from its own
  measurements while the shopper's outline stays put. Not 3D, on purpose:
  small brands have no 3D models of their clothes.
- [ ] **Scroll story for one featured garment** — M, needs real close-up photos.
  Collar, cloth, cuff as you scroll. Home page only, never on product pages.
- [ ] **Image gallery and zoom on product pages** — S once photos exist
- [ ] **Dark mode** (optional) — M
  Tokens are already in place. Offered, not yet decided.

## 3. Fully responsive

Checked by `npm run screens` (every page at every width below, fails on
sideways scroll or a hero below the fold, warns on small tap targets) and
`npm run vitals` (Core Web Vitals on a throttled phone).

### Foundation
- [x] **One breakpoint scale** — `480` · `760` · `1040` · `min 1440`; the 12
  ad-hoc values are gone. Documented at the top of `.wrap` in `global.css`.
- [x] **Fluid type** — `--fs-h2/h3/h4` clamp tokens for every fixed heading;
  page titles already used `clamp()`.
- [x] **Container queries** — outfit cards lay out by their own width
  (`container: ocard`), with snap-scrolling look rails when narrow.
- [x] **Touch targets ≥ 44px** on touch screens, everywhere — zero warnings
  across 15 pages × 6 touch sizes. Small icons keep their look and grow an
  invisible hit area; text links get padding with a matching negative margin.
- [x] **Safe areas** — `viewport-fit=cover`; gutters, header, tab bar, sticky
  bars, sheets and toast all respect the notch and home indicator.
- [x] **`dvh`** for full-height layouts (app shell, stylist, sign-in, admin),
  plus `interactive-widget=resizes-content` so the keyboard resizes the page.

### Page by page
- [x] **Home** — hero and request box in the first screen from 360px to 2560px.
- [x] **Shop** — 2 / 3 / 4 / 5 columns; filters as a bottom sheet on phones
  ("Show 29 pieces" closes it; Escape and the backdrop too).
- [x] **Product** — sticky buy bar; "Finish the look" swipes on phones;
  image beside the details on landscape phones.
- [ ] **Product gallery swipe** — waits for real photos (one image today).
- [x] **Stylist** — the whole composer dock pinned above the tab bar and
  keyboard; look items snap-scroll.
- [x] **Lookbook and Saved** — tabs scroll sideways on phones.
- [x] **Cart and checkout** — single column on phones; checkout summary folded
  at the top; `tel` / `email` keyboards. (Postcodes stay a text keyboard — UK
  and Canadian postcodes contain letters.)
- [x] **Profile** — measurement fields and fit options two per row on phones.
- [x] **Style Shuffle** — the card is the phone screen; "Swipe right to love"
  on touch, arrow keys on desktop.
- [x] **Sign-in** — one-line benefits note on phones.
- [x] **Admin** — tables become stacked, labelled cards on phones; the order
  drawer goes full-screen.
- [x] **Large screens** — page widens to 1440px at 1440+; shop gets 5 columns.
- [x] **Landscape phones** — header scrolls away, tab bar drops its labels.

### Images — once real photos exist
- [ ] **Responsive images:** `srcset`/`sizes` (or the image CDN's resizing),
  `loading="lazy"` below the fold, explicit dimensions. Today's images are
  generated inline SVG, so there is nothing to resize yet.

### Prove it
- [x] **Test matrix, automated** — 360, 390, 430, 667×375, 768, 1024, 640
  (= 1280 at 200% zoom), 1280, 1440, 1920, 2560, in Chrome: `npm run screens`.
- [ ] **Real devices** — Safari on iPhone, Chrome on Android, Firefox and
  Safari on desktop. The script runs Chrome only.
- [x] **Pages built ahead of time** — Home, Shop, Stylist, Lookbook and every
  product page are saved as finished HTML by `npm run build`
  (`scripts/prerender.mjs`); garment pictures are files, not drawn on the phone.
  Rebuild at least once a season: looks follow it, and pages from an older
  season load the slower way until then.
- [ ] **Core Web Vitals on mobile** (`npm run vitals`) — main content now shows
  in about 1–2 s on all five pages (target 2.5 s). Home, Shop and Lookbook pass
  everything. Still over the 0.2 s tap target: choosing a size (~0.25 s);
  sending a stylist request is borderline. Confirm on a real phone before
  spending more on it.
- [x] **200% browser zoom** — covered by the 640px run, no sideways scroll.
- [x] **Large default font size** — all text sizes are `rem`, so they follow
  the shopper's browser setting; `npm run screens -- --text=150` passes.

## 4. Standard store features

- [ ] **Reviews with a fit score** ("runs small / true / large") — M · **Backend**
  Aggregate the fit answers above the reviews and feed them into size
  suggestions.
- [x] **Keyword search** — S
  Search box in the header (top of the shop on phones). Handles colours,
  synonyms, small typos, "under $200" and "no heels"; sentences go to the
  stylist (`src/lib/search.ts`). Colour names are mapped by hand, so a new
  brand's colours need adding.
- [x] **Recently viewed** — S
  On product pages, kept on the shopper's device, with a Clear button.
- [x] **Shareable look links** — S
  Share button on every look. The link holds product ids only, never sizes or
  measurements; the visitor sees their own sizes.
- [x] **Per-page titles and descriptions** — S
  Personal pages, search results and shared looks are kept out of search
  engines (`src/lib/usePage.ts`).
- [x] **Link previews: title and description** — main pages and products have
  their own. Shared looks still show the general one.
- [ ] **Link previews: picture** — S, needs real photos (these apps don't
  accept our drawings' format) and the final web address.
- [ ] **Back-in-stock and price-drop alerts** — M · **Backend**

## 5. "How it works" — the engine, shown live

A dedicated page (`/how-it-works`, linked from the home page's "How it works"
section and the footer) in the spirit of the AWS AI Stylist demo: the
conversation on one side, and on the other every step the platform takes to
answer — reading the profile, asking the model, searching the database,
checking the rules — as it happens.

**The rule: never fake it.** Every step shown comes from the engine actually
running. Where a stage does not exist yet (the language model and the SQL
search arrive with the backend), the page shows exactly what the server
will run and labels it *simulated in local mode*.

### Layout — M
- [ ] **Split view:** chat left, pipeline trace right. On phones the trace is
  a bottom drawer with a step counter ("Step 4 of 9") that opens on tap.
- [ ] **Two modes:**
  - *Guided demo* — plays a scripted scenario end to end ("A spring wedding,
    guest not party"), including the stylist asking back.
  - *Try it yourself* — the visitor's own request and their own profile.
- [ ] **Controls:** play / pause / step forward / restart, and a speed toggle,
  so a step can be read before the next one lands.
- [ ] **Architecture diagram** below the demo: browser → API → profile,
  model, database, rules → looks. Each box links to its step in the trace.

### Back-and-forth with the customer — M
- [ ] **Clarifying questions in the chat:** the stylist asks what would
  change its answer ("How dressed up is the wedding?", "Any colours to
  avoid?") as tappable choices; the trace shows *why* it asked (which field
  was missing and how much it would move the result).
- [ ] **The answer visibly changes the result:** re-run with the answer and
  highlight what moved (different piece, new size, score up).

### The pipeline steps shown — M
Each step: a plain-language headline, a timing in ms, and an expandable
"show details" with the real inputs and outputs.
- [ ] **1. Read your profile** — the fields actually used (fit, chest 96 cm,
  loved colours, Style Shuffle taste) and, as plainly, what is *not* used or
  sent (email, address, order history).
- [ ] **2. Check the weather** — only when the visitor opted in.
- [ ] **3. Understand the request** — the prompt sent to the model and the
  structured intent it returns (occasion, formality, season, budget) as JSON.
- [ ] **4. Turn it into a search** — the query embedding (shown as a short
  vector excerpt and its size).
- [ ] **5. Search the catalogue** — the SQL with the pgvector similarity
  search and the in-stock filter, the candidate rows it returned and the
  time it took.
- [ ] **6. Apply your preferences** — what was filtered out and why
  ("removed: 3 red pieces — you avoid red", "2 over your $300 ceiling").
- [ ] **7. Assemble the looks** — slot by slot, with the hard rules checked
  live: one per slot, formality within two steps, palette harmony; rejected
  combinations shown with the rule they broke.
- [ ] **8. Score and rank** — the score breakdown (relevance, palette,
  coherence) per look.
- [ ] **9. Explain each look** — the rationale prompt and the model's reply.
- [ ] **10. Return** — final looks with sizes, totals and a "how sure we
  are" note.

### Engine work behind it — M
- [ ] **Trace events from the engine:** `styleRequest` emits a typed event
  per stage (stage, inputs, outputs, timing, `simulated` flag). The page
  only renders events; nothing in the trace is hand-written.
- [ ] **Server trace stream** — **Backend**: the stylist API streams the same
  events over server-sent events when a `trace` flag is set, with personal
  data redacted to what the visitor themselves supplied.
- [ ] **Rate-limited and cached** like the rest of the engine, so the demo
  cannot become the most expensive page on the site.

### Trust and privacy — S
- [ ] **"What we looked at" panel** — a one-screen summary of exactly which
  personal data the answer used, with a link to edit or clear it.
- [ ] **Plain-language copy** throughout; technical detail lives behind
  "show details", so a customer and an engineer can both follow it.

## 6. Brand admin panel (brand partner portal)

A company owns one or more brands and manages **its own** products and
results, never another company's. The AIStylo team works above all of them.
The companies, roles and views below work as a demo in the browser; real
logins and protection need the server.

### Access and roles — M · **Backend**
- [x] **Companies, brands and roles** (`src/admin/access.ts`, `team.ts`).
  AIStylo: global admin, platform manager, support. Company: owner, admin,
  catalogue manager, order manager, finance, viewer — the last four can be
  limited to some brands. Nobody can grant more than they hold, change their
  own access, or remove the last owner. Tables are in the schema.
- [ ] **Admin sign-in.** Today anyone who opens `/admin` is the global admin.
  Must be closed before the site is public.
- [ ] **Same rules on the server**, including the last-owner rule, on every
  request. The browser version only hides things.
- [ ] **Enforced in the database, not just the UI:** Postgres row-level
  security on products, variants, media, order items and analytics, keyed
  on the signed-in user's brand, so a bug in a page can never show another
  brand's data. Covered by tests that try to cross brands.
- [ ] **Send the invites:** the flow exists, the email and the accept link
  don't. Passwordless sign-in like customers, plus required
  two-factor (passkey or authenticator app) for every admin.
- [ ] **Audit log:** changes to people, brands and companies are recorded
  (demo). Still to add: who changed which product, price or stock, and when —
  visible to the brand and the platform team.

### What a brand can do — L · **Backend**
- [ ] **Dashboard:** revenue, units, returns, best sellers, low stock — their
  brand only, with date ranges and comparison to the previous period.
- [x] **Tags on every product:** best for (wedding guest, job interview…),
  style, cut and practical, from one fixed list (`src/data/tags.ts`).
- [ ] **Use the tags fully in suggestions** — once brand products are in the
  shop: tag the original 29 the same way, and give a named event ("wedding
  guest") more weight than an ordinary word. Today it counts as a word match.
- [ ] **Show approved products in the shop** — needs the server; the shop's
  catalogue is still fixed in `src/data/catalog.ts`, and those 29 can't be
  edited in the admin.
- [ ] **Products:** the form is built (demo); still to connect. Create and edit (name, description, material, colour,
  sizes and stock per size, price), upload photos, set occasion, season and
  dress code. Every save re-embeds the product so the stylist sees it
  immediately.
- [ ] **Approval flow:** works in the demo, including asking for changes. On the
  server, an approved product must stay on sale while its edits wait. New products and big edits go to the platform team
  for review before going live (status: draft → in review → changes needed or live), so the
  catalogue stays consistent and the stylist's tags stay accurate.
- [ ] **Bulk tools:** CSV import/export for products and stock; bulk price
  and status changes.
- [ ] **Orders and fulfilment:** the order lines for their products (never
  the shopper's full order or other brands' items), mark shipped with
  tracking, handle returns. Customer contact details only as far as
  fulfilment needs.
- [ ] **Stylist insights for their brand:** how often their pieces appear in
  looks, look-to-bag rate, the requests their products match well, and
  the *catalogue-gap* report: what shoppers ask for that the brand could
  make ("linen trousers under $200 — 340 requests, weak matches").
- [ ] **Payouts and statements:** sales, commission and payouts per period,
  downloadable (Stripe Connect when payments go live).
- [ ] **Brand page:** logo, story, imagery for a public `/brands/:slug` page
  on the storefront.

### Measurements and photo rules — L (form and checks need no backend; saving does)

The fit check calculates from the numbers a brand types in, never from its
photos. Without good numbers a product can still be sold, but shows no fit
advice.

- [x] **Measurement form per product:** one number per size for each part that
  piece needs (`src/data/garments.ts`): tops, dresses and outerwear at least
  chest, plus sleeve if it has one; bottoms waist and hips, plus inseam for
  trousers. Also stretch, whether a tailor can shorten it, and a drawstring.
- [x] **One way to measure:** garment laid flat, a picture for each part. The
  form says "armpit to armpit, laid flat" and doubles it itself, so nobody
  mixes flat width with full circumference. Accept cm or inches.
- [x] **Intended room:** ask which body each size is made for and work out the
  room from that; brands rarely know it as a number.
- [x] **Brands' own size names** in the form and the fit check: 36/38/40,
  8/10/12, one size.
- [ ] **The same in the shop:** its product page, size guide and size buttons
  still assume XS–XXL.
- [x] **Checks before publishing:** missing sizes, a size smaller than the one
  below it, numbers outside a believable range, likely flat widths or inches.
  Each message says what to fix.
- [x] **Preview:** the brand sees which size sample shoppers would be told to
  buy, and corrects anything that looks wrong before publishing.
- [x] **Photo rules, checked on upload:** main photo is the front of the whole
  garment, straight on, plain background, minimum size; extra angles and
  on-model photos welcome.
- [ ] **Measuring lines on the photo:** the brand drags the chest, waist, hip
  and length lines into place on the main photo. Optional: without them the
  fit advice shows as text only.

### What the platform team gets on top — M · **Backend**
- [x] **Companies list:** add, rename and pause a company, add its brands.
  Pausing closes the admin to its people but does not hide its products yet.
- [x] **Review queue** (Products, filtered by "Waiting for approval") for brand-submitted products and edits.
- [ ] **Cross-brand view:** everything the current `/admin` shows, filterable
  by brand.
- [ ] **View as someone** — works for the global admin and is logged. Make it
  read-only by default once accounts are real.

### Design — M
- [ ] Same design system as the storefront, with the brand's name and logo in
  the header so nobody is ever unsure which brand they are editing.
- [ ] Fully responsive — brands check sales and mark orders shipped from a
  phone (stacked tables, already in place for `/admin`).
- [x] Brand views on the sample admin data, filtered by the person's brands.

## 7. Differentiators

**Plan.** An AIStylo app that fashion brands install in their own Shopify
store. This storefront becomes the demo shop we show them. Outfit suggestions,
size apps, chat in DMs and cross-brand sizing all exist already (Zalando,
Daydream, Alta, True Fit, Alhena), so no single feature sets us apart. The
combination might: honest fit advice for one group standard sizes serve badly,
plus reports for brands on what shoppers couldn't find.

**Two rules.** Brands pay a flat monthly fee, never for ranking and never a
commission. Fit is calculated, not guessed by a model.

### Prove it first

- [x] **Fit check from garment measurements** — M
  Compares each size's own measurements with the shopper's body, explains
  every part, and can say "None of these sizes fit you". Looks, the bag and
  the stylist use the same answer (`src/lib/fit.ts`).
  *Runs on invented sample measurements (`src/data/garments.ts`), and the
  tolerances are our own estimates. Both need a real brand's data.*
- [ ] **Talk to 15–20 small brands** — M
  Show the demo shop. Ask: do you have measurements for every size? How many
  returns are about fit? What would you pay to reduce them?
- [ ] **Choose one group of shoppers** — S
  Talk to about 5 petite, 5 tall and 5 plus-size shoppers; pick the group
  with the strongest unmet need.
- [ ] **Test the fit check on real clothes** — M
  Real garments, real people: compare the advice with how each size actually
  fits, then correct the tolerances.

### Then, for brands

Start only when at least 3 brands agree to a trial and can supply measurements.

- [ ] **Shopify app** — L · **Backend**
  Reads the brand's catalogue and adds the fit check to its product pages.
- [ ] **Import garment measurements** — M · **Backend**
  From a spec sheet or spreadsheet, flagging missing or unlikely numbers.
- [ ] **Returns that teach sizing** — M · **Backend**
  A return reason on every return ("too small in the shoulders"). Each
  reason adjusts that product's size advice, together with the fit score
  from reviews (section 4). Admin report per product: "Runs small — 31% of
  returns say so. Fix the size chart."
- [ ] **Missing-demand report** — M · **Backend**
  "140 shoppers wanted a petite wedding-guest dress under €150; you have
  none." Real, anonymous requests only, with small counts hidden. A small
  shop may have too few to be useful, so it's an extra, not the main product.
- [ ] **Alterations** — M, needs a tailoring partner
  The fit check already says when a tailor could shorten a piece. Add the
  price and booking: "M fits; shorten the sleeves 3 cm for €15".
- [ ] **Better product data for AI assistants** — M · **Backend**
  Shopify already sends products to ChatGPT, Gemini and Copilot. Fill in what
  small catalogues lack: occasion, formality, season, fit.
- [ ] **Private body data** — S, legal advice needed
  Measurements stay on the shopper's device by default; never store photos.
  Must be settled before measuring from photos or virtual try-on.

### For shoppers

- [x] **My closet** — mark pieces on the product page or in Lookbook → My
  closet. Looks favour them, totals and "add to bag" count only what's missing,
  and product pages say "Goes with 3 things you own".
- [ ] **My closet: photos of your own clothes** — **Backend**.
- [x] **Buying for someone else** — "Who is it for?" on the shop, product and
  stylist pages. Each person has their own sizes, taste and closet; bag lines
  say who they're for; checkout takes a message and can leave prices off.
- [ ] **Gifts, the rest** — **Backend**. Print the message, and really leave
  prices off the packing slip and any email to the recipient. A gift receipt so
  they can exchange a size without seeing the price. Show gifts in the brand's
  order screen. Several addresses in one order.
- [x] **"Are these still right?"** — six months after measurements were last
  given or confirmed, asked on the product page, in the bag and by the stylist.
  An update also corrects sizes we suggested in the bag.
- [ ] **Ask sooner after a wrong size** — when something comes back as too
  small or too large, ask straight away. Needs returns — **Backend**.
- [ ] **Plan the week** — M
  An outfit per day from the forecast and occasions you enter. Reuses the
  weather module and the engine.
- [ ] **Trip packing** — M
  "5 days in Rome in May, carry-on only" returns a small set of pieces that
  make 10 outfits, using the forecast for the destination and dates.
- [ ] **Help me choose** — S, after shareable look links (section 4)
  Share 2–3 looks with one link; friends vote without signing in. Each
  share brings new visitors to the store for free.
- [ ] **Group outfits** — M
  Weddings, family photos, bridesmaids: one request, coordinated colours,
  each person in their own size and budget.
- [ ] **Colour analysis** — M
  Quiz-based seasonal palette that sets loved/avoided colours. Selfie-based
  version later — **Backend**.
- [ ] **Visual search** (upload a photo, find similar) — L · **Backend**

### Later

- [ ] **Body measurements from photos** — M
  Front and side photos taken in the phone browser fill in the Profile
  measurements. Use a provider (3DLOOK API, or Bold Metrics for a no-photo
  estimate) rather than building our own. No native app needed.
- [ ] **Virtual try-on** — L · **Backend**, needs real photos
  An AI image of the shopper wearing the item, labelled "how it looks".
  It shows the look, not the fit, so always show it next to the fit check
  and never present it as fit advice.
- [ ] **Fit profile that works across brands** — L · **Backend**
  "You're an M at Brand A, so take an L at Brand B." The shopper's size
  history follows them to every shop on the platform. True Fit already does
  this for large retailers. Needs more than one brand (section 6).
- [ ] **Stylist in WhatsApp and Instagram messages** — L · **Backend**
  Many small brands sell mostly through DMs, not websites. The same engine,
  answering in chat with product links. Alhena,
  Zipchat and TailorTalk already offer this.
- [ ] **Human stylist hand-off** — L · **Backend**
  For expensive purchases; the stylist is paid a fixed fee, not a commission.
- [ ] **Cost per wear and resale value** — S
  "This coat works out to €0.80 a wear."
- [ ] **Other languages** — M, if we pick a regional niche.
- [ ] **Native iOS and Android apps** — L
  Only once the web version has real users. iPhone LiDAR scans are more
  accurate than photos, but two apps cost a lot to build and maintain.
- [ ] **EU digital product passport for textiles** — watch
  Rules expected around 2027, applying from about late 2028 or 2029.

### Not building

AR mirrors, 3D fashion shows, NFTs or digital clothing, and our own
body-scanning technology. They look good in demos but are expensive and
don't win customers.

## 8. Backend and infrastructure

- [ ] **Auth service** — M · **Backend**
  Implement `POST /code`, `/verify`, `/signout` and set `VITE_AUTH_API`
  (see `src/lib/auth/provider.ts`). Decide: own server on the existing
  Postgres container, or a hosted service such as Clerk or Supabase Auth.
- [ ] **Passkeys and Google/Apple sign-in** — M · **Backend**, after auth
- [ ] **Stylist API** — L · **Backend**
  Hosted model behind `VITE_STYLIST_API` (`src/lib/ai/provider.ts`).
- [ ] **Smarter matching with an AI model** — parked until later
  First choice Qwen3-Embedding-0.6B (Apache 2.0, small server needed). Start
  with 100 realistic requests and compare it with today's stylist; adopt it
  only if clearly better, and fine-tune only once there is real shopper data.
  Budget, stock, exclusions and fit stay as rules. Later, if needed:
  Qwen3.5-4B for complicated requests, Marqo-FashionSigLIP once there are
  real photos.

## 9. Stylist engine and scale

The engine runs in each shopper's browser today (`src/lib/stylist.ts`). That
costs nothing per request, but ships the whole catalogue to every visitor,
has no real language model, and shares nothing between shoppers. The server
engine below replaces it behind `StylistProvider` without UI changes.

**What load looks like.** 10,000 daily shoppers × 5 stylist requests is
~50,000 requests a day: under 1 per second on average, ~15–20 per second at a
campaign peak, and possibly 100+ per second in a viral spike. Servers are not
the bottleneck at these numbers. The bottlenecks are the language model's
latency (seconds per call), its rate limits and its per-request cost, and
stock contention at checkout. Every item below targets one of those.

```
browser ──► CDN (SPA, images) 
   │
   └──► API (stateless containers, autoscaled, behind nginx rate limits)
          ├─ Redis: result cache, intent cache, rate limits, sessions
          ├─ engine: catalogue snapshot in memory, deterministic scoring
          ├─ LLM gateway: concurrency cap, queue, timeouts, fallback
          ├─ Postgres + pgvector (via connection pooler, read replica)
          └─ job queue: embeddings, emails, analytics
```

### Data layer — M · **Backend**

Decision (reconfirmed Oct 2026; reasoning in [ROADMAP.md](ROADMAP.md)):
**PostgreSQL + pgvector as the one system of record, Redis beside it for
speed.** No separate vector database and no MongoDB.

- Orders, payments and stock need ACID transactions and row locks; Postgres
  is the conventional fit, and catalogue attributes that vary go in `jsonb`.
- The stylist's key query is "nearest products *that are live and in stock*".
  With vectors in the same database that is one query; with a separate vector
  store it is two round trips and a join in code.
- pgvector is production grade below ~10M vectors. A large catalogue
  (100k SKUs × a few embeddings) is well under that.
- Redis holds what must be fast and may be lost: result and intent caches,
  rate limits, sessions. It is never the source of truth.

- [ ] **Host:** Supabase (recommended: Postgres plus auth, storage and
  row-level security, always-on so no cold starts during a spike). Neon is
  the alternative if auth is built in-house; its scale-to-zero means cold
  starts under spiky load.
- [ ] **Migrations** for `docker/initdb/01-schema.sql` (it only runs on an
  empty database today), plus per-account tables for profiles, saved items,
  saved looks and Shuffle ratings — currently in browser storage.
- [ ] **HNSW index** on product embeddings; **test filtered recall** with the
  real filters (occasion, slot, in stock) before launch — filtered vector
  search can silently return fewer matches.
- [ ] **Hybrid search** for the keyword box: Postgres full-text plus trigram
  (already in the schema) combined with vector similarity.
- [ ] **Revisit only if** the catalogue passes ~10M vectors or filtered recall
  fails at scale: evaluate Qdrant then. Not before.

### Build the engine service — L · **Backend**
- [ ] **Stylist API service.** Stateless TypeScript service so `lib/stylist.ts`,
  `intent.ts`, `taste.ts` and `sizing.ts` are reused, not rewritten.
  Implements the `RemoteStylistProvider` contract.
- [x] **Remove the browser API key.** `VITE_STYLIST_API_KEY` is gone: it would
  have been readable by every visitor.
- [ ] **Authenticate stylist requests** by the shopper's session cookie.
- [ ] **Connect the models** — read the server settings in `.env.example`
  (address, key and name per model). They are named and documented, but
  nothing reads them until this service exists.
- [ ] **Pipeline:** intent extraction (small, fast model) → embed → pgvector
  retrieval filtered on live + in stock → the existing hard-constraint
  assembly → rationale. Keep the template rationale as the default; the model
  only rewrites it when there is budget.
- [ ] **Catalogue snapshot in memory** per instance, refreshed on product change
  (Postgres `LISTEN/NOTIFY` or Redis pub/sub). Scoring a few thousand SKUs in
  memory takes milliseconds; querying them per request does not.
- [ ] **Stream the reply** (server-sent events): the text and the first look
  appear while the rest are still assembling.

### Handle volume — M each · **Backend**
- [ ] **Cache aggressively (Redis).**
  - Intent cache keyed on the normalised query: "work outfit" is asked
    thousands of times; extract it once.
  - Result cache keyed on intent + profile signature + catalogue version,
    with a short TTL. A catalogue change bumps the version, so nothing stale
    is served.
  - Prompt caching on the model's fixed system prompt and catalogue context.
- [ ] **LLM gateway.** One place that caps concurrent model calls, queues the
  rest with a deadline, retries with backoff, and trips a circuit breaker on
  provider errors.
- [ ] **Graceful degradation.** When the queue is full, the model is slow or
  the provider is down, answer from the deterministic engine immediately and
  say so quietly. A shopper never sees an error because of load.
- [ ] **Hybrid first paint.** Keep the in-browser engine for the instant first
  result; the server answer replaces it when it lands. Spikes then cost
  nothing for the first view.
- [ ] **Rate limits.** Per IP at nginx (already sketched in
  `docker/nginx.conf`), per account and per guest session in Redis (token
  bucket). Separate, stricter limits for sign-in code requests.
- [ ] **Autoscale API containers** on CPU and in-flight requests; minimum two
  instances so a deploy or crash never drops traffic.
- [ ] **Database under load.** Connection pooler (PgBouncer, or Supavisor on
  Supabase), HNSW index on embeddings, a read replica for catalogue and
  stylist reads, writes on the primary.
- [ ] **Background jobs** (pg-boss): re-embedding on product save, emails,
  analytics events. Nothing slow runs inside a request.
- [ ] **CDN for everything static.** The SPA and product images never touch the
  API servers.

### Checkout under load — M · **Backend**
- [ ] **No overselling.** Reserve stock inside the order transaction
  (`SELECT … FOR UPDATE` on the variant row, or an atomic
  `UPDATE … WHERE stock_qty >= n`), release reservations on timeout.
- [ ] **Idempotency keys** on order creation and payment, so a double-click or
  a retry never charges twice.
- [ ] **Queue for drops.** For a limited release, admit shoppers to checkout in
  batches instead of letting everyone hit stock at once.

### Know it works — M · **Backend**
- [ ] **Targets.** Cached stylist reply p95 < 300 ms; uncached p95 < 4 s, with
  the first look visible < 1.5 s; error rate < 0.1%; zero oversells.
- [ ] **Load tests** (k6) at 2×, 5× and 10× expected peak, including a
  "provider down" run that must fall back cleanly.
- [ ] **Monitoring.** Latency per pipeline step, cache hit rate, queue depth,
  model tokens and cost per request, oversell and payment failure alerts
  (Sentry plus a metrics dashboard).
- [ ] **Cost guardrail.** Daily model spend cap; when reached, the engine
  serves deterministic and cached results only.

## 10. Housekeeping

- [ ] **Brand name.** Metis was ruled out; Aplomb is the leading candidate.
  Check trademarks (classes 25 and 35), the .com domain and social handles
  before renaming.
- [x] **Tests** — `npm test` covers fit, sizes, search, the stylist, closet,
  gifts, size check, postal codes, account switching and the admin rules.
- [ ] **Browser tests** — the click-through checks are still throwaway scripts.

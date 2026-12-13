# ClassroomBuilder: SEO audit and schedule builder overhaul (Dec 2026)

## What Search Console is telling you

| Signal | Reading |
|---|---|
| 5.5k impressions, 5 clicks (0.09% CTR) | Not a title or CTR problem. At an average position around 40 (page 4), almost nobody clicks. The job is moving into the top 10. |
| `/blog/how-to-make-a-class-schedule` has 2,662 impressions; the tool page has 1,932 | Google is ranking the **guide** for tool queries ("class schedule maker", "create class schedule"). The two pages compete with each other. Fixed by giving them distinct jobs (tool = "maker/builder", guide = "how to") and linking the guide to the tool prominently. |
| "class schedule maker", "create class schedule", "schedule builder", "make class schedule online", "college schedule maker" | This is your real market, and you already appear for it. This is where to focus. |
| "course builder", "class builder", "class creator tool", "classes planner" | Mostly people looking for LMS / online-course creation software. Don't chase these. |
| "random group generator", "student grouping" | Real demand but crowded (Wheel of Names, Flippity, etc.). Keep it as a second line. |
| "classroom builder" (3 clicks out of 22) | Your brand. Every click so far is someone who already knew the name. |

## Root causes found in the code (all fixed on this branch)

1. **Every page told Google it was a copy of the homepage.** `index.html` had a hard-coded `<link rel="canonical" href="https://www.classroombuilder.com">` that no page ever replaced. In the raw HTML, the tool pages and guides all canonicalized to `/`. This alone can hold pages at position 40+.
2. **Every URL served the same HTML.** Title, description, Open Graph and JSON-LD were all the homepage's until JavaScript ran, and the body was an empty `<div id="root">`. Google renders JS eventually, but slowly and not always. Bing, social previews and AI crawlers mostly don't.
3. **Leftover hosting configs.** The site is served by Lovable, but the repo also has a GitHub Pages workflow, a `404.html` redirect hack and a `vercel.json`, none of which are in use. They're removed or replaced on this branch. Disable the GitHub Pages workflow too, so it stops deploying a second copy.
4. **The canonical URL and the URL Google prefers were swapped.** Google shows `/blog/how-to-randomly-group-students` (594 impressions), but the app redirected it client-side to `/blog/randomly-group-students`, and the sitemap listed the other one. Now `/blog/how-to-randomly-group-students` is canonical, and the short URL 301-redirects to it.
5. **The sitemap was wrong:** `robots.txt` pointed at non-www, and the sitemap listed a URL that redirected away.
6. **Tool and guide links lived only inside a dropdown** (not in the DOM until clicked). A sitewide footer now links every tool and guide on every page.
7. **Structured data claimed things the page didn't show** (the Elementary page's `og:url` was a 404). The schedule maker's FAQ schema is now rendered from the same data as the visible FAQ, so the two can't drift.
8. **Copy claimed features that didn't exist:** "drag-and-drop" schedule editing and PDF export. Removed. Claims like that hurt trust and conversions once people land.

## What changed

**SEO plumbing**
- `src/seo/routes.json`: one source of truth for every page's title, description, H1, summary and JSON-LD (WebApplication, FAQPage, Article, BreadcrumbList).
- `scripts/postbuild-seo.mjs` runs as part of `npm run build` and writes a real HTML file per route (`dist/classroom-schedule-maker.html` and so on). Each file has its own title, canonical, OG/Twitter tags, JSON-LD, plus an H1 and summary inside `#root` that React replaces on load. It also generates `sitemap.xml`, a `noindex` `404.html` and redirect stubs. **The build fails** on duplicate titles, wrong canonicals, missing H1s, invalid JSON-LD or over-long titles/descriptions.
- `<Seo path="…"/>` replaces ~400 lines of copy-pasted `setMeta` code across nine pages and keeps the head correct during client-side navigation.
- `vercel.json`: `cleanUrls`, no trailing slash, and a 301 for the retired blog URL. The catch-all rewrite is gone, so unknown URLs return a real 404 instead of a soft 200.
- Rewritten titles and descriptions aimed at the queries you're getting impressions for.

**Schedule builder**, borrowing the best parts of Coursicle, 101 Planners and Google Calendar:
- **Add to Google Calendar / Apple Calendar / Outlook**: one `.ics` file, with each class as a single weekly repeating event between term start and end dates, the room and instructor, and an optional reminder. Google Calendar also gets per-class "Add" links that open pre-filled and already repeating, which works on phones.
- **Wallpaper / image export**: phone lock screen (leaves room for the clock), phone home screen, laptop 16:10 and 16:9, and a share/print size. Light or dark theme. On phones it opens the share sheet ("Save Image"). Drawn on a canvas, not screenshotted, so it's crisp at any size.
- **Print** (one clean landscape page).
- **Plans A–F**: compare backup schedules before registration, or duplicate a plan and tweak it.
- **Overlapping classes are shown side by side** (they used to draw on top of each other), with a banner naming the clash.
- **Share links fixed.** The old `btoa` encoding crashed on any non-English text ("Química", "数学"). Imports were also unreliable because the page and the tool kept two separate copies of the schedule. The new links are compact and URL-safe, and they open as a *new plan*, so they never overwrite the visitor's own classes. Old links still work.
- Form: M W F / T Th shortcuts, start time keeps the class length when you move it, validation (end after start), Duplicate, Undo after delete or clear.
- Grid: scrolls horizontally on phones (columns used to be cut off), auto-fits hours to your classes, readable text color on light colors (white text on Peach/Mint failed contrast), a "now" line, click any slot to add a class there.
- Empty state with "Try an example". Weekly stats (class hours, earliest/latest, free days).
- 34 unit tests in `src/lib/schedule.test.ts` covering calendar export (DST, line folding, escaping), the share codec (Unicode, legacy links, hostile input), overlap layout, plan migration and image geometry.

**Group generator**
- **Pair history fixed:** it used to record every click of Generate or Regenerate (including groupings you never used) and ignored drag-and-drop changes. Now it records only when you click **Use these groups**, and it saves your final arrangement. Existing history carries over.
- **A real optimizer** instead of picking the best of 30 random shuffles. In tests, 24 students in pairs went 12 saved rounds with zero repeats, and it beat the old method head to head.
- **Keep apart / keep together rules** (Classroomscreen has these; most free tools don't).
- **Absent students:** tap to leave them out today without editing the list.
- **Your class list and rules are saved** on your device.
- **Present mode** for the projector, CSV export that handles names with commas, and duplicate names detected.
- The FAQ and the no-repeat guide no longer describe behaviour the tool doesn't have.

## Ranking-risk safeguards (checked before vs. after for every page)

- **Web addresses:** all unchanged. The one retired URL redirects to the address Google already prefers.
- **H1s and internal links:** every page's H1 is unchanged, and no internal link was removed.
- **Titles:** changed only on the homepage and schedule maker. Every other page keeps its existing title.
- **FAQs:** every original FAQ question is still on its page with its original wording.
- **Restored content:** copy that matched your queries ("schedule builder", "schedule generator", "college schedule maker", use cases) is back on the schedule maker page.
- **FAQ markup matches the page:** FAQ schema now matches the visible FAQ on every page. Two pages didn't before.
- **Hosting fallbacks:** `public/_redirects` is restored, so Lovable/Netlify-style hosting keeps serving every page. The build writes an exact version once the static pages exist.
- **noindex:** it's never in a static file. It's added at runtime only on real "not found" pages, so a host can't accidentally de-index the site.
- **Share previews:** the homepage keeps its Open Graph tags even if the build step doesn't run.

## After you merge

1. `npm install && npm run build && npm test`, then deploy. I could not run the full Vite build or the React type check in my environment, so do this before deploying.
2. Check the live HTML: `curl -s https://www.classroombuilder.com/classroom-schedule-maker | grep -E "<title>|canonical"` should show the schedule maker's own title and canonical, not the homepage's.
3. In Search Console: resubmit `sitemap.xml`, then use URL Inspection → Request indexing on the homepage, the schedule maker, the how-to guide, the group generator and the grouping guide.
4. Decide where to host (Lovable or Vercel; see the hosting section) and keep one lockfile: `package-lock.json` *or* the Bun lockfiles, not all three.
5. Replace the OG image (currently a Lovable preview screenshot) with a 1200×630 image of the schedule maker.

## Hosting: Lovable vs. moving

- **On Lovable:** the canonical fix still works. `<Seo />` sets the correct canonical, title and schema in the browser, and Lovable serves rendered pages to verified search engines. Whether Lovable's publish runs `npm run build` (and therefore the static-page step) isn't documented. You don't need it there, but `vercel.json` and the 301 redirect won't apply. The short blog URL still redirects inside the app.
- **On Vercel (recommended), via GitHub sync:** you keep editing in Lovable. Each change syncs to GitHub and Vercel deploys it. You get the static HTML per page, real 301s and 404s, and free hosting. Lovable's Publish button then only updates the `lovable.app` copy.

## Next 90 days (in order of impact)

1. **Ship before January.** Class-schedule searches spike at the start of each term (January and late August) and during registration. You want Google to have re-crawled the fixed pages before the January wave.
2. **Earn links. At position 40 this is the bottleneck, more than on-page work.** The calendar export and wallpaper feature give people a reason to link. Good targets: university "student resources" and advising pages, teacher resource roundups, AlternativeTo / Product Hunt / free-tool directories, and honest posts where students ask "how do I get my schedule into Google Calendar" (r/college, r/ApplyingToCollege, school subreddits) at the start of term.
3. **Build focused landing pages for intents the new features now cover,** each with real content and the tool embedded:
   - `/class-schedule-to-google-calendar`
   - `/class-schedule-wallpaper`
   - `/college-schedule-maker` (100 impressions already)
   - `/high-school-schedule-maker`
   - `/printable-class-schedule`

   Add them to `routes.json` and they get prerendered, sitemapped and validated automatically.
4. **Consider a small "classroombuilder.com" footer on exported images** (optional, unobtrusive). Every wallpaper and shared screenshot then becomes free distribution.
5. **Add privacy-friendly analytics** (Plausible, Umami or Vercel Analytics). Track "Add class", "Add to calendar", "Wallpaper saved" and "Share link copied", so you know which features to build pages around.
6. **Review monthly in Search Console:** average position for "class schedule maker" and "how to make a class schedule", and whether the guide stops outranking the tool for "maker" queries.

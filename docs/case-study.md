# Case study

How the Lekas Story overlay came to exist, what I decided, and what I would do
next.

## The gap

I rode the 2026 RHB Lekas Highway Ride. Afterwards I had two kinds of data, and
they were not the same kind of thing.

My device export from Strava and COROS told me what I did: distance, moving
time, elevation, an average speed. The official results told me what I did
*relative to 2,510 other people*: 835th of 1,705 in the 78 km field, 424th of
799 in Men Open. That second kind is the part worth posting. "I rode 78 km" is a
diary entry; "835 of 1,705" is a result.

Some events know this and ship a shareable card. This one did not. So the
result existed, and the artifact did not.

## What I built

Live at <https://lekas-overlay.pages.dev>.

A single page that takes a bib number and a photo and produces a 1080×1920
Story image with the finisher's distance, time, overall placing and category
placing laid over their own photo.

The photo never leaves the device. The bib is looked up against a static copy
of the published results, and the image is composited and encoded in the
browser. There is no upload, no account, and no third-party script.

## What I cut, and why

Everything below was considered and deliberately left out. Most of the product
is in this table.

| Cut | Why |
| --- | --- |
| The bib number on the image | The image is public. The number adds nothing a finisher needs on their own Story, and it is the one identifier that could tie a face to a result. |
| Speed | Average speed on a highway ride is a function of the route, not the rider. It flatters nobody and it was not what the results sheet published. |
| Accounts | Every account is a reason to ask for an email and a thing to maintain. The tool works once per race and then goes quiet. |
| Uploading the photo | Keeping the photo on the device was cheaper to build and easier to defend than storing it. |
| A leaderboard | A leaderboard needs a live backend and a moderation story. The published results already rank everyone; the job here was to make one row shareable. |
| A browsable results index | It would turn a one-purpose tool into a worse copy of the official site. |

## The two constraints that decided everything

Two product promises, made early, forced most of the technical shape.

**The photo never leaves the device.** That ruled out a server-side compositing
step, which is how these tools are usually built. It meant the layout had to be
expressed as geometry the browser could execute and I could test without a
browser, and it meant handling whatever image format the user's phone hands
over.

**No third-party requests.** The page makes exactly one outbound call, to its
own counter, and loads nothing from anywhere else. That ruled out Google Fonts,
which is where this would normally have ended, and it is why the type is
self-hosted as plain files rather than pulled from a CDN.

Both constraints cost me time. Both are also the reason the privacy section of
the README is short and checkable rather than a paragraph of reassurance.

## Where the real site contradicted the plan

The scraper was the part that kept being wrong, because the real world does not
match your model of it.

- The results page renders positions of 1000 and above with a thousands
  separator. `1,001` is not an integer, and the first version of the parser
  quietly produced nonsense past position 999 — in a field of 1,705 people.
- Women's rows carry an extra CSS class on the category chip, so a parser
  anchored on one exact class name silently dropped them.
- The all-results view stops at 1,000 rows. The field is 1,705. The fix was to
  collect one category at a time and let the per-category counts add up to the
  published field size.

I ended up writing the validation before the parsing was finished, because I
could not otherwise tell a good scrape from a plausible one. The scraper now
refuses to write unless positions run contiguously from 1, no bib repeats,
times ascend, and every category's count equals the size it publishes.

That validation is the most useful thing in the project. It is the difference
between having data and believing you have data.

## What I would do next

- Handle HEIC properly. The current path depends on the browser's decoder, and
  that is not a guarantee.
- Give each distance its own accent, so a 12 km card and a 105 km card do not
  look identical at a glance.
- Add a per-category leaderboard for the top ten, which is a different product
  from this one and would need its own thinking.

## How it was made

I am not a developer. I found the gap, scoped the tool, made every product call
in this document, and directed AI to write the code. Deciding what to cut, what
to promise, and which constraint was worth paying for was the work; the typing
was delegated.

What I did not delegate was checking it. The layout is a pure module that
returns draw operations and is exercised by the test suite in Node, so every
placement is asserted rather than eyeballed. The canvas adapter only executes
what that module returns, and the offline preview rasterises the same operations
with a different renderer, so a disagreement between the two shows up as a
picture that looks wrong rather than a bug that ships.

The event mark went the same way. I took the organiser's reversed lockup from
their site, used an image model to remove its starfield and put the mark on a
transparent background, and cropped it to the artwork so it composites over any
photo. Nothing about the artwork is mine; the decisions about where it sits and
how it is grounded are.

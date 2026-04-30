# Usage vectors

This is how we figure out when an ingredient is going to run out.

## The basic idea

Every restaurant has a rhythm. Lunch on Tuesday looks a lot like lunch on every other Tuesday. We use that. For each ingredient at each location, we keep a record of how many grams typically get used in every half-hour slot of the week. There are 336 of these slots, since a week has seven days and each day has forty-eight half-hour windows. We also remember how many times we've actually observed each slot, so we know how much to trust it.

When the owner asks "when do I run out of beef," we look at the current stock, walk forward through the upcoming slots one at a time subtracting the typical usage, and report how many hours it took to hit zero.

## How a slot gets updated

Every thirty minutes a worker wakes up. It looks at all the orders that just came in, figures out how many grams of each ingredient that worked out to, and then updates the slot for the time window that just ended.

The update isn't a flat average of everything we've ever seen. It used to be, and that was the problem — once you have a year of data, a brand new observation barely moves the number. So a real change in the restaurant (a new menu item, a new neighbor stealing your lunch crowd) would take forever to show up.

Instead we do something called an exponential moving average. The first few times we see a slot, we just take a regular running average so we don't overreact to the very first observation. Once we've seen the slot a handful of times, we switch over: the new number is mostly the old number, with a quarter of the weight given to whatever just happened. That means the most recent month or so dominates and stale data fades out, but a single weird hour can't yank everything off course.

There's one more guardrail. If a fresh observation is more than five times bigger than what we expected for that slot, we cap it at five times. This is the "someone forgot to log the delivery" defense. Without it, one bad data point could double or triple the slot's average. With the cap, the worst-case damage is that the slot roughly doubles, which is recoverable in a few weeks.

## How the runout forecast works

Given the current stock and the vector for that ingredient, we walk forward in half-hour steps starting from the current time. Each step, we subtract whatever the vector says we typically use in that slot. We keep going until the stock would go below zero. The number of half-hour steps we made, divided by two, is the answer in hours.

If we make it through four full weeks without running out, we just say "no estimate" instead of returning a fake huge number. Slow movers shouldn't pretend to have a precise runout time.

## Edge cases worth knowing

If a slot has no data yet, the vector says zero, so the walk just skips it. The forecast might be slightly optimistic until that slot fills in, but never wrong in a misleading way.

Slots during closed hours stay at zero forever, which is exactly what we want. Nothing gets used while the restaurant is shut.

If the current stock is already negative or zero, we report zero hours remaining. No math needed.

## Where to tweak it

The smoothing factor, the outlier cap multiplier, and the warm-up sample count all live as named constants at the top of `apps/zorgo_backend/api/main_service/src/inventory/math/vector.ts`. If you change any of them, run the inventory simulator to make sure you didn't accidentally make things worse.

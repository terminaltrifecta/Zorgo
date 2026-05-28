# Nudging

This is how we automatically fix the owner's recipe estimates over time.

## The problem we're solving

When an owner sets up a menu item like "burger," they tell us roughly how much of each ingredient it uses. They might say a burger uses one hundred and fifty grams of beef. The truth might be one hundred and eighty. We don't want to keep bothering them about it, so we figure out the right number ourselves by watching what actually gets used.

This only runs for menu items the kitchen builds to order. Things that get prepped ahead of time, like a tub of pico de gallo, are tracked differently and are not touched by nudging.

## How we figure out the truth

For each ingredient, we have a list of known anchor moments. These are deliveries, manual restocks, or times the owner went and counted the actual stock. Between any two anchors, we know exactly how many grams got consumed. We also know how many of each menu item were sold during that window.

That gives us a system of equations. Take a couple of weeks worth of these windows. Each one tells us something like "in this window, we sold forty burgers and thirty tacos, and twelve thousand grams of beef disappeared." String enough of these together and the math tells us how much beef goes into a single burger versus a single taco.

## Why we use a careful kind of regression

The straightforward way to solve this is plain linear regression. The problem is plain regression can return nonsense, like saying a menu item produces beef instead of using it (a negative number). It also gets confused when two menu items always sell together, because it can't tell which one is responsible for the beef going down.

So we use a slightly more careful version. It's called non-negative least squares. Two things are different from the plain version. First, we forbid negative answers, because nothing on the menu produces ingredients. Second, we add a tiny nudge that prefers smaller, more stable answers over wild ones. This stops the math from going haywire when two items are correlated. Before solving, we also rescale the inputs so that ingredients with very different volumes don't bully the result.

## When we actually update an estimate

We don't trust every result the math spits out. We only update the owner's estimate if all of these are true. There are enough data windows to actually distinguish each menu item from the others. The new estimate is meaningfully different from the old one — at least ten percent. And the new estimate is greater than zero.

Every change is logged in the database with a tag saying it came from the algorithm rather than from the owner, so anyone can audit it later.

## The honest limits

If two menu items always sell in the exact same ratio, no math in the world can tell which one drives an ingredient's usage. We pick one assignment that fits the data and the other could be just as right.

A brand new menu item takes about three weeks before nudging will touch it, because we need enough windows to separate its signal from everything else.

A real recipe change — say the chef quietly starts adding thirty more grams of cheese — shows up over two or three restock cycles, not instantly. This is on purpose. We don't want a single weird week to overwrite the owner's setup.

## Where to look in the code

The math itself lives in `apps/zorgo_backend/api/main_service/src/inventory/math/regression.ts`. The piece that pulls real data and decides when to call it is `apps/zorgo_backend/api/main_service/src/inventory/nudging.ts`. The simulator that proves it works on synthetic data is `apps/zorgo_backend/scripts/simulate-inventory.ts`. Run the simulator with `pnpm --filter main-service simulate:inventory` and you'll see how fast nudging converges across a handful of test scenarios.

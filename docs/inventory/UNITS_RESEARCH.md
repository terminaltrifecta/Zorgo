# Multi-unit research

This is about how we handle the fact that the same ingredient gets counted differently at different restaurants. One owner counts lettuce by the head and says a head is about three hundred and fifty grams. Another counts the same lettuce by the case and would never weigh a single head. Both are right.

## What other tools do

We looked at how the established restaurant inventory tools deal with this.

MarketMan lets each ingredient have several units like case, kilogram, or each. The conversion between them is editable, and one of the units gets marked as the default for counting stock.

xtraCHEF stores each item in its purchase unit and a separate recipe unit, with the conversion editable per restaurant.

MarginEdge does the same idea with three roles per item: purchase unit, recipe unit, and counting unit. All editable.

Toast keeps it simpler — pick one base unit per item, and convert from anything else at the moment an order comes in.

The pattern across all of them is the same. One ingredient can have many units. One of them is marked as the canonical counting unit. The conversion to grams or ounces is stored and editable, and individual locations can override it if their version of the item is different from the chain default.

## What we used to have

A single preferred unit and a single grams-per-unit number on each ingredient and component. This worked fine for "one head equals two hundred and fifty grams, always." It broke as soon as two locations weighed their heads differently, or as soon as a manager wanted to count cases sometimes and individual heads other times.

## What we built

Two new tables that follow the pattern from the other tools. One holds units for ingredients, one holds units for components. They have the same shape. Each row has a name like "head" or "case," the weight in grams of one of those units, a flag for whether it's the default, and a flag for whether the suggestion came from a person or from the AI.

The original single-unit fields on the parent table stay around as a quick reference to whichever unit is currently marked default. Everything that already reads stock or builds forecasts keeps working without any changes.

## Why we picked this shape

It's specific without being a trap. An owner who only ever counts in one unit never has to see the multi-unit interface. Adding a second way to count is a single click for those who want it.

It supports per-location overrides cleanly. A franchise headquarters can ship a default unit definition, and individual stores can adjust the grams if their lettuce is genuinely smaller or their cases are differently packed.

It plays nicely with the AI. The unit-suggestion skill writes two or three candidate units, marks one as the default, and tags the rest as AI suggestions so the owner knows where they came from. They can keep them or delete them later.

## What we explicitly chose not to do

We didn't build a tree of nested conversions like case to bag to head to grams. That's a lot of interface for not much gain. Everything resolves straight to grams when it gets written.

We didn't build a global units catalogue shared across restaurants. A "case" at one chain is not the same as a "case" at another, so the units stay scoped to a single location.

We didn't add volume units like milliliters or fluid ounces. A cup of flour and a cup of honey weigh wildly different amounts, and forcing density conversions on owners is the kind of thing that creates weird bugs three months later. Everything is grams.

## How we rolled it out

The new tables get added. For every existing ingredient and component that already had a unit set up, we automatically created one row in the new table using the existing values, marked as default. So nothing changes from the user's perspective on day one. Existing reads keep using the cached fields, and new write paths fan out to both. The AI worker can then start proposing two or three units instead of one whenever a new ingredient comes along.

The whole thing is additive. Even if part of the rollout ships before the rest, nothing breaks.

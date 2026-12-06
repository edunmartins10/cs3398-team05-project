# Bundles (combo meals)

This page explains how Bitewise stores and prices bundles such as "Big Mac Meal". It covers the work done for T0-96 and T0-99.

Code:

- `Frontend/lib/bundles.js` - price, nutrition, configuration and comparison logic
- `Frontend/data/sampleBundles.js` - three example bundles
- `Frontend/lib/bundles.test.js` - tests (run with `npm test`)

## What a bundle is

A bundle is stored **once**, as a template. The template does not list every possible combination of side and drink. Combinations are worked out when they are needed.

```js
{
  id: 'mcd-big-mac-meal',
  restaurant: "McDonald's",
  name: 'Big Mac Meal',
  basePrice: 799,                 // cents
  fixed: ['Big Mac'],             // always included
  optionGroups: [                 // "choose 1 side", "choose 1 drink"
    { id: 'side', label: 'Choose 1 side', choices: [
        { item: 'French Fries', adjustment: 0 },
        { item: 'Apple Pie', adjustment: -50 } ] },
    // ...
  ],
  pricingRules: [                 // price changes that are not simply additive
    { when: { side: 'French Fries', drink: 'Coca-Cola' }, adjustment: -25 }
  ]
}
```

- All prices are in cents, the same as menu items.
- Every item name must match an item of that restaurant on the menu. Names are how the bundle finds each item's own name and nutrition, so nothing is copied into the bundle.
- `adjustment` is an optional price change for choosing that item (it can be negative).

A **configuration** is one valid way to fill in the choices, for example `{ side: 'Apple Pie', drink: 'Coca-Cola' }`.

## How the price is calculated

```
price = basePrice
      + the adjustment of each selected choice
      + the adjustment of every pricing rule whose "when" matches the selection exactly
```

A pricing rule is used when a combination has its own price that is not the sum of its parts (for example, one particular side and drink together). This avoids copying the whole bundle just to change one price.

Example (Big Mac Meal, French Fries + Coca-Cola): 799 + 0 + 0 - 25 = 774 cents.

Choosing something that is not one of the group's choices raises an error.

## How nutrition is calculated

Calories, protein, carbs, fat, fiber and sodium are added up over the fixed items plus the selected items.

If **any** item is missing a value, that nutrient is `null` (unknown). It is never treated as 0, so a bundle with missing data is not shown as healthier than it is.

## Which configurations are generated

`generateBundleConfigurations(template, menu, budget)` returns only configurations that are valid and fit the budget. Nothing is stored.

- A configuration is skipped if an item is not on the restaurant's menu.
- A configuration is skipped if the same item would appear twice in one bundle. An item is never counted twice.
- Budget pruning: while choosing, the code assumes the cheapest choices for the groups still to come. If the bundle would be over budget even then, that whole branch is dropped early.

## How bundles are compared

`compareWithComposed(config, composedMeals)` compares one configuration with:

- **A la carte:** the same items bought one by one. `savings` is a la carte price minus bundle price (positive means the bundle is cheaper).
- **Composed meals** from the same restaurant (meals the recommender builds from separate items). A composed meal counts as better if it costs no more than the bundle and has at least as many calories and at least as much protein. The identical set of items is ignored.

`winner` is `'bundle'` when no better composed meal exists, otherwise `'composed'`.

## Tests

`npm test` runs 12 tests. They cover choosing options, price and nutrition, conditional pricing rules, unknown nutrition, budget pruning, fixed items, duplicates, missing menu items, and comparison with composed meals.

## Limitations

- Bundles are not connected to the recommendation screen yet. That depends on the multi-item recommendation work (T0-97).
- The prices in `sampleBundles.js` are made-up demo values, not real restaurant prices.
- Menu items do not carry a meal role (entree, side, drink, add-on) in the data, so the "choose 1 entree" style groups rely on the item names. Handling roles and unrecognized roles is still open under T0-96.

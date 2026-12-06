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

## Menu item roles

Every menu item can have a `role` that says what part of a meal it is: `entree`, `side`, `drink` or `add-on` (sauces, desserts and shakes are add-ons). The code is in `Frontend/lib/roles.js`.

Where roles come from:

- **Sample menu:** `Frontend/data/menuRoles.js` lists the role for each item name, with a small override list for a name that differs at one restaurant (Mac & Cheese is a side at most places but a full meal at Panera).
- **Menu import:** a line may end with an optional fifth field, for example `Small fries | 2.29 | 300 | 4 | side`.
- **Restaurant data / API:** `convertMeals` reads `role`, or the item's category name if there is no role (for example "Beverages" becomes `drink`).

Other spellings are accepted and mapped to the four roles (for example "entrees", "main", "beverage", "extras").

### What happens with a missing or unrecognized role

The role becomes `null`. An item with no role never qualifies as an entree, and it cannot fill any bundle slot that asks for a role. It is not guessed from the name. It can still be recommended on its own as before.

### Roles in a bundle

An option group asks for one role. It uses the group's `role` field, or the group `id` when the id is one of the four role names (so a group with id `side` needs a side). Only menu items with exactly that role can fill the group. A group whose role is not one of the four names has no requirement.

`validateBundle(template, menu)` returns a list of plain-language problems and never throws, so a bad bundle from a data source can be reported and skipped. It reports a missing restaurant, a price that is not a whole number of cents, items that are not on the menu, empty groups, and items with the wrong or missing role.

### What a restaurant can provide

- **Price:** `basePrice`, plus the adjustments and pricing rules.
- **Included items:** `fixed` for items that are always in, and option groups for the choices.
- **Nutrition:** normally added up from the items. A bundle can also carry a `nutrition` object with the totals the restaurant publishes (for example `{ calories: 1000 }`). A published value replaces the sum for that nutrient, and the nutrients it does not list are still added up. The same published value is used for every configuration of that bundle, so it fits best a bundle with no choices.

## How bundles are compared

`compareWithComposed(config, composedMeals)` compares one configuration with:

- **A la carte:** the same items bought one by one. `savings` is a la carte price minus bundle price (positive means the bundle is cheaper).
- **Composed meals** from the same restaurant (meals the recommender builds from separate items). A composed meal counts as better if it costs no more than the bundle and has at least as many calories and at least as much protein. The identical set of items is ignored.

`winner` is `'bundle'` when no better composed meal exists, otherwise `'composed'`.

## Tests

`npm test` runs 25 tests. They cover choosing options, price and nutrition, conditional pricing rules, unknown nutrition, budget pruning, fixed items, duplicates, missing menu items, comparison with composed meals, and (T0-96) role names, missing or unrecognized roles, roles in the sample menu, import and conversion, role checks on bundle slots, bundle validation and published nutrition.

## Limitations

- Bundles are not connected to the recommendation screen yet. That depends on the multi-item recommendation work (T0-97).
- The prices in `sampleBundles.js` are made-up demo values, not real restaurant prices.
- The roles in the sample menu are our own judgment calls, made by item name. Real restaurant data should supply its own.
- Items without a role are not shown in bundle slots. Roles are not used by the recommendation screen yet.

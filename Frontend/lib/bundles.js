// Bundle (combo meal) support for T0-96 and T0-99.
//
// A bundle is stored ONCE as a template. It does not list every possible
// combination. Example template:
//
//   {
//     id: 'mcd-big-mac-meal',
//     restaurant: "McDonald's",
//     name: 'Big Mac Meal',
//     basePrice: 899,                       // cents
//     fixed: ['Big Mac'],                   // always included (menu item names)
//     optionGroups: [                       // "choose 1 side", "choose 1 drink"
//       { id: 'side', label: 'Choose 1 side', choices: [
//           { item: 'French Fries', adjustment: 0 },
//           { item: 'Apple Pie', adjustment: -50 } ] },
//       ...
//     ],
//     pricingRules: [                       // price changes that are NOT additive
//       { when: { side: 'French Fries', drink: 'Coca-Cola' }, adjustment: -25 }
//     ],
//     nutrition: { calories: 1100 }         // optional: totals the restaurant publishes
//   }
//
// Roles (T0-96): an option group asks for one kind of item. The group's `role`
// ('entree', 'side', 'drink' or 'add-on') is used, or its id when the id is one of
// those names. Only menu items with exactly that role can fill the group. An item
// with a missing or unrecognized role never qualifies. A group whose role is not
// one of the four names has no role requirement.
//
// All prices are in cents, the same as the menu items in value.js.
// A "configuration" is one valid way to fill in the choices:
//   { selection: { side: 'French Fries', drink: 'Coca-Cola' }, items: [...], price, calories, ... }

import { roleOf, normalizeRole } from './roles.js';

const NUTRIENTS = ['calories', 'protein', 'carbs', 'fat', 'fiber', 'sodium'];

// Find a menu item by restaurant + name. Returns undefined if it isn't on the menu.
export function findMenuItem(menu, restaurant, name) {
  return menu.find((item) => item.restaurant === restaurant && item.name === name);
}

// The role an option group asks for, or null when it has no requirement.
export function groupRole(group) {
  return normalizeRole(group.role ?? group.id);
}

// Price = base price + the adjustment of each selected choice + any matching pricing rules.
export function bundlePrice(template, selection) {
  let price = template.basePrice;

  for (const group of template.optionGroups ?? []) {
    const choice = group.choices.find((c) => c.item === selection[group.id]);
    if (!choice) {
      throw new Error(`No valid choice selected for group "${group.id}"`);
    }
    price += choice.adjustment ?? 0;
  }

  for (const rule of template.pricingRules ?? []) {
    const matches = Object.entries(rule.when).every(([groupId, item]) => selection[groupId] === item);
    if (matches) price += rule.adjustment;
  }

  return price;
}

// Add up nutrition over a list of menu items.
// If any item is missing a nutrient, that nutrient becomes null (unknown), not 0.
export function sumNutrition(items) {
  const totals = {};
  for (const nutrient of NUTRIENTS) {
    totals[nutrient] = items.some((item) => item[nutrient] == null)
      ? null
      : items.reduce((sum, item) => sum + item[nutrient], 0);
  }
  return totals;
}

// Build one configuration: resolve the fixed items and the selected items from the menu.
// Returns null if an item can't be found or the same item would be counted twice.
export function buildConfiguration(template, selection, menu) {
  const names = [...(template.fixed ?? [])];
  for (const group of template.optionGroups ?? []) {
    names.push(selection[group.id]);
  }

  // An item can only appear once in a bundle.
  if (new Set(names).size !== names.length) return null;

  const items = names.map((name) => findMenuItem(menu, template.restaurant, name));
  if (items.some((item) => !item)) return null;

  // Every selected item must have the role its group asks for.
  const fixedCount = template.fixed?.length ?? 0;
  const groups = template.optionGroups ?? [];
  for (let i = 0; i < groups.length; i++) {
    const wanted = groupRole(groups[i]);
    if (wanted && roleOf(items[fixedCount + i]) !== wanted) return null;
  }

  const price = bundlePrice(template, selection);
  return {
    bundleId: template.id,
    restaurant: template.restaurant,
    name: `${template.name} (${names.slice(template.fixed?.length ?? 0).join(', ')})`,
    selection: { ...selection },
    items,
    price,
    ...bundleNutrition(template, items),
  };
}

// Nutrition for a bundle. Normally it is added up from the items. If the restaurant
// publishes its own totals (template.nutrition), a published value is used instead
// of the sum for that nutrient. Nutrients it does not publish are still added up.
function bundleNutrition(template, items) {
  const summed = sumNutrition(items);
  const published = template.nutrition ?? {};
  for (const nutrient of NUTRIENTS) {
    if (published[nutrient] != null) summed[nutrient] = published[nutrient];
  }
  return summed;
}

// Check a bundle template (for example one a restaurant or data source supplied)
// against a menu. Returns a list of plain-language problems; empty means it is fine.
// Nothing is thrown, so a bad bundle can be reported and skipped.
export function validateBundle(template, menu) {
  const problems = [];
  const label = template?.name ?? template?.id ?? 'bundle';

  if (!template?.restaurant) problems.push(`${label}: no restaurant`);
  if (!Number.isInteger(template?.basePrice) || template.basePrice < 0) {
    problems.push(`${label}: basePrice must be a whole number of cents`);
  }

  for (const name of template?.fixed ?? []) {
    if (!findMenuItem(menu, template.restaurant, name)) {
      problems.push(`${label}: included item "${name}" is not on the menu`);
    }
  }

  for (const group of template?.optionGroups ?? []) {
    if (!group.choices?.length) problems.push(`${label}: group "${group.id}" has no choices`);
    const wanted = groupRole(group);
    for (const choice of group.choices ?? []) {
      const item = findMenuItem(menu, template.restaurant, choice.item);
      if (!item) {
        problems.push(`${label}: "${choice.item}" is not on the menu`);
      } else if (wanted && roleOf(item) !== wanted) {
        const actual = roleOf(item) ?? 'no recognized role';
        problems.push(`${label}: "${choice.item}" has ${actual}, but group "${group.id}" needs ${wanted}`);
      }
    }
  }

  return problems;
}

// Generate ONLY the valid configurations that fit the budget.
// Nothing is stored; this runs when recommendations are calculated.
// Branches that can no longer fit the budget are cut off early (budget pruning).
export function generateBundleConfigurations(template, menu, budget) {
  const groups = template.optionGroups ?? [];

  // Cheapest possible adjustment still to come, used to cut branches early.
  const cheapestAdjustment = groups.map((group) =>
    Math.min(...group.choices.map((c) => c.adjustment ?? 0))
  );
  const cheapestRulesTotal = (template.pricingRules ?? [])
    .filter((rule) => rule.adjustment < 0)
    .reduce((sum, rule) => sum + rule.adjustment, 0);

  const results = [];

  function pick(groupIndex, selection, priceSoFar) {
    if (groupIndex === groups.length) {
      const config = buildConfiguration(template, selection, menu);
      if (config && config.price <= budget) results.push(config);
      return;
    }

    const group = groups[groupIndex];
    const remainingBest = cheapestAdjustment.slice(groupIndex + 1).reduce((a, b) => a + b, 0);

    for (const choice of group.choices) {
      const priceWithChoice = priceSoFar + (choice.adjustment ?? 0);
      // Even with the cheapest choices from here on, is it over budget? Skip.
      if (priceWithChoice + remainingBest + cheapestRulesTotal > budget) continue;
      pick(groupIndex + 1, { ...selection, [group.id]: choice.item }, priceWithChoice);
    }
  }

  pick(0, {}, template.basePrice);
  return results;
}

// Compare one bundle configuration with the same food bought separately,
// and with composed meals (from value.js) at the same restaurant.
//
// - alaCartePrice: what the exact same items cost bought one by one (each counted once)
// - savings: alaCartePrice minus the bundle price (positive = the bundle is cheaper)
// - betterComposed: composed meals from the same restaurant that cost no more than the
//   bundle AND have at least as many calories and protein. If there are any, the bundle
//   is not the best deal.
export function compareWithComposed(config, composedMeals) {
  const alaCartePrice = config.items.reduce((sum, item) => sum + item.price, 0);

  const betterComposed = composedMeals.filter(
    (meal) =>
      meal.restaurant === config.restaurant &&
      meal.price <= config.price &&
      meal.calories >= (config.calories ?? 0) &&
      meal.protein >= (config.protein ?? 0) &&
      // not the very same food as the bundle
      !sameItems(meal.items, config.items)
  );

  return {
    alaCartePrice,
    savings: alaCartePrice - config.price,
    betterComposed,
    winner: betterComposed.length === 0 ? 'bundle' : 'composed',
  };
}

function sameItems(mealItems, configItems) {
  const a = mealItems.map((item) => item.name).sort();
  const b = configItems.map((item) => item.name).sort();
  return a.length === b.length && a.every((name, i) => name === b[i]);
}

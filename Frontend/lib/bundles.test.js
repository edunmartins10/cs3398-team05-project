// Run with: npm test   (or: node --test Frontend/lib/bundles.test.js)
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  bundlePrice,
  sumNutrition,
  buildConfiguration,
  generateBundleConfigurations,
  compareWithComposed,
} from './bundles.js';
import { createSampleMenu } from '../data/sampleMenu.js';
import { sampleBundles } from '../data/sampleBundles.js';

const menu = createSampleMenu();
const bigMacMeal = sampleBundles.find((b) => b.id === 'mcd-big-mac-meal');
const whataburgerMeal = sampleBundles.find((b) => b.id === 'whataburger-meal');

test('option selection: price is base plus the selected adjustments', () => {
  // 799 base + 0 (fries) + 0 (tea) = 799
  assert.equal(bundlePrice(bigMacMeal, { side: 'French Fries', drink: 'Sweet Tea' }), 799);
  // 799 - 50 (apple pie) + 60 (coffee) = 809
  assert.equal(
    bundlePrice(bigMacMeal, { side: 'Apple Pie', drink: 'McCafé Premium Roast Coffee' }),
    809
  );
});

test('option selection: an invalid choice throws', () => {
  assert.throws(() => bundlePrice(bigMacMeal, { side: 'Onion Rings', drink: 'Coca-Cola' }));
});

test('conditional pricing rule applies only to its exact pairing', () => {
  // fries + Coca-Cola matches the rule: 799 - 25 = 774
  assert.equal(bundlePrice(bigMacMeal, { side: 'French Fries', drink: 'Coca-Cola' }), 774);
  // fries + tea does not match
  assert.equal(bundlePrice(bigMacMeal, { side: 'French Fries', drink: 'Sweet Tea' }), 799);
});

test('nutrition adds fixed items and selected items', () => {
  const config = buildConfiguration(bigMacMeal, { side: 'French Fries', drink: 'Coca-Cola' }, menu);
  // Big Mac 590 + fries 320 + Coca-Cola 200
  assert.equal(config.calories, 1110);
  // 25 + 4 + 0
  assert.equal(config.protein, 29);
  assert.equal(config.items.length, 3);
});

test('nutrition is unknown (null) when an item is missing that value', () => {
  const totals = sumNutrition([{ calories: 100, protein: 5 }, { calories: 50, protein: 2 }]);
  assert.equal(totals.calories, 150);
  assert.equal(totals.carbs, null);
});

test('budget pruning keeps only configurations that fit', () => {
  const names = (budget) =>
    generateBundleConfigurations(bigMacMeal, menu, budget).map((c) => c.price).sort((a, b) => a - b);

  assert.equal(names(10000).length, 6); // every combination fits
  assert.deepEqual(names(780), [749, 749, 774]); // only three are $7.80 or less
  assert.deepEqual(names(700), []); // nothing fits
});

test('fixed items are always included', () => {
  const configs = generateBundleConfigurations(whataburgerMeal, menu, 10000);
  assert.ok(configs.length > 0);
  for (const config of configs) {
    assert.ok(config.items.some((item) => item.name === 'French Fries'));
  }
});

test('an item is never counted twice in one bundle', () => {
  const doubled = {
    ...whataburgerMeal,
    optionGroups: [
      { id: 'side', label: 'Choose 1 side', choices: [{ item: 'French Fries', adjustment: 0 }] },
    ],
  };
  // French Fries is already a fixed item, so choosing it again is rejected.
  assert.equal(buildConfiguration(doubled, { side: 'French Fries' }, menu), null);
  assert.deepEqual(generateBundleConfigurations(doubled, menu, 10000), []);
});

test('a choice that is not on the menu is skipped', () => {
  const missing = {
    ...bigMacMeal,
    optionGroups: [
      {
        id: 'drink',
        label: 'Choose 1 drink',
        choices: [
          { item: 'Coca-Cola', adjustment: 0 },
          { item: 'Not A Real Drink', adjustment: 0 },
        ],
      },
    ],
    pricingRules: [],
  };
  const configs = generateBundleConfigurations(missing, menu, 10000);
  assert.equal(configs.length, 1);
  assert.equal(configs[0].selection.drink, 'Coca-Cola');
});

test('comparison: savings against buying the same items separately', () => {
  const config = buildConfiguration(bigMacMeal, { side: 'French Fries', drink: 'Coca-Cola' }, menu);
  const result = compareWithComposed(config, []);
  // 599 + 329 + 189 = 1117 separately, bundle is 774
  assert.equal(result.alaCartePrice, 1117);
  assert.equal(result.savings, 343);
  assert.equal(result.winner, 'bundle');
});

test('comparison: a cheaper composed meal with at least as much food beats the bundle', () => {
  const config = buildConfiguration(bigMacMeal, { side: 'French Fries', drink: 'Coca-Cola' }, menu);
  const composed = [
    {
      restaurant: "McDonald's",
      price: 700,
      calories: 1200,
      protein: 30,
      items: [{ name: 'Quarter Pounder with Cheese' }, { name: 'Sweet Tea' }],
    },
  ];
  const result = compareWithComposed(config, composed);
  assert.equal(result.betterComposed.length, 1);
  assert.equal(result.winner, 'composed');
});

test('comparison: ignores other restaurants and the identical meal', () => {
  const config = buildConfiguration(bigMacMeal, { side: 'French Fries', drink: 'Coca-Cola' }, menu);
  const composed = [
    // another restaurant
    { restaurant: "Wendy's", price: 100, calories: 5000, protein: 100, items: [{ name: 'Chili' }] },
    // the exact same food as the bundle, so it isn't a different option
    {
      restaurant: "McDonald's",
      price: 700,
      calories: 1110,
      protein: 29,
      items: [{ name: 'Big Mac' }, { name: 'French Fries' }, { name: 'Coca-Cola' }],
    },
  ];
  assert.equal(compareWithComposed(config, composed).winner, 'bundle');
});

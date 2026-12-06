// Run with: npm test   (or: node --test Frontend/lib/roles.test.js)
import test from 'node:test';
import assert from 'node:assert/strict';

import { ROLES, normalizeRole, roleOf, hasRole, canBeEntree } from './roles.js';
import { buildConfiguration, generateBundleConfigurations, validateBundle } from './bundles.js';
import { parseMenu } from './value.js';
import { convertMeals, convertFrontendMeals } from './mealConverter.js';
import { createSampleMenu } from '../data/sampleMenu.js';
import { sampleBundles } from '../data/sampleBundles.js';

const menu = createSampleMenu();
const find = (restaurant, name) => menu.find((x) => x.restaurant === restaurant && x.name === name);
const bigMacMeal = sampleBundles.find((b) => b.id === 'mcd-big-mac-meal');

test('normalizeRole accepts the four roles and common spellings', () => {
  assert.deepEqual(ROLES, ['entree', 'side', 'drink', 'add-on']);
  assert.equal(normalizeRole('entree'), 'entree');
  assert.equal(normalizeRole('  Entrée '), 'entree');
  assert.equal(normalizeRole('Sides'), 'side');
  assert.equal(normalizeRole('Beverages'), 'drink');
  assert.equal(normalizeRole('Add-Ons'), 'add-on');
  assert.equal(normalizeRole('dessert'), 'add-on');
});

test('missing or unrecognized roles become null', () => {
  for (const value of [undefined, null, '', '   ', 'combo', 'starter', 42, {}]) {
    assert.equal(normalizeRole(value), null);
  }
  assert.equal(roleOf({ name: 'Mystery' }), null);
  assert.equal(roleOf({ name: 'Mystery', role: 'starter' }), null);
  assert.equal(roleOf(undefined), null);
});

test('an item with no usable role is never an entree', () => {
  assert.equal(canBeEntree({ role: 'entree' }), true);
  assert.equal(canBeEntree({ role: 'main' }), true);
  assert.equal(canBeEntree({}), false);
  assert.equal(canBeEntree({ role: 'starter' }), false);
  assert.equal(canBeEntree({ role: 'side' }), false);
  assert.equal(hasRole({}, 'entree'), false);
  assert.equal(hasRole({ role: 'drink' }, 'not-a-role'), false);
});

test('sample menu: every item has a valid role', () => {
  assert.equal(menu.length, 240);
  for (const item of menu) {
    assert.ok(ROLES.includes(item.role), `${item.restaurant} / ${item.name} has role ${item.role}`);
  }
});

test('sample menu: roles for known items, including a per-restaurant override', () => {
  assert.equal(find("McDonald's", 'Big Mac').role, 'entree');
  assert.equal(find("McDonald's", 'French Fries').role, 'side');
  assert.equal(find("McDonald's", 'Coca-Cola').role, 'drink');
  assert.equal(find('Wendy\'s', 'Chocolate Frosty').role, 'add-on');
  assert.equal(find('Chick-fil-A', 'Mac & Cheese').role, 'side');
  assert.equal(find('Panera Bread', 'Mac & Cheese').role, 'entree');
});

test('custom menu import: role is optional and an unknown one is ignored', () => {
  const [a, b, c] = parseMenu(
    'Chicken sandwich | 5.49 | 460 | 28\nSmall fries | 2.29 | 300 | 4 | side\nMystery plate | 7 | 500 | 20 | combo',
    'Campus Grill',
    1000
  );
  assert.equal(a.role, null);
  assert.equal(b.role, 'side');
  assert.equal(c.role, null);
  assert.throws(() => parseMenu('Name | 5 | 100 | 5 | side | extra', 'X', 0));
});

test('menu conversion carries the role and keeps unknowns as null', () => {
  const meals = convertFrontendMeals([
    { id: 1, name: 'Big Mac', restaurant: "McDonald's", price: 599, role: 'entree' },
    { id: 2, name: 'Mystery', restaurant: "McDonald's", price: 100 },
  ]);
  assert.equal(meals[0].role, 'entree');
  assert.equal(meals[1].role, null);

  const fromApi = convertMeals([
    {
      name: 'Diner',
      menu_items: [
        { id: 1, name: 'Burger', price: 5, category: 'Entrees' },
        { id: 2, name: 'Cola', price: 2, category: 'Beverages', role: 'drink' },
        { id: 3, name: 'Thing', price: 3, category: 'Specials' },
      ],
    },
  ]);
  assert.deepEqual(fromApi.map((m) => m.role), ['entree', 'drink', null]);
});

test('all sample bundles pass validation', () => {
  for (const bundle of sampleBundles) {
    assert.deepEqual(validateBundle(bundle, menu), []);
  }
});

test('bundle slot: an item with no role cannot fill an entree group', () => {
  const noRoleMenu = menu.map((x) => (x.name === 'Dave\'s Single' ? { ...x, role: null } : x));
  const wendys = sampleBundles.find((b) => b.id === 'wendys-baconator-combo');

  const names = generateBundleConfigurations(wendys, noRoleMenu, 10000).map((c) => c.selection.entree);
  assert.ok(names.includes('Baconator'));
  assert.ok(!names.includes("Dave's Single"));

  assert.ok(validateBundle(wendys, noRoleMenu).some((p) => p.includes("Dave's Single") && p.includes('no recognized role')));
});

test('bundle slot: an item with the wrong role is rejected', () => {
  const wrong = {
    ...bigMacMeal,
    optionGroups: [
      { id: 'side', label: 'Choose 1 side', choices: [{ item: 'French Fries', adjustment: 0 }] },
      { id: 'drink', label: 'Choose 1 drink', choices: [{ item: 'Apple Pie', adjustment: 0 }] },
    ],
    pricingRules: [],
  };
  assert.equal(buildConfiguration(wrong, { side: 'French Fries', drink: 'Apple Pie' }, menu), null);
  assert.deepEqual(generateBundleConfigurations(wrong, menu, 10000), []);
  assert.ok(validateBundle(wrong, menu).some((p) => p.includes('"Apple Pie" has side')));
});

test('bundle slot: a group can name its role, and a group with no role has no requirement', () => {
  const custom = {
    ...bigMacMeal,
    optionGroups: [
      { id: 'pick1', role: 'drink', label: 'Choose 1 drink', choices: [{ item: 'Coca-Cola', adjustment: 0 }] },
      { id: 'anything', label: 'Anything', choices: [{ item: 'Apple Pie', adjustment: 0 }] },
    ],
    pricingRules: [],
  };
  assert.equal(generateBundleConfigurations(custom, menu, 10000).length, 1);
  assert.deepEqual(validateBundle(custom, menu), []);

  const badRole = { ...custom, optionGroups: [{ ...custom.optionGroups[0], role: 'entree' }] };
  assert.deepEqual(generateBundleConfigurations(badRole, menu, 10000), []);
});

test('validateBundle reports problems instead of throwing', () => {
  const broken = {
    id: 'x',
    name: 'Broken Meal',
    basePrice: 9.99,
    fixed: ['Nope'],
    optionGroups: [{ id: 'side', choices: [] }],
  };
  const problems = validateBundle(broken, menu);
  assert.ok(problems.some((p) => p.includes('no restaurant')));
  assert.ok(problems.some((p) => p.includes('whole number of cents')));
  assert.ok(problems.some((p) => p.includes('"Nope" is not on the menu')));
  assert.ok(problems.some((p) => p.includes('no choices')));
});

test('restaurant-published nutrition replaces the sum for that nutrient only', () => {
  const published = { ...bigMacMeal, nutrition: { calories: 1000 } };
  const config = buildConfiguration(published, { side: 'French Fries', drink: 'Coca-Cola' }, menu);
  assert.equal(config.calories, 1000); // published, instead of 1110
  assert.equal(config.protein, 29); // not published, so still added up
});

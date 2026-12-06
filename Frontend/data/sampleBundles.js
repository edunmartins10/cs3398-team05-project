// Sample bundle templates for T0-96.
// Each bundle is stored once as a template (see Frontend/lib/bundles.js).
// Prices are in cents. Item names must match the names in sampleMenu.js.
//
// NOTE: these prices are DEMO values made up to show how bundles work.
// They are not real restaurant prices. Replace them when real data is available.

export const sampleBundles = [
  {
    id: 'mcd-big-mac-meal',
    restaurant: "McDonald's",
    name: 'Big Mac Meal',
    basePrice: 799,
    fixed: ['Big Mac'],
    optionGroups: [
      {
        id: 'side',
        label: 'Choose 1 side',
        choices: [
          { item: 'French Fries', adjustment: 0 },
          { item: 'Apple Pie', adjustment: -50 },
        ],
      },
      {
        id: 'drink',
        label: 'Choose 1 drink',
        choices: [
          { item: 'Coca-Cola', adjustment: 0 },
          { item: 'Sweet Tea', adjustment: 0 },
          { item: 'McCafé Premium Roast Coffee', adjustment: 60 },
        ],
      },
    ],
    // Not additive: this pairing gets an extra discount.
    pricingRules: [{ when: { side: 'French Fries', drink: 'Coca-Cola' }, adjustment: -25 }],
  },
  {
    id: 'wendys-baconator-combo',
    restaurant: "Wendy's",
    name: 'Baconator Combo',
    basePrice: 999,
    fixed: [],
    optionGroups: [
      {
        id: 'entree',
        label: 'Choose 1 entree',
        choices: [
          { item: 'Baconator', adjustment: 0 },
          { item: "Dave's Single", adjustment: -150 },
          { item: 'Spicy Chicken Sandwich', adjustment: -150 },
        ],
      },
      {
        id: 'side',
        label: 'Choose 1 side',
        choices: [
          { item: 'French Fries', adjustment: 0 },
          { item: 'Chili', adjustment: 0 },
        ],
      },
      {
        id: 'drink',
        label: 'Choose 1 drink',
        choices: [
          { item: 'Coca-Cola', adjustment: 0 },
          { item: 'Lemonade', adjustment: 0 },
        ],
      },
    ],
    pricingRules: [],
  },
  {
    id: 'whataburger-meal',
    restaurant: 'Whataburger',
    name: 'Whataburger Meal',
    basePrice: 899,
    fixed: ['French Fries'],
    optionGroups: [
      {
        id: 'entree',
        label: 'Choose 1 entree',
        choices: [
          { item: 'Whataburger', adjustment: 0 },
          { item: 'Whataburger Jr.', adjustment: -150 },
          { item: 'Spicy Chicken Sandwich', adjustment: 100 },
        ],
      },
      {
        id: 'drink',
        label: 'Choose 1 drink',
        choices: [
          { item: 'Dr Pepper', adjustment: 0 },
          { item: 'Sweet Tea', adjustment: 0 },
        ],
      },
    ],
    pricingRules: [],
  },
];

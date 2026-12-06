// Meal item roles (T0-96).
//
// Every menu item can say what part of a meal it is:
//   'entree'  the main dish
//   'side'    fries, soup, salad on the side, and so on
//   'drink'   anything you drink
//   'add-on'  extras such as sauces, desserts and shakes
//
// An item with no role, or a role we do not recognise, has NO role (null).
// An item with no role is never treated as an entree, so it cannot fill an
// "entree" slot in a bundle by accident.

export const ROLES = ['entree', 'side', 'drink', 'add-on'];

// Other spellings that restaurant data or an API might use, mapped to our four roles.
const ALIASES = {
  entree: 'entree',
  entrees: 'entree',
  entrée: 'entree',
  entrées: 'entree',
  main: 'entree',
  mains: 'entree',
  side: 'side',
  sides: 'side',
  drink: 'drink',
  drinks: 'drink',
  beverage: 'drink',
  beverages: 'drink',
  'add-on': 'add-on',
  'add-ons': 'add-on',
  addon: 'add-on',
  addons: 'add-on',
  'add on': 'add-on',
  extra: 'add-on',
  extras: 'add-on',
  dessert: 'add-on',
  desserts: 'add-on',
};

// Turn any value into one of ROLES, or null if it is missing or not recognised.
export function normalizeRole(value) {
  if (typeof value !== 'string') return null;
  return ALIASES[value.trim().toLowerCase()] ?? null;
}

// The recognised role of a menu item, or null.
export function roleOf(item) {
  return normalizeRole(item?.role);
}

// True only when the item has the given (recognised) role.
export function hasRole(item, role) {
  const wanted = normalizeRole(role);
  return wanted !== null && roleOf(item) === wanted;
}

// Items with a missing or unrecognised role cannot qualify as an entree.
export function canBeEntree(item) {
  return roleOf(item) === 'entree';
}

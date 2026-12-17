import {
    searchFoods,
    getFood,
    normalizeFood
} from './fatsecret.js';

import {fatsecretIds} from './fatsecretIds.js';


//////get restaurant data//////////////////
const RESTAURANT_API_URL =
    'https://userweb.cs.txstate.edu/~zld17/api.php';

export async function getRestaurants() {
    const response = await fetch(RESTAURANT_API_URL);

    if (!response.ok) {
        throw new Error(
            `Restaurant API failed: ${response.status}`
        );
    }

    const result = await response.json();

    if (!Array.isArray(result.data)) {
        throw new Error('Invalid restaurant data.');
    }

    return result.data;
}


/////////////////food matching function
function normalizeName(name) {
    return String(name ?? '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
}

export async function findMatchingFood(restaurant, itemName) {
    const data = await searchFoods(
        `${restaurant} ${itemName}`
    );

    const results = data.foods?.food ?? [];

    const foods = Array.isArray(results)
        ? results
        : [results];

    const matches = foods.filter(food =>
        food.food_type === 'Brand' &&
        normalizeName(food.brand_name) ===
            normalizeName(restaurant) &&
        normalizeName(food.food_name) ===
            normalizeName(itemName)
    );

    // Reject missing or ambiguous matches
    return matches.length === 1 ? matches[0] : null;
}



export async function combineMenuItem(restaurant, item) {
  const mapping = fatsecretIds[restaurant.name]?.[item.name];

if (!mapping) {
    console.warn(`No stored mapping: ${restaurant.name} - ${item.name}`);
    return null;
}

const { foodId, servingId } = mapping;

const data = await getFood(foodId);

let nutrition;

try {
    nutrition = normalizeFood(data, servingId);
} catch (error) {
    console.warn(`Invalid serving: ${item.name} - ${error.message}`);
    return null;
}

if (
    normalizeName(nutrition.restaurant) !== normalizeName(restaurant.name) ||
    normalizeName(nutrition.name) !== normalizeName(item.name)
) {
    console.warn(`Food identity mismatch: ${item.name}`);
    return null;
}

    // Verify the serving before combining the data
    const validCategories = [
    'Burgers',
    'Whoppers & Burgers',
    'Hamburgers'
    ];

  if (
    item.nutrition?.serving_size !== '1 sandwich' ||
    nutrition.servingSize !== '1 serving' ||
    !validCategories.includes(item.category)
    ) {
    console.warn(`Unverified serving: ${item.name}`);
    return null;
    }

    const price = Math.round(Number(item.price) * 100);

    if (
        !Number.isFinite(price) ||
        price <= 0 ||
        nutrition.calories == null ||
        nutrition.protein == null
    ) {
        return null;
    }

    return {
        id: `${restaurant.id}-${item.id}`,
        restaurant: restaurant.name,
        name: item.name,
        category: item.category,
        role: 'entree',
        price,

        calories: nutrition.calories,
        protein: nutrition.protein,
        carbs: nutrition.carbs,
        fat: nutrition.fat,
        fiber: nutrition.fiber,
        sodium: nutrition.sodium,
        sugar: nutrition.sugar,

        allergens: null,

        foodId: nutrition.foodId,
        servingId: nutrition.servingId,
        servingSize: nutrition.servingSize,

        source: 'fatsecret',
        priceSource: 'restaurant-api',
        sourceUrl: nutrition.sourceUrl
    };
}



export async function getRestaurantMenu(restaurantName, restaurantData = null) {
    const restaurants = restaurantData ?? await getRestaurants();

    const restaurant = restaurants.find(
        r => normalizeName(r.name) ===
             normalizeName(restaurantName)
    );

    if (!restaurant) {
        throw new Error(`Restaurant not found: ${restaurantName}`);
    }

    const menu = [];

    for (const item of restaurant.menu_items ?? []) {
        const result = await combineMenuItem(restaurant, item);

        if (result) {
    menu.push(result);
    console.log(`Matched: ${item.name}`);

    await new Promise(resolve => setTimeout(resolve, 500));
}
    }

    return menu;
}

async function loadAllMenus() {
    const supportedRestaurants = [
        "McDonald's",
        "Burger King",
        "Wendy's"
    ];

    const restaurants = await getRestaurants();
    const menu = [];

    for (const restaurant of supportedRestaurants) {
        const restaurantMenu = await getRestaurantMenu(
            restaurant,
            restaurants
        );

        menu.push(...restaurantMenu);
    }

    return menu;
}

let pendingMenuRequest = null;

export async function getAllMenus() {
    if (pendingMenuRequest) {
        console.log("Sharing existing menu request.");
        return pendingMenuRequest;
    }

    pendingMenuRequest = loadAllMenus().finally(() => {
        pendingMenuRequest = null;
    });

    return pendingMenuRequest;
}
const TOKEN_URL = 'https://oauth.fatsecret.com/connect/token';

let accessToken = null;
let tokenExpiresAt = 0;

export async function getAccessToken() {
    // Reuse the token if it has not expired
    if (accessToken && Date.now() < tokenExpiresAt) {
        return accessToken;
    }

    const clientId = process.env.FATSECRET_CLIENT_ID;
    const clientSecret = process.env.FATSECRET_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
        throw new Error('FatSecret credentials are missing.');
    }

    const credentials = Buffer.from(
        `${clientId}:${clientSecret}`
    ).toString('base64');

    const response = await fetch(TOKEN_URL, {
        method: 'POST',
        headers: {
            Authorization: `Basic ${credentials}`,
            'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: new URLSearchParams({
            grant_type: 'client_credentials',
            scope: 'basic'
        })
    });

    if (!response.ok) {
        throw new Error(
            `FatSecret authentication failed: ${response.status}`
        );
    }

    const data = await response.json();

    accessToken = data.access_token;

    // Refresh the token 60 seconds before expiration
    tokenExpiresAt =
        Date.now() + (Number(data.expires_in) - 60) * 1000;

    return accessToken;
}


///////test retreival////
const API_URL = 'https://platform.fatsecret.com/rest/server.api';

export async function searchFoods(query) {
    const token = await getAccessToken();

    const params = new URLSearchParams({
        method: 'foods.search',
        search_expression: query,
        format: 'json',
        max_results: '10'
    });

    const response = await fetch(`${API_URL}?${params}`, {
        method: 'GET',
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    if (!response.ok) {
        throw new Error(
            `FatSecret search failed: ${response.status}`
        );
    }

    const data = await response.json();

    if (data.error) {
        throw new Error(data.error.message);
    }

    return data;
}


export async function getFood(foodId) {
    const token = await getAccessToken();

    const params = new URLSearchParams({
        method: 'food.get',
        food_id: String(foodId),
        format: 'json'
    });

    const response = await fetch(`${API_URL}?${params}`, {
        method: 'GET',
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    if (!response.ok) {
        throw new Error(
            `FatSecret food request failed: ${response.status}`
        );
    }

    const data = await response.json();

    if (data.error) {
        throw new Error(data.error.message);
    }

    return data;
}



export function normalizeFood(data, servingId = null) {
    const food = data.food;

    if (!food || !food.servings?.serving) {
        throw new Error('Food or serving data is missing.');
    }

    const servings = Array.isArray(food.servings.serving)
        ? food.servings.serving
        : [food.servings.serving];

    const serving = servingId !== null
    ? servings.find(s => String(s.serving_id) === String(servingId))
    : servings.find(s => s.serving_description === '1 serving');

if (!serving) {
    throw new Error(
        `Matching serving not found for ${food.food_name}`
    );
}

    const toNumber = value =>
        value == null || value === '' || !Number.isFinite(Number(value))
            ? null
            : Number(value);

    return {
        foodId: food.food_id,
        servingId: serving.serving_id,
        name: food.food_name,
        restaurant: food.brand_name || null,
        servingSize: serving.serving_description,
        calories: toNumber(serving.calories),
        protein: toNumber(serving.protein),
        carbs: toNumber(serving.carbohydrate),
        fat: toNumber(serving.fat),
        fiber: toNumber(serving.fiber),
        sodium: toNumber(serving.sodium),
        sugar: toNumber(serving.sugar),
        source: 'fatsecret',
        sourceUrl: food.food_url
    };
}
// Which role each item in the sample menu plays (T0-96).
// Roles are 'entree', 'side', 'drink' or 'add-on' (see Frontend/lib/roles.js).
//
// The same item name has the same role at every restaurant, unless it is listed
// in OVERRIDES. An item that is not listed here has no role (null), so it can
// never fill an "entree" slot in a bundle.
//
// Judgment calls: desserts, shakes and sauces are 'add-on'. Soups and chips with
// dips are 'side'. Salads sold as a full meal are 'entree'; the side salad is a 'side'.

const NAMES = {
  entree: [
    '10 PC Crispy Chicken Nuggets', '10 Piece McNuggets', '3 Finger Combo', '8-count Chick-fil-A Nuggets',
    'Baconator', 'BBQ Chicken Plate', 'Bean & Cheese Burrito', 'Bean Burrito', 'Beef Kebab Pita', 'Big Mac',
    'Bobcat Bowl', 'Breakfast on a Bun', 'Brisket Plate', 'Brisket Sandwich', 'Buffalo Chicken Sandwich',
    'Caesar Salad', 'Cantina Chicken Crispy Taco', 'Cellar Carbonara', 'Cheese Pizza Slice', 'Cheeseburger',
    'Cheesy Gordita Crunch', 'Chick-fil-A Chicken Sandwich', 'Chicken & Waffles', 'Chicken Bacon Ranch Pizza',
    'Chicken Bites', 'Chicken Bowl', 'Chicken Bowl with Avocado Ranch', 'Chicken Burger', 'Chicken Burrito',
    'Chicken Burrito Bowl', 'Chicken Finger Plate', 'Chicken Finger Sandwich', 'Chicken Fingers', 'Chicken Pita',
    'Chicken Quesadilla', 'Chicken Sandwich', 'Chicken Shack', 'Chicken Tender Meal', 'Chicken Tikka Pita',
    'Chicken Wings', 'Chipotle Chicken Avocado Melt', 'Classic Burger', 'Club Sub', 'Crispy Chickpea Sandwich',
    'Crunchwrap Supreme', 'Crunchy Taco', "Dave's Single", 'Double Cheeseburger', 'Double Classic with Cheese',
    'Double Meat Whataburger', 'Double Protein Grain Bowl', 'Double-Double', 'Earth Burger', 'Earth Wings',
    'Eggs Benedict', 'Fajita Bowl', 'Falafel Pita', 'Filet-O-Fish', 'Fish & Chips', 'Fish Tacos',
    'Fried Chicken 2 Piece', 'Greek Salad', 'Grilled Chicken Salad', 'Grilled Chicken Sandwich', 'Gyro Pita',
    'Gyro Rice Bowl', 'Ham & Provolone Sub', 'Hamburger', 'Honolulu Chicken', 'House Salad', 'Huli Huli Chicken',
    'Industry Burger', 'Italian Sub', 'Katsu Chicken', 'Keto Bowl', "Kickin' Chicken Sandwich", 'Luau Pig',
    'McChicken', 'Mediterranean Veggie Sandwich', 'Nachos BellGrande', "Palmer's Burger", 'Pepperoni Pizza Slice',
    'Pepperoni Rolls', 'Pulled Pork Plate', 'Quarter Pounder with Cheese', 'Sausage Plate', 'ShackBurger',
    "Slim's Chicken Tender Meal", 'SmokeShack', 'Spicy Chicken Sandwich', 'Steak Bowl', 'Steak Burrito',
    'Stoner Pie', 'Teriyaki Chicken', 'Texans Melt', 'The Box Combo', 'The Caniac Combo', 'Traditional Wings',
    'Tuna Fish Sub', 'Turkey & Cheddar Sandwich', 'Turkey & Provolone Sub', 'Turkey Sandwich', 'Veggie Bowl',
    'Veggie Burrito Bowl', 'Veggie Sandwich', 'Veggie Shack', 'Veggie Sub', 'Whataburger', 'Whataburger Jr.',
    "Whatachick'n Bites",
  ],
  side: [
    'Animal Style Fries', 'Apple Pie', 'Broccoli Cheddar Soup', 'Cheese Fries', 'Chili', 'Chips',
    'Chips & Guacamole', 'Chips & Queso', 'Chips & Queso Blanco', 'Chips & Salsa', 'Coleslaw', 'Crinkle Fries',
    'Crinkle-Cut Fries', 'French Fries', 'Fried Chickpeas', 'Fried Okra', 'Fried Pickles', 'Fries',
    'Jalapeño Popper', 'Loaded Fries', 'Mac & Cheese', 'Mashed Potatoes', 'Potato Salad', 'Seasoned Fries',
    'Side of Rice', 'Side Salad', 'Spanakopita', 'Sweet Potato Fries', 'Texas Toast', 'Vegan Fries',
    'Waffle Potato Fries',
  ],
  drink: [
    'Baja Blast', 'Baja Blast Freeze', 'Bottled Water', 'Caffe Latte', 'Charged Lemonade', 'Chick-fil-A Lemonade',
    'Coca-Cola', 'Cold Brew', 'Cucumber Lemonade', 'Dr Pepper', 'Fifty/Fifty Lemonade Tea', 'Fountain Drink',
    'Fresh Lemonade', 'Hawaiian Sun', 'Horchata', 'Iced Coffee', 'Iced Tea', 'Jarritos Mandarin', 'Lemonade',
    'McCafé Premium Roast Coffee', 'Mexican Coca-Cola', 'Organic Lemonade', 'Pink Lemonade', 'Sweet Tea',
  ],
  'add-on': [
    'Baklava', 'Banana Pudding', "Cane's Sauce", 'Cheesecake', 'Chocolate Brownie', 'Chocolate Chipper Cookie',
    'Chocolate Chunk Cookie', 'Chocolate Frosty', 'Chocolate Shake', 'Cinnamon Sticks', 'Cinnamon Twists',
    'Dole Soft Serve', 'Hot Apple Pie', 'Icedream Cup', 'Pineapple Dole Whip', 'Strawberry Shake',
    'Vanilla Shake', 'Vegan Chocolate Shake',
  ],
};

// Same name, different role at one restaurant. Key is "Restaurant|Item name".
const OVERRIDES = {
  // At Panera, mac & cheese is a full meal. Everywhere else it is a side.
  'Panera Bread|Mac & Cheese': 'entree',
};

const ROLE_BY_NAME = new Map();
for (const [role, names] of Object.entries(NAMES)) {
  for (const name of names) ROLE_BY_NAME.set(name, role);
}

// The role of a sample menu item, or null when it is not listed.
export function sampleMenuRole(restaurant, name) {
  return OVERRIDES[`${restaurant}|${name}`] ?? ROLE_BY_NAME.get(name) ?? null;
}

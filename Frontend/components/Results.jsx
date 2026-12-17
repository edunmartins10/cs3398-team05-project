import {
  money,
  ratioLabel,
  winnerMetric,
} from "../lib/value.js";
import { findSavedOrder } from "../lib/savedOrders.js";
import FavoriteToggle from './FavoriteToggle.jsx';
import "./Results.css";

function sourceLabel(source) {
    if (source === "fatsecret") return "FatSecret nutrition";

    if (source === "sample" || source === "menu-research-demo") {
        return "Sample menu";
    }

    if (source === "custom") return "Your menu";

    return "Menu data";
}

function Winner({ order, goal, goalLabel, budgetCents, distance, onOrder, savedOrders, onToggleFavorite, onMap }) {

  const metric = winnerMetric(order, goal);
  const isFavorite = Boolean(findSavedOrder(savedOrders, order));

  return (
    <article className="winner">
      <span className="badge">✦ {goalLabel}</span>
      <div className="winner-top winner-top-centered">
        <div>
          <div className="restaurant">
            {order.restaurant} ·{" "}
            {sourceLabel(order.source)}
            {Number.isFinite(distance) && (
              <span className="distance-marker">
                ⌖ {distance.toFixed(1)} mi away
              </span>
            )}
          </div>
          <h3>{order.name}</h3>
        </div>
        <div className="price">
          {money(order.price)}
          <small>{money(budgetCents - order.price)} left over</small>
        </div>
      </div>

      <div className="metrics">
        <div className="metric">
          <strong>{order.calories}</strong>
          <span>total calories</span>
        </div>
        <div className="metric">
          <strong>{order.protein}g</strong>
          <span>total protein</span>
        </div>
        <div className="metric">
          <strong>{metric.value}</strong>
          <span>{metric.label}</span>
        </div>
      </div>

      <p className="winner-note">
        {Math.round(order.cpd)} calories and {order.ppd.toFixed(1)}g protein for
        every dollar.{" "}
        {order.source === "fatsecret"
          ? "Nutrition provided by FatSecret. Prices are from our restaurant database and may vary by location."
          : order.source === "custom"
          ? "Based on the prices and nutrition you entered."
           : "check local menu prices before ordering."}
      </p>

      <div className="winner-actions">
        <button type="button" className="order-button" onClick={() => onOrder(order)}>
          Add to Order
        </button>
        <FavoriteToggle isFavorite={isFavorite} onToggle={() => onToggleFavorite(order)} />
      </div>
      <button
        type="button"
        className="mt-4 rounded-md border hover:bg-[#13543c] transition duration-300 px-4 py-2"
        onClick={() => onOrder(order)}
      >
        Add to Order
      </button>
      <button type="button" className="map-button" onClick={() => onMap(order.restaurant)}>
        View map
      </button>
    </article>
  );
}

export default function Results({
  list,
  menuLoading = false,
  menuError = ' ',
  goal,
  goalLabel,
  budgetDollars,
  distances = {},
  profile,
  onOrder,
  savedOrders = [],
  onToggleFavorite,

  onMap,

  allergenRestrictionsActive,
}) {
  const raw = Number(budgetDollars);
  const budgetCents = Number.isFinite(raw)
    ? Math.max(0, Math.round(raw * 100))
    : 0;
  const rest = list.slice(1, 7);

  return (
    <section className="results">
      <div className="results-head">
        <div>
          <div className="section-number">02 / THE SHORTLIST</div>
          <h2>Your money’s worth</h2>
        </div>
        <span>
          {list.length} matching orders
          {profile?.limitRecommendations
            ? ` · within ${profile.radiusMiles === "infinity" ? "any distance" : `${profile.radiusMiles} mi`}`
            : ""}
        </span>
      </div>

      <div aria-live="polite">
        {menuLoading ? (
          <div className="empty">
            <h3>Loading restaurant menus...</h3>
            <p>retrieving nutrition data from FatSecret</p>
          </div>
        ) : menuError ? (
          <div className="empty">
            <h3>Unable to load restaurant menus.</h3>
            <p>{menuError}</p>
            <p>Please refresh the page to try again.</p>
          </div>
        ) : !list.length ? (
          <div className="empty">
            <h3>No orders fit just yet.</h3>
            <p>
              {allergenRestrictionsActive
                ? "No meals meet your current filters and allergen restrictions. Meals with missing allergen information are excluded for safety. Try adjusting your filters or reviewing your allergen settings."
                : profile?.limitRecommendations
                  ? "Try a wider recommendation distance, or turn off distance limits in Account settings."
                  : "Try a higher budget, a lower calorie minimum, or select another restaurant."}
            </p>
          </div>
        ) : (
          <Winner
            order={list[0]}
            goal={goal}
            goalLabel={goalLabel}
            budgetCents={budgetCents}
            distance={distances[list[0].restaurant]}
            onOrder={onOrder}
            savedOrders={savedOrders}
            onToggleFavorite={onToggleFavorite}
            onMap={onMap}
          />
        )}
      </div>

      {list.length > 0 && (
        <>
          <div className="list-head">
            <h3>Compare your options</h3>
            <span>Ranked for your priorities</span>
          </div>

          <div>
            {rest.map((x, i) => {
              const isFavorite = Boolean(findSavedOrder(savedOrders, x));
              return (
              <article
                className="card"
                key={`${x.restaurant}-${x.name}-${x.price}-${i}`}
              >
                <span className="rank">{String(i + 2).padStart(2, "0")}</span>
                <div>
                  <div className="restaurant">
                    {x.restaurant} ·{" "}
                    {sourceLabel(x.source)}
                    {Number.isFinite(distances[x.restaurant]) && (
                      <span className="distance-marker">
                        ⌖ {distances[x.restaurant].toFixed(1)} mi away
                      </span>
                    )}
                  </div>
                  <h3>{x.name}</h3>
                  <div className="stats">
                    <span>{x.calories} cal</span>
                    <span>{x.protein}g protein</span>
                    <span className="ratio">{ratioLabel(x, goal)}</span>
                  </div>
                  <button type="button" className="order-button" onClick={() => onOrder(x)}>
                    Add to Order
                  </button>
                  <button type="button" className="map-button" onClick={() => onMap(x.restaurant)}>
                    View map
                  </button>
                </div>
                <div className="card-price-actions">
                  <div className="price">{money(x.price)}</div>
                  <FavoriteToggle isFavorite={isFavorite} onToggle={() => onToggleFavorite(x)} />
                </div>
              </article>
              );
            })}

            {list.length > 7 && (
              <p className="fine">
                Showing the top 7 of {list.length} matching orders. Adjust your
                filters to explore more.
              </p>
            )}
          </div>

          {profile?.limitRecommendations && (
            <p className="fine distance-footnote">
              Distance markers are approximate straight-line estimates from the
              center of your ZIP code. Sample restaurant locations are
              illustrative.
            </p>
          )}
        </>
      )}

      <details className="method">
        <summary>How do we measure “value”?</summary>
        <p>
          Balanced value gives equal weight to calories per dollar and protein
          per dollar, normalized against the best eligible order in each
          category. Protein and calorie modes rank their respective
          protien-per-dollar and calorie-per-dollar ratio.
          Combinations contain at most two
          menu items from one restaurant, with repeats allowed.
        </p>
        <p>
          Calories are an energy measure, not a measure of portion size, taste,
          or health. Scores compare only the menu items in this tool.
          Nutrition for API menu item is provided by FatSecret.
          Nutritional values and restaurant prices may vary.
        </p>
        <p>
          <a href="https://platform.fatsecret.com">Powered by fatsecret Platform API</a>
        </p>

        <p>
         <a href="https://platform.fatsecret.com/terms">
            FatSecret API Terms of Use
          </a>
        </p>

        <p>
        Nutritional information is for informational purposes only
        and is not a substitute for professional medical advice.
      </p>
      </details>
    </section>
  );
}

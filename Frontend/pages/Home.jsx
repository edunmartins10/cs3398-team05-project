import { useEffect, useMemo, useState } from 'react';
import Header from '../components/Header.jsx';
import Intro from '../components/Intro.jsx';
import Filters from '../components/Filters.jsx';
import Results from '../components/Results.jsx';
import ImportDialog from '../components/ImportDialog.jsx';
import OrderDialog from '../components/OrderDialog.jsx';
import RecWidget from '../components/RecWidget.jsx';

import { parseMenu, rankedOrders, restaurantNames } from '../lib/value.js';
import { api, AUTH_CHANGED_EVENT, postJson, putJson } from '../lib/api.js';
import { distanceMiles, radiusLimit, restaurantLocations, validLocation } from '../lib/location.js';
import { toggleSavedOrder } from '../lib/savedOrders.js';
import Footer from '../components/Footer.jsx';
import RestaurantMap from '../components/RestaurantMap.jsx';
const DEFAULTS = { budget: '10', minimum: '400', combos: true };

export default function HomePage() {
  const [menu, setMenu] = useState([]);
  const [selected, setSelected] = useState(() => new Set());
  const [menuLoading, setMenuLoading] = useState(true);
  const [menuError, setMenuError] = useState('');
  const [budget, setBudget] = useState(DEFAULTS.budget);
  const [goal, setGoal] = useState('');
  const [minimum, setMinimum] = useState(DEFAULTS.minimum);
  const [combos, setCombos] = useState(DEFAULTS.combos);
  const [selectedAllergens, setSelectedAllergens] = useState([]);
  const [importOpen, setImportOpen] = useState(false);
  const [importError, setImportError] = useState('');
  const [profile, setProfile] = useState(null);
  const [savedOrders, setSavedOrders] = useState([]);
  const [savedOrdersError, setSavedOrdersError] = useState('');
  const [recommendationGoals, setRecommendationGoals] = useState([]);
  const [dietaryRestrictions, setDietaryRestrictions] = useState([]);
  const [preferenceOptionsError, setPreferenceOptionsError] = useState('');
  const [notice, setNotice] = useState('');
  const [noticeError, setNoticeError] = useState(false);
  const [onOrder, setOnOrder] = useState(false);
  const [orderItem, setOrderItem] = useState(null);
  const names = useMemo(() => restaurantNames(menu), [menu]);
  const goalLabel = recommendationGoals.find((option) => option.goal_key === goal)?.winner_label || '';
  //
  const [deviceLocation, setDeviceLocation] = useState(null);
  const [radiusOverride, setRadiusOverride] = useState(null);
  const [gpsStatus, setGpsStatus] = useState('');
  const [locating, setLocating] = useState(false);
  const [mapName, setMapName] = useState(null);
  const origin = deviceLocation || (validLocation(profile) ? profile : null);
  const radius = radiusOverride ?? radiusLimit(profile);
  const locations = useMemo(() => Object.fromEntries(names.map((name) => [
    name, menu.find((item) => item.restaurant === name && validLocation(item)) || restaurantLocations[name],
  ])), [names, menu]);
  const itemCounts = useMemo(() => {
    const counts = {};
    for (const item of menu) counts[item.restaurant] = (counts[item.restaurant] || 0) + 1;
    return counts;
  }, [menu]);
  const distanceByRestaurant = useMemo(() => Object.fromEntries(names.map((name) => {
    const itemLocation = menu.find((item) => item.restaurant === name && Number.isFinite(item.latitude) && Number.isFinite(item.longitude));
    const location = itemLocation || restaurantLocations[name];
    const distance = profile && location ? distanceMiles({ latitude: profile.latitude, longitude: profile.longitude }, location) : null;
    return [name, distance];
  })), [names, menu, profile]);
  const visibleMenu = useMemo(() => {
    const limit = radiusLimit(profile);
    if (!profile || !profile.limitRecommendations || !profile.latitude || !profile.longitude) return menu;
    return menu.filter((item) => {
      const distance = distanceByRestaurant[item.restaurant];
      return distance !== null && distance <= limit;
    });
  }, [menu, profile, distanceByRestaurant]);
  const list = useMemo(
    () => rankedOrders(visibleMenu, selected, budget, minimum, combos, goal, selectedAllergens),
    [visibleMenu, selected, budget, minimum, combos, goal, selectedAllergens],
  );

  useEffect(() => {
    let active = true;

    async function loadMenu() {
        try {
            const data = await api('/api/nutrition/menu');

            if (!Array.isArray(data.menu)) {
                throw new Error('Invalid menu data.');
            }

            if (!active) return;

            setMenu(data.menu);

            setSelected(
                new Set(data.menu.map(item => item.restaurant))
            );

            setMenuError('');
        } catch (error) {
            if (active) {
                setMenuError(error.message);
            }
        } finally {
            if (active) {
                setMenuLoading(false);
            }
        }
    }

    loadMenu();

    return () => {
        active = false;
    };
}, []);

  useEffect(() => {
    api('/api/auth/preferences/options')
      .then(({ recommendationGoals: goals, dietaryRestrictions: restrictions }) => {
        if (!goals.length || !restrictions.length) {
          throw new Error('Supabase has no enabled recommendation goals or dietary restrictions.');
        }
        setRecommendationGoals(goals);
        setDietaryRestrictions(restrictions);
        setGoal((current) => goals.some((option) => option.goal_key === current) ? current : goals[0].goal_key);
        setPreferenceOptionsError('');
      })
      .catch((error) => {
        setPreferenceOptionsError(error.message);
      });

    async function loadProfile() {
      try {
        const data = await api('/api/auth/me');
        const nextProfile = data.profile || null;
        setProfile(nextProfile);
        setSelectedAllergens(nextProfile?.allergens ?? []);

        // Apply the saved budget and goal (T0-84)
        const saved = nextProfile?.recommendationPreferences;
        if (saved?.budget != null) setBudget(String(saved.budget));
        if (saved?.goal) setGoal(saved.goal);

        if (!nextProfile) {
          setSavedOrders([]);
          setSavedOrdersError('');
          return;
        }
        try {
          const result = await api('/api/auth/saved-orders');
          setSavedOrders(result.savedOrders || []);
          setSavedOrdersError('');
        } catch (error) {
          setSavedOrdersError(error.message);
        }
      } catch {
        setProfile(null);
        setSavedOrders([]);
        setSelectedAllergens([]);
      }
    }
    loadProfile();
    window.addEventListener(AUTH_CHANGED_EVENT, loadProfile);
    const params = new URLSearchParams(window.location.search);
    const donation = params.get('donation');
    if (donation === 'success') { setNotice('Thanks for supporting Bitewise!'); setNoticeError(false); }
    if (donation === 'cancelled') { setNotice('Your donation was cancelled. No payment was made.'); setNoticeError(false); }
    if (donation) {
      params.delete('donation');
      const query = params.toString();
      window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
    }
    return () => window.removeEventListener(AUTH_CHANGED_EVENT, loadProfile);
  }, []);

  function toggleRestaurant(name, checked) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(name);
      else next.delete(name);
      return next;
    });
  }

  function resetFilters() {
    setBudget(DEFAULTS.budget);
    setGoal(recommendationGoals[0]?.goal_key || '');
    setMinimum(DEFAULTS.minimum);
    setCombos(DEFAULTS.combos);
    setSelectedAllergens([]);
    setSelected(new Set(menu.map((x) => x.restaurant)));
  }

  async function importMenu(restaurantName, menuText, restaurantZip) {
    try {
      const name = restaurantName.trim();
      if (!name) throw Error('Enter a restaurant name.');
      let location = {};
      if (restaurantZip.trim()) {
        const geo = await api(`/api/geo/${encodeURIComponent(restaurantZip.trim())}`);
        location = { latitude: geo.latitude, longitude: geo.longitude, locationLabel: geo.label };
      }
      const start = menu.length ? Math.max(...menu.map((x) => x.id)) + 1 : 0;
      const custom = parseMenu(menuText, name, start).map((item) => ({ ...item, ...location }));
      const nextMenu = menu.filter((x) => x.restaurant !== name).concat(custom);
      setMenu(nextMenu);
      setSelected(new Set([name]));
      setMinimum('0');
      setImportError('');
      setImportOpen(false);
    } catch (err) {
      setImportError(err.message);
    }
  }

  async function confirmOrder(item) {
    if (!profile) {
      setOrderItem(null);
      setNotice('Log in to save orders to your order history.');
      setNoticeError(false);
      return;
    }

    await postJson('/api/auth/orders', {
      restaurant: item.restaurant,
      items: item.items,
    });
    setOrderItem(null);
    setNotice(`Added "${item.name}" to your order history.`);
    setNoticeError(false);
  }

  async function toggleFavoriteOrder(item) {
    if (!profile) {
      setNotice('Log in using the account menu to save favorite orders.');
      setNoticeError(false);
      return;
    }

    try {
      const result = await toggleSavedOrder({
        name: item.name,
        restaurant: item.restaurant,
        items: item.items,
      });
      setSavedOrders(result.savedOrders);
      setNotice(result.isSaved
        ? `Saved "${item.name}" to your favorite orders.`
        : `Removed "${item.name}" from your favorite orders.`);
      setNoticeError(false);
    } catch (error) {
      setNotice(error.message || 'The favorite order could not be updated. Please try again.');
      setNoticeError(true);
    }
  }

    return (
    <>
      <Header />

      <main>
        <Intro />

        {!profile && 
          <div className="account-prompt">
            <strong>Make Bitewise yours.</strong>
            <span>Create an account to save your ZIP code, manage travel distance, and opt in to text updates.</span>
            <button type="button" onClick={() => { window.location.assign('/account'); }}>
              Create account
            </button>
          </div>
        }

        {savedOrdersError && profile && (
          <p className="mb-4 rounded-lg border border-[#e7c9c4] bg-[#fff4f1] p-3 text-sm text-[#8a2f23]" role="alert">
            Could not load your saved orders: {savedOrdersError}
          </p>
        )}

        {notice && 
          <div className={`notice ${noticeError ? 'notice-error' : ''}`} role="status">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice('')} aria-label="Dismiss">×</button>
          </div>
        }
        
        <div className="workspace">
          {preferenceOptionsError ? (
            <p className="rounded-lg border border-[#e7c9c4] bg-[#fff4f1] p-3 text-sm text-[#8a2f23]" role="alert">
              Could not load recommendation settings: {preferenceOptionsError}
            </p>
          ) : recommendationGoals.length > 0 && dietaryRestrictions.length > 0 ? <Filters
            budget={budget}
            onBudgetChange={setBudget}
            goal={goal}
            recommendationGoals={recommendationGoals}
            onGoalChange={setGoal}
            minimum={minimum}
            onMinimumChange={setMinimum}
            restaurants={names}
            itemCounts={itemCounts}
            selected={selected}
            onToggleRestaurant={toggleRestaurant}
            combos={combos}
            onCombosChange={setCombos}
            onReset={resetFilters}
            allergens={dietaryRestrictions}
            selectedAllergens={selectedAllergens}
            onAllergenChange={(allergens) => {
              setSelectedAllergens(allergens);
              if (profile) {
                setProfile((prev) => ({ ...(prev ?? {}), allergens }));
              }
            }}
          /> : <p className="py-4 text-[#63726c]" role="status">Loading recommendation settings…</p>}
          <Results
            list={list}
            menuLoading={menuLoading}
            menuError={menuError}
            allergenRestrictionsActive={selectedAllergens.length > 0}
            goal={goal}
            goalLabel={goalLabel}
            budgetDollars={budget}
            distances={distanceByRestaurant}
            profile={profile}
	    onMap={setMapName}
            onOrder={setOrderItem}
            savedOrders={savedOrders}
            onToggleFavorite={toggleFavoriteOrder}
          />
        </div>

        <Footer />
      </main>

      {mapName && <RestaurantMap name={mapName} location={locations[mapName]} distance={distanceByRestaurant[mapName]} onClose={() => setMapName(null)} />}
      <ImportDialog 
        open={importOpen} 
        onClose={() => setImportOpen(false)} 
        onSubmit={importMenu} 
        error={importError} 
      />
      <OrderDialog 
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
        item={orderItem} 
        onConfirm={confirmOrder} 
        onClose={() => setOrderItem(null)} 
      />
      
      <RecWidget order={list[0]} goal={goal} goalLabel={goalLabel} />
    </>
    )
}

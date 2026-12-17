# Server

The contents of this directory include our backend logic (such as database, services, persistence, middleware, route handlers, etc.)

## Backend/config/

## Backend/db/

## Backend/middleware/

## Backend/services/

## Backend/routes/

### Backend/routes/account/
Order history is handled by `orders.js` at `/api/auth/orders`.
Saved orders are handled by `saved-orders.js` at `/api/auth/saved-orders`. Apply
`supabase/migrations/20261117180000_create_saved_orders.sql` and then
`supabase/migrations/20261117190000_make_saved_orders_unique.sql` to create the
separate per-user table, its row-level security policies, and its per-user
favorite uniqueness constraint. The UI refreshes saved orders and uses POST to
add or DELETE to remove a favorite. POST is idempotent for a matching order.
Saved-order records store an item snapshot and do not reference or modify
completed order-history records.

## Supabase signup profile policy

Most Supabase setup is managed outside this repository. The account preference
schema, option catalogs, and seed values must be configured in the Supabase
project before using the preference editor. The running backend also expects:

- A `public.signup_policy` row defining the username and ZIP rules. The current
  rules are usernames of 3–24 letters, numbers, periods, underscores, or
  hyphens; usernames are unique regardless of capitalization; ZIP codes
  contain five digits. `GET /api/auth/signup-policy` reads this policy for the
  live username/ZIP checklist in `Frontend/components/AuthDialog.jsx`.
- A `public.profiles` table with `id`, `username`, `home_zip`, `phone_number`,
  and `created_at` columns. An `auth.users` trigger validates Bitewise signup
  metadata and creates profile rows.
- The `get_signup_policy` RPC used by the signup form and
  `check_signup_username_available` RPC used for its debounced username check.
- Row-level security that lets authenticated users read only their own profile.
- An authenticated `UPDATE` column grant for `username`, `home_zip`, and
  `phone_number`, plus an enabled `validate_profile_fields` trigger that checks
  usernames and ZIP codes against `signup_policy` on profile insert and update.
  The case-insensitive unique index remains the final username uniqueness
  check. Account updates are made with the signed-in customer's access token
  and restricted by the profile update policy.

For account edits, the backend checks that only supported fields and JSON
strings are submitted; Supabase enforces username and ZIP formats. On a
database rejection, the backend maps the error to the relevant field for user
feedback. Phone values currently receive no format validation beyond being a
string, so add any required phone-number rule to the Supabase profile trigger
or a database constraint.

The signup-policy table is the source of truth for username and ZIP validation.
Update its row in Supabase to change those rules. The form reads the rules when
the signup flow opens. Signup is submitted to Supabase Auth first. If Auth or
the database trigger rejects signup, the backend rechecks username and ZIP
against the Supabase policy and returns field-specific profile errors alongside
any explicit Auth error. The form displays these errors; the database trigger
remains the final enforcement layer.

The availability check is only a preview: the database trigger and
case-insensitive unique index enforce uniqueness at account creation.
`check_signup_username_available` is callable without authentication and can
reveal whether a username is registered, so consider rate-limiting this
endpoint before public launch.

Password requirements are different: `PASSWORD_MIN_LENGTH` in
`Frontend/components/AuthDialog.jsx` controls only the red/green display
guidance. Supabase Auth enforces the actual password policy during signup.
Keep the guidance synchronized manually if the Supabase Auth policy changes;
there is no Management API token or live password-policy query in the app.

Email and password authentication remain handled by Supabase Auth. Email
confirmation behavior is configured in Supabase; when signup returns no
session, the UI gives neutral guidance to check for a confirmation email or
log in if the address already has an account. This avoids claiming an account
was created when Supabase intentionally returns a non-error response for an
already-registered email. Profile reads use the caller's Supabase access token
and are restricted by the `profiles_select_own` row-level security policy.
Order-history routes also require a valid Supabase session.

Recommendation preferences are stored in the signed-in user's
`public.profiles` row in `recommendation_budget`, `recommendation_goal`, and
`excluded_allergens`. The options shown in the homepage and account editor are
read from `public.recommendation_goal_options` and
`public.dietary_restriction_options`; the profile trigger validates writes
against those same tables. Configure the required tables, profile columns,
access policies, and validation trigger in the Supabase project. Update option
labels, sort order, or enabled status in those tables; adding or disabling
options then flows through to both interfaces. Saved preferences do not
currently change recommendations. Profile preference writes use the customer's
access token and own-row RLS policy. This setup does not migrate or modify
existing customer data. The API checks the request shape and JSON value types;
the database trigger and constraints enforce budget and radius limits, valid
catalog choices.

### Keeping dietary restrictions in sync

`public.dietary_restriction_options` is the source of truth for which
restrictions customers can select, but its rows do not define filtering
behavior. Each `restriction_key` must also be supported by the active
homepage filter in `Frontend/lib/value.js` (`itemMatchesRestrictions`):

- `lactose` is a special case that excludes the `dairy` tag.
- `vegetarian` excludes `red-meat`, `fish`, and `shellfish` tags.
- `vegan` excludes `dairy`, `egg`, `red-meat`, `fish`, and `shellfish` tags.
- Other keys are compared directly with menu allergen tags. Use the exact same
  tag key (for example, `red-meat`) in Supabase; the customer-facing
  label can be more readable (for example, “No red meat”).

Before adding or renaming an option, update the Supabase option row and, when
needed, the filter mapping together. Verify the key against tags from both the
sample menu and live menu data, and test that selecting it excludes matching
items. A key can pass Supabase's profile validation and appear in the UI while
having no filtering effect if the code does not recognize it. Keep the
database change and corresponding filter behavior in the same reviewed
release.

After the account-preferences setup, add the customer's distance-limit toggle
and radius fields to `public.profiles` in Supabase. A null radius represents
“Any distance”; otherwise the database accepts integer miles from 1 to 100.
These settings are saved even when the distance-limit toggle is off. New
profiles default to distance limiting off and a 10-mile radius.

### Adding a recommendation goal

The Supabase goal-options table controls which goals appear in the homepage and
account editor; it does not implement ranking behavior. Goal algorithms are
implemented in `Frontend/lib/value.js` in the `rank` function, using the
`goal` key as the selector. To add a working goal:

1. Implement its ranking behavior in `rank` and update related display logic
   such as `ratioLabel` and `winnerMetric` as appropriate.
2. Add the matching `goal_key`, customer-facing `label`, and winner label to
   `public.recommendation_goal_options` in Supabase.
3. Keep the goal key identical in code and Supabase, then test ranking and
   display behavior.

Adding a row in Supabase alone only makes the option selectable; without
matching ranking code, the current ranking logic may use its default behavior.
Likewise, code alone will not make the goal selectable unless it is enabled in
Supabase. Include the option-table change in the same reviewed change as the
algorithm where possible, so deploying it does not require an undocumented
manual dashboard update.

## server.js



## FatSecret Nutrition API Integration

The Bitewise recommendation system retrieves nutritional information from the FatSecret Platform API instead of using sample menu data.

### Configuration

1. Create a FatSecret Platform developer account.
2. Obtain a client ID and client secret.
3. Configure the authorized IP address in the FatSecret developer dashboard.
4. Create a `.env` file in the project root containing:

```env
FATSECRET_CLIENT_ID=your_client_id
FATSECRET_CLIENT_SECRET=your_client_secret
```

Never commit API credentials to the repository.

### API Endpoint

`GET /api/nutrition/menu`

Returns restaurant menu items with pricing from the existing restaurant database and nutritional information from FatSecret.

### Implementation

- `Backend/services/fatsecret.js` — OAuth authentication, food searches, food retrieval, and nutrition normalization.
- `Backend/services/fatsecretIds.js` — Stored food and serving ID mappings.
- `Backend/services/menu.js` — Restaurant data retrieval, nutrition integration, validation, and request coordination.
- `Backend/routes/nutrition.js` — Nutrition API endpoint.
- `Frontend/pages/Home.jsx` — Retrieves menu data from the backend.
- `Frontend/components/Results.jsx` — Displays recommendations, nutrition attribution, loading states, and errors.

### Supported Restaurants

| Restaurant | Matched items | Database items |
|---|---:|---:|
| McDonald's | 7 | 10 |
| Burger King | 15 | 20 |
| Wendy's | 14 | 14 |
| Total | 36 | 44 |

### Current Limitations

- Unmapped items and unverified serving sizes are excluded.
- Cedar & Stone Kitchen and Sunrise Junction Cafe are not currently supported.
- Restaurant prices are supplied by the existing restaurant database and may vary by location.
- FatSecret allergen information is currently unavailable through this integration. Items with unknown allergens are excluded when dietary restrictions are active.
- Repeated page visits can trigger additional API requests.
- API access depends on valid credentials, authorized IP addresses, and FatSecret rate limits.

### Performance

Stored food and serving IDs reduce the estimated number of FatSecret requests per complete menu retrieval from 82 to 36, excluding authentication.

Concurrent menu requests share an existing retrieval operation.

### Testing

- Successfully retrieved nutrition for 36 menu items.
- Verified restaurant filtering, budget filtering, recommendation goals, loading states, and page navigation.
- All 25 existing automated tests passed.
- Production build completed successfully.

### Future Improvements

- Expand restaurant and menu item coverage.
- Improve serving-size verification.
- Add verified allergen information.
- Implement permitted caching and improved rate-limit handling.
- Add automated tests specifically for the nutrition API.
- Review FatSecret licensing, nutrition data retention, dietary recommendation features, user terms, and attribution across all screens before public deployment.

### References

- [FatSecret Platform API](https://platform.fatsecret.com/)
- [API Documentation](https://platform.fatsecret.com/docs)
- [Terms of Use](https://platform.fatsecret.com/terms)
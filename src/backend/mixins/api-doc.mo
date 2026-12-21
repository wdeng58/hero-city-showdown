mixin () {
  public query func getApiDoc() : async Text {
    "# Modern City Companion Guide — Backend API\n\n" #
    "## Purpose\n\n" #
    "This canister is the backend for an open-access, no-sign-in companion guide to a modern-city superhero game. " #
    "All guide content — the modern-city district overview, the hero guide (Speedster, Tank, Blaster, Tech Hero), " #
    "the side-quest tracker with power-ups, and the final-boss guide for Dr. Dread — is static content rendered by the " #
    "frontend. The canister stores no product data: there are no heroes, quests, districts, or boss records on chain, " #
    "and no product domain methods. The only public surface is the authorization mixin's role methods, the OQL " #
    "`schema()` / `execute()` endpoints (registered with an empty entity list), and this documentation method.\n\n" #
    "## Authentication\n\n" #
    "No sign-in is required to read the guide. The guide content is static frontend data and is available to anyone, " #
    "including anonymous visitors. The canister exposes no method that requires a signed caller to read guide content.\n\n" #
    "The app's frontend pins an Internet Identity derivation origin, published at `/.well-known/ii-derivation-origin` " #
    "when available. An agent already holding the user's Internet Identity authorization derives the correct per-app " #
    "principal against that origin (for example `icp identity link web <name> --app <host>`). Such a delegation acts " #
    "with the user's full authority in this app until it expires.\n\n" #
    "## Authorization\n\n" #
    "The backend includes the standard authorization mixin. Roles are `#admin`, `#user`, and `#guest`.\n\n" #
    "- `getCallerUserRole() : async UserRole` (query) — returns the caller's role. An anonymous caller receives `#guest`. " #
    "A signed-in caller that has never registered traps with `User is not registered`.\n" #
    "- `isCallerAdmin() : async Bool` (query) — returns `true` only when the caller's role is `#admin`. An anonymous " #
    "caller returns `false`; an unregistered signed-in caller traps with `User is not registered`.\n" #
    "- `assignCallerUserRole(user : Principal, role : UserRole) : async ()` (update) — assigns a role to `user`. Only an " #
    "admin may call it; any other caller traps with `Unauthorized: Only admins can assign user roles`.\n" #
    "- `_initialize_access_control() : async ()` (update) — registers the caller. The first signed-in caller to call it " #
    "becomes `#admin`; subsequent callers become `#user`. Anonymous callers are ignored (no role is assigned).\n" #
    "- `_internet_identity_sign_in_start()` / `_internet_identity_sign_in_finish()` — Internet Identity sign-in helpers " #
    "used by the frontend; they also register the caller on successful sign-in.\n\n" #
    "Registration happens only when a caller signs in through the app's own frontend (or calls " #
    "`_initialize_access_control`). A principal that never did so is unregistered even when it belongs to the app's " #
    "owner, and a signed-in caller derived against a different origin is a different principal than the one the " #
    "frontend registered. A direct API caller that needs a role must first call `_initialize_access_control` once as a " #
    "signed-in caller.\n\n" #
    "## Data and units\n\n" #
    "No product data is stored on the canister. The OQL `schema()` and `execute()` endpoints are present (required by " #
    "the platform) but expose an empty entity list, so queries return no tables. There are no timestamps, identifiers, " #
    "or encoded values in the public product API.\n\n" #
    "## Lifecycle and polling\n\n" #
    "There is no asynchronous or long-running work. Every method completes within a single call; no polling is needed. " #
    "Guide content is static and does not change at runtime.\n\n" #
    "## Mutation retry safety\n\n" #
    "The only mutating methods are the authorization role methods. `_initialize_access_control` is idempotent for an " #
    "already-registered caller (it leaves the existing role unchanged). `assignCallerUserRole` is idempotent for the " #
    "same `(user, role)` pair. Retrying either call is safe.\n\n" #
    "## Errors and gotchas\n\n" #
    "- `getCallerUserRole` and `isCallerAdmin` trap with `User is not registered` for a signed-in caller that has not " #
    "registered; anonymous callers do not trap (`#guest` / `false`).\n" #
    "- `assignCallerUserRole` traps with `Unauthorized: Only admins can assign user roles` for non-admin callers.\n" #
    "- Guide content (districts, heroes, quests, boss phases) is static frontend data, not served by the canister.\n" #
    "- Quest progress is tracked locally in the browser and is not persisted on chain; clearing browser storage " #
    "resets it.\n";
  };
};

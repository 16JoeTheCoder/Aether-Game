# Squad Screen & Lobby Networking Protocol (Stage 2)

This note documents the host-authoritative Squad lobby flow built on top of `NetManager` (`aether/scripts/net/net_manager.gd`, ENet + `SceneMultiplayer`).

## 1. Roles & Peer-1 Rule
- **Solo (offline):** `OfflineMultiplayerPeer`, local peer id `1`, `_captain = 1`, 1 occupied slot in `get_squad_slots()`.
- **Listen-server host (`host_game`):** peer `1` is both host authority and a real player with a hero; occupies slot 0; `_captain = 1`.
- **Dedicated server (`--server` / `is_dedicated()`):** peer `1` has **no hero, no camera, no HUD, and never occupies a squad slot**. `_captain` is promoted to the first authenticated player peer (and re-elected on disconnect).

## 2. Authentication & Password
- `SceneMultiplayer.peer_authenticating` sends a `claim` dictionary over `send_auth(1, var_to_bytes(claim))`:
  - `version: int` (`NET_VERSION = 1`)
  - `password: String` (SHA-256 hex digest; empty string hash when room has no password)
  - `token: String` (persistent per-PC rejoin token, 4–80 chars)
  - `hero: int` (preferred hero index `0..5`)
  - `cosmetic: int` (active cosmetic preset)
  - `name: String` *(optional, Grit Pass Stage 2)* — sanitized player callsign (<= 20 chars)
  - `squad_proto: int` *(optional, Grit Pass Stage 2)* — `1`
- Host validates in `judge_claim()`: rejects on version mismatch, wrong password, invalid token, duplicate token, full room (`>= 5`), or fallen village for non-returning players, sending `{"refused": reason}` before disconnecting.

## 3. Squad Roster, Picks & Ready Sync
- Host maintains authoritative `_claims`, `_hero_picks`, `_player_names`, `_ready_peers`, `_mutators`, and `_captain`.
- Client requests:
  - Hero switch: `choose_hero(index)` → `_ask_hero.rpc_id(1, index)` (host enforces `LOBBY_DANGER_ROOM` and unique hero availability via `pick_available_hero`).
  - Ready toggle: `set_squad_ready(ready)` → `_ask_squad_ready.rpc_id(1, ready)`.
  - Callsign update: `set_player_name(name)` → `_ask_squad_name.rpc_id(1, name)`.
  - Contracts / Deploy: `order("contracts", mutators)` / `deploy_squad()` → `_ask_order.rpc_id(1, ...)` (host enforces `sender == _captain`).
- Host broadcasts `_rpc_squad_state.rpc(slots, mutators)` (ordered 5-element array; occupied slots carry `peer_id`, `name`, `hero`, `hero_name`, `color_idx`, `is_host`, `ready`; empty slots carry `occupied: false`, `slot_index`).
- Host emits `NetManager.squad_state_changed(slots)` on every peer after applying `_rpc_squad_state`.

## 4. Late Join & Mid-Run Catch-Up
- In `_rpc_ready()`, after authenticating, the host sends `_rpc_catch_up` (aether, companion tier, quick_test, `_launched_seed`, mutators, `IslandPlan`), existing heroes via `_rpc_enter`, the new peer's hero via `_enter(peer_id)`, and `_rpc_squad_state` to all peers.
- If a run is already active (`_launched_seed != 0`), `_rpc_catch_up` triggers `_rpc_world` → `GameEvents.world_seed_ready` (dismissing any open Home/Squad UI automatically and showing `LoadingScreen` while generating the synced island) followed by `_director().sync_peer(peer_id)`.

## 5. Old-Server-Build Compatibility
- `NET_VERSION` stays `1`; `name` and `squad_proto` in the auth claim are optional and safely ignored by older builds.
- If a client has not received `_rpc_squad_state` (offline solo or older host build), `NetManager.get_squad_slots()` synthesizes the 5-slot array directly from `_heroes`, `_hero_picks`, and `_captain` with `ready = true` and hero display names.
- All host-authoritative gameplay RPCs (`_rpc_world`, `_rpc_enter`, `PhysicsImpactBus`, `RunDirector`) remain unchanged.

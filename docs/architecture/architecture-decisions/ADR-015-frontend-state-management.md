# ADR-015: Frontend State Management Strategy

- **ADR Identifier**: ADR-015
- **Title**: Separate Server State (TanStack Query) from Client/Auth State (Zustand + Context)
- **Status**: Accepted
- **Date**: 2026-12-16

## Context
The React SPA manages both asynchronous server data (marketplace search, nurse profiles, bookings, notifications, audit tables) and synchronous client UI/session state (in-memory access token, active modal/filter state, theme/sidebar).

## Decision
Strictly separate state by ownership:
- **Server State**: Managed by **TanStack Query** (`@tanstack/react-query`) with centralized query keys, automatic caching/refetching, optimistic updates where safe, and unified error/loading states.
- **Client & Ephemeral Auth State**: Managed by **Zustand** (lightweight store) for in-memory access token, current user summary, and global UI state (notifications drawer, active filters), paired with **React Hook Form + Zod** for form state.

## Alternatives Considered
1. **Redux Toolkit (Global Store for Everything)**: Boilerplate-heavy for server-cache invalidation compared to TanStack Query.
2. **React Context Only**: Causes unnecessary re-renders for frequently updated client state and lacks built-in server cache deduplication.

## Advantages
- Eliminates manual `useEffect` fetching boilerplate and stale-cache bugs.
- Keeps the JWT access token strictly in memory (Zustand store, never persisted to `localStorage`).

## Disadvantages
- Developers must maintain discipline not to duplicate TanStack Query server data into Zustand stores.

## Security Implications
- Storing access tokens in memory-only Zustand state prevents XSS `localStorage` token theft; logout clears both TanStack Query cache (`queryClient.clear()`) and Zustand auth state.

## Operational Implications
- React Query Devtools can be enabled in `compose.dev.yaml` for debugging cache keys and network states.

## Consequences
All API reads/mutations must go through typed TanStack Query hooks wrapping the centralized Axios/OpenAPI client; `localStorage` must never store access or refresh tokens.

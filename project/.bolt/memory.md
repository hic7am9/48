# Project memory

## Product intent & audience

- App: apartment management (bookings, calendar, reports, cleaning team, alerts, WhatsApp integration).
- Imported from GitHub repo `hic7am9/46`; owner works in Arabic.

## Brand personality & voice

- Arabic-first communication with the user; assistant replies in Arabic per user's usage.

## Visual design & UX direction

- Avatars: circular personal profile photos for all members, shown across messaging surfaces (messages page, floating chat widget, conversation view, contact lists, conversation header). Camera icon on own avatar opens file picker.
- Work-schedule bottom bar: messages tab shows icon + unread badge only, no text label (label deliberately removed per user request).
- Group settings: gear button beside group name (for group creators/owners), opening a modal for rename (with save) and member add/remove.
- Voice call UX: full-screen call overlay with states (ringing / incoming / ongoing) and buttons: accept, decline, end, mute; green call button beside each private conversation and each contact in the private-chat contact list.

## Decisions, constraints & rationale

- Stack: React frontend + Supabase (database, auth, edge functions, cloud subscription).
- Three Supabase edge functions deployed and active: external calendar sync (Airbnb/Booking.com), calendar export link, team invite emails.
- Feature: personal profile photos for all subscribers/members via dedicated Supabase storage bucket; own-profile-only update policy. Profile state lives in AuthContext; `useChat` exposes `convAvatar` — reuse rather than duplicating avatar logic.
- Group management: group creators can rename groups and add/remove members (hosts and cleaning staff).
- Voice calls: audio-only, individual (1:1) chats, implemented as a global call context + overlay wired in `App.tsx`; browser-based (WebRTC-style, no separate backend); requires microphone permission on first call and stable internet on both ends.
- New migrations added for chat/group/call support; build verified clean after these changes.

## Open questions & assumptions

- Assumed repo contents are the single source of truth for features; no product spec beyond observed functionality.
- Unknown: hosting/deployment preferences, i18n scope of the UI (likely Arabic), full roles/permissions model beyond host/cleaning-staff hints.
- Unverified in production: voice-call reliability across NAT/networks (browser-to-browser only); group-permission edge cases (non-creator admins).
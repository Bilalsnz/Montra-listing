# Montra Listings

An independent community-built explorer concept for assets being brought to Elysium through the Montra Listings model.

## Current status

This is an early frontend prototype. The listings shown are **illustrative sample data**, not confirmed live listings. No Montra internal systems, bridge partner, market-maker service, or live market API is connected.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Roadmap

- [x] Listings explorer UI and lifecycle states
- [x] Responsive landing page
- [ ] Connect verified listing status source
- [ ] Add official project application workflow when available
- [ ] Add read-only Elysium contract and market verification
- [ ] Add bridge and liquidity status from trusted sources
- [ ] Deploy to Vercel

## Data integrity

Never present sample entries, estimated liquidity, bridge progress, or market-maker activity as live facts. Every production data point must include a source and last-updated timestamp. This project is independent and is not an official Montra product.

## Stack

Next.js, React, TypeScript, custom CSS.
# TYCN Landing (Next.js)

## Local development

1. Install deps at repo root:

```bash
npm install
```

2. Run the landing app:

```bash
npm run landing:dev
```

The landing app runs on `http://localhost:3001` by default.

## App routing (Start / Log in)

The landing CTAs point to the main app routes:

- Start → `/perps`
- Log in → `/auth`

Set the app origin with one config point:

```bash
NEXT_PUBLIC_LANDING_APP_URL=http://localhost:3000
```

If unset, the landing defaults to `http://localhost:3000` in development and
`https://app.tycn.io` in production.

## Production build

```bash
npm run landing:build
npm run landing:preview
```

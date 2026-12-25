# Contract tracker

An internal web app for keeping track of signed contracts: status, expiry or renewal date, notice deadline,
exclusivity, the countries you may sell in, and payment terms. It also keeps each partner's project authorization and
exclusivity letters.

## Try it on a computer

Needs [Node.js](https://nodejs.org) 22 or newer.

```
npm install
npm run dev:demo
```

This opens a preview with made-up contracts. It needs no database and has no real login. To start it from your own
companies instead, list them one per line in `companies.local.txt`. That file is never committed.

## Putting it online

The database part has been tested against Supabase's login and data services running locally, not yet on a hosted project.

1. In a new Supabase project, open **SQL Editor**, paste all of `supabase/schema.sql` and run it once.
2. In the Supabase login (Auth) settings, turn off public sign-ups. Set the site URL to the app's web address.
3. Create a login for each teammate under **Authentication > Users**.
4. Add each of them to the `team_members` table. A login that is not in this table sees no contracts.
5. Give the hosting service two build settings, `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` (the publishable key,
   never the secret one). The build command is `npm run build` and the folder to publish is `dist`.
6. Paste the company names under **Partners > Add companies** once the app is running.

Everyone on the team list can add, change and delete every contract, project and file.

Uploads go to a private storage area made by `supabase/schema.sql`, which refuses files over 10 MB. Storage has not been
tested against the real Supabase service yet. The free plan holds 1 GB, about 100 files at the full 10 MB.

## How dates work

- A contract is active through its last day.
- An automatic renewal rolls forward from the original end date, so the app always shows the term running now.
- "Give notice by" is the end of the term minus the notice period. It is a calculation from what was typed in, so check
  the contract's own wording before relying on it.

## For developers

- `src/lib` holds the date and contract rules, `src/views` the screens, `src/data` the Supabase and demo connections.
- `npm test` checks the rules, `npm run build` type-checks and builds.

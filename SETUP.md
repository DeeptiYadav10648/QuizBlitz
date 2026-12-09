# Run QuizBlitz

Install Node.js 22.12 or later. From the repository root, install the locked dependencies.

```sh
npm ci
npm run setup
```

Copy `server/.env.example` to `server/.env`. Set `MONGO_URI` to a local or Atlas MongoDB connection string, set `MONGO_DB`, and generate a signing secret for `JWT_SECRET`.

```sh
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
npm run dev
```

Open [QuizBlitz](http://localhost:5173/) and check [database readiness](http://localhost:5000/api/v1/health/ready). The development client defaults to the backend on port 5000. Set `CLIENT_URL` to the exact frontend origin if you open it using another hostname.

For the seeded demo, run `npm run build` followed by `npm run demo`. Open the URL printed in the terminal and use the generated host credentials. The demo uses a temporary MongoDB database.

To serve the built client with the API, set `CLIENT_URL` to the origin served by the backend, run `npm run build`, then run `npm start`. See the [evaluation runbook](docs/evaluation.md) for the end-to-end checks.

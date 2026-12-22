# SimLife Backend

API for a life-simulation game where AI characters navigate career, finance, health, and relationships. Players create Sims from a plain-English backstory, submit life events, and watch AI resolve their consequences against the characters' profiles.

## Stack

- **Node.js** + **Express** — REST API
- **MongoDB** + **Mongoose** — persistence
- **Groq API** — LLM story generation (default model `llama-3.3-70b-versatile`)
- **JWT** — auth (`jsonwebtoken`)
- **bcrypt** — password hashing

## Project structure

```
backend/
├── server.js              # App entry, middleware wiring, error handler
├── config/db.js           # Mongoose connection
├── models/
│   ├── User.js            # User account (username, email, passwordHash)
│   ├── Sim.js             # Character profile, meters, relationships, traits
│   ├── EventLog.js        # Submitted events and their resolved reactions
│   └── domain.js          # Life domains + their meter fields + trait names
├── controllers/           # Route handlers (auth, sim, event)
├── routes/                # Express routes
├── middleware/
│   ├── auth.js            # JWT bearer auth guard
│   └── helpers.js         # fail/clean/id/wrap utils
├── services/
│   ├── gameEngine.js      # Profile normalization, candidate selection, reaction logic
│   ├── characterProfile.js# Character extraction from backstory
│   └── groqService.js     # Groq LLM client with JSON response
└── tests/                 # node:test integration tests
```

## Getting started

```bash
npm install
cp .env.example .env   # then fill in values
npm run dev            # nodemon, or `npm start` for plain node
```

## Environment variables

All values required unless noted. Copy `.env.example` to `.env`.

| Variable | Description | Required |
|----------|-------------|----------|
| `MONGO_URI` | MongoDB connection string (alias: `MONGODB_URI`) | yes |
| `JWT_SECRET` | Secret for signing auth tokens | yes |
| `GROQ_API_KEY` | Groq API key (needed for event resolution) | yes |
| `PORT` | Listen port (default `5000`) | no |
| `CLIENT_ORIGIN` | Comma-separated allowed CORS origins (default `http://localhost:5173`) | no |
| `JWT_EXPIRES_IN` | Token lifetime (default `7d`) | no |
| `GROQ_MODEL` | Groq model name (default `llama-3.3-70b-versatile`) | no |

The server exits with a message if `JWT_SECRET` and `MONGO_URI` are missing.

## API

All routes except auth and health require a JWT:
`Authorization: Bearer <token>`

### Health
- `GET /api/health` — liveness check

### Auth
- `POST /api/auth/register` — `{username, email, password}` → `{token, user}`
- `POST /api/auth/login` — `{email, password}` → `{token, user}`
  - `password` must be 8–72 bytes

### Sims
- `GET /api/sims` — list own Sims
- `POST /api/sims` — create Sim from a `backstory` (LLM infers name, age, domains, traits, baseline meters). Optional overrides: `name`, `age`, and domain/profile fields.
- `GET /api/sims/:id` — single Sim with relationships populated
- `PATCH /api/sims/:id` — update profile fields
- `DELETE /api/sims/:id` — delete Sim, also removes it from other Sims' relationships
- `POST /api/sims/:id/relationships` — `{simId, type, closeness}` (type in `coworker/manager/report/rival/spouse/parent/sibling/friend`)

### Events
- `POST /api/events` — submit a life event `{eventText}`; AI resolves reactions against each affected Sim. Optional `isRandomEvent`.
- `GET /api/events` — paginated history (`page`, `limit`, default 20/page, max 50)
- `POST /api/events/random` — ask AI for a plausible event for one of your Sims (optionally `{simId}` to target a specific one)
- `POST /api/events/:id/intervene` — choose one `interventionChoices` option from a reaction (`{simId, chosenOption}`)
- `PATCH /api/events/:id` — edit event text
- `DELETE /api/events/:id` — soft-delete an event from history

## How a Sim works

Each Sim has life **domains** (`career`, `finance`, `health`, `family`, `relationships`, `society`, `faith`, `growth`), each containing 0–100 **meters** (e.g. `jobSecurity`, `financialSecurity`, `mentalHealth`). The AI profile inference sets a `baseline`, and event reactions shift `meters` toward that baseline over time. Emotional reactions (burnout, quitting, layoffs, family conflict) trigger automatically from meter thresholds. Traits (1–10) and relationships persist on the Sim.

## Testing

```bash
npm test   # runs node --test against tests/
```

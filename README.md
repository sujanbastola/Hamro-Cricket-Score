# Cricket Scoring Web App

This scaffold gives you the foundation for a full-stack cricket scoring app using Next.js, Tailwind CSS, Prisma, Node.js API routes, and SQLite.

## Project Folder Structure

```text
.
|-- package.json
|-- next.config.js
|-- postcss.config.js
|-- tailwind.config.js
|-- prisma/
|   `-- schema.prisma
`-- src/
    |-- components/
    |   |-- Layout.js
    |   `-- LiveScorerDashboard.js
    |-- lib/
    |   |-- matchState.js
    |   `-- prisma.js
    |-- pages/
    |   |-- api/
    |   |   |-- balls/
    |   |   |   `-- index.js
    |   |   |-- matches/
    |   |   |   `-- index.js
    |   |   |-- players/
    |   |   |   `-- index.js
    |   |   `-- teams/
    |   |       `-- index.js
    |   |-- matches/
    |   |   |-- [matchId]/
    |   |   |   `-- live.js
    |   |   `-- new.js
    |   |-- teams/
    |   |   `-- index.js
    |   |-- _app.js
    |   `-- index.js
    `-- styles/
        `-- globals.css
```

## Schema Notes

- `Team` stores the name, optional logo URL, and creation date.
- `Player` belongs to a team and stores a cricket role.
- `Match` stores the two teams, over limit, and current status.
- `BallByBall` captures innings, over, ball, batting, bowling, runs, extras, and wicket details.

## Run Locally

```bash
npm install
copy .env.example .env
npx prisma generate
npx prisma migrate dev --name init
npm run dev
```

# Cats Webapp

A simple local web app about cats with a tiny TypeScript Express backend and a styled frontend.

## Run

```bash
npm init -y
npm install express
npm install -D typescript ts-node @types/node @types/express
npx ts-node cats-webapp/server.ts
```

Open:

```text
http://127.0.0.1:3100
```

Optional env var:

- `CAT_APP_PORT` (default `3100`)

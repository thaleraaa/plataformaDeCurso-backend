# Plataforma de Curso — Backend

API para gerenciamento de usuários e aulas, feita com Node.js, Express, Prisma e PostgreSQL.

## Pré-requisitos

- Node.js e npm
- Docker com Docker Compose

## Como executar

Na raiz do projeto:

```bash
npm install
cp .env.example .env
docker compose up -d
npx prisma migrate dev
npx prisma generate
npm run dev
```

A API ficará disponível em `http://localhost:3333`. A documentação dos endpoints está em `http://localhost:3333/api-docs`.

## Seed opcional

Para criar o professor padrão:

```bash
npx prisma db seed
```

Por padrão, o acesso é `professor@exemplo.com` com senha `professor123`. Configure `SEED_PROFESSOR_EMAIL`, `SEED_PROFESSOR_NAME` e `SEED_PROFESSOR_PASSWORD` no `.env` para alterar esses dados.

Para parar o banco:

```bash
docker compose down
```

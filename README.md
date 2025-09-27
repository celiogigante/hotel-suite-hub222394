# Welcome to your Lovable project

## Project info

**URL**: https://lovable.dev/projects/3e289307-c12a-4588-a3e7-8d48e7cb3ed3

---

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/3e289307-c12a-4588-a3e7-8d48e7cb3ed3) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS
- Supabase (database + auth + edge functions)
- ImageKit (image hosting)

---

# Project Status & System Overview

Última atualização: 2025-09-27

Principais mudanças feitas recentemente

- [x] RoomsSection convertido para CARROSSEL (Embla) na Home
- [x] Editor Admin para "Nossos Quartos" criado em `/admin/quartos` (CRUD completo)
- [x] Integração de imagem reutiliza o mesmo fluxo da Galeria/Hero (ImageKit): list/auth/delete edge functions
- [x] Upload integrado ao ImageKit dentro do editor; permite escolher imagens existentes na Galeria
- [x] Supabase: tabela `public.home_room_cards` criada; RLS aplicada; registros de mock inseridos
- [x] Seed script adicionado: `scripts/seed-rooms.mjs` (usa SUPABASE_SERVICE_ROLE)
- [x] SUPABASE_SERVICE_ROLE variável de ambiente configurada no ambiente dev (dev server)
- [x] AdminRoute/ProtectedRoute integradas ao painel

Recursos implementados (detalhes)

- Home
  - HeroSection: banner e CTAs
  - RoomsSection: agora um carrossel responsivo que consome `home_room_cards` publicados do Supabase;
    quando não há registros, usa fallback estático.
  - GallerySection: continua consumindo ImageKit / Supabase storage com fallback.

- Admin
  - /admin/quartos: criar, editar, excluir, publicar/rascunho, ordenar cards;
  - Editor permite inserir URL de imagem manualmente, escolher da Galeria ImageKit ou enviar novos arquivos para ImageKit (usa `/imagekit-auth` e upload para ImageKit);
  - Editor salva `amenities` e `features` como arrays, além de `price`, `size`, `guests`, `sort_order`.

- Supabase Edge Functions (existentes)
  - `/imagekit-auth` - gera assinatura para upload ImageKit
  - `/imagekit-list` - lista arquivos em /gallery no ImageKit
  - `/imagekit-delete` - deleta arquivo no ImageKit

- Banco de dados
  - Tabela: `public.home_room_cards` com campos: id, created_at, updated_at, name, price, image_url, description, size, guests, amenities (text[]), features (text[]), published, sort_order
  - RLS: leitura pública, escrita limitada a tokens de role=admin (service_role ou JWT com role admin)

---

## Commands & Scripts

- Dev server
  - npm run dev
- Build
  - npm run build
- Seed (local) — exige SUPABASE_SERVICE_ROLE em ambiente local (NUNCA compartilhe a chave em público):

```sh
# Unix / macOS
SUPABASE_SERVICE_ROLE="<YOUR_SERVICE_ROLE>" node scripts/seed-rooms.mjs

# Windows (PowerShell)
$env:SUPABASE_SERVICE_ROLE='<YOUR_SERVICE_ROLE>'; node scripts/seed-rooms.mjs
```

- SQL (execute na SQL Editor se preferir):

```sql
-- cria tabela (se ainda não existir)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.home_room_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  name text NOT NULL,
  price numeric(10,2) NOT NULL DEFAULT 0,
  image_url text NOT NULL,
  description text DEFAULT '',
  size text,
  guests int,
  amenities text[] DEFAULT '{}',
  features text[] DEFAULT '{}',
  published boolean NOT NULL DEFAULT true,
  sort_order int
);

-- trigger updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS trg_home_room_cards_updated_at ON public.home_room_cards;
CREATE TRIGGER trg_home_room_cards_updated_at
BEFORE UPDATE ON public.home_room_cards
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.home_room_cards ENABLE ROW LEVEL SECURITY;

CREATE POLICY home_room_cards_select_public ON public.home_room_cards FOR SELECT USING (true);

CREATE POLICY home_room_cards_write_admin ON public.home_room_cards FOR ALL
USING ((auth.jwt()->>'role') = 'admin')
WITH CHECK ((auth.jwt()->>'role') = 'admin');
```

---

## How to use the Editor (quick)

1. Login as admin (use an account flagged as admin). If you need admin access, ask the project owner to add your user in Supabase with role 'admin' or provide the service_role for dev tasks.
2. Go to /admin/quartos
3. Click "Novo Card" or "Editar" on an existing card.
4. Use "Escolher da Galeria" to pick an existing ImageKit image or use the Upload control to send new images to ImageKit.
5. Fill fields (Nome, Preço, URL da Imagem, Descrição, Amenities/Features separated by vírgula), marque Publicado e Salvar.

---

## Notes & Next Steps

- Uploads currently go to ImageKit (configured at `src/config/integrations.ts`) via the Supabase Edge Functions in `supabase/functions/`.
- We can add optional sync to Supabase Storage (if you prefer storing/cropping images there) and automatic thumbnail generation.
- Next priority tasks:
  1. CRUD de types/stock/pricing rules no Admin
  2. Fluxo de confirmação/cancelamento de reservas e notificações (Resend)
  3. Pagamentos Mercado Pago: integração e conciliador
  4. Observability (Sentry) e produção hardening

---

If you want, I can now update this document with screenshots or a step-by-step admin guide (with images). Tell me what additional details you'd like to include.

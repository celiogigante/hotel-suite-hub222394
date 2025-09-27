# Welcome to your Lovable project

## Project info

**URL**: https://lovable.dev/projects/3e289307-c12a-4588-a3e7-8d48e7cb3ed3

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

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/3e289307-c12a-4588-a3e7-8d48e7cb3ed3) and click on Share -> Publish.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/features/custom-domain#custom-domain)

---

# Plano de Ação do Projeto — Hotel com Reservas e Admin

Status 27/09/2025

- [x] Base do app (Vite/React/Tailwind/shadcn)
- [x] Auth Supabase (login/registro/conta) + rotas protegidas
- [x] Edge Functions Supabase (imagekit-auth, imagekit-delete, imagekit-list público) com IMAGEKIT_PRIVATE_KEY
- [x] Galeria: seção na Home abaixo de Reservas consumindo apenas ImageKit via /imagekit-list; página /galeria mantém fallback até migrarmos
- [x] Esquema Supabase completo (multi-hotel, RLS, integrações, pagamentos modelados)
- [x] Painel Admin: Hotel (dados básicos e branding via hotel_settings), Integrações (integration_settings com enable/config/secret_ref), Galeria
- [x] Reservas persistentes (form + gravação + itens) e cálculo de preço (base + regras sazonais)
- [ ] Fluxo de confirmação/cancelamento (admin/cliente) e notificações Resend
- [ ] Pagamentos Mercado Pago: checkout + webhooks + reconciliação
- [ ] Painel do cliente (minhas reservas, pagamentos, cancelamento)
- [ ] Administração de tipos de quarto/estoque/preço e sazonalidade (CRUD no Admin)
- [ ] Branding dinâmico (Navbar/Favicon/cores aplicadas no site)
- [ ] Observabilidade (Sentry), políticas adicionais, envs seguros e deploy

## Como funciona o sistema de reservas

- Formulário em Home (ReservationForm) carrega dinamicamente os tipos de quarto publicados/ativos do hotel atual.
- O hotel atual é detectado automaticamente (primeiro hotel ativo) via hook src/hooks/useHotel.ts e cache local.
- Ao enviar:
  - Valida datas e campos.
  - Calcula preço: pega base_price do room_type e aplica pricing_rules ativas que coincidam com o período e dia da semana (regras específicas do tipo têm precedência). Gera reservation_items por noite com nightly_rate.
  - Cria/recupera customer por hotel_id + email.
  - Insere reservations (status pending, currency BRL, total_amount) e reservation_items.
- Erros são exibidos via toast; rollback simples evita reservas órfãs se falhar a inserção dos itens.

## Pré-requisitos e notas de segurança

- Para ambiente de produção, use chaves e segredos somente no backend. No Admin > Configurações (dev), existem campos para testes locais.
- Políticas RLS devem permitir criar reservas/itens para usuários públicos (ou autenticados), vinculando por hotel_id. Ajuste no Supabase se necessário.

## Próximos passos

1) Painel Admin: CRUD de room_types/rooms/pricing_rules, confirmação/cancelamento de reservas.
2) E-mails (Resend) no criar/confirmar/cancelar.
3) Mercado Pago: checkout e webhooks (Edge/Netlify) e conciliação em payments.
4) Observabilidade (Sentry) e deploy/hosts (Netlify/Vercel).

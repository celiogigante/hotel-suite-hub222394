# Documentação Completa do Sistema - Gestão Hoteleira

## 📋 Visão Geral

Sistema profissional de gestão hoteleira desenvolvido em React + TypeScript com Supabase como backend. O sistema permite administração completa de múltiplos hotéis, reservas, quartos, produtos e notificações.

---

## 🏗️ Arquitetura do Sistema

### Frontend
- **Framework**: React 18.3.1 + Vite
- **UI Library**: Shadcn/ui + Radix UI
- **Styling**: Tailwind CSS com sistema de design tokens
- **Roteamento**: React Router DOM v6
- **Estado**: React Hooks + React Query (TanStack Query)
- **Forms**: React Hook Form + Zod
- **Autenticação**: Supabase Auth

### Backend
- **Database**: PostgreSQL (Supabase)
- **Edge Functions**: Deno Runtime
- **File Storage**: Supabase Storage + ImageKit
- **Email**: Resend API
- **Row Level Security (RLS)**: Habilitado em todas as tabelas

---

## 🗄️ Estrutura do Banco de Dados

### Tabelas Principais

#### 1. **hotels**
Armazena informações dos hotéis cadastrados no sistema.

```sql
- id (uuid, PK)
- name (text, NOT NULL)
- slug (text, NOT NULL, UNIQUE)
- domain (text, nullable)
- is_active (boolean, DEFAULT true)
- created_at (timestamp)
- updated_at (timestamp)
```

**RLS Policies:**
- `p_hotels_select_public`: Qualquer um pode ver hotéis ativos
- `p_hotels_write_admin`: Apenas admins do hotel podem modificar

---

#### 2. **hotel_settings**
Configurações e personalizações de cada hotel.

```sql
- hotel_id (uuid, NOT NULL, FK -> hotels)
- contact_email (text)
- contact_phone (text)
- logo_url (text)
- favicon_url (text)
- primary_color (text)
- secondary_color (text)
- address (text)
- city (text)
- state (text)
- country (text)
- is_public (boolean, DEFAULT true)
- created_at (timestamp)
- updated_at (timestamp)
```

**RLS Policies:**
- `p_hs_select_public`: Visível se hotel ativo e is_public=true
- `p_hs_write_admin`: Apenas admins podem modificar

---

#### 3. **room_types**
Tipos de quartos (Suíte, Standard, Luxo, etc.)

```sql
- id (uuid, PK)
- hotel_id (uuid, NOT NULL, FK -> hotels)
- name (text, NOT NULL)
- description (text)
- base_price (numeric, NOT NULL)
- max_guests (integer, NOT NULL)
- amenities (jsonb, DEFAULT [])
- images (jsonb, DEFAULT [])
- is_active (boolean, DEFAULT true)
- published (boolean, DEFAULT true)
- created_at (timestamp)
- updated_at (timestamp)
```

**RLS Policies:**
- `p_room_types_select_public`: Visível se is_active=true e published=true
- `p_room_types_admin_write`: Apenas admins podem modificar

---

#### 4. **rooms**
Quartos físicos do hotel (101, 102, 201, etc.)

```sql
- id (uuid, PK)
- hotel_id (uuid, NOT NULL, FK -> hotels)
- room_type_id (uuid, NOT NULL, FK -> room_types)
- number (text, NOT NULL) -- Número/nome do quarto
- room_number (text) -- Campo legado, mapeado para 'number'
- floor (text)
- is_active (boolean, DEFAULT true)
- created_at (timestamp)
- updated_at (timestamp)
```

**RLS Policies:**
- `p_rooms_select_public`: Visível se is_active=true
- `p_rooms_admin_write`: Apenas admins podem modificar

**Nota**: Edge function normaliza room_number ↔ number

---

#### 5. **customers**
Clientes/hóspedes do hotel

```sql
- id (uuid, PK)
- hotel_id (uuid, NOT NULL, FK -> hotels)
- email (citext, NOT NULL) -- Case-insensitive
- full_name (text)
- phone (text)
- user_id (uuid, nullable, FK -> auth.users)
- created_at (timestamp)
```

**UNIQUE**: (hotel_id, email)

**RLS Policies:**
- `p_customers_select_owner`: Usuário vê apenas seus próprios dados
- `p_customers_select_admin`: Admin vê todos do hotel
- `p_customers_insert_owner`: Usuário pode criar seu próprio cadastro
- `p_customers_update_owner`: Usuário pode atualizar seus dados
- `p_customers_admin_write`: Admin tem acesso total

---

#### 6. **reservations**
Reservas de hospedagem

```sql
- id (uuid, PK)
- hotel_id (uuid, NOT NULL, FK -> hotels)
- customer_id (uuid, NOT NULL, FK -> customers)
- user_id (uuid, nullable, FK -> auth.users)
- room_id (uuid, nullable, FK -> rooms)
- reservation_code (text)
- check_in (date, NOT NULL)
- check_out (date, NOT NULL)
- nights (integer) -- Calculado automaticamente
- guests (integer, NOT NULL)
- status (reservation_status, DEFAULT 'pending')
  -- Valores: pending | confirmed | cancelled | paid | refunded
- total_amount (numeric, DEFAULT 0)
- currency (text, DEFAULT 'BRL')
- notes (text)
- created_at (timestamp)
- updated_at (timestamp)
```

**RLS Policies:**
- `p_res_select_owner`: Usuário vê suas próprias reservas
- `p_res_select_admin`: Admin vê todas do hotel
- `p_res_insert_owner`: Usuário pode criar suas reservas
- `p_res_update_owner`: Usuário pode atualizar suas reservas
- `p_res_admin_write`: Admin tem acesso total

---

#### 7. **reservation_items**
Itens de diárias da reserva (uma linha por dia)

```sql
- id (uuid, PK)
- reservation_id (uuid, NOT NULL, FK -> reservations)
- room_type_id (uuid, NOT NULL, FK -> room_types)
- room_id (uuid, nullable, FK -> rooms)
- day (date, NOT NULL)
- nightly_rate (numeric, NOT NULL)
- created_at (timestamp)
```

**RLS Policies:**
- `p_res_items_select`: Visível para owner e admins
- `p_res_items_write_admin`: Apenas admins podem modificar

---

#### 8. **products**
Catálogo de produtos/serviços (minibar, room service, etc.)

```sql
- id (uuid, PK)
- hotel_id (uuid, FK -> hotels)
- name (text, NOT NULL)
- description (text)
- sku (text)
- category (text, DEFAULT 'general')
- price (numeric, DEFAULT 0.00)
- currency (text, DEFAULT 'BRL')
- active (boolean, DEFAULT true)
- created_at (timestamp)
- updated_at (timestamp)
```

**Sem RLS**: Tabela pública (TODO: adicionar RLS)

---

#### 9. **room_charges**
Cobranças de consumo/serviços em reservas

```sql
- id (uuid, PK)
- reservation_id (uuid, FK -> reservations)
- product_id (uuid, FK -> products)
- description (text)
- quantity (integer, DEFAULT 1)
- unit_price (numeric, DEFAULT 0.00)
- total (numeric)
- currency (text, DEFAULT 'BRL')
- created_at (timestamp)
```

**Sem RLS**: Tabela pública (TODO: adicionar RLS)

---

#### 10. **receipts**
Recibos gerados para reservas

```sql
- id (uuid, PK)
- reservation_id (uuid, FK -> reservations)
- receipt_html (text) -- HTML do recibo
- total (numeric, DEFAULT 0.00)
- currency (text, DEFAULT 'BRL')
- issued_at (timestamp, DEFAULT now())
```

**Sem RLS**: Tabela pública (TODO: adicionar RLS)

---

#### 11. **payments**
Pagamentos vinculados a reservas

```sql
- id (uuid, PK)
- hotel_id (uuid, NOT NULL, FK -> hotels)
- reservation_id (uuid, NOT NULL, FK -> reservations)
- provider (text, NOT NULL) -- stripe, mercadopago, etc.
- provider_payment_id (text)
- amount (numeric, NOT NULL)
- currency (text, DEFAULT 'BRL')
- status (payment_status, DEFAULT 'pending')
  -- Valores: pending | completed | failed | refunded
- raw (jsonb, DEFAULT {}) -- Payload completo do provider
- created_at (timestamp)
```

**RLS Policies:**
- `p_pay_select`: Visível para owner e admins
- `p_pay_admin_write`: Apenas admins podem modificar

---

#### 12. **pricing_rules**
Regras de precificação dinâmica

```sql
- id (uuid, PK)
- hotel_id (uuid, NOT NULL, FK -> hotels)
- room_type_id (uuid, nullable, FK -> room_types)
- date_start (date, NOT NULL)
- date_end (date, NOT NULL)
- price (numeric, NOT NULL)
- min_nights (integer, DEFAULT 1)
- days_of_week (integer[], DEFAULT [1,2,3,4,5,6,7])
  -- 1=Seg, 2=Ter, ..., 7=Dom
- is_active (boolean, DEFAULT true)
- created_at (timestamp)
- updated_at (timestamp)
```

**RLS Policies:**
- `p_pricing_select_public`: Visível se is_active=true
- `p_pricing_admin_write`: Apenas admins podem modificar

---

#### 13. **notifications**
Notificações e emails a serem enviados

```sql
- id (uuid, PK)
- hotel_id (uuid, NOT NULL, FK -> hotels)
- reservation_id (text, nullable)
- to_email (citext)
- template (text, NOT NULL)
  -- reservation_admin_confirmation
  -- reservation_customer_confirmation
  -- receipt_admin
  -- receipt_customer
- provider (text, DEFAULT 'resend')
- status (notification_status, DEFAULT 'queued')
  -- Valores: queued | sent | failed
- payload (jsonb, DEFAULT {})
- created_at (timestamp)
```

**RLS Policies:**
- `p_notif_select_owner`: Usuário vê suas notificações
- `p_notif_select_admin`: Admin vê todas do hotel
- `p_notif_admin_write`: Admin pode modificar

---

#### 14. **integration_settings**
Configurações de integrações (ImageKit, Resend, etc.)

```sql
- id (uuid, PK)
- hotel_id (uuid, NOT NULL, FK -> hotels)
- provider (integration_provider)
  -- Valores: imagekit | resend | mercadopago | stripe
- is_enabled (boolean, DEFAULT false)
- config (jsonb, DEFAULT {})
- secret_ref (text) -- Referência a secret no Supabase
- created_at (timestamp)
- updated_at (timestamp)
```

**RLS Policies:**
- `p_integrations_admin`: Apenas admins têm acesso

---

#### 15. **user_roles**
Papéis/permissões de usuários

```sql
- user_id (uuid, NOT NULL, FK -> auth.users)
- hotel_id (uuid, NOT NULL, FK -> hotels)
- role (user_role, NOT NULL)
  -- Valores: admin | staff | guest
- created_at (timestamp)
```

**PRIMARY KEY**: (user_id, hotel_id)

**RLS Policies:**
- `p_roles_admin_all`: Apenas admins podem gerenciar roles

**Função de Segurança:**
```sql
CREATE OR REPLACE FUNCTION is_hotel_admin(hotel uuid)
RETURNS boolean AS $$
  SELECT EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
      AND hotel_id = $1
      AND role IN ('admin', 'staff')
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;
```

---

#### 16. **webhook_events**
Log de webhooks recebidos

```sql
- id (uuid, PK)
- hotel_id (uuid, NOT NULL, FK -> hotels)
- provider (text, NOT NULL)
- event_type (text)
- signature (text)
- payload (jsonb, NOT NULL)
- processed_at (timestamp)
- created_at (timestamp)
```

**RLS Policies:**
- `p_webhooks_admin`: Apenas admins têm acesso

---

#### 17. **home_room_cards**
Cards de quartos exibidos na home do site

```sql
- id (uuid, PK)
- name (text, NOT NULL)
- image_url (text, NOT NULL)
- description (text, DEFAULT '')
- size (text)
- price (numeric, DEFAULT 0)
- guests (integer)
- amenities (text[], DEFAULT [])
- features (text[], DEFAULT [])
- sort_order (integer)
- published (boolean, DEFAULT true)
- created_at (timestamp)
- updated_at (timestamp)
```

**RLS Policies:**
- `home_room_cards_select_public`: Qualquer um pode visualizar
- `home_room_cards_write_admin`: Apenas admins podem modificar

**View**:
```sql
CREATE VIEW home_room_cards_view AS
SELECT 
  hrc.*,
  rt.id as room_type_id
FROM home_room_cards hrc
LEFT JOIN room_types rt ON rt.name = hrc.name;
```

---

## 🔐 Autenticação e Autorização

### Sistema de Roles

O sistema usa uma abordagem de múltiplas camadas:

1. **Auth.users** (Supabase Auth)
   - Gerencia autenticação (email/senha, OAuth, etc.)
   - Não armazena roles (security best practice)

2. **user_roles table**
   - Armazena papéis por hotel
   - Um usuário pode ter diferentes roles em diferentes hotéis
   - Roles disponíveis: `admin`, `staff`, `guest`

3. **Função is_hotel_admin(hotel_id)**
   - Verifica se usuário tem role admin/staff no hotel
   - Usada em todas as políticas RLS
   - SECURITY DEFINER: executa com privilégios elevados

### Hard-coded Admin

Por segurança adicional, existe um admin hard-coded:

```typescript
// src/hooks/useAuth.ts
const ADMIN_UIDS = new Set<string>(['cc141dbd-1eed-40d3-b1cc-33283ce2ea70']);
```

**⚠️ IMPORTANTE**: Isso é temporário para desenvolvimento. Em produção, remover e usar apenas user_roles.

---

## 📡 Edge Functions (APIs Serverless)

Todas as edge functions seguem o padrão:
- Runtime: Deno
- CORS habilitado
- Service Role Key para operações admin
- Logs estruturados

### 1. **hotels** 
`GET /hotels?id=...`
- Lista/busca hotéis
- Filtros: id, slug, domain

---

### 2. **hotel-settings**
`GET/PUT /hotel-settings?hotel_id=...`
- Gerencia configurações do hotel
- PUT atualiza campos parcialmente

---

### 3. **room-types**
`GET/POST/PUT/DELETE /room-types`
- CRUD de tipos de quarto
- Query params: id, hotel_id
- Normaliza campos: price ↔ base_price, capacity ↔ max_guests

---

### 4. **rooms**
`GET/POST/PUT/DELETE /rooms`
- CRUD de quartos físicos
- Query params: id, hotel_id, room_type_id
- Normaliza: room_number ↔ number

---

### 5. **customers**
`GET/POST/PUT/DELETE /customers`
- CRUD de clientes
- Upsert automático por (hotel_id, email)
- Query params: id, hotel_id, email, search

---

### 6. **reservations**
`GET/POST/PUT/DELETE /reservations`
- CRUD de reservas
- Cria customer automaticamente se não existir
- Query params: id, hotel_id
- Retorna joins com customers e rooms

---

### 7. **products**
`GET/POST/PUT/DELETE /products`
- CRUD de produtos/serviços
- Query params: id, hotel_id, category, active

---

### 8. **pricing-rules**
`GET/POST/PUT/DELETE /pricing-rules`
- CRUD de regras de precificação
- Filtros: hotel_id, room_type_id, active_only, starts_after, ends_before
- Valida datas (date_end >= date_start)

---

### 9. **checkin**
`POST /checkin`
```json
{
  "reservation_id": "uuid",
  "room_id": "uuid",
  "document_number": "string"
}
```
- Atualiza status para 'confirmed'
- Associa quarto à reserva
- Envia notificação

---

### 10. **charges**
`GET/POST /charges`
- GET: Lista charges de uma reserva
- POST: Adiciona consumo/serviço
```json
{
  "reservation_id": "uuid",
  "product_id": "uuid",
  "quantity": 1
}
```

---

### 11. **send-receipt**
`POST /send-receipt`
```json
{
  "reservation_id": "uuid"
}
```
- Gera HTML do recibo
- Salva em `receipts` table
- Enfileira notificações (admin + customer)

---

### 12. **notify-reservation**
`POST /notify-reservation`
```json
{
  "reservation_id": "uuid",
  "customer_email": "email@example.com",
  "hotel_id": "uuid"
}
```
- Enfileira notificações de confirmação
- Template: reservation_admin_confirmation + reservation_customer_confirmation

---

### 13. **process-notifications**
`POST /process-notifications`
- Processa fila de notificações (status=queued)
- Envia emails via Resend API
- Retry automático em caso de rate limit (429)
- Suporta múltiplos domínios verificados
- Atualiza status: sent | failed

---

### 14. **payments**
`GET/POST /payments`
- Gerencia pagamentos
- Integração futura com gateways

---

### 15. **imagekit-auth**
`GET /imagekit-auth`
- Retorna token de autenticação do ImageKit
- Usado para uploads de imagens

---

### 16. **imagekit-list**
`GET /imagekit-list?path=...&limit=...`
- Lista arquivos do ImageKit

---

### 17. **imagekit-delete**
`DELETE /imagekit-delete?fileId=...`
- Deleta arquivo do ImageKit

---

### 18. **integration-settings**
`GET/PUT /integration-settings?hotel_id=...&provider=...`
- Gerencia configurações de integrações

---

### 19. **home-room-cards**
`GET/POST/PUT/DELETE /home-room-cards`
- Gerencia cards da home
- Sincroniza com room_types

---

### 20. **admin-room-upsert**
`POST /admin-room-upsert`
- Upsert de room_type com sincronização de home_room_cards

---

## 🔔 Sistema de Notificações

### Arquitetura

1. **Enfileiramento**: Edge functions inserem na tabela `notifications` com status=queued
2. **Processamento**: Edge function `process-notifications` é chamada periodicamente
3. **Templates**: HTML/Text definidos inline (TODO: mover para template engine)
4. **Retry**: Até 4 tentativas com backoff exponencial

### Templates Disponíveis

- **reservation_admin_confirmation**: Notifica admin sobre nova reserva
- **reservation_customer_confirmation**: Confirma reserva para cliente
- **receipt_admin**: Envia recibo para admin
- **receipt_customer**: Envia recibo para cliente

### Integração com Resend

```typescript
const from = emailDomain 
  ? `${hotelName} <no-reply@${emailDomain}>`
  : `${hotelName} <onboarding@resend.dev>`;
```

Suporta:
- Domínios verificados customizados
- Fallback para resend.dev
- Rate limit handling (2 req/sec)

---

## 📦 Integrações

### ImageKit (File Storage)
- **Endpoint**: Configurado em `IMAGEKIT_URL_ENDPOINT`
- **Autenticação**: Private/Public keys
- **Uso**: Upload de imagens de quartos, logo do hotel
- **Edge Functions**: imagekit-auth, imagekit-list, imagekit-delete

### Resend (Email)
- **API Key**: Armazenado em Supabase Secrets
- **Domínios**: Configuráveis por hotel em integration_settings
- **Templates**: Inline HTML (ver process-notifications)

---

## 🎨 Frontend

### Páginas Principais

1. **/** (Index)
   - Hero section
   - RoomsSection (carousel de quartos)
   - GallerySection
   - Formulário de reserva

2. **/quartos** (Rooms)
   - Lista completa de room_types
   - Filtros e busca
   - Detalhes expandidos

3. **/galeria** (Gallery)
   - Grid de imagens do ImageKit
   - Lightbox

4. **/sobre** (About)
   - Informações do hotel

5. **/contato** (Contact)
   - Formulário de contato

6. **/admin** (Admin Dashboard)
   - Tabs:
     - Reservas (ReservationsPanel)
     - Tipos de Quarto (RoomTypesPanel)
     - Quartos (RoomsPanel)
     - Produtos (ProductsPanel)
     - Pagamentos (PaymentsPanel)
     - Notificações (NotificationsManager)
   - Requer autenticação + role admin

### Hooks Personalizados

- **useAuth**: Gerencia autenticação + isAdmin
- **useHotel**: Busca hotel ativo + cache localStorage
- **useNotifications**: Lista e gerencia notificações
- **useScrollTo**: Smooth scroll para seções

### Componentes de UI

Baseados em shadcn/ui:
- Button, Card, Input, Select, Dialog, Sheet
- Table, Badge, Tabs, Calendar
- Form (react-hook-form integration)
- Toast (sonner)

---

## 🎨 Sistema de Design

### Tokens (index.css)

```css
:root {
  --primary: hsl(...)
  --primary-foreground: hsl(...)
  --secondary: hsl(...)
  --accent: hsl(...)
  --background: hsl(...)
  --foreground: hsl(...)
  --muted: hsl(...)
  --border: hsl(...)
  /* ... */
}
```

**Princípio**: Nunca usar cores diretas (bg-white, text-black). Sempre usar tokens semânticos.

### Tailwind Config

Estende tokens do CSS:
```typescript
theme: {
  extend: {
    colors: {
      primary: { DEFAULT: 'hsl(var(--primary))', ... },
      secondary: { DEFAULT: 'hsl(var(--secondary))', ... },
      // ...
    }
  }
}
```

---

## 🔧 Configuração de Desenvolvimento

### Variáveis de Ambiente

**Não usadas!** O projeto NÃO usa variáveis `VITE_*`. URLs e keys estão hardcoded ou em Supabase Secrets.

```typescript
// src/integrations/supabase/client.ts
export const SUPABASE_URL = "https://tlwgkminerwzypaaypvy.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "eyJhbGci...";
```

### Supabase Secrets (Edge Functions)

- **SUPABASE_SERVICE_ROLE_KEY**: Chave admin do Supabase
- **SUPABASE_URL**: URL do projeto
- **RESEND_API_KEY**: API key do Resend
- **IMAGEKIT_URL_ENDPOINT**: Endpoint do ImageKit
- **IMAGEKIT_PUBLIC_KEY**: Chave pública ImageKit
- **IMAGEKIT_PRIVATE_KEY**: Chave privada ImageKit

---

## 📝 Scripts Utilitários

### scripts/seed-rooms.mjs
Popula banco com 10 room_types e 100 rooms (10 por tipo).

### scripts/sync-cards.sql
SQL para sincronizar home_room_cards com room_types.

### scripts/enable-room-rls.sql
Habilita RLS em rooms e cria políticas.

### scripts/apply-room-rls.sh
Bash script para aplicar RLS.

### scripts/deploy-functions-and-sync.sh
Deploy automático de edge functions.

---

## 🔍 Troubleshooting

### Erro: "new row violates row-level security policy"
**Causa**: Tentativa de inserir dados sem passar pelo filtro RLS.
**Solução**: 
- Verificar se user_id está sendo setado corretamente
- Verificar se usuário tem role adequado
- Usar edge functions com SERVICE_ROLE_KEY

### Erro: "nullsLast is not defined"
**Causa**: Postgrest não suporta `nullsLast` em algumas versões.
**Solução**: Usar `nullsFirst: false` ao invés de `nullsLast: true`.

### Erro: "Property 'catch' does not exist on type 'PostgrestBuilder'"
**Causa**: Chains do Supabase não retornam Promises diretamente.
**Solução**: Await primeiro, depois usar try/catch no resultado.

### Emails não enviando
**Checklist**:
1. Domínio verificado no Resend?
2. RESEND_API_KEY configurado em Supabase Secrets?
3. Notification está com status=queued?
4. process-notifications está sendo chamado?
5. Verificar logs da edge function

---

## 📊 Fluxos Principais

### Fluxo de Reserva

1. **Cliente preenche formulário** na home
2. **Frontend valida** datas, hóspedes, email
3. **POST /reservations** cria customer (se não existe) + reservation
4. **Trigger** ou **POST /notify-reservation** enfileira notificações
5. **POST /process-notifications** (cron ou manual) envia emails
6. **Admin** vê reserva no painel e pode fazer check-in

### Fluxo de Check-in

1. **Admin** seleciona reserva pendente
2. **POST /checkin** com room_id e document_number
3. **Status** muda para 'confirmed'
4. **Notificação** enviada ao cliente

### Fluxo de Consumo + Recibo

1. **Hóspede** consome produto (minibar, room service)
2. **Staff** registra via **POST /charges**
3. **No checkout**, admin clica "Gerar Recibo"
4. **POST /send-receipt** gera HTML e enfileira notificações
5. **process-notifications** envia para cliente e admin

---

## 🚀 Próximos Passos (Roadmap)

### Segurança
- [ ] Adicionar RLS em products, room_charges, receipts
- [ ] Implementar rate limiting nas edge functions
- [ ] Remover admin hard-coded, usar apenas user_roles
- [ ] Audit logs de todas as operações admin

### Funcionalidades
- [ ] Dashboard de analytics (ocupação, receita, etc.)
- [ ] Integração com gateways de pagamento (Stripe, Mercado Pago)
- [ ] Sistema de cupons/descontos
- [ ] Multi-idioma (i18n)
- [ ] Calendário visual de disponibilidade
- [ ] Sistema de avaliações/reviews

### Melhorias Técnicas
- [ ] Template engine para emails (Handlebars, React Email)
- [ ] Cache de queries (React Query configurado)
- [ ] Testes automatizados (Jest, Cypress)
- [ ] CI/CD pipeline
- [ ] Monitoramento (Sentry, LogRocket)
- [ ] Documentação OpenAPI das edge functions

### UX
- [ ] Melhorar feedback visual de carregamento
- [ ] Implementar skeleton loaders
- [ ] Adicionar animações de transição
- [ ] Modo escuro completo
- [ ] PWA (Progressive Web App)

---

## 📚 Referências

- **Supabase Docs**: https://supabase.com/docs
- **Shadcn/ui**: https://ui.shadcn.com
- **React Router**: https://reactrouter.com
- **Tailwind CSS**: https://tailwindcss.com
- **Zod**: https://zod.dev
- **React Hook Form**: https://react-hook-form.com
- **ImageKit**: https://imagekit.io/docs
- **Resend**: https://resend.com/docs

---

## 🤝 Contribuindo

Para adicionar novas funcionalidades:

1. **Backend (Banco)**:
   - Criar migration SQL
   - Adicionar RLS policies
   - Documentar na seção de tabelas acima

2. **Backend (Edge Function)**:
   - Criar função em `supabase/functions/<nome>`
   - Adicionar CORS e error handling
   - Documentar API na seção de edge functions
   - Adicionar em `supabase/config.toml` se precisar desabilitar JWT

3. **Frontend**:
   - Criar componentes em `src/components`
   - Usar hooks em `src/hooks`
   - Seguir sistema de design (tokens)
   - Atualizar rotas se necessário

4. **Documentação**:
   - Atualizar este arquivo (sistema-atual.md)
   - Adicionar exemplos de uso
   - Documentar breaking changes

---

**Última atualização**: 2025-10-03
**Versão do Sistema**: 1.0.0
**Responsável**: Equipe de Desenvolvimento

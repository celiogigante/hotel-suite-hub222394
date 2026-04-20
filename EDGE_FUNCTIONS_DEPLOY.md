# EDGE FUNCTIONS - GUIA DE DEPLOY COMPLETO

**Projeto:** hotelmodelo (qvkoadqvjflrgjqqnglb)  
**Supabase URL:** https://qvkoadqvjflrgjqqnglb.supabase.co  

---

## COMO FAZER O DEPLOY

### Opção 1: Supabase CLI (RECOMENDADO)

```bash
# 1. Instale Supabase CLI (se não tiver)
# https://supabase.com/docs/guides/cli

# 2. Faça login
supabase login

# 3. Faça deploy de todas as functions
supabase deploy --project-ref qvkoadqvjflrgjqqnglb
```

### Opção 2: Dashboard Supabase (Manual)

1. Acesse: https://app.supabase.com → Seu Projeto → Edge Functions
2. Para cada function abaixo, clique em "Create a new function"
3. Cole o código correspondente
4. Salve e deploy

---

## LISTA DE 29 EDGE FUNCTIONS

### ✅ HOTÉIS (3 functions)

#### 1. `hotels`
- **Descrição:** CRUD completo para hotéis
- **Método:** GET, POST, PUT, DELETE
- **Precisa de JWT:** Sim
- **Endpoints:**
  - GET `/hotels` - lista todos hotéis ativos
  - GET `/hotels?id=xxx` - hotél por ID
  - GET `/hotels?slug=xxx` - hotél por slug
  - GET `/hotels?is_active=true` - **SOLUCIONA O 404**
  - POST `/hotels` - cria novo hotél
  - PUT `/hotels` - atualiza hotél
  - DELETE `/hotels?id=xxx` - deleta hotél

#### 2. `hotel-settings`
- **Descrição:** Configurações e branding do hotél
- **Método:** GET, POST, PUT, DELETE
- **Precisa de JWT:** Sim
- **Endpoints:**
  - GET `/hotel-settings?hotel_id=xxx` - configurações
  - POST `/hotel-settings` - cria/atualiza config

#### 3. `home-room-cards`
- **Descrição:** Cards de quartos para página inicial
- **Método:** GET, POST, PUT, DELETE
- **Precisa de JWT:** Sim

---

### 🛏️ QUARTOS (3 functions)

#### 4. `room-types`
- **Descrição:** Tipos/categorias de quartos
- **Método:** GET, POST, PUT, DELETE
- **Precisa de JWT:** Sim
- **Endpoints:**
  - GET `/room-types?hotel_id=xxx` - quartos por hotél

#### 5. `rooms`
- **Descrição:** Quartos individuais (número, andar, status)
- **Método:** GET, POST, PUT, DELETE
- **Precisa de JWT:** Sim

#### 6. `admin-room-upsert`
- **Descrição:** Upsert de quartos com validação admin
- **Método:** POST
- **Precisa de JWT:** Sim (verifica se é admin)

#### 7. `enable-room-rls`
- **Descrição:** Habilita RLS (segurança em row-level)
- **Método:** POST
- **Precisa de JWT:** Sim

---

### 📅 RESERVAS (2 functions)

#### 8. `reservations`
- **Descrição:** Criar/listar/atualizar reservas
- **Método:** GET, POST, PUT, DELETE
- **Precisa de JWT:** **NÃO** (público)
- **Endpoints:**
  - POST `/reservations` - cria reserva
  - GET `/reservations?hotel_id=xxx` - lista reservas do hotél

#### 9. `checkin`
- **Descrição:** Check-in e check-out de hóspedes
- **Método:** POST
- **Precisa de JWT:** Sim
- **Endpoints:**
  - POST `/checkin` com `action: 'checkin'` ou `'checkout'`

---

### 💰 PAGAMENTOS (4 functions)

#### 10. `payments`
- **Descrição:** Registro de pagamentos
- **Método:** GET, POST, PUT, DELETE
- **Precisa de JWT:** Sim
- **Status:** pending, approved, rejected, refunded, cancelled

#### 11. `charges`
- **Descrição:** Cobranças por item/consumo (minibar, serviços)
- **Método:** GET, POST, DELETE
- **Precisa de JWT:** Sim

#### 12. `cash`
- **Descrição:** Movimentação de caixa
- **Método:** GET, POST, DELETE
- **Precisa de JWT:** Sim

#### 13. `receipts`
- **Descrição:** Gerar e armazenar recibos
- **Método:** GET, POST, PUT, DELETE
- **Precisa de JWT:** Sim

---

### 📧 NOTIFICAÇÕES (4 functions)

#### 14. `notifications`
- **Descrição:** Gerenciar filas de notificações
- **Método:** GET, POST, PUT, DELETE
- **Precisa de JWT:** Sim

#### 15. `notify-reservation`
- **Descrição:** Enviar confirmação de reserva por email
- **Método:** POST
- **Precisa de JWT:** **NÃO** (público)
- **Requer:** RESEND_API_KEY em secrets

#### 16. `process-notifications`
- **Descrição:** Processar fila de notificações
- **Método:** GET, POST, PUT, DELETE
- **Precisa de JWT:** **NÃO** (público)
- **Requer:** RESEND_API_KEY em secrets

#### 17. `send-receipt`
- **Descrição:** Enviar recibo por email
- **Método:** POST
- **Precisa de JWT:** Sim
- **Requer:** RESEND_API_KEY em secrets

#### 18. `test-resend`
- **Descrição:** Testar integração com Resend
- **Método:** POST
- **Precisa de JWT:** Sim
- **Requer:** RESEND_API_KEY em secrets

---

### 🎨 CONFIGURAÇÕES (3 functions)

#### 19. `color-palettes`
- **Descrição:** Paletas de cores do hotél
- **Método:** GET, POST, PUT, DELETE
- **Precisa de JWT:** Sim
- **Features:** seed_defaults com 5 paletas pré-configuradas

#### 20. `text-strings`
- **Descrição:** Textos e traduções customizáveis
- **Método:** GET, POST, PUT, DELETE
- **Precisa de JWT:** Sim

#### 21. `integration-settings`
- **Descrição:** Configuração de integrações (Stripe, Resend, ImageKit)
- **Método:** GET, POST, PUT, DELETE
- **Precisa de JWT:** Sim

#### 22. `pricing-rules`
- **Descrição:** Regras dinâmicas de preço (por data, dias da semana)
- **Método:** GET, POST, PUT, DELETE
- **Precisa de JWT:** Sim

---

### 🛍️ PRODUTOS (2 functions)

#### 23. `products`
- **Descrição:** Catálogo de produtos/serviços
- **Método:** GET, POST, PUT, DELETE
- **Precisa de JWT:** Sim

#### 24. `product-categories`
- **Descrição:** Categorias de produtos
- **Método:** GET, POST, PUT, DELETE
- **Precisa de JWT:** Sim

---

### 👥 OUTROS (3 functions)

#### 25. `customers`
- **Descrição:** Gerenciar clientes/hóspedes
- **Método:** GET, POST, PUT, DELETE
- **Precisa de JWT:** Sim

#### 26. `reviews`
- **Descrição:** Reviews/avaliações de hotél
- **Método:** GET, POST, PUT, DELETE
- **Precisa de JWT:** Sim

---

### 🔧 IMAGEKIT (3 functions)

#### 27. `imagekit-auth`
- **Descrição:** Gerar token de autenticação ImageKit
- **Método:** POST
- **Precisa de JWT:** **NÃO**
- **Requer:** IMAGEKIT_PRIVATE_KEY em secrets

#### 28. `imagekit-list`
- **Descrição:** Listar arquivos no ImageKit
- **Método:** GET
- **Precisa de JWT:** **NÃO**

#### 29. `imagekit-delete`
- **Descrição:** Deletar arquivos no ImageKit
- **Método:** DELETE
- **Precisa de JWT:** **NÃO**

---

## CONFIGURAÇÃO NECESSÁRIA NO SUPABASE

### 1. Environment Variables / Secrets

Adicione em: **Project Settings → Edge Functions → Secrets**

```
SUPABASE_SERVICE_ROLE_KEY = sb_secret_XRzXQOvCtECHmKxrDROSPA_QGDS-D_T...
SUPABASE_URL = https://qvkoadqvjflrgjqqnglb.supabase.co
RESEND_API_KEY = re_xxxxx... (opcional, apenas se usar email)
IMAGEKIT_PRIVATE_KEY = private_xxxxx... (opcional, apenas se usar ImageKit)
```

### 2. config.toml - Functions sem JWT

Adicione a configuração no `supabase/config.toml`:

```toml
project_id = "qvkoadqvjflrgjqqnglb"

[functions.reservations]
verify_jwt = false

[functions.notify-reservation]
verify_jwt = false

[functions.process-notifications]
verify_jwt = false

[functions.imagekit-auth]
verify_jwt = false

[functions.imagekit-list]
verify_jwt = false

[functions.imagekit-delete]
verify_jwt = false
```

---

## ORDEM DE DEPLOYMENT

**Recomendado rodar nesta ordem:**

1. ✅ **Primeiramente:** Restaure o SQL do banco (`supabase/migrations/001_complete_schema_rebuild.sql`)
2. ✅ **Hotels:** `hotels`, `hotel-settings`, `home-room-cards`
3. ✅ **Rooms:** `room-types`, `rooms`, `admin-room-upsert`, `enable-room-rls`
4. ✅ **Reservations:** `reservations`, `checkin`
5. ✅ **Payments:** `payments`, `charges`, `cash`, `receipts`
6. ✅ **Notifications:** `notifications`, `notify-reservation`, `process-notifications`, `send-receipt`, `test-resend`
7. ✅ **Settings:** `color-palettes`, `text-strings`, `integration-settings`, `pricing-rules`
8. ✅ **Products:** `products`, `product-categories`
9. ✅ **Utilities:** `customers`, `reviews`
10. ✅ **ImageKit:** `imagekit-auth`, `imagekit-list`, `imagekit-delete`

---

## TESTE RÁPIDO

Depois de fazer deploy, teste a function principal:

```bash
curl -X GET "https://qvkoadqvjflrgjqqnglb.supabase.co/functions/v1/hotels?is_active=true" \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -H "Content-Type: application/json"
```

**Esperado:**
```json
{
  "ok": true,
  "data": [ { "id": "...", "name": "Hotel Name", "slug": "slug", "is_active": true } ]
}
```

---

## RESUMO

- **Total de functions:** 29
- **Com JWT obrigatório:** 21
- **Públicas (sem JWT):** 8
- **Tamanho total:** ~100KB de código TypeScript
- **Tempo de deploy:** ~2-3 minutos com Supabase CLI

**Próximos passos:**
1. Restaure o banco de dados (SQL consolidado)
2. Faça deploy com `supabase deploy`
3. Configure os secrets (RESEND_API_KEY, etc)
4. Teste o endpoint `/hotels?is_active=true`

Boa sorte! 🚀

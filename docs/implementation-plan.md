# Plano de Implementação — Sistema de Gestão do Hotel

Status atual e roadmap passo a passo. Use este documento para riscar tarefas conforme eu crio os artefatos.

## Resumo (rápido)
- Objetivo: transformar o painel admin em um sistema profissional de gestão de hotel com notificações, CRUD de quartos/tipos/produtos, check-in/check-out, cobranças por consumo e recibos (HTML).
- Estratégia: criar esquema SQL no Supabase, funções Edge (APIs) para operações críticas, UI admin para gerenciar recursos e seeds para testes.

---

## O que já foi criado (implementado no repositório)
- Migrations SQL geradas (arquivos em supabase/migrations/):
  - 001_create_room_types.sql
  - 002_create_rooms.sql
  - 003_create_reservations.sql
  - 004_create_products.sql
  - 005_create_room_charges.sql
  - 006_create_receipts.sql
- Edge Functions (arquivos em supabase/functions/):
  - notify-reservation (modificado para logs/ajustes de domínio)
  - process-notifications (logs e melhorias)
  - test-resend (ajustado para tentar subdomínios send.*)
  - room-types/index.ts (CRUD)
  - rooms/index.ts (CRUD)
  - products/index.ts (CRUD)
- Alterações auxiliares feitas em funções para diagnóstico: logs, retorno de dados nas inserções.

> Observação: os arquivos .sql e funções foram adicionados ao repositório; você precisa colar/rodar o SQL no Supabase SQL Editor e colar o código das Edge Functions no editor do Supabase Functions e dar Deploy (instruções abaixo).

---

## O que falta (alto nível)
- Executar as migrations no Supabase (rodar SQL Editor)
- Criar/Deploy das Edge Functions no painel do Supabase (colar código e Deploy)
- Seeds iniciais (10 tipos de quarto, 10 quartos por tipo, catálogo de produtos)
- Implementar funções adicionais (próximo lote):
  1) reservations CRUD
  2) check-in / check-out endpoints
  3) add_charge (adicionar produto/consumo a uma reserva) + send_receipt (gera HTML e persiste em receipts)
- UI Admin (front-end): páginas e componentes para gerenciar room_types, rooms, products, reservations, check-in/out, listagem e filtros de notificações
- Tests & QA (fluxos principais)
- Automatizar geração de recibo (HTML) e envio por e-mail (usar notify/process-notifications)

---

## Checklist detalhada (faça o deploy/execução manual conforme indicado)

A. Infra / Dados
- [ ] Rodar SQL: 001_create_room_types.sql
- [ ] Rodar SQL: 002_create_rooms.sql
- [ ] Rodar SQL: 003_create_reservations.sql
- [ ] Rodar SQL: 004_create_products.sql
- [ ] Rodar SQL: 005_create_room_charges.sql
- [ ] Rodar SQL: 006_create_receipts.sql
- [ ] Verificar colunas geradas (ex: nights) e índices

B. Edge Functions
- [ ] Deploy: notify-reservation (já atualizado)
- [ ] Deploy: process-notifications (já atualizado)
- [ ] Deploy: test-resend (opcional)
- [ ] Deploy: room-types (CRUD)
- [ ] Deploy: rooms (CRUD)
- [ ] Deploy: products (CRUD)
- [ ] Criar e Deploy: reservations (CRUD)
- [ ] Criar e Deploy: checkin-checkout
- [ ] Criar e Deploy: add_charge + send_receipt

C. Secrets / Config
- [ ] CONFIRMAR: RESEND_API_KEY na seção de Secrets do Supabase Functions
- [ ] CONFIRMAR: SUPABASE_SERVICE_ROLE_KEY
- [ ] CONFIRMAR: SUPABASE_URL (se necessário)

D. UI (Admin)
- [ ] Página: Gestão de Tipos de Quarto (listar/novo/editar/deletar)
- [ ] Página: Gestão de Quartos (listar/novo/editar/deletar)
- [ ] Página: Gestão de Produtos (listar/novo/editar/deletar)
- [ ] Página: Reservas (listar, criar reserva manual, ver detalhe)
- [ ] Fluxo Check-in / Check-out (botões, captura de documento, geração de recibo)
- [ ] Painel de Notificações: listar, filtrar (por tipo, status, data), ações (re-enviar, deletar, limpar)

E. Seeds & Testes
- [ ] Seed: 10 tipos de quarto (ex.: Standard, Duplo, Executivo, Premium...)
- [ ] Seed: 10 quartos por tipo (1..100 mapeados)
- [ ] Seed: Produtos de exemplo (café, almoço, minibar, serviço de quarto)
- [ ] Testar fluxo: criar reserva → notify-reservation → process-notifications → verificar e-mails

---

## Como aplicar os SQL (passo a passo rápido)
1. Abra o Supabase Console -> Project -> SQL Editor.
2. Cole o conteúdo de cada arquivo .sql (um por vez) e clique Execute.
3. Verifique mensagens de sucesso; se houver erro cole aqui para eu ajustar.

## Como criar/deploy das Edge Functions (passo a passo rápido)
1. Supabase Console -> Functions -> New function (ou Edit se já existe).
2. Cole o código TypeScript/Denoland (os arquivos estão em supabase/functions/* neste repo) no editor do Supabase.
3. Defina as Secrets necessárias (RESEND_API_KEY, SUPABASE_SERVICE_ROLE_KEY) em Settings/Environment variables das Functions.
4. Clique Deploy.
5. Use a aba Test para validar endpoints (GET/POST/DELETE etc.).

---

## Plano de execução recomendado (sequência)
1) Infra + migrations (rodar todos os SQL acima).
2) Deploy das funções CRUD básicas (room-types, rooms, products).
3) Seeds (popular dados de teste).
4) Criar reservations CRUD + check-in/out + charges/receipts functions.
5) Implementar UI admin (lista, forms, check-in flow) em etapas incrementais.
6) Testes end-to-end, correções.

---

## Observações finais e próximos passos imediatos (minuto a minuto)
- Se você quiser eu gero agora as Edge Functions do lote "reservations CRUD + check-in/checkout + add_charge/send_receipt" e colo aqui para copiar/colar no Supabase. Diga "Gerar funções".
- Se preferir, eu gero primeiro a UI (componentes React/TSX) e coloco aqui em lotes de 3 arquivos para você colar no projeto. Diga "Gerar UI".

---

Arquivo gerado por: Assistente (Fusion) — podemos atualizar o plano durante a implementação.

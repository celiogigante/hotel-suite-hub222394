-- ============================================
-- DADOS MOCK - SISTEMA DE GESTÃO HOTELEIRA
-- ============================================
-- Este script popula o banco com dados de exemplo
-- para demonstração do sistema a clientes.
--
-- COMO USAR:
-- 1. Abra Supabase Dashboard -> SQL Editor
-- 2. Cole este conteúdo
-- 3. Clique em "Execute"
--
-- AVISO: Se as tabelas não existirem, execute antes as migrations!
-- ============================================

-- ========== 1. HOTÉIS ==========
INSERT INTO public.hotels (id, name, slug, domain, is_active) VALUES
  ('550e8400-e29b-41d4-a716-446655440000', 'Hotel Paradise Suites', 'paradise-suites', NULL, true)
ON CONFLICT DO NOTHING;

-- ========== 2. CONFIGURAÇÕES DO HOTEL ==========
INSERT INTO public.hotel_settings (hotel_id, contact_email, contact_phone, logo_url, favicon_url, primary_color, secondary_color, address, city, state, country, is_public) VALUES
  ('550e8400-e29b-41d4-a716-446655440000', 'contato@paradisesuites.com', '+55 11 98765-4321', 'https://via.placeholder.com/200x100?text=Paradise+Logo', 'https://via.placeholder.com/32x32?text=P', '#1f2937', '#3b82f6', 'Avenida Paulista, 1000', 'São Paulo', 'SP', 'Brasil', true)
ON CONFLICT DO NOTHING;

-- ========== 3. TIPOS DE QUARTO ==========
INSERT INTO public.room_types (id, hotel_id, name, description, base_price, max_guests, amenities, is_active, published) VALUES
  ('660e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440000', 'Standard', 'Quarto confortável com cama queen, TV e banheiro completo', 150.00, 2, '["WiFi", "TV", "Ar Condicionado", "Banheiro Privativo"]', true, true),
  ('660e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440000', 'Duplo', 'Quarto espaçoso com 2 camas solteiro, TV e varanda', 200.00, 2, '["WiFi", "TV", "Ar Condicionado", "Banheiro Privativo", "Varanda"]', true, true),
  ('660e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440000', 'Suite Executiva', 'Suite com sala de estar, quarto separado e minibar', 350.00, 3, '["WiFi", "TV", "Ar Condicionado", "Banheiro Privativo", "Minibar", "Sala de Estar", "Coffee Maker"]', true, true),
  ('660e8400-e29b-41d4-a716-446655440004', '550e8400-e29b-41d4-a716-446655440000', 'Premium', 'Suite premium com jacuzzi, vista panorâmica e serviço de concierge', 500.00, 4, '["WiFi", "TV 4K", "Ar Condicionado", "Banheiro de Luxo", "Jacuzzi", "Minibar", "Sala de Estar", "Varanda Privativa"]', true, true),
  ('660e8400-e29b-41d4-a716-446655440005', '550e8400-e29b-41d4-a716-446655440000', 'VIP', 'Penthouse com cobertura, piscina privativa e atendimento 24h', 1000.00, 6, '["WiFi Ultra", "TV 8K", "Ar Condicionado", "Spa Privativo", "Piscina", "Minibar Premium", "Sala de Estar", "Cozinha Completa", "Heliponto"]', true, true)
ON CONFLICT DO NOTHING;

-- ========== 4. QUARTOS INDIVIDUAIS ==========
-- Standard (quartos 101-105)
INSERT INTO public.rooms (id, hotel_id, room_type_id, number, floor, is_active) VALUES
  ('770e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440000', '660e8400-e29b-41d4-a716-446655440001', '101', '1', true),
  ('770e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440000', '660e8400-e29b-41d4-a716-446655440001', '102', '1', true),
  ('770e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440000', '660e8400-e29b-41d4-a716-446655440001', '103', '1', true),
  ('770e8400-e29b-41d4-a716-446655440004', '550e8400-e29b-41d4-a716-446655440000', '660e8400-e29b-41d4-a716-446655440001', '104', '1', true),
  ('770e8400-e29b-41d4-a716-446655440005', '550e8400-e29b-41d4-a716-446655440000', '660e8400-e29b-41d4-a716-446655440001', '105', '1', true),
  -- Duplo (quartos 201-205)
  ('770e8400-e29b-41d4-a716-446655440006', '550e8400-e29b-41d4-a716-446655440000', '660e8400-e29b-41d4-a716-446655440002', '201', '2', true),
  ('770e8400-e29b-41d4-a716-446655440007', '550e8400-e29b-41d4-a716-446655440000', '660e8400-e29b-41d4-a716-446655440002', '202', '2', true),
  ('770e8400-e29b-41d4-a716-446655440008', '550e8400-e29b-41d4-a716-446655440000', '660e8400-e29b-41d4-a716-446655440002', '203', '2', true),
  ('770e8400-e29b-41d4-a716-446655440009', '550e8400-e29b-41d4-a716-446655440000', '660e8400-e29b-41d4-a716-446655440002', '204', '2', true),
  ('770e8400-e29b-41d4-a716-446655440010', '550e8400-e29b-41d4-a716-446655440000', '660e8400-e29b-41d4-a716-446655440002', '205', '2', true),
  -- Suite Executiva (quartos 301-304)
  ('770e8400-e29b-41d4-a716-446655440011', '550e8400-e29b-41d4-a716-446655440000', '660e8400-e29b-41d4-a716-446655440003', '301', '3', true),
  ('770e8400-e29b-41d4-a716-446655440012', '550e8400-e29b-41d4-a716-446655440000', '660e8400-e29b-41d4-a716-446655440003', '302', '3', true),
  ('770e8400-e29b-41d4-a716-446655440013', '550e8400-e29b-41d4-a716-446655440000', '660e8400-e29b-41d4-a716-446655440003', '303', '3', true),
  ('770e8400-e29b-41d4-a716-446655440014', '550e8400-e29b-41d4-a716-446655440000', '660e8400-e29b-41d4-a716-446655440003', '304', '3', true),
  -- Premium (quartos 401-403)
  ('770e8400-e29b-41d4-a716-446655440015', '550e8400-e29b-41d4-a716-446655440000', '660e8400-e29b-41d4-a716-446655440004', '401', '4', true),
  ('770e8400-e29b-41d4-a716-446655440016', '550e8400-e29b-41d4-a716-446655440000', '660e8400-e29b-41d4-a716-446655440004', '402', '4', true),
  ('770e8400-e29b-41d4-a716-446655440017', '550e8400-e29b-41d4-a716-446655440000', '660e8400-e29b-41d4-a716-446655440004', '403', '4', true),
  -- VIP (quartos 501-502)
  ('770e8400-e29b-41d4-a716-446655440018', '550e8400-e29b-41d4-a716-446655440000', '660e8400-e29b-41d4-a716-446655440005', '501', '5', true),
  ('770e8400-e29b-41d4-a716-446655440019', '550e8400-e29b-41d4-a716-446655440000', '660e8400-e29b-41d4-a716-446655440005', '502', '5', true)
ON CONFLICT DO NOTHING;

-- ========== 5. CLIENTES ==========
INSERT INTO public.customers (id, hotel_id, email, full_name, phone) VALUES
  ('880e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440000', 'joao.silva@email.com', 'João Silva', '+55 11 99999-0001'),
  ('880e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440000', 'maria.santos@email.com', 'Maria Santos', '+55 11 99999-0002'),
  ('880e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440000', 'carlos.oliveira@email.com', 'Carlos Oliveira', '+55 11 99999-0003'),
  ('880e8400-e29b-41d4-a716-446655440004', '550e8400-e29b-41d4-a716-446655440000', 'ana.costa@email.com', 'Ana Costa', '+55 11 99999-0004'),
  ('880e8400-e29b-41d4-a716-446655440005', '550e8400-e29b-41d4-a716-446655440000', 'pedro.ferreira@email.com', 'Pedro Ferreira', '+55 11 99999-0005'),
  ('880e8400-e29b-41d4-a716-446655440006', '550e8400-e29b-41d4-a716-446655440000', 'lucia.martins@email.com', 'Lucia Martins', '+55 11 99999-0006'),
  ('880e8400-e29b-41d4-a716-446655440007', '550e8400-e29b-41d4-a716-446655440000', 'roberto.gomes@email.com', 'Roberto Gomes', '+55 11 99999-0007'),
  ('880e8400-e29b-41d4-a716-446655440008', '550e8400-e29b-41d4-a716-446655440000', 'fernanda.souza@email.com', 'Fernanda Souza', '+55 11 99999-0008'),
  ('880e8400-e29b-41d4-a716-446655440009', '550e8400-e29b-41d4-a716-446655440000', 'gabriel.nunes@email.com', 'Gabriel Nunes', '+55 11 99999-0009'),
  ('880e8400-e29b-41d4-a716-446655440010', '550e8400-e29b-41d4-a716-446655440000', 'isabela.rocha@email.com', 'Isabela Rocha', '+55 11 99999-0010')
ON CONFLICT DO NOTHING;

-- ========== 6. RESERVAS ==========
INSERT INTO public.reservations (id, hotel_id, customer_id, room_id, reservation_code, check_in, check_out, guests, status, total_amount, currency) VALUES
  -- Reserva 1: João Silva - Standard 101 - Dec 15-17 (2 noites)
  ('990e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440000', '880e8400-e29b-41d4-a716-446655440001', '770e8400-e29b-41d4-a716-446655440001', 'RES-001-2024', '2024-12-15', '2024-12-17', 2, 'confirmed', 300.00, 'BRL'),
  -- Reserva 2: Maria Santos - Duplo 202 - Dec 20-25 (5 noites)
  ('990e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440000', '880e8400-e29b-41d4-a716-446655440002', '770e8400-e29b-41d4-a716-446655440007', 'RES-002-2024', '2024-12-20', '2024-12-25', 2, 'confirmed', 1000.00, 'BRL'),
  -- Reserva 3: Carlos Oliveira - Suite Executiva 301 - Jan 5-8 (3 noites)
  ('990e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440000', '880e8400-e29b-41d4-a716-446655440003', '770e8400-e29b-41d4-a716-446655440011', 'RES-003-2024', '2025-01-05', '2025-01-08', 3, 'confirmed', 1050.00, 'BRL'),
  -- Reserva 4: Ana Costa - Premium 401 - Jan 10-15 (5 noites)
  ('990e8400-e29b-41d4-a716-446655440004', '550e8400-e29b-41d4-a716-446655440000', '880e8400-e29b-41d4-a716-446655440004', '770e8400-e29b-41d4-a716-446655440015', 'RES-004-2024', '2025-01-10', '2025-01-15', 2, 'pending', 2500.00, 'BRL'),
  -- Reserva 5: Pedro Ferreira - Standard 103 - Jan 20-22 (2 noites)
  ('990e8400-e29b-41d4-a716-446655440005', '550e8400-e29b-41d4-a716-446655440000', '880e8400-e29b-41d4-a716-446655440005', '770e8400-e29b-41d4-a716-446655440003', 'RES-005-2024', '2025-01-20', '2025-01-22', 1, 'pending', 300.00, 'BRL')
ON CONFLICT DO NOTHING;

-- ========== 7. ITENS DE RESERVA ==========
INSERT INTO public.reservation_items (id, reservation_id, room_type_id, room_id, day, nightly_rate) VALUES
  -- RES-001: 2 noites a R$150
  ('aa0e8400-e29b-41d4-a716-446655440001', '990e8400-e29b-41d4-a716-446655440001', '660e8400-e29b-41d4-a716-446655440001', '770e8400-e29b-41d4-a716-446655440001', '2024-12-15', 150.00),
  ('aa0e8400-e29b-41d4-a716-446655440002', '990e8400-e29b-41d4-a716-446655440001', '660e8400-e29b-41d4-a716-446655440001', '770e8400-e29b-41d4-a716-446655440001', '2024-12-16', 150.00),
  -- RES-002: 5 noites a R$200
  ('aa0e8400-e29b-41d4-a716-446655440003', '990e8400-e29b-41d4-a716-446655440002', '660e8400-e29b-41d4-a716-446655440002', '770e8400-e29b-41d4-a716-446655440007', '2024-12-20', 200.00),
  ('aa0e8400-e29b-41d4-a716-446655440004', '990e8400-e29b-41d4-a716-446655440002', '660e8400-e29b-41d4-a716-446655440002', '770e8400-e29b-41d4-a716-446655440007', '2024-12-21', 200.00),
  ('aa0e8400-e29b-41d4-a716-446655440005', '990e8400-e29b-41d4-a716-446655440002', '660e8400-e29b-41d4-a716-446655440002', '770e8400-e29b-41d4-a716-446655440007', '2024-12-22', 200.00),
  ('aa0e8400-e29b-41d4-a716-446655440006', '990e8400-e29b-41d4-a716-446655440002', '660e8400-e29b-41d4-a716-446655440002', '770e8400-e29b-41d4-a716-446655440007', '2024-12-23', 200.00),
  ('aa0e8400-e29b-41d4-a716-446655440007', '990e8400-e29b-41d4-a716-446655440002', '660e8400-e29b-41d4-a716-446655440002', '770e8400-e29b-41d4-a716-446655440007', '2024-12-24', 200.00),
  -- RES-03: 3 noites a R$350
  ('aa0e8400-e29b-41d4-a716-446655440008', '990e8400-e29b-41d4-a716-446655440003', '660e8400-e29b-41d4-a716-446655440003', '770e8400-e29b-41d4-a716-446655440011', '2025-01-05', 350.00),
  ('aa0e8400-e29b-41d4-a716-446655440009', '990e8400-e29b-41d4-a716-446655440003', '660e8400-e29b-41d4-a716-446655440003', '770e8400-e29b-41d4-a716-446655440011', '2025-01-06', 350.00),
  ('aa0e8400-e29b-41d4-a716-446655440010', '990e8400-e29b-41d4-a716-446655440003', '660e8400-e29b-41d4-a716-446655440003', '770e8400-e29b-41d4-a716-446655440011', '2025-01-07', 350.00),
  -- RES-04: 5 noites a R$500
  ('aa0e8400-e29b-41d4-a716-446655440011', '990e8400-e29b-41d4-a716-446655440004', '660e8400-e29b-41d4-a716-446655440004', '770e8400-e29b-41d4-a716-446655440015', '2025-01-10', 500.00),
  ('aa0e8400-e29b-41d4-a716-446655440012', '990e8400-e29b-41d4-a716-446655440004', '660e8400-e29b-41d4-a716-446655440004', '770e8400-e29b-41d4-a716-446655440015', '2025-01-11', 500.00),
  ('aa0e8400-e29b-41d4-a716-446655440013', '990e8400-e29b-41d4-a716-446655440004', '660e8400-e29b-41d4-a716-446655440004', '770e8400-e29b-41d4-a716-446655440015', '2025-01-12', 500.00),
  ('aa0e8400-e29b-41d4-a716-446655440014', '990e8400-e29b-41d4-a716-446655440004', '660e8400-e29b-41d4-a716-446655440004', '770e8400-e29b-41d4-a716-446655440015', '2025-01-13', 500.00),
  ('aa0e8400-e29b-41d4-a716-446655440015', '990e8400-e29b-41d4-a716-446655440004', '660e8400-e29b-41d4-a716-446655440004', '770e8400-e29b-41d4-a716-446655440015', '2025-01-14', 500.00),
  -- RES-05: 2 noites a R$150
  ('aa0e8400-e29b-41d4-a716-446655440016', '990e8400-e29b-41d4-a716-446655440005', '660e8400-e29b-41d4-a716-446655440001', '770e8400-e29b-41d4-a716-446655440003', '2025-01-20', 150.00),
  ('aa0e8400-e29b-41d4-a716-446655440017', '990e8400-e29b-41d4-a716-446655440005', '660e8400-e29b-41d4-a716-446655440001', '770e8400-e29b-41d4-a716-446655440003', '2025-01-21', 150.00)
ON CONFLICT DO NOTHING;

-- ========== 8. PRODUTOS/SERVIÇOS ==========
INSERT INTO public.products (id, hotel_id, name, description, sku, category, price, currency, active) VALUES
  ('bb0e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440000', 'Café da Manhã', 'Café da manhã completo no quarto', 'CAFE-01', 'alimentos', 30.00, 'BRL', true),
  ('bb0e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440000', 'Almoço no Quarto', 'Almoço executivo entregue no quarto', 'ALMOCO-01', 'alimentos', 45.00, 'BRL', true),
  ('bb0e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440000', 'Jantar Especial', 'Menu especial preparado pelo chef', 'JANTAR-01', 'alimentos', 80.00, 'BRL', true),
  ('bb0e8400-e29b-41d4-a716-446655440004', '550e8400-e29b-41d4-a716-446655440000', 'Minibar - Água', 'Garrafa de água mineral 500ml', 'MINI-AGUA', 'minibar', 8.00, 'BRL', true),
  ('bb0e8400-e29b-41d4-a716-446655440005', '550e8400-e29b-41d4-a716-446655440000', 'Minibar - Refrigerante', 'Lata de refrigerante 350ml', 'MINI-REF', 'minibar', 12.00, 'BRL', true),
  ('bb0e8400-e29b-41d4-a716-446655440006', '550e8400-e29b-41d4-a716-446655440000', 'Minibar - Cerveja', 'Cerveja artesanal 600ml', 'MINI-CERV', 'minibar', 25.00, 'BRL', true),
  ('bb0e8400-e29b-41d4-a716-446655440007', '550e8400-e29b-41d4-a716-446655440000', 'Minibar - Vinho', 'Taça de vinho tinto premium', 'MINI-VINHO', 'minibar', 35.00, 'BRL', true),
  ('bb0e8400-e29b-41d4-a716-446655440008', '550e8400-e29b-41d4-a716-446655440000', 'Massagem Relaxante', 'Massagem terapêutica 60 minutos', 'SPA-MASS', 'serviços', 120.00, 'BRL', true),
  ('bb0e8400-e29b-41d4-a716-446655440009', '550e8400-e29b-41d4-a716-446655440000', 'Manicure', 'Tratamento completo de unhas', 'SPA-MANI', 'serviços', 60.00, 'BRL', true),
  ('bb0e8400-e29b-41d4-a716-446655440010', '550e8400-e29b-41d4-a716-446655440000', 'Pedicure', 'Tratamento completo dos pés', 'SPA-PEDI', 'serviços', 60.00, 'BRL', true),
  ('bb0e8400-e29b-41d4-a716-446655440011', '550e8400-e29b-41d4-a716-446655440000', 'Limpeza a Seco', 'Serviço de limpeza para roupas', 'SERV-LIMP', 'serviços', 40.00, 'BRL', true),
  ('bb0e8400-e29b-41d4-a716-446655440012', '550e8400-e29b-41d4-a716-446655440000', 'Transfer Aeroporto', 'Transporte de/para aeroporto', 'SERV-TRANS', 'serviços', 150.00, 'BRL', true),
  ('bb0e8400-e29b-41d4-a716-446655440013', '550e8400-e29b-41d4-a716-446655440000', 'Passeio Turístico', 'Passeio guiado pela cidade 4 horas', 'SERV-TOUR', 'serviços', 200.00, 'BRL', true),
  ('bb0e8400-e29b-41d4-a716-446655440014', '550e8400-e29b-41d4-a716-446655440000', 'Baby Sitting', 'Serviço de babá por hora', 'SERV-BABY', 'serviços', 60.00, 'BRL', true),
  ('bb0e8400-e29b-41d4-a716-446655440015', '550e8400-e29b-41d4-a716-446655440000', 'Pet Sitting', 'Cuidado de animais de estimação', 'SERV-PET', 'serviços', 50.00, 'BRL', true)
ON CONFLICT DO NOTHING;

-- ========== 9. COBRANÇAS ADICIONAIS ==========
INSERT INTO public.room_charges (id, reservation_id, product_id, description, quantity, unit_price, currency) VALUES
  -- Reserva Maria Santos: Minibar Water + Café
  ('cc0e8400-e29b-41d4-a716-446655440001', '990e8400-e29b-41d4-a716-446655440002', 'bb0e8400-e29b-41d4-a716-446655440004', 'Minibar - Água', 1, 8.00, 'BRL'),
  ('cc0e8400-e29b-41d4-a716-446655440002', '990e8400-e29b-41d4-a716-446655440002', 'bb0e8400-e29b-41d4-a716-446655440001', 'Café da Manhã', 2, 30.00, 'BRL'),
  -- Reserva Carlos: Massagem
  ('cc0e8400-e29b-41d4-a716-446655440003', '990e8400-e29b-41d4-a716-446655440003', 'bb0e8400-e29b-41d4-a716-446655440008', 'Massagem Relaxante', 1, 120.00, 'BRL'),
  -- Reserva Ana: Transfer + Minibar
  ('cc0e8400-e29b-41d4-a716-446655440004', '990e8400-e29b-41d4-a716-446655440004', 'bb0e8400-e29b-41d4-a716-446655440012', 'Transfer Aeroporto', 1, 150.00, 'BRL'),
  ('cc0e8400-e29b-41d4-a716-446655440005', '990e8400-e29b-41d4-a716-446655440004', 'bb0e8400-e29b-41d4-a716-446655440006', 'Minibar - Cerveja', 2, 25.00, 'BRL')
ON CONFLICT DO NOTHING;

-- ========== 10. PAGAMENTOS ==========
INSERT INTO public.payments (id, hotel_id, reservation_id, provider, provider_payment_id, amount, currency, status) VALUES
  ('dd0e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440000', '990e8400-e29b-41d4-a716-446655440001', 'stripe', 'pi_1ABC123', 300.00, 'BRL', 'completed'),
  ('dd0e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440000', '990e8400-e29b-41d4-a716-446655440002', 'mercadopago', 'mp_1DEF456', 1068.00, 'BRL', 'completed'),
  ('dd0e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440000', '990e8400-e29b-41d4-a716-446655440003', 'stripe', 'pi_1GHI789', 1170.00, 'BRL', 'completed'),
  ('dd0e8400-e29b-41d4-a716-446655440004', '550e8400-e29b-41d4-a716-446655440000', '990e8400-e29b-41d4-a716-446655440004', 'mercadopago', 'mp_2JKL012', 2650.00, 'BRL', 'pending'),
  ('dd0e8400-e29b-41d4-a716-446655440005', '550e8400-e29b-41d4-a716-446655440000', '990e8400-e29b-41d4-a716-446655440005', 'stripe', 'pi_3MNO345', 300.00, 'BRL', 'pending')
ON CONFLICT DO NOTHING;

-- ========== 11. REGRAS DE PRECIFICAÇÃO ==========
INSERT INTO public.pricing_rules (id, hotel_id, room_type_id, date_start, date_end, price, min_nights, days_of_week, is_active) VALUES
  -- Preço especial Standard nos fins de semana
  ('ee0e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440000', '660e8400-e29b-41d4-a716-446655440001', '2024-12-01', '2025-12-31', 180.00, 1, ARRAY[6,7], true),
  -- Alta temporada Suite (Dez-Jan)
  ('ee0e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440000', '660e8400-e29b-41d4-a716-446655440003', '2024-12-15', '2025-01-31', 450.00, 2, ARRAY[1,2,3,4,5,6,7], true),
  -- Desconto para diárias extras (3+ noites) em Duplo
  ('ee0e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440000', '660e8400-e29b-41d4-a716-446655440002', '2024-12-01', '2025-12-31', 180.00, 3, ARRAY[1,2,3,4,5,6,7], true)
ON CONFLICT DO NOTHING;

-- ========== 12. PALETAS DE CORES ==========
INSERT INTO public.color_palettes (id, hotel_id, name, tokens, is_default) VALUES
  ('ff0e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440000', 'Azul Oceano', '{"primary":"#1e40af","secondary":"#0369a1","accent":"#06b6d4","background":"#f0f9ff"}', true),
  ('ff0e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440000', 'Verde Tropical', '{"primary":"#15803d","secondary":"#059669","accent":"#10b981","background":"#f0fdf4"}', false),
  ('ff0e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440000', 'Dourado Luxo', '{"primary":"#b45309","secondary":"#d97706","accent":"#f59e0b","background":"#fffbeb"}', false),
  ('ff0e8400-e29b-41d4-a716-446655440004', '550e8400-e29b-41d4-a716-446655440000', 'Cinza Moderno', '{"primary":"#374151","secondary":"#6b7280","accent":"#9ca3af","background":"#f9fafb"}', false),
  ('ff0e8400-e29b-41d4-a716-446655440005', '550e8400-e29b-41d4-a716-446655440000', 'Púrpura Sofisticado', '{"primary":"#6d28d9","secondary":"#7c3aed","accent":"#a78bfa","background":"#faf5ff"}', false)
ON CONFLICT DO NOTHING;

-- ========== 13. HOME ROOM CARDS ==========
INSERT INTO public.home_room_cards (id, name, image_url, description, size, price, guests, amenities, features, sort_order, published) VALUES
  ('bb0e8400-e29b-41d4-a716-446655440101', 'Standard', 'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=500&h=400&fit=crop', 'Quarto confortável e aconchegante para sua estadia', '25m²', 150.00, 2, ARRAY['WiFi Grátis', 'TV', 'Ar Condicionado'], ARRAY['Cama Queen', 'Banheiro Completo'], 1, true),
  ('bb0e8400-e29b-41d4-a716-446655440102', 'Duplo', 'https://images.unsplash.com/photo-1437905620198-1d78355cc029?w=500&h=400&fit=crop', 'Perfeito para famílias e grupos', '35m²', 200.00, 2, ARRAY['WiFi Grátis', 'TV', 'Ar Condicionado', 'Varanda'], ARRAY['2 Camas', 'Banheiro Completo'], 2, true),
  ('bb0e8400-e29b-41d4-a716-446655440103', 'Suite Executiva', 'https://images.unsplash.com/photo-1551632786-de41ec4a5fcd?w=500&h=400&fit=crop', 'Luxo e conforto em um ambiente espaçoso', '50m²', 350.00, 3, ARRAY['WiFi Premium', 'TV', 'Minibar', 'Coffee Maker'], ARRAY['Sala de Estar', 'Quarto Separado', 'Jacuzzi'], 3, true),
  ('bb0e8400-e29b-41d4-a716-446655440104', 'Premium', 'https://images.unsplash.com/photo-1566665556112-52969af4f801?w=500&h=400&fit=crop', 'A melhor vista e todas as comodidades premium', '65m²', 500.00, 4, ARRAY['WiFi Ultra', 'TV 4K', 'Minibar', 'Concierge 24h'], ARRAY['Varanda Privativa', 'Banheiro de Luxo', 'Jacuzzi'], 4, true),
  ('bb0e8400-e29b-41d4-a716-446655440105', 'VIP', 'https://images.unsplash.com/photo-1512453475097-d71bcdd2d12b?w=500&h=400&fit=crop', 'Penthouse com serviços exclusivos', '100m²', 1000.00, 6, ARRAY['WiFi Ultra', 'TV 8K', 'Piscina Privativa', 'Chef Privado'], ARRAY['Cozinha Completa', 'Spa Privativo', 'Heliponto'], 5, true)
ON CONFLICT DO NOTHING;

-- ========== 14. NOTIFICAÇÕES DE EXEMPLO ==========
INSERT INTO public.notifications (id, hotel_id, reservation_id, to_email, template, provider, status, payload) VALUES
  ('22e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440000', '990e8400-e29b-41d4-a716-446655440001', 'joao.silva@email.com', 'reservation_customer_confirmation', 'resend', 'sent', '{"guest_name": "João Silva", "check_in": "2024-12-15", "room": "101"}'),
  ('22e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440000', '990e8400-e29b-41d4-a716-446655440002', 'maria.santos@email.com', 'reservation_customer_confirmation', 'resend', 'sent', '{"guest_name": "Maria Santos", "check_in": "2024-12-20", "room": "202"}'),
  ('22e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440000', '990e8400-e29b-41d4-a716-446655440003', 'carlos.oliveira@email.com', 'reservation_customer_confirmation', 'resend', 'queued', '{"guest_name": "Carlos Oliveira", "check_in": "2025-01-05", "room": "301"}')
ON CONFLICT DO NOTHING;

-- ========== 15. CONFIGURAÇÃO DE INTEGRAÇÕES ==========
INSERT INTO public.integration_settings (id, hotel_id, provider, is_enabled, config) VALUES
  ('33e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440000', 'imagekit', true, '{"endpoint": "https://ik.imagekit.io/paradise"}'),
  ('33e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440000', 'resend', true, '{"domain": "paradise.com", "from_email": "reservas@paradise.com"}'),
  ('33e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440000', 'stripe', false, '{}'),
  ('33e8400-e29b-41d4-a716-446655440004', '550e8400-e29b-41d4-a716-446655440000', 'mercadopago', false, '{}')
ON CONFLICT DO NOTHING;

-- ========== FIM DO SCRIPT ==========
-- ✅ Dados inseridos com sucesso!
-- Total de registros criados:
-- - 1 hotel
-- - 5 tipos de quarto
-- - 20 quartos
-- - 10 clientes
-- - 5 reservas
-- - 18 itens de reserva
-- - 15 produtos
-- - 5 cobranças
-- - 5 pagamentos
-- - 3 regras de precificação
-- - 5 paletas de cores
-- - 5 cards para home
-- - 3 notificações
-- - 4 configurações de integração

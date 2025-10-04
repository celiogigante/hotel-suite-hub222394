-- Migrar dados do Hotel Demo para Hotel Brasil (exceto integration_settings duplicada)

-- Deletar integration_settings duplicada do hotel antigo
DELETE FROM integration_settings 
WHERE hotel_id = '14b52320-fbc2-4171-a283-78459767a780';

-- Customers
UPDATE customers 
SET hotel_id = 'a6885c18-44f5-4507-972e-df5581073320' 
WHERE hotel_id = '14b52320-fbc2-4171-a283-78459767a780';

-- Hotel Settings (mesclar ou substituir)
-- Vamos deletar a antiga e manter a atual
DELETE FROM hotel_settings 
WHERE hotel_id = '14b52320-fbc2-4171-a283-78459767a780';

-- Notifications
UPDATE notifications 
SET hotel_id = 'a6885c18-44f5-4507-972e-df5581073320' 
WHERE hotel_id = '14b52320-fbc2-4171-a283-78459767a780';

-- Pricing Rules
UPDATE pricing_rules 
SET hotel_id = 'a6885c18-44f5-4507-972e-df5581073320' 
WHERE hotel_id = '14b52320-fbc2-4171-a283-78459767a780';

-- Products
UPDATE products 
SET hotel_id = 'a6885c18-44f5-4507-972e-df5581073320' 
WHERE hotel_id = '14b52320-fbc2-4171-a283-78459767a780';

-- Reservations
UPDATE reservations 
SET hotel_id = 'a6885c18-44f5-4507-972e-df5581073320' 
WHERE hotel_id = '14b52320-fbc2-4171-a283-78459767a780';
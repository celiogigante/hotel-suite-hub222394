-- Atualizar quartos e tipos de quartos para o Hotel Brasil ativo
UPDATE room_types 
SET hotel_id = 'a6885c18-44f5-4507-972e-df5581073320' 
WHERE hotel_id = '14b52320-fbc2-4171-a283-78459767a780';

UPDATE rooms 
SET hotel_id = 'a6885c18-44f5-4507-972e-df5581073320' 
WHERE hotel_id = '14b52320-fbc2-4171-a283-78459767a780';
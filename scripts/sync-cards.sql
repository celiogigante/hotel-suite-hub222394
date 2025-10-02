-- Sync home_room_cards with room_types: ensure one card per room_type (by name), update price/description
BEGIN;

-- Update existing cards where name matches a room_type
UPDATE public.home_room_cards hc
SET price = rt.base_price,
    description = COALESCE(rt.description, hc.description),
    guests = rt.max_guests,
    updated_at = now()
FROM public.room_types rt
WHERE hc.name = rt.name
  AND rt.hotel_id = (SELECT id FROM public.hotels WHERE slug='hotel-demo' LIMIT 1);

-- Insert cards for room_types that don't have a card yet
INSERT INTO public.home_room_cards (name, price, image_url, description, size, guests, amenities, features, published, sort_order, created_at, updated_at)
SELECT rt.name, rt.base_price, COALESCE((rt.images->>0),'')::text, COALESCE(rt.description,''), '', rt.max_guests, COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(rt.amenities) AS x), ARRAY[]::text[]), ARRAY[]::text[], rt.published, 0, now(), now()
FROM public.room_types rt
WHERE rt.hotel_id = (SELECT id FROM public.hotels WHERE slug='hotel-demo' LIMIT 1)
  AND NOT EXISTS (SELECT 1 FROM public.home_room_cards hc WHERE hc.name = rt.name);

-- Remove duplicate cards keeping the most recently updated per name
DELETE FROM public.home_room_cards
WHERE id IN (
  SELECT id FROM (
    SELECT id, ROW_NUMBER() OVER (PARTITION BY name ORDER BY updated_at DESC, created_at DESC) AS rn
    FROM public.home_room_cards
    WHERE hotel_id IS NULL OR hotel_id = (SELECT id FROM public.hotels WHERE slug='hotel-demo' LIMIT 1)
  ) t WHERE t.rn > 1
);

COMMIT;

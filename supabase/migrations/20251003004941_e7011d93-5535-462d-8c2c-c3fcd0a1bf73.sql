-- Melhorar tabela de produtos com categorias e tipo
ALTER TABLE products 
ADD COLUMN IF NOT EXISTS product_type text DEFAULT 'product' CHECK (product_type IN ('product', 'service')),
ADD COLUMN IF NOT EXISTS image_url text;

-- Criar tabela de categorias de produtos
CREATE TABLE IF NOT EXISTS product_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id uuid NOT NULL,
  name text NOT NULL,
  description text,
  sort_order integer DEFAULT 0,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- RLS para product_categories
ALTER TABLE product_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY p_product_categories_admin_write ON product_categories
  FOR ALL USING (is_hotel_admin(hotel_id))
  WITH CHECK (is_hotel_admin(hotel_id));

CREATE POLICY p_product_categories_select_public ON product_categories
  FOR SELECT USING (is_active = true);

-- Trigger para updated_at
CREATE TRIGGER set_product_categories_updated_at
  BEFORE UPDATE ON product_categories
  FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp();

-- Adicionar índices
CREATE INDEX IF NOT EXISTS idx_product_categories_hotel ON product_categories(hotel_id);
CREATE INDEX IF NOT EXISTS idx_products_hotel_category ON products(hotel_id, category);
CREATE INDEX IF NOT EXISTS idx_notifications_hotel_status ON notifications(hotel_id, status);
CREATE INDEX IF NOT EXISTS idx_notifications_template ON notifications(template);
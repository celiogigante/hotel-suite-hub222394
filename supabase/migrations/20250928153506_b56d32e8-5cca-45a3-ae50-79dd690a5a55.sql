-- Insert admin role for the current user
INSERT INTO user_roles (user_id, hotel_id, role)
SELECT 'cc141dbd-1eed-40d3-b1cc-33283ce2ea70'::uuid, 
       h.id, 
       'admin'::user_role
FROM hotels h
WHERE h.is_active = true
ON CONFLICT (user_id, hotel_id) DO NOTHING;

-- Also update the user's app_metadata to include the admin role for JWT claims
-- This will be handled by a trigger or can be set manually in the auth dashboard
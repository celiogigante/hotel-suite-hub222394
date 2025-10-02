API Edge Functions — client wrappers and examples

This project exposes Supabase Edge Functions for room-types, rooms, products, reservations, checkin and charges.

Client wrappers
- File: src/lib/functionsApi.ts
- Use the exported functions (getRoomTypes, createRoomType, getRooms, createRoom, getProducts, createProduct, getReservations, createReservationFn, doCheckin, doCheckout, getCharges, addCharge).

How the wrappers call functions
- They derive the functions host from SUPABASE_URL and call the deployed endpoints under /functions/v1.

Quick curl examples

1) List room types (optionally for a hotel):

curl -s "${SUPABASE_URL_REPLACE}.functions.supabase.co/functions/v1/room-types?hotel_id=HOTEL_ID"

2) Create a room type (POST):

curl -X POST \
  -H "Content-Type: application/json" \
  -d '{"hotel_id":"HOTEL_ID","name":"Standard","price":120}' \
  "${SUPABASE_URL_REPLACE}.functions.supabase.co/functions/v1/room-types"

3) Create a reservation (POST):

curl -X POST -H "Content-Type: application/json" -d '{"hotel_id":"HOTEL_ID","customer_name":"Fulano","customer_email":"a@b.com","check_in":"2025-10-10","check_out":"2025-10-12","guests":2,"total":240}' "${SUPABASE_URL_REPLACE}.functions.supabase.co/functions/v1/reservations"

4) Checkin (POST):

curl -X POST -H "Content-Type: application/json" -d '{"reservation_id":"RES_ID","action":"checkin","room_id":"ROOM_ID"}' "${SUPABASE_URL_REPLACE}.functions.supabase.co/functions/v1/checkin"

5) Add charge (POST):

curl -X POST -H "Content-Type: application/json" -d '{"reservation_id":"RES_ID","product_id":"PROD_ID","unit_price":25,"quantity":2}' "${SUPABASE_URL_REPLACE}.functions.supabase.co/functions/v1/charges"

Notes
- Replace ${SUPABASE_URL_REPLACE} with your project's base (example: tlwgkminerwzypaaypvy). For convenience, the wrappers in src/lib/functionsApi.ts already compute the correct functions host using the SUPABASE_URL in src/integrations/supabase/client.ts.
- If your functions are under a different base or path, adjust the URL accordingly.

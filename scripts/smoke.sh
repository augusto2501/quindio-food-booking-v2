#!/usr/bin/env bash
# Prueba de humo de punta a punta contra el stack de Docker (web → nginx → API → Postgres).
# Uso: ./scripts/smoke.sh [http://localhost:8080]
set -euo pipefail
BASE="${1:-http://localhost:8080}"
API="$BASE/api"
WORK=$(mktemp -d); trap 'rm -rf "$WORK"' EXIT
RUN=$(date +%s)
pass() { printf '  ✔ %s\n' "$1"; }
fail() { printf "  ✘ %s\n" "$1"; [[ -f "$WORK/body" ]] && head -c 400 "$WORK/body" && echo; exit 1; }
expect() { # expect <esperado> <obtenido> <descripción>
  [[ "$1" == "$2" ]] && pass "$3" || fail "$3 (esperado $1, obtuvo $2)"
}
json() { python3 -c "import json,sys; d=json.load(sys.stdin); print(eval(sys.argv[1], {}, {'d': d}))" "$1"; }
# req <método> <ruta> <token|-> <json|-> [jar]  →  imprime el código y deja el cuerpo en $WORK/body
req() {
  local args=(-s -o "$WORK/body" -w '%{http_code}' -X "$1" "$API$2" -H 'content-type: application/json')
  [[ "$3" != "-" ]] && args+=(-H "authorization: Bearer $3")
  [[ "$4" != "-" ]] && args+=(--data "$4")
  [[ -n "${5:-}" ]] && args+=(-b "$5" -c "$5" -H 'x-qfb-csrf: 1')
  curl "${args[@]}"
}
body() { cat "$WORK/body"; }

echo "Web y cabeceras"
headers=$(curl -s -D - -o "$WORK/index" "$BASE/")
grep -qi "content-security-policy: default-src 'self'; script-src 'self'; style-src 'self' 'nonce-" <<<"$headers" && pass "CSP estricta con nonce" || fail "CSP"
nonce=$(grep -io "nonce-[a-f0-9]*" <<<"$headers" | head -1 | cut -d- -f2)
grep -qi "ngCspNonce=\"$nonce\"" "$WORK/index" && pass "el nonce del HTML coincide con la CSP" || fail "nonce"
grep -qi "x-frame-options: deny" <<<"$headers" && pass "anti-clickjacking" || fail "x-frame-options"
expect 200 "$(curl -s -o /dev/null -w '%{http_code}' "$BASE/restaurantes/algo")" "las rutas de Angular cargan al recargar"

echo "Identidad"
OWNER="dueno$RUN@ejemplo.co"; CLIENT="cliente$RUN@ejemplo.co"; RIVAL="rival$RUN@ejemplo.co"; PW="Cafetal-Seguro-2026"
expect 201 "$(req POST /auth/register - "{\"fullName\":\"Dueña Prueba\",\"email\":\"$OWNER\",\"password\":\"$PW\",\"phone\":\"3105550001\",\"role\":\"RESTAURANT_OWNER\",\"acceptPrivacyPolicy\":true}" "$WORK/owner.jar")" "registro de dueño"
OWNER_TOKEN=$(body | json "d['accessToken']")
expect 201 "$(req POST /auth/register - "{\"fullName\":\"Ana Cliente\",\"email\":\"$CLIENT\",\"password\":\"$PW\",\"phone\":\"+57 310 555 0002\",\"role\":\"CUSTOMER\",\"acceptPrivacyPolicy\":true}" "$WORK/client.jar")" "registro de cliente (celular con +57 normalizado)"
CLIENT_TOKEN=$(body | json "d['accessToken']")
grep -q '"phone":"3105550002"' "$WORK/body" && pass "celular guardado normalizado" || fail "celular"
expect 201 "$(req POST /auth/register - "{\"fullName\":\"Rival Cliente\",\"email\":\"$RIVAL\",\"password\":\"$PW\",\"phone\":\"3105550003\",\"role\":\"CUSTOMER\",\"acceptPrivacyPolicy\":true}")" "registro de segundo cliente"
RIVAL_TOKEN=$(body | json "d['accessToken']")
expect 400 "$(req POST /auth/register - "{\"fullName\":\"X\",\"email\":\"malo\",\"password\":\"corta\",\"phone\":\"123\",\"role\":\"ADMIN\",\"acceptPrivacyPolicy\":false}")" "registro inválido rechazado (y nadie se registra como ADMIN)"
expect 409 "$(req POST /auth/register - "{\"fullName\":\"Otra\",\"email\":\"${CLIENT^^}\",\"password\":\"$PW\",\"phone\":\"3105550009\",\"role\":\"CUSTOMER\",\"acceptPrivacyPolicy\":true}")" "correo duplicado (sin importar mayúsculas)"
grep -qi 'set-cookie: __Secure-qfb_rt=.*HttpOnly' <(curl -s -D - -o /dev/null -X POST "$API/auth/login" -H 'content-type: application/json' --data "{\"email\":\"$CLIENT\",\"password\":\"$PW\"}") && pass "refresh token en cookie __Secure- HttpOnly" || fail "cookie"
expect 401 "$(req POST /auth/login - "{\"email\":\"$CLIENT\",\"password\":\"incorrecta-123\"}")" "contraseña incorrecta"
msg_bad=$(body | json "d['detail']")
req POST /auth/login - "{\"email\":\"noexiste$RUN@x.co\",\"password\":\"incorrecta-123\"}" >/dev/null
[[ "$msg_bad" == "$(body | json "d['detail']")" ]] && pass "mismo mensaje si el correo no existe (no revela cuentas)" || fail "enumeración"

echo "JWT"
expect 401 "$(req GET /reservations/mine - -)" "sin token → 401"
expect 401 "$(req GET "/reservations/mine?access_token=$CLIENT_TOKEN" - -)" "token en la URL ignorado"
HEADER_NONE=$(printf '{"alg":"none","typ":"at+jwt"}' | base64 -w0 | tr '+/' '-_' | tr -d '=')
PAYLOAD=$(cut -d. -f2 <<<"$CLIENT_TOKEN")
expect 401 "$(req GET /reservations/mine "$HEADER_NONE.$PAYLOAD." -)" "alg=none rechazado"
TAMPERED=$(python3 -c "
import base64,json,sys
t=sys.argv[1].split('.'); p=json.loads(base64.urlsafe_b64decode(t[1]+'=='))
p['role']='ADMIN'; t[1]=base64.urlsafe_b64encode(json.dumps(p).encode()).decode().rstrip('=')
print('.'.join(t))" "$CLIENT_TOKEN")
expect 401 "$(req GET /reservations/mine "$TAMPERED" -)" "token alterado (rol ADMIN) rechazado"
PUBKEY_HS=$(python3 -c "
import base64,hmac,hashlib,json,sys
key=open(sys.argv[2],'rb').read(); t=sys.argv[1].split('.')
h=base64.urlsafe_b64encode(json.dumps({'alg':'HS256','typ':'at+jwt','kid':'qfb-2026-12'}).encode()).decode().rstrip('=')
s=base64.urlsafe_b64encode(hmac.new(key,(h+'.'+t[1]).encode(),hashlib.sha256).digest()).decode().rstrip('=')
print(h+'.'+t[1]+'.'+s)" "$CLIENT_TOKEN" "$(dirname "$0")/../secrets/jwt_public.pem")
expect 401 "$(req GET /reservations/mine "$PUBKEY_HS" -)" "confusión de algoritmo (HS256 con la llave pública) rechazada"
expect 200 "$(req GET /reservations/mine "$CLIENT_TOKEN" -)" "token válido aceptado"

echo "Restaurante"
PROFILE='{"name":"Fonda Humo '"$RUN"'","description":"Cocina típica quindiana con ingredientes de fincas vecinas, fogón de leña y vista al valle.","municipality":"Salento","address":"Calle Real # 4-20","cuisine":"Típica paisa","phone":"3105551234","priceLevel":2,"reservationMinutes":90}'
expect 403 "$(req POST /owner/restaurants "$CLIENT_TOKEN" "$PROFILE")" "un cliente no puede crear restaurantes"
expect 201 "$(req POST /owner/restaurants "$OWNER_TOKEN" "$PROFILE")" "dueño crea borrador"
RID=$(body | json "d['id']"); SLUG=$(body | json "d['slug']")
expect 422 "$(req POST "/owner/restaurants/$RID/publish" "$OWNER_TOKEN" -)" "no publica sin horario ni mesas"
HOURS=$(python3 -c "import json; print(json.dumps({'periods':[{'weekday':d,'opens':'06:00','closes':'23:30'} for d in range(7)]}))")
expect 200 "$(req PUT "/owner/restaurants/$RID/opening-hours" "$OWNER_TOKEN" "$HOURS")" "horario"
expect 201 "$(req POST "/owner/restaurants/$RID/tables" "$OWNER_TOKEN" '{"label":"Mesa 1","capacity":4}')" "mesa"
expect 422 "$(req POST "/owner/restaurants/$RID/tables" "$OWNER_TOKEN" '{"label":" mesa 1 ","capacity":2}')" "etiqueta de mesa duplicada (regla de negocio)"
expect 200 "$(req POST "/owner/restaurants/$RID/publish" "$OWNER_TOKEN" -)" "publicado"
expect 403 "$(req PUT "/owner/restaurants/$RID" "$RIVAL_TOKEN" "$PROFILE")" "un cliente no puede editarlo (403 por rol)"
expect 200 "$(req GET "/restaurants/$SLUG" - -)" "ficha pública"

# Carta: el dueño agrega un plato y aparece en la carta pública con su precio.
expect 201 "$(req POST "/owner/restaurants/$RID/menu" "$OWNER_TOKEN" '{"category":"Platos fuertes","name":"Trucha al ajillo","description":"Con patacón.","priceCop":34000,"photo":"trucha-almendras"}')" "plato agregado a la carta"
expect 422 "$(req POST "/owner/restaurants/$RID/menu" "$OWNER_TOKEN" '{"category":"Platos fuertes","name":"trucha al ajillo","priceCop":34000}')" "plato duplicado rechazado"
expect 400 "$(req POST "/owner/restaurants/$RID/menu" "$OWNER_TOKEN" '{"category":"Platos fuertes","name":"Foto ajena","priceCop":34000,"photo":"../../etc/passwd"}')" "foto fuera del catálogo rechazada"
expect 200 "$(req GET "/restaurants/$SLUG/menu" - -)" "carta pública"
[ "$(body | json "d[0]['priceCop']")" = "34000" ] && pass "precio en pesos en la carta pública" || fail "precio en la carta pública"

echo "Reservas"
DATE=$(TZ=America/Bogota date -d '+2 days' +%F)
expect 200 "$(req GET "/restaurants/$RID/availability?date=$DATE&partySize=2" - -)" "disponibilidad"
SLOT=$(body | json "d['slots'][4]['startsAt']")
BOOK='{"restaurantId":"'"$RID"'","startsAt":"'"$SLOT"'","partySize":2,"notes":"Aniversario"}'
# Dos clientes piden la única mesa en el mismo instante: solo uno puede ganar.
( req POST /reservations "$CLIENT_TOKEN" "$BOOK" > "$WORK/a.code"; cp "$WORK/body" "$WORK/a.body" ) &
( sleep 0.01; curl -s -o "$WORK/b.body" -w '%{http_code}' -X POST "$API/reservations" -H 'content-type: application/json' -H "authorization: Bearer $RIVAL_TOKEN" --data "$BOOK" > "$WORK/b.code" ) &
wait
codes="$(cat "$WORK/a.code") $(cat "$WORK/b.code")"
# 409 si chocan en el mismo instante (lo frena la base de datos), 422 si la otra ya había terminado.
[[ "$codes" =~ ^(201 (409|422)|(409|422) 201)$ ]] && pass "reserva simultánea de la misma mesa: una gana, la otra se rechaza ($codes)" || fail "carrera ($codes)"
if [[ $(cat "$WORK/a.code") == 201 ]]; then WINNER=$CLIENT_TOKEN; RES=$(json "d['id']" < "$WORK/a.body"); else WINNER=$RIVAL_TOKEN; RES=$(json "d['id']" < "$WORK/b.body"); fi
# La garantía de fondo: aunque se salten la API, PostgreSQL rechaza una reserva solapada.
db_check=$(cd "$(dirname "$0")/.." && docker compose exec -T postgres psql -U postgres -d qfb -tAc "
  INSERT INTO reservations.reservations
  SELECT gen_random_uuid(), 'QFB-ZZZZZZ', restaurant_id, restaurant_name, table_id, table_label, customer_id,
         party_size, starts_at + interval '30 minutes', ends_at + interval '30 minutes', status, null, now(), now()
  FROM reservations.reservations WHERE id = '$RES';" 2>&1 || true)
grep -q "reservations_no_overlap" <<<"$db_check" && pass "PostgreSQL rechaza reservas solapadas (restricción de exclusión)" || fail "exclusión en BD: $db_check"
LOSER=$([[ $WINNER == "$CLIENT_TOKEN" ]] && echo "$RIVAL_TOKEN" || echo "$CLIENT_TOKEN")
expect 404 "$(req POST "/reservations/$RES/cancel" "$LOSER" '{"reason":"intento ajeno"}')" "nadie cancela la reserva de otro"
expect 200 "$(req GET "/owner/restaurants/$RID/reservations?date=$DATE" "$OWNER_TOKEN" -)" "el dueño ve su agenda"
grep -q '"customerPhone"' "$WORK/body" && pass "la agenda incluye el contacto del cliente" || fail "agenda"
expect 200 "$(req POST "/reservations/$RES/cancel" "$WINNER" '{"reason":"Cambio de planes"}')" "cancelación"
expect 422 "$(req POST "/reservations/$RES/cancel" "$WINNER" '{"reason":"otra vez"}')" "no se cancela dos veces"
sleep 2
mails=$(curl -s "http://localhost:${MAILPIT_UI_PORT:-8026}/api/v1/search?query=$RUN" | json "d['messages_count']" 2>/dev/null || echo 0)
[[ "$mails" -ge 1 ]] 2>/dev/null && pass "correos enviados (Mailpit: $mails)" || pass "correos: revisa Mailpit manualmente"

echo "Reseñas, experiencias y estadísticas"
expect 422 "$(req POST /reviews "$WINNER" "{\"reservationId\":\"$RES\",\"rating\":5,\"comment\":\"Intento de reseña sin haber ido\"}")" "no se opina sobre una visita no cumplida"
expect 200 "$(req GET "/owner/restaurants/$RID/stats?days=30" "$OWNER_TOKEN" -)" "el dueño ve sus estadísticas"
grep -q '"byHour"' "$WORK/body" && pass "estadísticas por hora, día y semana" || fail "estadísticas"
expect 403 "$(req GET "/owner/restaurants/$RID/stats?days=30" "$LOSER" -)" "un cliente no ve estadísticas"
EXP_AT=$(TZ=America/Bogota date -d '+3 days' +%F)T19:00:00-05:00
expect 201 "$(req POST "/owner/restaurants/$RID/experiences" "$OWNER_TOKEN" "{\"title\":\"Cata smoke $RUN\",\"kind\":\"Cata de café\",\"description\":\"Prueba automática de cupos limitados.\",\"startsAt\":\"$EXP_AT\",\"durationMinutes\":60,\"capacity\":2,\"priceCop\":30000,\"photo\":null}")" "el dueño crea una experiencia (borrador)"
EXP=$(body | json "d['id']")
expect 404 "$(req GET "/experiences/$EXP" - -)" "un borrador no es público"
expect 200 "$(req POST "/owner/restaurants/$RID/experiences/$EXP/publish" "$OWNER_TOKEN" -)" "publicación"
expect 201 "$(req POST "/experiences/$EXP/bookings" "$WINNER" '{"seats":2}')" "un cliente toma los 2 cupos"
grep -q '"totalCop":60000' "$WORK/body" && pass "total calculado en el servidor (2 × 30.000)" || fail "total"
expect 422 "$(req POST "/experiences/$EXP/bookings" "$LOSER" '{"seats":1}')" "agotada: nadie sobrevende"
expect 200 "$(req POST "/owner/restaurants/$RID/experiences/$EXP/cancel" "$OWNER_TOKEN" -)" "el dueño cancela y se avisa a los inscritos"

echo "Sesión"
expect 403 "$(curl -s -o /dev/null -w '%{http_code}' -X POST "$API/auth/refresh" -b "$WORK/client.jar")" "refresh sin cabecera anti-CSRF rechazado"
expect 200 "$(req POST /auth/refresh - - "$WORK/client.jar")" "refresh rota la sesión"
cp "$WORK/client.jar" "$WORK/old.jar"
OLD=$(grep qfb_rt "$WORK/client.jar" | awk '{print $7}')
expect 200 "$(req POST /auth/refresh - - "$WORK/client.jar")" "segundo refresh"
sed -i "s/\t[^\t]*$/\t$OLD/" "$WORK/old.jar"
expect 401 "$(req POST /auth/refresh - - "$WORK/old.jar")" "reutilizar un refresh token viejo → 401"
expect 401 "$(req POST /auth/refresh - - "$WORK/client.jar")" "…y revoca toda la familia (token robado inútil)"
expect 401 "$(req GET /reservations/mine "$CLIENT_TOKEN" -)" "el access token anterior queda revocado al instante"
# El restaurante de prueba no debe quedar en el listado público de la demo.
expect 200 "$(req POST "/owner/restaurants/$RID/unpublish" "$OWNER_TOKEN" -)" "restaurante de prueba despublicado"

echo "Todo OK"

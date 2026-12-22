#!/usr/bin/env bash
# Prepara la configuración local la primera vez:
#   - .env a partir de .env.example (sin secretos)
#   - secrets/: contraseñas aleatorias y el par de llaves Ed25519 del JWT
# No sobrescribe nada que ya exista (para rotar un secreto, bórralo y vuelve a correrlo).
set -euo pipefail
cd "$(dirname "$0")/.."

command -v openssl >/dev/null || { echo "Falta openssl" >&2; exit 1; }

if [[ ! -f .env ]]; then
  cp .env.example .env
  chmod 600 .env
  echo "✔ .env creado"
fi

mkdir -p secrets
chmod 700 secrets

random_secret() {
  # 40 caracteres alfanuméricos con mayúsculas, minúsculas y números.
  local secret=""
  until [[ "$secret" =~ [a-z] && "$secret" =~ [A-Z] && "$secret" =~ [0-9] ]]; do
    secret=$(openssl rand -base64 60 | tr -dc 'A-Za-z0-9' | head -c 40)
  done
  printf '%s' "$secret"
}

for name in postgres_superuser_password db_owner_password db_app_password admin_password; do
  if [[ ! -f "secrets/$name" ]]; then
    random_secret > "secrets/$name"
    echo "✔ secrets/$name"
  fi
done

# Contraseña de los usuarios de demostración: aleatoria pero fácil de escribir
# (Demo-xxxx-xxxx-xxxx-xxxx), porque se teclea al probar la web.
if [[ ! -f secrets/demo_password ]]; then
  groups=()
  for _ in 1 2 3 4; do groups+=("$(openssl rand -hex 2)"); done
  (IFS=-; printf 'Demo-%s' "${groups[*]}") > secrets/demo_password
  echo "✔ secrets/demo_password"
fi

if [[ ! -f secrets/jwt_private.pem ]]; then
  openssl genpkey -algorithm ed25519 -out secrets/jwt_private.pem
  openssl pkey -in secrets/jwt_private.pem -pubout -out secrets/jwt_public.pem
  echo "✔ secrets/jwt_private.pem y jwt_public.pem (Ed25519)"
fi

# Los contenedores corren con otro usuario y leen los archivos montados; la
# carpeta (700) impide que otros usuarios de este equipo los vean.
chmod 644 secrets/*
echo "Listo. Contraseña del administrador: secrets/admin_password · usuarios de demo: secrets/demo_password"

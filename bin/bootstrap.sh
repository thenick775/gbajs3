#!/bin/bash

# copy example env files
read -r -p "Do you want to copy .env.example to .env in all directories? (y/n) " REPLY

env_directories=("." "postgres" "gbajs3" "auth" "admin")

if [[ $REPLY == "y" || $REPLY == "Y" ]]; then
  for dir in "${env_directories[@]}"; do
    if [ -d "$dir" ]; then
      cp "$dir/.env.example" "$dir/.env" &&
        echo "Copied .env.example to .env in $dir"
    else
      echo "Directory $dir does not exist."
    fi
  done

  if [[ -f "./.env.example.swarm" ]]; then
    cp "./.env.example.swarm" "./.env.swarm" &&
      echo "Copied .env.example.swarm to .env.swarm in ."
  else
    echo ".env.example.swarm does not exist."
  fi
else
  echo "Operation cancelled."
fi

# source the root env file for easy access to pre-defined paths
if [ -f ./.env ]; then
  # shellcheck disable=SC1091 # root env is generated above
  source ./.env &&
    echo "root .env file sourced successfully."
fi

# create default directories
read -r -p "Do you want to create default directories? (y/n) " REPLY

required_vars=("ROM_PATH" "SAVE_PATH" "CERT_DIR" "PG_DATA_LOCATION")

for var in "${required_vars[@]}"; do
  if [ -z "${!var}" ]; then
    echo "Error: Environment variable $var is not set. Ensure this variable exists in the root .env and .env.example and re-run this script"
    exit 1
  fi
done

if [[ $REPLY == "y" || $REPLY == "Y" ]]; then
  for dir in "$ROM_PATH" "$SAVE_PATH" "$CERT_DIR" "$PG_DATA_LOCATION"; do
    if [ ! -d "$dir" ]; then
      mkdir -p "$dir" &&
        echo "Created directory: $dir"
    else
      echo "Directory already exists: $dir"
    fi
  done
else
  echo "Operation cancelled."
fi

# generate trusted local certificates if possible
if command -v mkcert >/dev/null 2>&1; then
  echo "mkcert is already installed."

  read -r -p "Do you want to generate trusted local certificates at $CERT_DIR? (y/n) " REPLY

  if [[ $REPLY == "y" || $REPLY == "Y" ]]; then
    mkcert -install &&
      mkcert \
        -cert-file "$CERT_LOC" \
        -key-file "$KEY_LOC" \
        localhost 127.0.0.1 ::1 &&
      echo "Trusted local certificates created successfully"
  else
    echo "Operation cancelled."
  fi
else
  echo "mkcert is not installed, skipping certificate generation."
fi

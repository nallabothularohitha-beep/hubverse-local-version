#!/bin/bash
PASSWORD="$1"
DOMAIN="dev.hubverse.in"

echo "$PASSWORD" | sudo -S tee /etc/nginx/sites-available/$DOMAIN <<CONFIG
server {
    listen 80;
    server_name $DOMAIN;

    location / {
        proxy_pass http://localhost:3333;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
CONFIG

echo "$PASSWORD" | sudo -S ln -sf /etc/nginx/sites-available/$DOMAIN /etc/nginx/sites-enabled/
echo "$PASSWORD" | sudo -S nginx -t && echo "$PASSWORD" | sudo -S systemctl reload nginx
echo "$PASSWORD" | sudo -S certbot --nginx -d $DOMAIN --non-interactive --agree-tos --email webmaster@hubverse.in

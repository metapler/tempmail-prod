#!/usr/bin/env bash
DOMAIN="${1:-kanop.site}"

echo "A record for mail.0xrains.com:"
dig +short A mail.0xrains.com

echo "A record for mx.mail.0xrains.com:"
dig +short A mx.mail.0xrains.com

echo "MX record for $DOMAIN:"
dig +short MX "$DOMAIN"

echo "TXT record for _0xrains-verify.$DOMAIN:"
dig +short TXT "_0xrains-verify.$DOMAIN"

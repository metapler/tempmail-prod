# DNS Setup Guide

## Web Server

- **A record**: `mail.0xrains.com` -> your server IP
- **A record**: `mx.0xrains.com` -> your server IP (if separate MX host)

## System Domains

- **MX record**: `kanop.site` -> `10 mx.mail.0xrains.com`
- **MX record**: `0xrains.com` -> `10 mx.mail.0xrains.com`

## Custom Domain Verification

For any custom domain (e.g. `example.com`):

- **TXT record**: `_0xrains-verify.example.com` -> value provided by API
- **MX record**: `example.com` -> `10 mx.0xrains.com`

## Troubleshooting Commands

```bash
dig A mail.0xrains.com
dig A mx.0xrains.com
dig MX kanop.site
dig TXT _0xrains-verify.example.com
dig MX example.com
```

Wait for DNS propagation (can take minutes to hours).

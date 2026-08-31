# Site survey — 3dprintcraft.gr — 2026-08-31

Built for the redesign swap (module 80). The live site has an unusually small breakage surface: no forms, no analytics, no auto-posting found on the mirror. The unknowns are host-side — Cloudflare configuration the files cannot show. Every "unknown" needs the friend's answer before DNS or Pages changes.

| Integration | What it does | Load-bearing? | How you know it broke | Verified after change |
|---|---|---|---|---|
| Cloudflare Pages project | Serves the live site | yes | site down | pending |
| Cloudflare-managed robots block | Live robots.txt AI-crawler rules came from a Cloudflare setting, not a file | unknown | robots.txt content changes after swap | pending |
| Host-side redirects | `redesign/` ships no `_redirects`; any live redirects exist only in Cloudflare config | unknown | old URLs 404 | pending |
| DNS / domain | Points 3dprintcraft.gr at Pages | yes | site unreachable | pending |
| Google Search Console | Unknown whether registered | unknown | indexing breaks invisibly | pending |
| Instagram / Viber links | Outbound links only, nothing automated | no | — | n/a |

Rule that applies: the swap keeps every URL identical (page parity verified exact), and the same day it happens — re-check robots.txt on the live domain and fill the last column of every row.

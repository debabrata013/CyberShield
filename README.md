# 🛡 CyberShield

> **Cross-platform interactive CLI tool for temporarily blocking websites via the system hosts file.**  
> A practical cybersecurity utility demonstrating host-based filtering, privilege management, system recovery, and secure configuration management.

---

## ✨ Features

| Feature | Description |
|---|---|
| 🔴 **Website Blocking** | Blocks any domain across all browsers by redirecting to `127.0.0.1` |
| 🔄 **Auto-Restore** | Automatically restores the original hosts file on exit, crash, or `CTRL+C` |
| 💾 **Backup System** | Creates timestamped backups before every modification |
| 🔁 **Session Recovery** | Detects and recovers from unclean shutdowns / power loss |
| 📋 **Activity Logs** | Structured, color-coded log of all actions |
| 🏷 **Domain Categories** | Pre-built Social Media, Entertainment, Gaming, News, Shopping lists |
| 📁 **Import / Export** | Bulk add domains from a `.txt` file; export your list |
| 🚨 **Emergency Restore** | One-key immediate hosts file restoration |
| 🔒 **Privilege Check** | Clear error if not running as root / Administrator |
| 🎨 **Beautiful TUI** | ASCII art banner, colored tables, spinners, and boxen status panels |

---

## 🖥 Requirements

- **Node.js** ≥ 18.0.0
- **npm** ≥ 9.0.0
- **Root / Administrator privileges** (required to modify the hosts file)

---

## 🚀 Quick Start

```bash
# 1. Clone / enter the project
cd "cyber security projects/CyberShield"

# 2. Install dependencies
npm install

# 3. Run with elevated privileges (required!)
sudo npm run dev
```

> **Windows**: Right-click your terminal → "Run as Administrator", then `npm run dev`

---

## 📖 Usage

```
🛡  CyberShield
──────────────────────────────────────────────────────────

  ❯ 🟢  Start Protection
    🔴  Stop Protection

    🌐  Manage Domains   →
    📋  View Logs        →
    🔧  Settings         →

    🚨  Emergency Restore
    ❌  Quit
```

### Main Menu

| Option | Action |
|---|---|
| **Start Protection** | Backs up hosts file, writes block entries, saves session |
| **Stop Protection** | Restores original hosts file from backup, clears session |
| **Manage Domains** | Full domain CRUD (add, remove, import, export, categories) |
| **View Logs** | Browse color-coded activity log with timestamps |
| **Settings** | Theme, data directory, privilege status, backup list |
| **Emergency Restore** | Immediately restores hosts file (skips confirmation flow) |
| **Quit** | Prompts to stop protection if active, then exits cleanly |

### Domain Management

```
  ❯ ➕  Add Domain
    ➖  Remove Domain
    📋  List All Blocked Domains
    📁  Import from .txt file
    💾  Export to .txt file
    🏷   Browse by Category
    ← Back
```

**Adding a domain** validates the input inline:
- ✅ Valid: `youtube.com`, `github.com`, `sub.example.co.uk`
- ❌ Invalid: `abc`, `https://youtube.com`, `192.168.1.1`, empty

**Import format** — one domain per line:
```
facebook.com
youtube.com
reddit.com
```

---

## 🔧 Working Principle & Core Mechanisms

CyberShield uses a combination of hosts file redirection, system cache flushes, browser process interruption, and dynamic security policy management to enforce website blocking consistently across the OS.

### 1. Host-Based Redirection (IPv4 & IPv6)
CyberShield manages a clearly marked section in the system hosts file:
- **macOS / Linux**: `/etc/hosts`
- **Windows**: `C:\Windows\System32\drivers\etc\hosts`

When protection is active, blocked domains (along with their `www.` subdomains) are redirected to loopback addresses for both IPv4 and IPv6:
```text
# ── CyberShield BEGIN ──────────────────────────────────────
127.0.0.1 facebook.com
127.0.0.1 www.facebook.com
::1 facebook.com
::1 www.facebook.com
# ── CyberShield END ────────────────────────────────────────
```
*CyberShield only ever modifies contents inside this marked section. All other pre-existing hosts configurations are left untouched.*

### 2. DNS Cache Flushing
To ensure changes take effect immediately without requiring a system reboot, CyberShield flushes the OS-level DNS cache after every modification:
- **macOS**: Runs `dscacheutil -flushcache` and sends a `SIGHUP` signal to `mDNSResponder` (`killall -HUP mDNSResponder`).
- **Linux**: Restarts `systemd-resolved` (or `nscd` on older distributions).
- **Windows**: Executes `ipconfig /flushdns`.

### 3. Safari Socket Termination
Safari caches DNS resolutions and keeps socket connections open aggressively. To force Safari to apply the block to tabs that are already open:
- CyberShield terminates Safari's dedicated network subprocess (`com.apple.WebKit.Networking`).
- This drops active TCP sockets instantly and forces Safari to re-resolve the blocked domains. The subprocess restarts automatically, ensuring no browser tabs are closed.

### 4. Preventing DNS-over-HTTPS (DoH) & iCloud Private Relay Bypasses
Modern web browsers and macOS services use protocols designed to encrypt DNS queries and bypass local `/etc/hosts` settings:
- **iCloud Private Relay (Safari)**: Encrypts web queries using Oblivious DNS-over-HTTPS (ODoH).
- **Secure DNS / DoH (Chrome/Firefox)**: Queries public DNS servers directly over HTTPS (bypassing the local system resolver).

To prevent these bypasses and force browsers to fall back to the system hosts file, CyberShield blocks the bootstrap/resolver hostnames (e.g. `dns.google`, `cloudflare-dns.com`, `mask.icloud.com`, etc.) by mapping them to loopback addresses.

### 5. Google Chrome Policy Enforcement
Since Google Chrome has hardcoded IP addresses for DoH servers (enabling it to bootstrap connections without querying hostnames), CyberShield dynamically manages system-wide **Chrome Enterprise Policies** on macOS:
- Writes `BuiltInDnsClientEnabled = false` (forces Chrome to query the system resolver instead of its internal asynchronous DNS client).
- Writes `DnsOverHttpsMode = "off"` (completely disables Chrome's Secure DNS).
- Triggers a preference cache reload (`killall -HUP cfprefsd`).
- These keys are dynamically deleted when protection is stopped, restoring the user's browser settings back to their exact original state.

---

## 🏗 Project Structure

```
CyberShield/
├── src/
│   ├── cli/
│   │   ├── index.ts              ← Entry point (bootstrap & signals)
│   │   ├── menus/
│   │   │   ├── mainMenu.ts       ← Top-level interactive menu
│   │   │   ├── domainMenu.ts     ← Domain CRUD sub-menu
│   │   │   ├── logsMenu.ts       ← Log viewer sub-menu
│   │   │   └── settingsMenu.ts   ← Settings sub-menu
│   │   └── ui/
│   │       ├── banner.ts         ← ASCII art + status box
│   │       ├── display.ts        ← Tables, messages, separators
│   │       └── spinner.ts        ← Ora spinner wrapper + pause
│   ├── services/
│   │   ├── hostsManager.ts       ← Hosts file read/write/parse
│   │   ├── backupManager.ts      ← Timestamped backup & restore
│   │   ├── logger.ts             ← Append-only activity log
│   │   ├── validation.ts         ← Domain validation & normalisation
│   │   ├── privilegeCheck.ts     ← Root/admin detection
│   │   └── sessionManager.ts     ← Persist state across restarts
│   ├── storage/
│   │   └── store.ts              ← JSON persistence (domains, settings)
│   └── shared/
│       └── types.ts              ← Shared TypeScript interfaces
├── src/services/__tests__/
│   ├── validation.test.ts
│   ├── hostsManager.test.ts
│   └── backupManager.test.ts
├── package.json
├── tsconfig.json
├── vitest.config.ts
└── README.md
```

---

## 🗂 Data Storage

All application data is stored in `~/.cybershield/`:

| File | Purpose |
|---|---|
| `data.json` | Domain list, categories, theme preference |
| `session.json` | Active session state (for recovery on restart) |
| `cybershield.log` | Append-only activity log |
| `hosts.backup.<ts>` | Timestamped hosts file backups |

---

## 🧪 Testing

```bash
npm test             # Run all unit tests
npm run coverage     # Run with coverage report
```

**Tested services:**
- `validation.ts` — Domain format validation, normalisation, batch processing
- `hostsManager.ts` — Block add/remove, duplicate prevention, host parsing
- `backupManager.ts` — Backup create, verify, restore, discovery

---

## 📜 Activity Log Format

```
[2026-06-12 20:33:05] STARTED: Protection enabled (3 domains)
[2026-06-12 20:33:12] DOMAIN_ADDED: facebook.com
[2026-06-12 21:00:00] STOPPED: Hosts file restored
[2026-06-12 21:05:33] RESTORED: Emergency restore performed
```

| Event | Color | Meaning |
|---|---|---|
| `STARTED` | 🟢 Green | Protection enabled |
| `STOPPED` | 🔴 Red | Protection disabled |
| `DOMAIN_ADDED` | 🔵 Cyan | Domain added to list |
| `DOMAIN_REMOVED` | 🟡 Yellow | Domain removed from list |
| `RESTORED` | 🟣 Magenta | Emergency restore performed |
| `SESSION_RECOVERED` | 🔵 Blue | App recovered from crash |
| `ERROR` | 🔴 Red | An error occurred |

---

## ⚠️ Safety Guarantees

1. **Backup before modify** — A timestamped backup is always created before the hosts file is changed
2. **Backup verification** — The backup is verified to be non-empty before any restore operation
3. **Marker-based isolation** — Only CyberShield's own block is ever removed; your custom hosts entries are untouched
4. **Signal handling** — `CTRL+C`, `SIGTERM`, and `SIGHUP` all trigger automatic restore
5. **Crash recovery** — Unclean shutdown is detected on next launch; user is prompted to restore or continue
6. **Duplicate prevention** — Adding the same domain twice has no effect

---

## 🔐 Domain Categories (Built-in)

| Category | Domains |
|---|---|
| 📱 Social Media | facebook.com, instagram.com, twitter.com, tiktok.com, snapchat.com, pinterest.com |
| 🎬 Entertainment | youtube.com, netflix.com, twitch.tv, reddit.com, hulu.com, disneyplus.com |
| 🛒 Shopping | amazon.com, ebay.com, etsy.com, aliexpress.com |
| 📰 News | cnn.com, bbc.com, foxnews.com, nytimes.com |
| 🎮 Gaming | twitch.tv, steam.com, epicgames.com, roblox.com |

---

## 📜 Scripts

| Command | Description |
|---|---|
| `sudo npm run dev` | Run in development mode (with tsx, hot reload) |
| `npm run build` | Compile TypeScript to `dist/` |
| `sudo node dist/cli/index.js` | Run compiled production build |
| `npm test` | Run all unit tests |
| `npm run coverage` | Unit tests with coverage report |
| `npm run lint` | TypeScript type-check (no emit) |

---

## 📄 License

MIT — see [LICENSE](./LICENSE)

---

*CyberShield demonstrates practical cybersecurity concepts: host-based filtering, privilege management, graceful system recovery, structured logging, and secure configuration management.*

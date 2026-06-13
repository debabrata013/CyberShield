/**
 * hostsManager.ts — System hosts file manipulation
 *
 * Manages a clearly-marked CyberShield block section inside the
 * system hosts file.  All other content is left completely untouched.
 *
 * Block section format:
 *
 *   # ── CyberShield BEGIN ──────────────────────────────────────
 *   127.0.0.1 facebook.com
 *   127.0.0.1 www.facebook.com
 *   ...
 *   # ── CyberShield END ────────────────────────────────────────
 *
 * Safari fix
 * ──────────
 * Safari on macOS caches DNS responses via the system daemon mDNSResponder.
 * If the cache is not flushed after editing /etc/hosts, Safari (and any
 * browser that relies on the OS resolver) may continue resolving the old IP
 * for already-loaded or recently-visited pages.
 *
 * The fix is to call flushDnsCache() after every write, which:
 *   macOS  → dscacheutil -flushcache  +  killall -HUP mDNSResponder
 *   Linux  → systemd-resolved / nscd restart (best-effort)
 *   Windows→ ipconfig /flushdns
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

// ── Constants ────────────────────────────────────────────────

const MARKER_BEGIN = '# ── CyberShield BEGIN ──────────────────────────────────────';
const MARKER_END   = '# ── CyberShield END ────────────────────────────────────────';

// List of common DNS-over-HTTPS (DoH) and iCloud Private Relay domains
// that must be blocked to prevent browsers from bypassing `/etc/hosts`.
export const BYPASS_PREVENTION_DOMAINS = [
  // Google DoH
  'dns.google',
  'dns.google.com',
  // Cloudflare DoH
  'cloudflare-dns.com',
  'dns.cloudflare.com',
  'mozilla.cloudflare-dns.com',
  // Quad9 DoH
  'dns.quad9.net',
  // OpenDNS DoH
  'doh.opendns.com',
  // CleanBrowsing DoH
  'doh.cleanbrowsing.org',
  // AdGuard DoH
  'dns.adguard.com',
  'dns-family.adguard.com',
  // NextDNS DoH
  'firefox.nextdns.io',
  // iCloud Private Relay (Safari)
  'mask.icloud.com',
  'mask-h2.icloud.com',
  'mask-api.icloud.com',
  'mask-t.apple-dns.net',
];

// ── Path resolution ──────────────────────────────────────────

/** Returns the OS-correct path to the hosts file */
export function getHostsPath(): string {
  if (process.platform === 'win32') {
    const windir = process.env['WINDIR'] ?? 'C:\\Windows';
    return path.join(windir, 'System32', 'drivers', 'etc', 'hosts');
  }
  return '/etc/hosts';
}

// ── File I/O ─────────────────────────────────────────────────

/** Reads the entire hosts file as a UTF-8 string */
export function readHosts(): string {
  return fs.readFileSync(getHostsPath(), 'utf8');
}

/** Overwrites the hosts file. Must have write permissions. */
function writeHosts(content: string): void {
  fs.writeFileSync(getHostsPath(), content, { encoding: 'utf8', mode: 0o644 });
}

// ── Block construction ───────────────────────────────────────

function buildBlock(domains: string[]): string {
  const lines: string[] = [MARKER_BEGIN];

  // Block the target domains (bare and www, IPv4 and IPv6)
  for (const d of domains) {
    lines.push(`127.0.0.1 ${d}`);
    lines.push(`127.0.0.1 www.${d}`);
    lines.push(`::1 ${d}`);
    lines.push(`::1 www.${d}`);
  }

  // Block DoH and iCloud Private Relay domains to force browsers to fallback to standard hosts-based resolution
  lines.push('');
  lines.push('# ── Prevents DoH and Private Relay bypasses ──');
  for (const d of BYPASS_PREVENTION_DOMAINS) {
    lines.push(`127.0.0.1 ${d}`);
    lines.push(`127.0.0.1 www.${d}`);
    lines.push(`::1 ${d}`);
    lines.push(`::1 www.${d}`);
  }

  lines.push(MARKER_END);
  return lines.join('\n');
}

function removeBlock(content: string): string {
  const beginIdx = content.indexOf(MARKER_BEGIN);
  const endIdx   = content.indexOf(MARKER_END);

  if (beginIdx === -1 || endIdx === -1) return content;

  const before = content.substring(0, beginIdx);
  const after  = content.substring(endIdx + MARKER_END.length);

  // Collapse extra blank lines that were surrounding the block
  return (before.trimEnd() + after).trimEnd() + '\n';
}

// ── DNS cache flush + Safari WebKit fix ──────────────────────

/**
 * Flushes the OS DNS cache AND terminates Safari's network subprocess.
 *
 * Why three steps are needed
 * ──────────────────────────
 * Step 1 & 2  (dscacheutil + killall mDNSResponder)
 *   Fixes new connections: forces the macOS DNS daemon to drop its cache
 *   and re-read /etc/hosts immediately, so any NEW DNS query will get
 *   127.0.0.1 instead of the real IP. This is what we added previously.
 *
 * Step 3  (killall com.apple.WebKit.Networking)   ← the Safari page-cache fix
 *   Fixes ALREADY-OPEN pages. Safari runs a dedicated network subprocess
 *   called "com.apple.WebKit.Networking". This process:
 *     • Maintains its own in-memory DNS cache (independent of mDNSResponder)
 *     • Keeps persistent TCP connections alive for open tabs
 *
 *   Even after flushing mDNSResponder, a page already loaded in Safari
 *   continues to work because its TCP socket is still open — Safari never
 *   needs to resolve DNS again for that connection.
 *
 *   Killing this subprocess:
 *     1. Drops ALL active TCP connections inside Safari immediately
 *     2. Clears Safari's internal DNS cache
 *     3. The subprocess restarts automatically (Safari keeps its tabs open)
 *     4. On reconnect, the OS resolver reads /etc/hosts → returns 127.0.0.1
 *     5. Safari shows a "connection refused" error for every blocked domain
 *
 *   Safari tabs remain visible but network activity for blocked domains
 *   fails instantly. This is the expected behaviour for a security tool.
 *
 * Errors in every step are swallowed — the flush is best-effort and must
 * never crash the main protection flow.
 */
export function flushDnsCache(): void {
  try {
    if (process.platform === 'darwin') {
      // ── Step 1: Flush the macOS lookup cache ─────────────────
      execSync('dscacheutil -flushcache', { stdio: 'ignore' });

      // ── Step 2: Signal mDNSResponder to reload /etc/hosts ────
      // Fixes new DNS queries for all browsers.
      execSync('killall -HUP mDNSResponder', { stdio: 'ignore' });

      // ── Step 3: Kill Safari's WebKit network subprocess ──────
      // THIS is the fix for already-open Safari pages.
      // The subprocess restarts automatically; no tabs are closed.
      try {
        execSync('killall "com.apple.WebKit.Networking"', { stdio: 'ignore' });
      } catch {
        // Safari is not running — nothing to do, not an error.
      }

    } else if (process.platform === 'linux') {

      // Try systemd-resolved first (Ubuntu 18+, Fedora, Arch…)
      try {
        execSync('systemctl restart systemd-resolved', { stdio: 'ignore' });
      } catch {
        // Fallback: nscd (older distros)
        try {
          execSync('service nscd restart', { stdio: 'ignore' });
        } catch {
          // Best-effort — not all Linux distros run a DNS cache daemon
        }
      }
    } else if (process.platform === 'win32') {
      execSync('ipconfig /flushdns', { stdio: 'ignore' });
    }
  } catch {
    // Never crash the protection flow because of a cache-flush failure
  }
}

// ── Chrome Policy Management (DoH Bypass Prevention) ──────────

/**
 * Applies Chrome enterprise policies to disable DoH and force use of system DNS.
 * This prevents Chrome from bypassing /etc/hosts via built-in resolvers or secure DNS.
 */
function applyChromePolicy(): void {
  if (process.platform === 'darwin' && process.env['NODE_ENV'] !== 'test') {
    try {
      execSync('defaults write /Library/Preferences/com.google.Chrome BuiltInDnsClientEnabled -bool false', { stdio: 'ignore' });
      execSync('defaults write /Library/Preferences/com.google.Chrome DnsOverHttpsMode -string "off"', { stdio: 'ignore' });
      // Refresh preference cache
      execSync('killall -HUP cfprefsd', { stdio: 'ignore' });
    } catch {
      // Best-effort
    }
  }
}

/**
 * Removes Chrome policies added by CyberShield, restoring original configuration.
 */
function removeChromePolicy(): void {
  if (process.platform === 'darwin' && process.env['NODE_ENV'] !== 'test') {
    try {
      execSync('defaults delete /Library/Preferences/com.google.Chrome BuiltInDnsClientEnabled', { stdio: 'ignore' });
      execSync('defaults delete /Library/Preferences/com.google.Chrome DnsOverHttpsMode', { stdio: 'ignore' });
      // Refresh preference cache
      execSync('killall -HUP cfprefsd', { stdio: 'ignore' });
    } catch {
      // Best-effort
    }
  }
}

// ── Public API ───────────────────────────────────────────────

/**
 * Adds or replaces the CyberShield block in the hosts file.
 * If a block already exists it is removed first to prevent duplicates.
 *
 * @param domains  — List of normalised domain names (no www, no protocol)
 */
export function addEntries(domains: string[]): void {
  if (domains.length === 0) return;

  let content = readHosts();
  content = removeBlock(content); // idempotent — safe to call even if no block exists

  const block = buildBlock(domains);
  content = content.trimEnd() + '\n\n' + block + '\n';

  writeHosts(content);
  applyChromePolicy();
}

/**
 * Removes the CyberShield block from the hosts file completely.
 * Restores the file to its pre-protection state (minus the block).
 * If no block is present, this is a no-op.
 */
export function removeEntries(): void {
  const content = readHosts();
  const cleaned = removeBlock(content);
  writeHosts(cleaned);
  removeChromePolicy();
}

/**
 * Returns true if an active CyberShield block is present
 * in the current hosts file.
 */
export function isProtectionActive(): boolean {
  try {
    const content = readHosts();
    return content.includes(MARKER_BEGIN) && content.includes(MARKER_END);
  } catch {
    return false;
  }
}

/**
 * Returns a list of domains currently blocked by CyberShield.
 * Parses only lines inside the managed block.
 */
export function getBlockedDomains(): string[] {
  try {
    const content = readHosts();
    const beginIdx = content.indexOf(MARKER_BEGIN);
    const endIdx   = content.indexOf(MARKER_END);

    if (beginIdx === -1 || endIdx === -1) return [];

    const block = content.substring(beginIdx + MARKER_BEGIN.length, endIdx);
    const domains: string[] = [];

    for (const line of block.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const parts = trimmed.split(/\s+/);
      if (parts.length >= 2 && parts[0] === '127.0.0.1') {
        const domain = parts[1];
        // Add only the bare domain (skip www. variants, already implied, and skip bypass prevention domains)
        if (!domain.startsWith('www.') && !domains.includes(domain) && !BYPASS_PREVENTION_DOMAINS.includes(domain)) {
          domains.push(domain);
        }
      }
    }

    return domains;
  } catch {
    return [];
  }
}

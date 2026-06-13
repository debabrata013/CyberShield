/**
 * store.ts — Persistent JSON storage
 *
 * Stores domain lists, category presets, and user settings
 * in ~/.cybershield/data.json on the local file system.
 */

import fs from 'fs';
import path from 'path';
import os from 'os';
import type { StoreData } from '../shared/types.js';

// ── Default data ────────────────────────────────────────────
const DEFAULT_DATA: StoreData = {
  domains: [],
  categories: {
    'Social Media': [
      'facebook.com',
      'instagram.com',
      'twitter.com',
      'tiktok.com',
      'snapchat.com',
      'pinterest.com',
    ],
    'Entertainment': [
      'youtube.com',
      'netflix.com',
      'twitch.tv',
      'reddit.com',
      'hulu.com',
      'disneyplus.com',
    ],
    'Shopping': [
      'amazon.com',
      'ebay.com',
      'etsy.com',
      'aliexpress.com',
    ],
    'News': [
      'cnn.com',
      'bbc.com',
      'foxnews.com',
      'nytimes.com',
    ],
    'Gaming': [
      'twitch.tv',
      'steam.com',
      'epicgames.com',
      'roblox.com',
    ],
  },
  theme: 'default',
};

// ── Data directory ───────────────────────────────────────────

/** Returns (and creates if needed) the ~/.cybershield data directory */
export function getDataDir(): string {
  const dir = path.join(os.homedir(), '.cybershield');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function getDataPath(): string {
  return path.join(getDataDir(), 'data.json');
}

// ── Core read/write ──────────────────────────────────────────

export function readStore(): StoreData {
  const p = getDataPath();
  if (!fs.existsSync(p)) {
    writeStore(DEFAULT_DATA);
    return { ...DEFAULT_DATA };
  }
  try {
    const raw = fs.readFileSync(p, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    // Merge with defaults to handle missing keys after upgrades
    return {
      domains:    parsed.domains    ?? [],
      categories: parsed.categories ?? DEFAULT_DATA.categories,
      theme:      parsed.theme      ?? 'default',
    };
  } catch {
    return { ...DEFAULT_DATA };
  }
}

function writeStore(data: StoreData): void {
  fs.writeFileSync(getDataPath(), JSON.stringify(data, null, 2), 'utf8');
}

// ── Domain operations ────────────────────────────────────────

export function addDomain(domain: string): void {
  const data = readStore();
  if (!data.domains.includes(domain)) {
    data.domains.push(domain);
    writeStore(data);
  }
}

export function removeDomain(domain: string): void {
  const data = readStore();
  data.domains = data.domains.filter((d) => d !== domain);
  writeStore(data);
}

export function getDomains(): string[] {
  return readStore().domains;
}

// ── Category operations ──────────────────────────────────────

export function getCategories(): Record<string, string[]> {
  return readStore().categories;
}

// ── Settings ─────────────────────────────────────────────────

export function getTheme(): string {
  return readStore().theme;
}

export function setTheme(theme: 'default' | 'minimal'): void {
  const data = readStore();
  data.theme = theme;
  writeStore(data);
}

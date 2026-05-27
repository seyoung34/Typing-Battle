import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))

const CATEGORY_CONFIG = {
  short: {
    damageMultiplier: 1.2,
    idPrefix: 'short',
    path: join(__dirname, 'data', 'short-texts.txt'),
    weight: 35,
  },
  tongueTwister: {
    damageMultiplier: 1.5,
    idPrefix: 'twister',
    path: join(__dirname, 'data', 'tongue-twisters.txt'),
    weight: 15,
  },
  word: {
    damageMultiplier: 1,
    idPrefix: 'word',
    path: join(__dirname, 'data', 'words.txt'),
    weight: 50,
  },
}

function normalizeEntry(entry) {
  return entry.replace(/\s+/g, ' ').trim()
}

function visibleLength(text) {
  return Array.from(text.replace(/\s/g, '')).length
}

function makePrompt(category, text, index) {
  const config = CATEGORY_CONFIG[category]

  return {
    category,
    damage: Math.round(visibleLength(text) * config.damageMultiplier),
    id: `${config.idPrefix}-${index.toString().padStart(5, '0')}`,
    text,
  }
}

function uniqueEntries(entries) {
  return [...new Set(entries.map(normalizeEntry).filter(Boolean))]
}

function readWords(path) {
  return uniqueEntries(readFileSync(path, 'utf8').split(/\s+/))
}

function readLines(path) {
  return uniqueEntries(readFileSync(path, 'utf8').split(/\r?\n/))
}

function buildCategory(category, entries) {
  return entries.map((text, index) => makePrompt(category, text, index + 1))
}

export function loadPromptBank() {
  const byCategory = {
    short: buildCategory('short', readLines(CATEGORY_CONFIG.short.path)),
    tongueTwister: buildCategory('tongueTwister', readLines(CATEGORY_CONFIG.tongueTwister.path)),
    word: buildCategory('word', readWords(CATEGORY_CONFIG.word.path)),
  }

  return {
    all: [...byCategory.word, ...byCategory.short, ...byCategory.tongueTwister],
    byCategory,
    weights: {
      short: CATEGORY_CONFIG.short.weight,
      tongueTwister: CATEGORY_CONFIG.tongueTwister.weight,
      word: CATEGORY_CONFIG.word.weight,
    },
  }
}

import { describe, expect, it, vi } from 'vitest'
import {
  type AppManifestEntry,
  DEV_APPS_MANIFEST_PATH,
  PRODUCTION_APPS_MANIFEST_PATH,
  loadAppsManifest,
  normalizeAppsManifest,
  resolveAppsManifestPath,
} from '../src/apps-manifest.js'

const manifestFixture: AppManifestEntry[] = [
  {
    description: 'Counting + and - if we should have another',
    icon: 'https://baby-counter.kovko.top/icon.png',
    name: 'Baby counter',
    slug: 'baby-counter',
    url: 'https://baby-counter.kovko.top/',
  },
]

describe('normalizeAppsManifest', () => {
  it('trims the slug used for routing', () => {
    const entry = { ...manifestFixture[0], slug: '  baby-counter\t' }
    expect(normalizeAppsManifest([entry])).toEqual(manifestFixture)
  })

  it('throws when payload is not an array', () => {
    expect(() => normalizeAppsManifest({})).toThrow('App manifest must be an array.')
  })

  it('reports the index of a malformed manifest entry', () => {
    expect(() => normalizeAppsManifest([...manifestFixture, null])).toThrow('App entry 2 is invalid.')
  })

  it.each([{}, { slug: 42 }])('rejects invalid slug fields: %j', (fields) => {
    const { name, description, icon, url } = manifestFixture[0]
    const entry = { name, description, icon, url, ...fields }
    expect(() => normalizeAppsManifest([entry])).toThrow('App entry 1 must contain string fields.')
  })

  it('throws when an entry has missing string fields', () => {
    expect(() =>
      normalizeAppsManifest([{ ...manifestFixture[0], url: 1 }]),
    ).toThrow('App entry 1 must contain string fields.')
  })
})

describe('loadAppsManifest', () => {
  it('returns the dev manifest path when running in development', () => {
    expect(resolveAppsManifestPath(true)).toBe(DEV_APPS_MANIFEST_PATH)
  })

  it('returns the production manifest path when not in development', () => {
    expect(resolveAppsManifestPath(false)).toBe(PRODUCTION_APPS_MANIFEST_PATH)
  })

  it('fetches from the supplied manifest path', async () => {
    const fetcher = vi.fn().mockResolvedValue({
      json: vi.fn().mockResolvedValue(manifestFixture),
      ok: true,
    })

    await expect(
      loadAppsManifest(fetcher as typeof fetch, PRODUCTION_APPS_MANIFEST_PATH),
    ).resolves.toEqual(manifestFixture)
    expect(fetcher).toHaveBeenCalledWith(PRODUCTION_APPS_MANIFEST_PATH)
  })

  it('throws for a non-ok response', async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: false, status: 503 })

    await expect(loadAppsManifest(fetcher as typeof fetch)).rejects.toThrow(
      'Unable to load apps: 503',
    )
  })
})
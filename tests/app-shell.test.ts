import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '../src/app-shell.js'
import type { KubeAppManagerApp } from '../src/app-shell.js'
import type { AppManifestEntry } from '../src/apps-manifest.js'

const manifestFixture: AppManifestEntry[] = [
  {
    description: 'Counting + and - if we should have another',
    icon: 'https://baby-counter.kovko.top/icon.png',
    name: 'Baby counter',
    slug: 'baby-counter',
    url: 'https://baby-counter.kovko.top/',
  },
  {
    description: 'My Virtual Battery charge',
    icon: 'https://ssd-virtual-battery.kovko.top/icon.png',
    name: 'SSD Virtual Battery',
    slug: 'battery',
    url: 'https://ssd-virtual-battery.kovko.top',
  },
]

async function settle(element: KubeAppManagerApp) {
  await element.updateComplete
  await Promise.resolve()
  await element.updateComplete
}

async function renderApp() {
  const element = document.createElement('kube-app-manager-app') as KubeAppManagerApp
  document.body.appendChild(element)
  await settle(element)
  return element
}

describe('kube-app-manager-app', () => {
  beforeEach(() => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      json: vi.fn().mockResolvedValue(manifestFixture),
      ok: true,
    } as Response)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
    window.history.replaceState(null, '', '/')
  })

  it('renders tiles and drawer entries from the manifest', async () => {
    const element = await renderApp()

    const tiles = element.shadowRoot?.querySelectorAll('.tile')
    const navItems = element.shadowRoot?.querySelectorAll('.nav-item')

    expect(tiles).toHaveLength(2)
    expect(navItems).toHaveLength(3)
  })

  it.each(['/battery', '/battery/details'])(
    'opens the app identified by the first segment of %s',
    async (path) => {
      window.history.replaceState(null, '', path)
      const element = await renderApp()

      const frame = element.shadowRoot?.querySelector('iframe')
      expect(frame?.getAttribute('src')).toBe('https://ssd-virtual-battery.kovko.top')
      expect(window.location.pathname).toBe('/battery')
    },
  )

  it('keeps the launcher grid visible for an unknown slug', async () => {
    window.history.replaceState(null, '', '/unknown')
    const element = await renderApp()

    expect(element.shadowRoot?.querySelectorAll('.tile')).toHaveLength(2)
    expect(element.shadowRoot?.querySelector('iframe')).toBeNull()
    expect(window.location.pathname).toBe('/unknown')
  })

  it('opens an app inside the iframe when a tile is clicked', async () => {
    const element = await renderApp()

    const tile = element.shadowRoot?.querySelector('[data-testid="tile-Baby counter"]') as HTMLButtonElement
    tile.click()
    await settle(element)

    const frame = element.shadowRoot?.querySelector('iframe')

    expect(frame?.getAttribute('src')).toBe('https://baby-counter.kovko.top/')
    expect(window.location.pathname).toBe('/baby-counter')
    expect(element.shadowRoot?.textContent).toContain('Opening Baby counter…')
  })

  it('expands the drawer labels and returns home from the drawer', async () => {
    const element = await renderApp()
    const historyLength = window.history.length

    const toggle = element.shadowRoot?.querySelector('[data-testid="drawer-expand"]') as HTMLButtonElement
    toggle.click()
    await settle(element)

    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(element.shadowRoot?.textContent).toContain('SSD Virtual Battery')

    const navApp = element.shadowRoot?.querySelector('[data-testid="nav-SSD Virtual Battery"]') as HTMLButtonElement
    navApp.click()
    await settle(element)

    expect(window.location.pathname).toBe('/battery')
    expect(element.shadowRoot?.querySelector('iframe')?.title).toBe('SSD Virtual Battery')

    const home = element.shadowRoot?.querySelector('[data-testid="nav-home"]') as HTMLButtonElement
    home.click()
    await settle(element)

    expect(element.shadowRoot?.querySelector('iframe')).toBeNull()
    expect(element.shadowRoot?.querySelector('.grid')).not.toBeNull()
    expect(window.location.pathname).toBe('/')
    expect(window.history.length).toBe(historyLength)
  })

  it('shows an error state when manifest loading fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({ ok: false, status: 500 } as Response)

    const element = await renderApp()
    const alert = element.shadowRoot?.querySelector('[role="alert"]')

    expect(alert?.textContent).toContain('Unable to load apps: 500')
  })

  it('shows a compact trigger and opens drawer on mobile viewport', async () => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(375)

    const element = await renderApp()
    window.dispatchEvent(new Event('resize'))
    await settle(element)

    const trigger = element.shadowRoot?.querySelector(
      '[data-testid="mobile-drawer-open"]',
    ) as HTMLButtonElement
    expect(trigger).not.toBeNull()

    trigger.click()
    await settle(element)

    const drawer = element.shadowRoot?.querySelector('.drawer')
    expect(drawer?.classList.contains('drawer--compact-open')).toBe(true)
  })

  it('hides compact trigger while drawer is open and restores it after close', async () => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(375)

    const element = await renderApp()
    window.dispatchEvent(new Event('resize'))
    await settle(element)

    const triggerBeforeOpen = element.shadowRoot?.querySelector('[data-testid="mobile-drawer-open"]')
    expect(triggerBeforeOpen).not.toBeNull()

    ;(triggerBeforeOpen as HTMLButtonElement).click()
    await settle(element)

    const triggerWhileOpen = element.shadowRoot?.querySelector('[data-testid="mobile-drawer-open"]')
    expect(triggerWhileOpen).toBeNull()

    const closeButton = element.shadowRoot?.querySelector('.overlay-close') as HTMLButtonElement
    closeButton.click()
    await settle(element)

    const triggerAfterClose = element.shadowRoot?.querySelector('[data-testid="mobile-drawer-open"]')
    expect(triggerAfterClose).not.toBeNull()
  })
})
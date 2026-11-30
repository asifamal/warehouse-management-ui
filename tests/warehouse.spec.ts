import { test, expect, type APIRequestContext, type Page } from '@playwright/test'

function credential(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(`${name} must be supplied by the evaluation environment`)
  return value
}

const apiBase = process.env.API_BASE_URL || process.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

async function loginPage(page: Page, role: 'admin' | 'auditor' | 'technician') {
  const username = credential(`EVAL_${role.toUpperCase()}_USERNAME`)
  const password = credential(`EVAL_${role.toUpperCase()}_PASSWORD`)
  await page.goto('/login')
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).not.toHaveURL(/\/login/)
  return { username, password }
}

async function apiLogin(request: APIRequestContext, role: 'admin' | 'auditor' | 'technician') {
  const response = await request.post(`${apiBase}/api/auth/login/`, {
    data: {
      username: credential(`EVAL_${role.toUpperCase()}_USERNAME`),
      password: credential(`EVAL_${role.toUpperCase()}_PASSWORD`),
    },
  })
  expect(response.ok()).toBeTruthy()
  const body = await response.json()
  return body.access as string
}

async function ensureLocationFree(request: APIRequestContext, role: 'admin' | 'auditor' | 'technician', locationCode: string) {
  const access = await apiLogin(request, role)
  const mapResponse = await request.get(`${apiBase}/api/warehouse/map/`, {
    headers: { Authorization: `Bearer ${access}` },
  })
  expect(mapResponse.ok()).toBeTruthy()
  const map = await mapResponse.json()
  const location = map.locations.find((item: { code: string }) => item.code === locationCode)
  if (location?.pallet) {
    const unloadResponse = await request.post(`${apiBase}/api/warehouse/pallets/unload/`, {
      headers: { Authorization: `Bearer ${access}` },
      data: { pallet_number: location.pallet.pallet_number },
    })
    expect(unloadResponse.ok()).toBeTruthy()
  }
}

test('admin login and logout', async ({ page }) => {
  await loginPage(page, 'admin')
  await expect(page).toHaveURL(/\/warehouse/)
  await page.getByRole('button', { name: 'Log out' }).click()
  await expect(page).toHaveURL(/\/login/)
})

test('auditor login and logout', async ({ page }) => {
  await loginPage(page, 'auditor')
  await expect(page).toHaveURL(/\/warehouse/)
  await page.getByRole('button', { name: 'Log out' }).click()
  await expect(page).toHaveURL(/\/login/)
})

test('technician login and warehouse map', async ({ page }) => {
  await loginPage(page, 'technician')
  await expect(page.getByRole('heading', { name: 'Warehouse Map' })).toBeVisible()
  await expect(page.locator('.location')).toHaveCount(25)
  await expect(page.locator('.location.transfer_point')).toContainText('A1')
})

test('invalid login is rejected', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Username').fill('not-a-real-user')
  await page.getByLabel('Password').fill('WrongPassword123!')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert')).toContainText('Invalid credentials')
  await expect(page).toHaveURL(/\/login/)
})

test('expires the login after five minutes without a foreground API call', async ({ page }) => {
  await page.clock.install()
  await loginPage(page, 'technician')

  await page.clock.fastForward(300_001)

  await expect(page).toHaveURL(/\/login/)
})

test('a foreground API call resets the five-minute idle timeout', async ({ page }) => {
  await page.clock.install()
  await loginPage(page, 'technician')
  await page.clock.fastForward(250_000)

  await page.getByRole('link', { name: 'Shuttle Status' }).click()
  await expect(page.getByRole('heading', { name: 'Shuttle Status' })).toBeVisible()
  await page.clock.fastForward(299_000)
  await expect(page).not.toHaveURL(/\/login/)

  await page.clock.fastForward(1_001)
  await expect(page).toHaveURL(/\/login/)
})

test('protected routes and logout session behavior', async ({ page }) => {
  await page.goto('/dashboard')
  await expect(page).toHaveURL(/\/login/)
  await loginPage(page, 'admin')
  await page.goto('/users')
  await expect(page.getByRole('heading', { name: 'User Management' })).toBeVisible()
  await page.getByRole('button', { name: 'Log out' }).click()
  await page.goto('/warehouse')
  await expect(page).toHaveURL(/\/login/)
})

test('auditor sees pallet details but no operational or user controls', async ({ page }) => {
  await loginPage(page, 'auditor')
  await expect(page.getByRole('link', { name: 'Users' })).toHaveCount(0)
  await page.locator('.location.occupied').first().click()
  await expect(page.getByText('Pallet number', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Unload pallet' })).toHaveCount(0)
  await page.locator('.location.free').first().click()
  await expect(page.getByRole('button', { name: 'Load pallet' })).toHaveCount(0)
})

test('technician can load and unload a pallet', async ({ page, request }) => {
  await ensureLocationFree(request, 'admin', 'E2')
  await loginPage(page, 'technician')
  await page.locator('.location').filter({ hasText: 'E2' }).click()
  await page.getByRole('button', { name: 'Load pallet' }).click()
  await page.getByLabel('Pallet number').fill(`PAL-E2-${Date.now()}`)
  await page.getByLabel('Barcode').fill(`BC-E2-${Date.now()}`)
  await page.getByLabel('Product name').fill('Playwright Test Parts')
  await page.getByLabel('Quantity').fill('7')
  await page.getByRole('button', { name: 'Load pallet' }).last().click()
  await expect(page.locator('.location.occupied').filter({ hasText: 'E2' })).toBeVisible()

  await page.locator('.location.occupied').filter({ hasText: 'E2' }).click()
  await page.getByRole('button', { name: 'Unload pallet' }).click()
  await expect(page.getByRole('alertdialog')).toContainText('Unload this pallet?')
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click()
  await expect(page.locator('.location.occupied').filter({ hasText: 'E2' })).toBeVisible()
  await page.getByRole('button', { name: 'Unload pallet' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Confirm unload' }).click()
  await expect(page.locator('.location.free').filter({ hasText: 'E2' })).toBeVisible()
})

test('auditor cannot bypass backend load restriction', async ({ request }) => {
  const access = await apiLogin(request, 'auditor')
  const response = await request.post(`${apiBase}/api/warehouse/pallets/load/`, {
    headers: { Authorization: `Bearer ${access}` },
    data: {
      pallet_number: `PAL-AUDIT-${Date.now()}`,
      barcode: `BC-AUDIT-${Date.now()}`,
      product_name: 'Forbidden Test',
      quantity: 1,
      destination_location: 'E3',
    },
  })
  expect(response.status()).toBe(403)

  const mapResponse = await request.get(`${apiBase}/api/warehouse/map/`, {
    headers: { Authorization: `Bearer ${access}` },
  })
  expect(mapResponse.ok()).toBeTruthy()
  const map = await mapResponse.json()
  const occupied = map.locations.find(
    (location: { pallet?: { pallet_number: string } | null }) => location.pallet,
  )
  expect(occupied?.pallet).toBeTruthy()
  const unloadResponse = await request.post(`${apiBase}/api/warehouse/pallets/unload/`, {
    headers: { Authorization: `Bearer ${access}` },
    data: { pallet_number: occupied.pallet.pallet_number },
  })
  expect(unloadResponse.status()).toBe(403)
})

test('dashboard API is restricted to Admin and Auditor roles', async ({ request }) => {
  const endpoints = [
    '/api/warehouse/dashboard/',
    '/api/warehouse/dashboard/history/',
  ]

  for (const role of ['admin', 'auditor', 'technician'] as const) {
    const access = await apiLogin(request, role)
    for (const endpoint of endpoints) {
      const response = await request.get(`${apiBase}${endpoint}`, {
        headers: { Authorization: `Bearer ${access}` },
      })
      expect(response.status()).toBe(role === 'technician' ? 403 : 200)
    }
  }

  for (const endpoint of endpoints) {
    const response = await request.get(`${apiBase}${endpoint}`)
    expect(response.status()).toBe(401)
  }
})

test('warehouse displays a backend authorization failure during a technician session', async ({ page, request }) => {
  const freeLocation = 'C2'
  await ensureLocationFree(request, 'admin', freeLocation)
  const { username } = await loginPage(page, 'technician')
  const adminAccess = await apiLogin(request, 'admin')
  const usersResponse = await request.get(`${apiBase}/api/users/`, {
    headers: { Authorization: `Bearer ${adminAccess}` },
  })
  expect(usersResponse.ok()).toBeTruthy()
  const users = await usersResponse.json() as Array<{ id: number; username: string }>
  const technician = users.find((user) => user.username === username)
  expect(technician).toBeTruthy()
  if (!technician) throw new Error('Configured technician account was not found')

  const updateRole = (role: 'auditor' | 'technician') => request.patch(
    `${apiBase}/api/users/${technician.id}/`,
    {
      headers: { Authorization: `Bearer ${adminAccess}` },
      data: { role },
    },
  )

  const changedRole = await updateRole('auditor')
  expect(changedRole.ok()).toBeTruthy()

  try {
    await page.locator('.location.free').filter({ hasText: freeLocation }).click()
    await page.getByRole('button', { name: 'Load pallet' }).click()
    await page.getByLabel('Pallet number').fill(`PAL-DENIED-${Date.now()}`)
    await page.getByLabel('Barcode').fill(`BC-DENIED-${Date.now()}`)
    await page.getByLabel('Product name').fill('Authorization Test')
    await page.getByLabel('Quantity').fill('1')
    await page.getByRole('dialog').getByRole('button', { name: 'Load pallet' }).click()
    await expect(page.getByRole('dialog').getByRole('alert'))
      .toContainText('Access restricted to technicians and administrators.')
  } finally {
    const restoredRole = await updateRole('technician')
    expect(restoredRole.ok()).toBeTruthy()
  }
})

test('admin, auditor and technician have expected user management access', async ({ browser }) => {
  for (const role of ['admin', 'auditor', 'technician'] as const) {
    const context = await browser.newContext()
    const page = await context.newPage()
    await loginPage(page, role)
    await page.goto('/users')
    if (role === 'admin') {
      await expect(page.getByRole('heading', { name: 'User Management' })).toBeVisible()
    } else {
      await expect(page).not.toHaveURL(/\/users/)
    }
    await context.close()
  }
})

test('dashboard and shuttle show API-backed data', async ({ page }) => {
  await loginPage(page, 'auditor')
  await page.getByRole('link', { name: 'Dashboard' }).click()
  await expect(page.getByRole('heading', { name: 'Warehouse Dashboard' })).toBeVisible()
  await expect(page.getByText('Storage capacity')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Occupancy history' })).toBeVisible()
  await page.getByRole('link', { name: 'Shuttle Status' }).click()
  await expect(page.getByRole('heading', { name: 'Shuttle Status' })).toBeVisible()
  await expect(page.getByText('Battery', { exact: true })).toBeVisible()
})

test('cross-session load and unload update within five seconds', async ({ browser, request }) => {
  await ensureLocationFree(request, 'admin', 'D5')

  const contextOne = await browser.newContext()
  const contextTwo = await browser.newContext()
  const pageOne = await contextOne.newPage()
  const pageTwo = await contextTwo.newPage()
  await loginPage(pageOne, 'technician')
  await loginPage(pageTwo, 'technician')

  await pageOne.locator('.location').filter({ hasText: 'D5' }).click()
  await pageOne.getByRole('button', { name: 'Load pallet' }).click()
  const palletNumber = `PAL-CROSS-${Date.now()}`
  await pageOne.getByLabel('Pallet number').fill(palletNumber)
  await pageOne.getByLabel('Barcode').fill(`BC-CROSS-${Date.now()}`)
  await pageOne.getByLabel('Product name').fill('Cross Session Test')
  await pageOne.getByLabel('Quantity').fill('4')
  await pageOne.getByRole('button', { name: 'Load pallet' }).last().click()

  await expect(pageTwo.locator('.location.occupied').filter({ hasText: 'D5' })).toBeVisible({ timeout: 5000 })

  await pageOne.locator('.location.occupied').filter({ hasText: 'D5' }).click()
  await pageOne.getByRole('button', { name: 'Unload pallet' }).click()
  await expect(pageOne.getByRole('alertdialog')).toBeVisible()
  await pageOne.getByRole('alertdialog').getByRole('button', { name: 'Confirm unload' }).click()
  await expect(pageTwo.locator('.location.free').filter({ hasText: 'D5' })).toBeVisible({ timeout: 5000 })

  await contextOne.close()
  await contextTwo.close()
})

test('all pages fit mobile and tablet viewports without page overflow', async ({ page }) => {
  const checkNoHorizontalOverflow = async () => {
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    )
    expect(overflow).toBeFalsy()
  }

  await page.setViewportSize({ width: 320, height: 780 })
  await page.goto('/login')
  await checkNoHorizontalOverflow()
  await loginPage(page, 'admin')

  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 })

    await page.goto('/warehouse')
    await expect(page.getByRole('heading', { name: 'Warehouse Map' })).toBeVisible()
    await page.locator('.location.free').first().click()
    await page.getByRole('button', { name: 'Load pallet' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await checkNoHorizontalOverflow()
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()

    const occupied = page.locator('.location.occupied')
    if (await occupied.count()) {
      await occupied.first().click()
      await page.getByRole('button', { name: 'Unload pallet' }).click()
      await expect(page.getByRole('alertdialog')).toBeVisible()
      await checkNoHorizontalOverflow()
      await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click()
    }

    await page.goto('/dashboard')
    await expect(page.getByRole('heading', { name: 'Warehouse Dashboard' })).toBeVisible()
    await checkNoHorizontalOverflow()

    await page.goto('/shuttle')
    await expect(page.getByRole('heading', { name: 'Shuttle Status' })).toBeVisible()
    await checkNoHorizontalOverflow()

    await page.goto('/users')
    await expect(page.getByRole('heading', { name: 'User Management' })).toBeVisible()
    await page.getByRole('button', { name: 'Create user' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await checkNoHorizontalOverflow()
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
  }
})

test('mobile login card is vertically centered', async ({ page }) => {
  for (const viewport of [
    { width: 320, height: 780 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport)
    await page.goto('/login')
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()

    const card = await page.locator('.login-card').boundingBox()
    if (!card) throw new Error('Login card should be visible in the viewport')
    const center = card.y + card.height / 2
    expect(Math.abs(center - viewport.height / 2)).toBeLessThan(3)
  }
})

test('admin creates a user who can then log in with the submitted password', async ({ page }) => {
  const username = `created-${Date.now()}`
  const password = `NewAccount-${crypto.randomUUID()}-Good!`

  await loginPage(page, 'admin')
  await page.goto('/users')
  await page.getByRole('button', { name: 'Create user' }).click()
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Email').fill(`${username}@example.com`)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('dialog').getByLabel('Role').selectOption('technician')
  await page.getByRole('dialog').getByRole('button', { name: 'Create' }).click()
  await expect(page.getByRole('status')).toContainText('User created.')
  await expect(page.getByRole('cell', { name: username, exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Log out' }).click()
  await expect(page).toHaveURL(/\/login/)
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Warehouse Map' })).toBeVisible()
})

test('user creation displays password validation errors from the API', async ({ page }) => {
  const username = `weak-password-${Date.now()}`

  await loginPage(page, 'admin')
  await page.goto('/users')
  await page.getByRole('button', { name: 'Create user' }).click()
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Email').fill(`${username}@example.com`)
  await page.getByLabel('Password').fill('12345')
  await page.getByRole('dialog').getByLabel('Role').selectOption('technician')
  await page.getByRole('dialog').getByRole('button', { name: 'Create' }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('password')
  await expect(page.getByRole('dialog')).toBeVisible()
})

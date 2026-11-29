import { test, expect } from '@playwright/test'

function requiredEnvironment(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(`${name} must be supplied by the evaluation environment`)
  return value
}

test('technician can log in and see the 5x5 warehouse map', async ({ page }) => {
  const username = requiredEnvironment('EVAL_TECHNICIAN_USERNAME')
  const password = requiredEnvironment('EVAL_TECHNICIAN_PASSWORD')

  await page.goto('/login')
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(page).toHaveURL(/\/warehouse/)
  await expect(page.getByRole('heading', { name: 'Warehouse Map' })).toBeVisible()
  await expect(page.locator('.location')).toHaveCount(25)
  await expect(page.locator('.location.transfer_point')).toContainText('A1')
})

test('auditor cannot see pallet operations or user administration', async ({ page }) => {
  const username = requiredEnvironment('EVAL_AUDITOR_USERNAME')
  const password = requiredEnvironment('EVAL_AUDITOR_PASSWORD')

  await page.goto('/login')
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(page).toHaveURL(/\/warehouse/)
  await expect(page.getByRole('link', { name: 'Users' })).toHaveCount(0)
  await page.locator('.location.free').first().click()
  await expect(page.getByRole('button', { name: 'Load pallet' })).toHaveCount(0)
})

test('auditor dashboard and shuttle status display API data', async ({ page }) => {
  const username = requiredEnvironment('EVAL_AUDITOR_USERNAME')
  const password = requiredEnvironment('EVAL_AUDITOR_PASSWORD')

  await page.goto('/login')
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()

  await page.getByRole('link', { name: 'Dashboard' }).click()
  await expect(page.getByRole('heading', { name: 'Warehouse Dashboard' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Occupancy history' })).toBeVisible()

  await page.getByRole('link', { name: 'Shuttle Status' }).click()
  await expect(page.getByRole('heading', { name: 'Shuttle Status' })).toBeVisible()
  await expect(page.getByText('Battery', { exact: true })).toBeVisible()
})

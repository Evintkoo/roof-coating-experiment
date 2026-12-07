import { type Browser, chromium, type LaunchOptions } from "playwright"

/**
 * chromium.launch with up to five attempts of 15 s each (a launch that hangs is killed and retried): with several test files starting Chrome at once, a launch sometimes dies before the
 * devtools pipe is up ("Connection terminated while reading from pipe"). A real launch problem still fails after the last attempt.
 */
export async function launchChrome(o: LaunchOptions = {}): Promise<Browser> {
  let last: unknown
  for (let i = 0; i < 5; i++) {
    try {
      return await chromium.launch({
        channel: "chrome",
        headless: true,
        timeout: 15_000,
        ...o,
      })
    } catch (e) {
      last = e
      await new Promise((r) => setTimeout(r, 500 * (i + 1)))
    }
  }
  throw last
}

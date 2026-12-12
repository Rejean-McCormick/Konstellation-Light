// Playwright Locator.first() is a method, not a property.
export async function checkLexicalSearch(page, selector, sample, need) {
  const rec = page.locator(selector).first();
  for (const term of [sample.label, sample.alias]) {
    await page.locator('#search').fill(term);
    await rec.waitFor({state:'visible',timeout:20000});
    need((await rec.locator('strong').innerText())===sample.label,'Label or alias search mismatch');
  }
  await rec.click();
}

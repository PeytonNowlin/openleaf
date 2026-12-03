import { expect, test } from '@playwright/test'

test('an untouched carousel submits its radios only inside the HTML field', async ({ page }) => {
  await page.goto('/packages/element/test/e2e/harness-session.html')
  const html = '<div class="promo"><input type="radio" id="slide" name="slides" checked=""><label for="slide">Slide</label></div>'
  const result = await page.evaluate((content) => {
    const form = document.createElement('form')
    const field = document.createElement('textarea')
    field.id = field.name = 'carousel'
    field.value = content
    const editor = document.createElement('openleaf-editor')
    editor.setAttribute('for', field.id)
    editor.setAttribute('preserve-radios', '')
    form.append(field, editor)
    document.body.append(form)
    form.dispatchEvent(new Event('submit', { cancelable: true }))
    const data = new FormData(form)
    return { html: data.get('carousel'), activeRadios: form.querySelectorAll('input[type=radio]').length, submittedRadio: data.has('slides') }
  }, html)
  expect(result).toEqual({ html, activeRadios: 0, submittedRadio: false })
})

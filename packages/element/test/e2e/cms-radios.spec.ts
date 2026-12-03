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

test('a carousel survives cutting and pasting its serialized clipboard HTML', async ({ page }) => {
  await page.goto('/packages/element/test/e2e/harness-session.html')
  const result = await page.evaluate(() => {
    const host = document.createElement('openleaf-editor') as import('../../src/index.js').OpenLeafEditor
    host.setAttribute('preserve-radios', '')
    document.body.append(host)
    host.value = '<div class="hero"><input type="radio" name="slide" checked=""><label>Slide</label></div>'
    const view = host.view!
    const radioMarkup = (html: string) => new DOMParser().parseFromString(html, 'text/html').querySelector('.hero > input')?.outerHTML
    const original = radioMarkup(host.value)
    const end = view.state.doc.content.size
    const clipboard = view.serializeForClipboard(view.state.doc.slice(0, end)).dom.innerHTML
    view.dispatch(view.state.tr.delete(0, end))
    view.pasteHTML(clipboard)
    return { original, copied: radioMarkup(clipboard), pasted: radioMarkup(host.value), radiosInCanvas: view.dom.querySelectorAll('input').length }
  })
  expect(result.original).toBeDefined()
  expect(result.copied).toBe(result.original)
  expect(result.pasted).toBe(result.original)
  expect(result.radiosInCanvas).toBe(0)
})

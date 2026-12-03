import { expect, it } from 'vitest'
import { roundTrip } from '../src/index.js'

const radio = '<input type="radio" id="slide" name="slides" value="first" checked="" class="dot">'
const carousel = '<div class="promo">' + radio + '<label for="slide">First</label></div>'

it.each([radio, carousel, '<p>Slide ' + radio + '</p>'])('preserves opted-in radios across saves', (html) => {
  expect(roundTrip(html, { preserveRadios: true })).toBe(html)
  expect(roundTrip(html)).not.toContain('<input')
})

it('keeps forms, non-radio inputs and control association attributes filtered', () => {
  const html = '<div class="promo"><input type="radio" form="settings" autofocus><input type="text"><form>' + radio + '</form></div>'
  expect(roundTrip(html, { preserveRadios: true })).toBe('<div class="promo"><input type="radio"></div>')
})

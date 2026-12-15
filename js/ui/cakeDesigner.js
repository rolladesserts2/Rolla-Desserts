/**
 * ROLLA DESSERTS — the cake designer page.
 *
 * The cake is drawn as SVG from the chosen pieces, so it updates instantly and
 * stays crisp on a phone. Nothing is sent anywhere until "اطلبها", which adds
 * one line to the normal cart.
 */

import {
  CAKE_FILLINGS,
  CAKE_FROSTINGS,
  CAKE_LIMITS,
  CAKE_SHAPES,
  CAKE_TOPPINGS,
  cakeCartItem,
  cakeLabels,
  cakeSpecLines,
  frostingOf,
  normalizeCake,
} from '../core/custom-cake.js';
import { addToCart } from '../store/cart.js';
import { askSignIn } from './sign-in-gate.js';

const lang = document.documentElement.lang.toLowerCase().startsWith('ar') ? 'ar' : 'en';
const labels = cakeLabels(lang);
const ar = lang === 'ar';

const FILLING_HEX = {
  strawberry: '#e2566f',
  chocolate: '#5a3620',
  vanilla: '#f3e3bd',
  pistachio: '#a9c47f',
  lotus: '#b9713f',
};

const state = normalizeCake({ shape: 'round', frosting: 'pink', filling: 'strawberry', toppings: ['strawberry'] });

const stage = document.querySelector('[data-cake-stage]');
const controls = document.querySelector('[data-cake-controls]');
const summary = document.querySelector('[data-cake-summary]');
const feedback = document.querySelector('[data-cake-feedback]');

function contrast(hex) {
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#2a1b12' : '#fff8f2';
}

function toppingMarks() {
  const marks = [];
  const spots = [
    [120, 148],
    [170, 138],
    [222, 148],
    [145, 160],
    [198, 160],
  ];
  state.toppings.forEach((topping, index) => {
    const [x, y] = spots[index * 2] || spots[0];
    if (topping === 'strawberry') {
      marks.push(`<g><circle cx="${x}" cy="${y}" r="11" fill="#e23b52"/><path d="M${x - 6} ${y - 10} l6 -6 l6 6 z" fill="#4c8b3f"/></g>`);
    } else if (topping === 'chocolate') {
      marks.push(`<g><rect x="${x - 12}" y="${y - 5}" width="24" height="9" rx="4" fill="#4a2c17" transform="rotate(-12 ${x} ${y})"/><rect x="${x - 6}" y="${y + 6}" width="20" height="8" rx="4" fill="#3a2212" transform="rotate(8 ${x} ${y})"/></g>`);
    } else if (topping === 'sprinkles') {
      marks.push(
        Array.from({ length: 7 }, (_, dot) => {
          const dx = x - 18 + dot * 6;
          const dy = y + (dot % 2 ? 5 : -5);
          const colour = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2'][dot % 4];
          return `<rect x="${dx}" y="${dy}" width="7" height="3" rx="1.5" fill="${colour}" transform="rotate(${dot * 24} ${dx} ${dy})"/>`;
        }).join(''),
      );
    } else if (topping === 'flowers') {
      marks.push(
        Array.from({ length: 5 }, (_, petal) => {
          const angle = (petal / 5) * Math.PI * 2;
          return `<circle cx="${(x + Math.cos(angle) * 7).toFixed(1)}" cy="${(y + Math.sin(angle) * 7).toFixed(1)}" r="5" fill="#ff9ec4"/>`;
        }).join('') + `<circle cx="${x}" cy="${y}" r="4" fill="#ffd166"/>`,
      );
    }
  });
  return marks.join('');
}

function cakeSvg() {
  const frosting = frostingOf(state.frosting);
  const filling = FILLING_HEX[state.filling];
  const ink = contrast(frosting.hex);

  let body = '';
  if (state.shape === 'square') {
    body = `
      <rect x="72" y="152" width="216" height="150" rx="10" fill="${frosting.hex}"/>
      <rect x="72" y="152" width="216" height="26" rx="10" fill="${frosting.light}"/>
      <rect x="72" y="232" width="216" height="26" fill="${filling}"/>`;
  } else if (state.shape === 'heart') {
    body = `
      <path d="M180 320 C 96 262 66 214 66 176 C 66 140 96 122 126 122 C 150 122 168 134 180 152 C 192 134 210 122 234 122 C 264 122 294 140 294 176 C 294 214 264 262 180 320 Z" fill="${frosting.hex}"/>
      <path d="M180 300 C 110 250 86 210 86 180 C 86 154 108 142 128 142 C 150 142 168 156 180 172 C 192 156 210 142 232 142 C 252 142 274 154 274 180 C 274 210 250 250 180 300 Z" fill="${filling}" opacity="0.55"/>`;
  } else {
    body = `
      <rect x="80" y="160" width="200" height="142" rx="26" fill="${frosting.hex}"/>
      <ellipse cx="180" cy="160" rx="100" ry="24" fill="${frosting.light}"/>
      <rect x="80" y="236" width="200" height="26" fill="${filling}"/>`;
  }

  const drips =
    state.shape === 'heart'
      ? ''
      : `<path d="M80 168 q12 26 24 0 q12 26 24 0 q12 26 24 0 q12 26 24 0 q12 26 24 0 q12 26 24 0 q12 26 24 0 q12 26 24 0 l0 -18 l-192 0 z" fill="${frosting.light}" opacity="0.95"/>`;

  return `
    <svg viewBox="0 0 360 360" role="img" aria-label="${ar ? 'معاينة الكيكة' : 'Cake preview'}">
      <ellipse cx="180" cy="322" rx="118" ry="18" fill="rgba(0,0,0,0.45)"/>
      ${body}
      ${drips}
      ${toppingMarks()}
      ${
        state.name
          ? `<text x="180" y="212" text-anchor="middle" font-family="system-ui, sans-serif" font-size="20" font-weight="700" fill="${ink}">${state.name.replace(/[<>&]/g, '')}</text>`
          : ''
      }
    </svg>`;
}

function chip(label, active, attrs) {
  return `<button type="button" class="cake-chip${active ? ' is-active' : ''}" ${attrs}>${label}</button>`;
}

function controlsMarkup() {
  return `
    <fieldset class="cake-group">
      <legend>${labels.shape}</legend>
      <div class="cake-chips">
        ${CAKE_SHAPES.map((id) => chip(labels.shapes[id], state.shape === id, `data-shape="${id}"`)).join('')}
      </div>
    </fieldset>
    <fieldset class="cake-group">
      <legend>${labels.frosting}</legend>
      <div class="cake-chips">
        ${CAKE_FROSTINGS.map(
          (entry) =>
            `<button type="button" class="cake-swatch${state.frosting === entry.id ? ' is-active' : ''}" data-frosting="${entry.id}" aria-label="${labels.frostings[entry.id]}" style="--swatch:${entry.hex}"></button>`,
        ).join('')}
      </div>
    </fieldset>
    <fieldset class="cake-group">
      <legend>${labels.filling}</legend>
      <div class="cake-chips">
        ${CAKE_FILLINGS.map((id) => chip(labels.fillings[id], state.filling === id, `data-filling="${id}"`)).join('')}
      </div>
    </fieldset>
    <fieldset class="cake-group">
      <legend>${labels.toppingsTitle}</legend>
      <div class="cake-chips">
        ${CAKE_TOPPINGS.map((id) => chip(labels.toppings[id], state.toppings.includes(id), `data-topping="${id}"`)).join('')}
      </div>
    </fieldset>
    <label class="cake-group">
      <span class="store-label">${labels.name}</span>
      <input class="input" type="text" maxlength="${CAKE_LIMITS.maxNameLength}" data-cake-name value="${state.name}" />
    </label>`;
}

function render() {
  if (stage) stage.innerHTML = cakeSvg();
  if (controls) controls.innerHTML = controlsMarkup();
  if (summary) {
    summary.innerHTML = cakeSpecLines(state, lang)
      .map((line) => `<li>${line.replace(/[<>&]/g, '')}</li>`)
      .join('');
  }
}

function toggleTopping(id) {
  const at = state.toppings.indexOf(id);
  if (at >= 0) state.toppings.splice(at, 1);
  else if (state.toppings.length < CAKE_LIMITS.maxToppings) state.toppings.push(id);
  else state.toppings.shift(), state.toppings.push(id);
  render();
}

controls?.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.shape) state.shape = button.dataset.shape;
  else if (button.dataset.frosting) state.frosting = button.dataset.frosting;
  else if (button.dataset.filling) state.filling = button.dataset.filling;
  else if (button.dataset.topping) return toggleTopping(button.dataset.topping);
  render();
});

controls?.addEventListener('input', (event) => {
  if (event.target.matches('[data-cake-name]')) {
    state.name = event.target.value.slice(0, CAKE_LIMITS.maxNameLength);
    if (stage) stage.innerHTML = cakeSvg();
    if (summary) {
      summary.innerHTML = cakeSpecLines(state, lang)
        .map((line) => `<li>${line.replace(/[<>&]/g, '')}</li>`)
        .join('');
    }
  }
});

document.querySelector('[data-cake-order]')?.addEventListener('click', async () => {
  if (!(await askSignIn({ host: feedback?.parentElement || document.body }))) return;
  const item = cakeCartItem(state, lang);
  addToCart(item, 1);
  if (feedback) {
    feedback.textContent = ar
      ? 'اتضافت للسلة. السعر بيتأكد من المحل في المكالمة.'
      : 'Added to your cart. The price is confirmed by the shop when they call.';
    feedback.hidden = false;
    feedback.classList.add('form-success', 'is-visible');
  }
  window.location.href = 'cart.html';
});

render();

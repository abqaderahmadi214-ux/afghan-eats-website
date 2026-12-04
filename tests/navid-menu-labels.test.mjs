import { test } from 'node:test';
import assert from 'node:assert/strict';
import labels from '../assets/navid-menu-labels.js';

const navid = { id: 'a0af9735-5ea0-4dde-aa44-0c5fbb208c2b', _browse_menu_preview: true };
const photo = { source_label: 'Restaurant photo' };
const dish = Object.freeze({
  id: '01a85a45-0fd2-4fd9-88cb-a714e2caa61c', name: 'منتو', name_dari: 'منتو', price: 150,
  is_available: false, image_url: '/uploads/current-owner-photo.webp', _menuImagePresentation: photo,
});
const category = Object.freeze({
  id: '8bfe5f36-f6e9-4711-b374-bc0d9be95284', name: 'برنج و گوشت', name_dari: null,
});
const source = Object.freeze({ items: Object.freeze([dish]), categories: Object.freeze([category]) });

test('Navid browse menu gains English labels after source photo mapping', () => {
  const actual = labels.localizeNavidMenu(navid, source);
  assert.deepEqual(actual.items[0], { ...dish, name: 'Mantu' });
  assert.strictEqual(actual.items[0]._menuImagePresentation, photo);
  assert.deepEqual(actual.categories[0], { ...category, name: 'Rice and Meat', name_dari: 'برنج و گوشت' });
  assert.equal(source.items[0].name, 'منتو');
});
test('Navid labels do not change other restaurants or the ordering path', () => {
  assert.strictEqual(labels.localizeNavidMenu({ ...navid, id: 'other-restaurant' }, source), source);
  assert.strictEqual(labels.localizeNavidMenu({ ...navid, _browse_menu_preview: false }, source), source);
});
test('future owner edits and unmapped dishes are preserved', () => {
  const updated = { ...dish, name: 'Owner-supplied English name' };
  const newDish = { ...dish, id: 'new-id' };
  const result = labels.localizeNavidMenu(navid, { ...source, items: [updated, newDish] });
  assert.strictEqual(result.items[0], updated);
  assert.strictEqual(result.items[1], newDish);
});

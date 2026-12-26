import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detect_language, text_in, localized_in, vietnamese_in, languages } from '../dist/language.js';
import { toSieuviet, toQuocNgu } from '../dist/orthography.js';

const back = { en: 'back', vi: 'quay lại', zh: '返回' };

test('the browser language picks the interface language', () => {
  assert.equal(detect_language(['vi-VN', 'en']), 'vi');
  assert.equal(detect_language(['zh-TW']), 'zh-Hant');
  assert.equal(detect_language(['zh-Hant-HK']), 'zh-Hant');
  assert.equal(detect_language(['zh-CN']), 'zh');
  assert.equal(detect_language(['fr-FR', 'zh']), 'zh');
  assert.equal(detect_language(['fr-FR']), 'en');
  assert.equal(detect_language([]), 'en');
  assert.deepEqual(languages, ['en', 'zh', 'zh-Hant', 'vi', 'vi-sieuviet']);
});

test('text falls back: Traditional to Simplified, siêw việt to converted quốc ngữ, the rest to English', () => {
  assert.equal(text_in('vi', back), 'quay lại');
  assert.equal(text_in('zh-Hant', back), '返回');
  assert.equal(text_in('vi-sieuviet', { en: 'pho', vi: 'phở' }), 'fở');
  assert.equal(text_in('vi-sieuviet', { en: 'only english' }), 'only english');
  assert.equal(text_in('zh', 'plain'), 'plain');
  assert.equal(text_in('en', { en: '{count} players, {missing}' }, { count: 3 }), '3 players, {missing}');
});

test('siêw việt keeps ⟦quoted⟧ quốc ngữ, and ⟪examples⟫ show siêw việt in any language', () => {
  assert.equal(text_in('vi-sieuviet', { en: '', vi: 'chữ ⟦phở⟧ là phở' }), 'chữ phở là fở');
  assert.equal(text_in('vi', { en: '', vi: 'chữ ⟦phở⟧' }), 'chữ phở');
  assert.equal(text_in('en', { en: 'write ⟪phở⟫' }), 'write fở');
});

test('localized copy converts every string inside vi', () => {
  const copy = { en: { title: 'settings', list: ['a'] }, vi: { title: 'cài đặt bàn phím', list: ['khuỷu'] } };
  assert.deepEqual(localized_in('vi-sieuviet', copy), { title: 'cài đặt bàn fím', list: ['khwỉw'] });
  assert.deepEqual(localized_in('zh', copy), copy.en);
  assert.equal(vietnamese_in('vi-sieuviet', 'tiếng việt'), 'tiếng việt');
  assert.equal(vietnamese_in('vi', 'phở'), 'phở');
});

test('quốc ngữ and siêw việt convert both ways by rule', () => {
  const pairs = [['phở', 'fở'], ['khuỷu', 'khwỉw'], ['nghiêng', 'ngiêng'], ['rau', 'răw'], ['quốc', 'cuốc'], ['giao diện', 'zaw diện'], ['Xin Chào', 'Xin Chàw']];
  for (const [quoc, sieu] of pairs) {
    assert.equal(toSieuviet(quoc), sieu);
    assert.equal(toQuocNgu(sieu), quoc);
  }
  assert.equal(toSieuviet('king they rio'), 'king they rio');
});

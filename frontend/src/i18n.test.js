import test from 'node:test';
import assert from 'node:assert/strict';
import {languages, translate} from './i18n.js';

test('offers Russian, English and Kazakh and translates profile sections', () => {
  assert.deepEqual(languages.map(({value}) => value), ['ru', 'en', 'kk']);
  assert.equal(translate('Личные данные', 'en'), 'Personal details');
  assert.equal(translate('Личные данные', 'kk'), 'Жеке деректер');
  assert.equal(translate('Конфиденциальность и управление данными', 'en'), 'Privacy and data management');
  assert.equal(translate('Мои отзывы', 'kk'), 'Пікірлерім');
  assert.equal(translate('Оплата бронирования', 'en'), 'Booking payment');
  assert.equal(translate('Категория номера', 'kk'), 'Бөлме санаты');
  assert.equal(translate('Как рассчитывается стоимость?', 'en'), 'How is the price calculated?');
  assert.equal(translate('Забыли пароль?', 'en'), 'Forgot password?');
  assert.equal(translate('Забыли пароль?', 'kk'), 'Құпиясөзді ұмыттыңыз ба?');
  assert.equal(translate('Изменить пароль', 'en'), 'Change password');
  assert.equal(translate('Изменить пароль', 'kk'), 'Құпиясөзді өзгерту');
});

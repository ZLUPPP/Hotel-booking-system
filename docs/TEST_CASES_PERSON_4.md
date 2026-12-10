# 15 Тест-кейсов: Booking & Payment Management (Person 4)

Документ содержит полную спецификацию 15 тест-кейсов для модуля **Бронирование и Оплата (Person 4)** информационной системы отеля (**Hotel Booking System**). Тест-кейсы покрывают бизнес-логику, безопасность, валидацию данных, обработку конкурентных запросов и идемпотентность.

Все 15 тест-кейсов реализованы в виде автоматизированных асинхронных тестов в файле [backend/tests/test_bookings_payments.py](file:///Users/yernazarsarsemkhan/Desktop/5th%20semestr/BIS/Project/Hotel/backend/tests/test_bookings_payments.py).

---

## 1. Сводная таблица тест-кейсов

| ID | Название тест-кейса | Модуль | Метод и Endpoint | Тип проверки | Ожидаемый статус |
|---|---|---|---|---|---|
| **TC-01** | Успешное создание бронирования и серверный расчет суммы | Booking | `POST /api/v1/bookings` | Позитивный (Happy Path) | `201 Created` |
| **TC-02** | Отклонение бронирования на прошедшую дату | Booking | `POST /api/v1/bookings` | Негативный / Валидация | `422 Unprocessable Entity` |
| **TC-03** | Отклонение бронирования при невалидных датах (`check_out <= check_in`) | Booking | `POST /api/v1/bookings` | Негативный / Граничный | `422 Unprocessable Entity` |
| **TC-04** | Попытка бронирования несуществующего номера | Booking | `POST /api/v1/bookings` | Негативный / Целостность | `404 Not Found` |
| **TC-05** | Запрет бронирования деактивированного номера (`is_active=False`) | Booking | `POST /api/v1/bookings` | Негативный / Состояние | `404 Not Found` |
| **TC-06** | Защита от овербукинга при пересечении интервалов дат | Booking | `POST /api/v1/bookings` | Негативный / Конкурентность | `409 Conflict` (`room_unavailable`) |
| **TC-07** | Разрешение бронирования «стык в стык» (полуоткрытый интервал `[in, out)`) | Booking | `POST /api/v1/bookings` | Позитивный / Граничный | `201 Created` |
| **TC-08** | Изоляция бронирований гостей (защита от ID enumeration) | Security | `GET /api/v1/bookings/{id}` | Безопасность / IDOR | `404 Not Found` |
| **TC-09** | Фильтрация списка бронирований для роли `guest` | Security | `GET /api/v1/bookings` | Безопасность / Доступ | `200 OK` (только свои записи) |
| **TC-10** | Доступ сотрудников (`receptionist` / `admin`) ко всем бронированиям | RBAC | `GET /api/v1/bookings` & `GET /{id}` | Позитивный / Роли | `200 OK` |
| **TC-11** | Отмена бронирования гостем и освобождение занятых дат | Lifecycle | `POST /api/v1/bookings/{id}/cancel` | Позитивный / Жизненный цикл | `200 OK` (`status: cancelled`) |
| **TC-12** | Идемпотентность повторной отмены бронирования | Lifecycle | `POST /api/v1/bookings/{id}/cancel` | Позитивный / Идемпотентность | `200 OK` (`status: cancelled`) |
| **TC-13** | Успешная симуляция оплаты и подтверждение бронирования | Payment | `POST /api/v1/bookings/{id}/payments` | Позитивный (Happy Path) | `200 OK` (`status: confirmed`) |
| **TC-14** | Неуспешная оплата и сохранение статуса `pending` с фиксацией в истории | Payment | `POST /api/v1/bookings/{id}/payments` | Негативный / Состояние | `200 OK` (`status: pending`) |
| **TC-15** | Идемпотентность платежа, проверка конфликта параметров и блокировка оплат | Payment / Sec | `POST /api/v1/bookings/{id}/payments` | Идемпотентность / Конфликт | `200 OK` / `409 Conflict` |

---

## 2. Подробная спецификация тест-кейсов

### TC-01: Успешное создание бронирования (Happy Path)
* **Цель:** Проверить корректность создания бронирования авторизованным гостем с серверным расчетом суммы.
* **Бизнес-правило:** Сумма рассчитывается исключительно сервером: $\text{total\_amount} = \text{price\_per\_night} \times (\text{check\_out} - \text{check\_in})$. Клиент не может передать или подменить сумму/валюту. Начальный статус брони всегда `pending`.
* **Предусловия:**
  * Создан активный номер (`price_per_night = 15000.00 KZT`).
  * Зарегистрирован пользователь с ролью `guest`.
* **Запрос:**
  ```http
  POST /api/v1/bookings
  Authorization: Bearer <JWT_GUEST>
  Content-Type: application/json

  {
    "room_id": "<ROOM_UUID>",
    "check_in": "2030-08-01",
    "check_out": "2030-08-04"
  }
  ```
* **Шаги:**
  1. Отправить запрос на создание брони на 3 ночи.
* **Ожидаемый результат:**
  * HTTP-код `201 Created`.
  * `status`: `"pending"`.
  * `total_amount`: `"45000.00"` ($15000 \times 3$).
  * `currency`: `"KZT"`.
  * `guest_id`: совпадает с ID текущего пользователя из JWT.
  * Создана запись в таблице `bookings`.

---

### TC-02: Отклонение бронирования на прошедшую дату
* **Цель:** Убедиться, что система отклоняет бронирования с датой заезда в прошлом.
* **Бизнес-правило:** Дата заезда `check_in` не может быть меньше текущей даты отеля в часовом поясе `Asia/Qyzylorda`.
* **Предусловия:** Авторизованный гость.
* **Запрос:**
  ```http
  POST /api/v1/bookings
  Authorization: Bearer <JWT_GUEST>
  Content-Type: application/json

  {
    "room_id": "<ROOM_UUID>",
    "check_in": "2020-01-01",
    "check_out": "2020-01-05"
  }
  ```
* **Шаги:**
  1. Передать `check_in` из прошлого года.
* **Ожидаемый результат:**
  * HTTP-код `422 Unprocessable Entity`.
  * Тело ответа: `error.code == "validation_error"`.
  * Запись в БД не создается.

---

### TC-03: Отклонение бронирования при невалидных датах (`check_out <= check_in`)
* **Цель:** Проверить валидацию диапазона дат (минимальная длительность проживания — 1 ночь).
* **Бизнес-правило:** Выезд должен быть строго позже заезда (`check_out > check_in`). Бронирование на 0 ночей или с выездом раньше заезда запрещено.
* **Предусловия:** Авторизованный гость.
* **Запрос (Случай А — 0 ночей):**
  ```json
  {"room_id": "<ROOM_UUID>", "check_in": "2030-08-10", "check_out": "2030-08-10"}
  ```
* **Запрос (Случай Б — выезд раньше заезда):**
  ```json
  {"room_id": "<ROOM_UUID>", "check_in": "2030-08-10", "check_out": "2030-08-05"}
  ```
* **Ожидаемый результат:**
  * В обоих случаях HTTP-код `422 Unprocessable Entity`.

---

### TC-04: Ошибка при попытке бронирования несуществующего номера
* **Цель:** Проверить реакцию API на передачу отсутствующего `room_id`.
* **Бизнес-правило:** При отсутствии записи номера в БД возвращается стандартная ошибка 404.
* **Запрос:**
  ```http
  POST /api/v1/bookings
  Authorization: Bearer <JWT_GUEST>
  Content-Type: application/json

  {
    "room_id": "00000000-0000-0000-0000-000000000000",
    "check_in": "2030-08-01",
    "check_out": "2030-08-03"
  }
  ```
* **Ожидаемый результат:**
  * HTTP-код `404 Not Found`.
  * Сообщение: `"Room not found"`.

---

### TC-05: Запрет бронирования деактивированного номера
* **Цель:** Проверить, что деактивированный номер (`is_active = False`) недоступен для бронирования.
* **Бизнес-правило:** Выключенные номера скрываются из бронирования; попытка обращения к ним возвращает 404 (номера нет в каталоге доступных).
* **Предусловия:** В таблице `rooms` присутствует номер с `is_active = False`.
* **Запрос:**
  ```http
  POST /api/v1/bookings
  Authorization: Bearer <JWT_GUEST>
  Content-Type: application/json

  {
    "room_id": "<INACTIVE_ROOM_UUID>",
    "check_in": "2030-08-01",
    "check_out": "2030-08-03"
  }
  ```
* **Ожидаемый результат:**
  * HTTP-код `404 Not Found`.
  * Сообщение: `"Room not found"`.

---

### TC-06: Защита от овербукинга (конфликт дат с активной бронью)
* **Цель:** Проверить невозможность повторного бронирования номера на пересекающиеся даты.
* **Бизнес-правило:** Если для номера существует бронь со статусом `pending` или `confirmed`, интервал которой пересекается с запрашиваемым ($\text{start}_1 < \text{end}_2 \land \text{end}_1 > \text{start}_2$), запрос отклоняется.
* **Предусловия:**
  * Гость 1 успешно забронировал номер на даты `2030-08-10` — `2030-08-15`.
* **Запрос:**
  ```http
  POST /api/v1/bookings
  Authorization: Bearer <JWT_GUEST_2>
  Content-Type: application/json

  {
    "room_id": "<ROOM_UUID>",
    "check_in": "2030-08-12",
    "check_out": "2030-08-14"
  }
  ```
* **Ожидаемый результат:**
  * HTTP-код `409 Conflict`.
  * `error.code`: `"room_unavailable"`.
  * На уровне БД срабатывает проверка доступности и ограничение целостности (`excl_booking_room_dates`).

---

### TC-07: Разрешение бронирования «стык в стык» (Adjacent Intervals)
* **Цель:** Проверить корректность обработки интервалов вида $[check\_in, check\_out)$.
* **Бизнес-правило:** Дата выезда предыдущего гостя может совпадать с датой заезда следующего (выезд в 12:00, заезд в 14:00 одного и того же дня).
* **Предусловия:**
  * Гость 1 забронировал даты `2030-09-01` — `2030-09-05`.
* **Запрос:**
  ```http
  POST /api/v1/bookings
  Authorization: Bearer <JWT_GUEST_2>
  Content-Type: application/json

  {
    "room_id": "<ROOM_UUID>",
    "check_in": "2030-09-05",
    "check_out": "2030-09-10"
  }
  ```
* **Ожидаемый результат:**
  * HTTP-код `201 Created`.
  * Обе брони успешно сохраняются в БД.

---

### TC-08: Изоляция бронирований гостей (Privacy & ID Enumeration)
* **Цель:** Убедиться, что гость не имеет доступа к деталям чужих бронирований.
* **Бизнес-правило:** При попытке гостя обратиться к чужому ID брони возвращается 404 (а не 403), чтобы исключить утечку информации о существовании идентификатора.
* **Предусловия:**
  * Гость 1 создал бронь `booking_1`.
  * Запрос отправляет Гость 2.
* **Запрос:**
  ```http
  GET /api/v1/bookings/<BOOKING_1_UUID>
  Authorization: Bearer <JWT_GUEST_2>
  ```
* **Ожидаемый результат:**
  * HTTP-код `404 Not Found`.
  * Сообщение: `"Booking not found"`.

---

### TC-09: Фильтрация списка бронирований для гостя
* **Цель:** Проверить, что в общем списке `GET /api/v1/bookings` гость видит исключительно свои записи.
* **Бизнес-правило:** SQL-запрос списка бронирований для роли `guest` принудительно содержит фильтр `WHERE guest_id = current_user.id`.
* **Предусловия:**
  * В БД есть бронирования Гостя 1.
  * Гость 2 пока не создал ни одного бронирования.
* **Запрос:**
  ```http
  GET /api/v1/bookings
  Authorization: Bearer <JWT_GUEST_2>
  ```
* **Ожидаемый результат:**
  * HTTP-код `200 OK`.
  * `total`: `0`.
  * `items`: `[]` (пустой список).

---

### TC-10: Доступ сотрудников (Receptionist / Admin) ко всем бронированиям
* **Цель:** Проверить права сотрудников на чтение любых бронирований в системе.
* **Бизнес-правило:** Пользователи с ролями `receptionist` и `admin` имеют право просматривать общий список броней отеля и детальную информацию по любому `booking_id`.
* **Предусловия:** Гость создал бронь `booking_1`.
* **Шаги:**
  1. Выполнить `GET /api/v1/bookings/{id}` под токеном `receptionist`.
  2. Выполнить `GET /api/v1/bookings` под токеном `admin`.
* **Ожидаемый результат:**
  * В обоих случаях HTTP-код `200 OK`.
  * Данные брони успешно получены.

---

### TC-11: Отмена бронирования гостем и освобождение дат
* **Цель:** Проверить процедуру отмены брони и факт освобождения дат номера для других клиентов.
* **Бизнес-правило:** Перевод брони в статус `cancelled` снимает блокировку дат. Номер снова появляется в поиске и доступен для повторного бронирования на те же даты.
* **Предусловия:** Гость 1 забронировал номер на даты `2031-01-10` — `2031-01-15`.
* **Шаги:**
  1. Гость 1 отправляет запрос на отмену:
     `POST /api/v1/bookings/{id}/cancel`.
  2. Гость 2 отправляет запрос на бронирование того же номера на те же даты:
     `POST /api/v1/bookings`.
* **Ожидаемый результат:**
  * Шаг 1: HTTP-код `200 OK`, `status`: `"cancelled"`.
  * Шаг 2: HTTP-код `201 Created` (номер успешно забронирован Гостем 2).

---

### TC-12: Идемпотентность отмены бронирования
* **Цель:** Убедиться, что повторный запрос на отмену не приводит к ошибке.
* **Бизнес-правило:** Отмена бронирования идемпотентна: повторный вызов `cancel` на уже отмененную бронь возвращает актуальное состояние объекта без исключений.
* **Предусловия:** Бронь уже находится в статусе `cancelled`.
* **Запрос:**
  ```http
  POST /api/v1/bookings/<BOOKING_UUID>/cancel
  Authorization: Bearer <JWT_GUEST>
  ```
* **Ожидаемый результат:**
  * HTTP-код `200 OK`.
  * `status`: `"cancelled"`.

---

### TC-13: Успешная тестовая оплата (Happy Path Payments)
* **Цель:** Проверить сценарий успешной оплаты бронирования.
* **Бизнес-правило:**
  * Запрос симулирует оплату (`outcome = "succeeded"`).
  * Сумма и валюта берутся сервером из самой брони.
  * В одной транзакции создается платеж со статусом `succeeded`, а бронь переводится в статус `confirmed`.
* **Запрос:**
  ```http
  POST /api/v1/bookings/<BOOKING_UUID>/payments
  Authorization: Bearer <JWT_GUEST>
  Idempotency-Key: <UUID>
  Content-Type: application/json

  {
    "outcome": "succeeded"
  }
  ```
* **Ожидаемый результат:**
  * HTTP-код `200 OK`.
  * `booking_status`: `"confirmed"`.
  * `payment.status`: `"succeeded"`.
  * `payment.amount`: совпадает с `total_amount` брони.
  * При последующем `GET /api/v1/bookings/{id}` статус брони равен `"confirmed"`.

---

### TC-14: Неуспешная оплата и сохранение статуса pending
* **Цель:** Проверить сценарий отклонения платежа.
* **Бизнес-правило:** При симуляции ошибки (`outcome = "failed"`) платеж фиксируется в истории со статусом `failed` и текстом причины, а бронь остается в статусе `pending` (номер не подтвержден, но и не отменен).
* **Запрос:**
  ```http
  POST /api/v1/bookings/<BOOKING_UUID>/payments
  Authorization: Bearer <JWT_GUEST>
  Idempotency-Key: <UUID>
  Content-Type: application/json

  {
    "outcome": "failed"
  }
  ```
* **Ожидаемый результат:**
  * HTTP-код `200 OK`.
  * `booking_status`: `"pending"`.
  * `payment.status`: `"failed"`.
  * `payment.failure_reason`: `"Simulated failure"`.
  * `GET /api/v1/bookings/{id}/payments` возвращает запись с неудачной попыткой в истории.

---

### TC-15: Идемпотентность платежа, конфликт параметров и запрет оплаты не-pending броней
* **Цель:** Проверить комплексную защиту платежного шлюза:
  1. Повторный запрос с идентичным `Idempotency-Key` возвращает прежний ответ без создания дублирующей транзакции.
  2. Использование того же `Idempotency-Key` с измененными параметрами возвращает ошибку 409 Conflict.
  3. Попытка оплатить уже подтвержденную (`confirmed`) или отмененную (`cancelled`) бронь с новым ключом возвращает 409 Conflict.
* **Бизнес-правило:** Оплате подлежат только бронирования в статусе `pending`. `Idempotency-Key` защищает от случайных повторных списаний при сетевых сбоях.
* **Шаги проверки:**
  1. Отправить платеж с ключом $K_1$ и `outcome = "succeeded"` $\to$ `200 OK`.
  2. Повторить запрос с ключом $K_1$ и тем же телом $\to$ `200 OK`, тело ответа идентично шагу 1.
  3. Отправить запрос с ключом $K_1$ и `outcome = "failed"` $\to$ `409 Conflict` (`"Idempotency key was used with different parameters"`).
  4. Отправить запрос с новым ключом $K_2$ на уже подтвержденную бронь $\to$ `409 Conflict` (`"Only pending bookings may be paid"`).
* **Ожидаемый результат:**
  * Защита от двойных списаний, обнаружение расхождения параметров и строгий контроль жизненного цикла состояний.

---

## 3. Инструкция по запуску тестов Person 4

Все 15 тест-кейсов запускаются через `pytest`:

```bash
# 1. Активация виртуального окружения
source .venv/bin/activate  # Для macOS/Linux
# или .\.venv\Scripts\Activate.ps1  # Для Windows

# 2. Установка переменной тестовой БД
export TEST_DATABASE_URL="postgresql+asyncpg://hotel:${POSTGRES_PASSWORD}@127.0.0.1:15432/hotel_test"

# 3. Запуск 15 тестов модуля Booking & Payment
pytest backend/tests/test_bookings_payments.py -v
```

Вывод успешного выполнения тестов:
```text
backend/tests/test_bookings_payments.py::test_tc01_successful_booking_creation PASSED
backend/tests/test_bookings_payments.py::test_tc02_booking_creation_past_date_rejected PASSED
backend/tests/test_bookings_payments.py::test_tc03_booking_creation_invalid_dates_checkout_before_checkin PASSED
backend/tests/test_bookings_payments.py::test_tc04_booking_nonexistent_room_rejected PASSED
backend/tests/test_bookings_payments.py::test_tc05_booking_inactive_room_rejected PASSED
backend/tests/test_bookings_payments.py::test_tc06_booking_overlap_prevention PASSED
backend/tests/test_bookings_payments.py::test_tc07_adjacent_booking_allowed PASSED
backend/tests/test_bookings_payments.py::test_tc08_booking_guest_isolation_and_privacy PASSED
backend/tests/test_bookings_payments.py::test_tc09_guest_sees_only_own_bookings_in_list PASSED
backend/tests/test_bookings_payments.py::test_tc10_staff_can_view_all_bookings PASSED
backend/tests/test_bookings_payments.py::test_tc11_booking_cancellation_and_dates_freed PASSED
backend/tests/test_bookings_payments.py::test_tc12_idempotent_cancellation PASSED
backend/tests/test_bookings_payments.py::test_tc13_successful_payment_flow PASSED
backend/tests/test_bookings_payments.py::test_tc14_failed_payment_flow PASSED
backend/tests/test_bookings_payments.py::test_tc15_payment_idempotency_and_forbidden_states PASSED
```

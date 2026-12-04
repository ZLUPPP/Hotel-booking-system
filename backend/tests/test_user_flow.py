"""Connected guest journey through the real API and a dedicated PostgreSQL DB.

Run with TEST_DATABASE_URL pointing to a migrated, disposable database.
This is an API user-flow test, not a browser interaction test.
"""
from uuid import UUID, uuid4

from backend.tests.test_api import api_env  # noqa: F401 - shared cleanup fixture


async def test_guest_journey_registration_to_cancellation(api_env):
    client, _, ids, staff, room = api_env
    email = f"flow-{uuid4()}@example.com"
    credentials = {"email": email, "password": "Flow-test-12345"}
    registered = await client.post('/api/v1/auth/register', json={
        **credentials, 'full_name': 'User Flow Guest'})
    assert registered.status_code == 201, registered.text
    ids['flow_guest'] = UUID(registered.json()['id'])
    assert registered.json()['role'] == 'guest'
    assert 'password_hash' not in registered.json()
    assert (await client.post('/api/v1/auth/register', json={
        **credentials, 'full_name': 'Duplicate'})).status_code == 409

    login = await client.post('/api/v1/auth/login', json=credentials)
    assert login.status_code == 200, login.text
    guest = {'Authorization': f"Bearer {login.json()['access_token']}"}
    assert (await client.get('/api/v1/users/me', headers=guest)).json()['email'] == email

    # Admin prepares inventory; a guest must not be able to edit it.
    patch = {'price_per_night': '15000.00', 'capacity': 2}
    assert (await client.patch(f'/api/v1/rooms/{room}', headers=guest, json=patch)).status_code == 403
    assert (await client.patch(f'/api/v1/rooms/{room}', headers=staff['admin'], json=patch)).status_code == 200
    query = {'room_id': str(room), 'check_in': '2030-08-10',
             'check_out': '2030-08-12', 'capacity': 2}
    available = await client.get('/api/v1/rooms/available', params=query)
    assert available.status_code == 200
    assert available.json()['items'][0]['total_amount'] == '30000.00'
    booking_body = {k: query[k] for k in ('room_id', 'check_in', 'check_out')}
    booking_body['guest_count'] = 2
    assert (await client.post('/api/v1/bookings', json=booking_body)).status_code == 401
    created = await client.post('/api/v1/bookings', headers=guest, json=booking_body)
    assert created.status_code == 201, created.text
    booking = created.json()
    assert booking['status'] == 'pending'
    assert booking['total_amount'] == '30000.00'
    path = f"/api/v1/bookings/{booking['id']}"
    assert (await client.get(path, headers=staff['other'])).status_code == 404
    assert (await client.post('/api/v1/bookings', headers=staff['other'], json=booking_body)).status_code == 409
    assert (await client.get('/api/v1/rooms/available', params=query)).json()['total'] == 0

    failed = await client.post(path + '/payments', headers={
        **guest, 'Idempotency-Key': str(uuid4())}, json={'outcome': 'failed', 'method': 'card'})
    assert failed.status_code == 200, failed.text
    assert failed.json()['booking_status'] == 'pending'
    paid_headers = {**guest, 'Idempotency-Key': str(uuid4())}
    paid = await client.post(path + '/payments', headers=paid_headers,
                             json={'outcome': 'succeeded', 'method': 'card'})
    assert paid.status_code == 200, paid.text
    assert paid.json()['booking_status'] == 'confirmed'
    replay = await client.post(path + '/payments', headers=paid_headers,
                               json={'outcome': 'succeeded', 'method': 'card'})
    assert replay.status_code == 200
    assert replay.json() == paid.json()
    assert (await client.get(path + '/payments', headers=guest)).json()['total'] == 2
    mine = (await client.get('/api/v1/bookings', headers=guest)).json()
    assert mine['total'] == 1
    assert mine['items'][0]['status'] == 'confirmed'
    staff_list = (await client.get('/api/v1/bookings', headers=staff['admin'])).json()
    assert booking['id'] in [item['id'] for item in staff_list['items']]

    cancelled = await client.post(path + '/cancel', headers=guest)
    assert cancelled.status_code == 200
    assert cancelled.json()['status'] == 'cancelled'
    assert (await client.get('/api/v1/rooms/available', params=query)).json()['total'] == 1
    assert (await client.get(path + '/payments', headers=guest)).json()['total'] == 2
    logout = await client.post('/api/v1/auth/logout', json={
        'refresh_token': login.json()['refresh_token']})
    assert logout.status_code == 204, logout.text
    assert (await client.post('/api/v1/auth/refresh', json={
        'refresh_token': login.json()['refresh_token']})).status_code == 401

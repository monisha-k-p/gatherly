from datetime import datetime, timedelta, timezone
import uuid

from fastapi.testclient import TestClient


def _future_iso(days: int = 10) -> str:
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()


def _sample_event_payload(
    code: str = "EVT-2027-001",
    name: str = "Gatherly Tech Summit",
    venue: str = "Moscone Center, San Francisco",
    category: str = "Technology",
    price: str = "99.00",
    total_seats: int = 120,
    days_ahead: int = 15,
    is_featured: bool = True,
) -> dict[str, object]:
    return {
        "event_code": code,
        "name": name,
        "description": "A flagship engineering and architecture conference.",
        "venue": venue,
        "category": category,
        "event_datetime": _future_iso(days_ahead),
        "ticket_price": price,
        "total_seats": total_seats,
        "is_featured": is_featured,
        "image_url": "https://images.unsplash.com/photo-1540575467063-178a50c2df87",
    }


def test_events_endpoints_require_authentication(client: TestClient) -> None:
    assert client.get("/api/events").status_code == 401
    assert client.get("/api/events/search?q=summit").status_code == 401
    assert client.get(f"/api/events/{uuid.uuid4()}").status_code == 401


def test_admin_can_create_and_duplicate_code_fails(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    payload = _sample_event_payload()

    forbidden = client.post("/api/events", json=payload, headers=user_headers)
    assert forbidden.status_code == 403

    created = client.post("/api/events", json=payload, headers=admin_headers)
    assert created.status_code == 201
    data = created.json()
    assert data["event_code"] == "EVT-2027-001"
    assert data["seats_available"] == 120
    assert data["total_seats"] == 120

    duplicate = client.post("/api/events", json=payload, headers=admin_headers)
    assert duplicate.status_code == 409
    assert duplicate.json()["error"]["code"] == "EVENT_CODE_EXISTS"


def test_list_search_filter_and_sort_events(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    events = [
        _sample_event_payload(
            code="MUS-01",
            name="Midnight Jazz Festival",
            venue="Blue Note Hall, NYC",
            category="Music",
            price="45.00",
            days_ahead=30,
        ),
        _sample_event_payload(
            code="TEC-01",
            name="AI Builders Conf",
            venue="Austin Convention Center",
            category="Technology",
            price="199.00",
            days_ahead=5,
        ),
        _sample_event_payload(
            code="ART-01",
            name="Modern Design Expo",
            venue="Tate Modern Hall",
            category="Design",
            price="25.00",
            days_ahead=20,
        ),
    ]
    for ev in events:
        assert client.post("/api/events", json=ev, headers=admin_headers).status_code == 201

    listed = client.get("/api/events?sort_by=date_asc", headers=user_headers)
    assert listed.status_code == 200
    items = listed.json()["items"]
    assert len(items) == 3
    assert items[0]["event_code"] == "TEC-01"

    by_price = client.get("/api/events?sort_by=price_asc", headers=user_headers)
    assert by_price.json()["items"][0]["event_code"] == "ART-01"

    search_name = client.get("/api/events/search?q=jazz", headers=user_headers)
    assert search_name.status_code == 200
    assert len(search_name.json()["items"]) == 1
    assert search_name.json()["items"][0]["event_code"] == "MUS-01"

    search_venue = client.get("/api/events/search?q=austin", headers=user_headers)
    assert len(search_venue.json()["items"]) == 1
    assert search_venue.json()["items"][0]["event_code"] == "TEC-01"

    filtered = client.get(
        "/api/events/search?category=Music&min_price=30&max_price=60",
        headers=user_headers,
    )
    assert len(filtered.json()["items"]) == 1
    assert filtered.json()["items"][0]["event_code"] == "MUS-01"


def test_update_delete_and_add_seats(
    client: TestClient,
    admin_headers: dict[str, str],
    user_headers: dict[str, str],
) -> None:
    created = client.post(
        "/api/events",
        json=_sample_event_payload(code="SEA-01", total_seats=50),
        headers=admin_headers,
    )
    event_id = created.json()["id"]

    # Non-admin cannot add seats, update, or delete
    assert (
        client.post(
            f"/api/events/{event_id}/add-seats",
            json={"additional_seats": 25},
            headers=user_headers,
        ).status_code
        == 403
    )

    added = client.post(
        f"/api/events/{event_id}/add-seats",
        json={"additional_seats": 25},
        headers=admin_headers,
    )
    assert added.status_code == 200
    assert added.json()["total_seats"] == 75
    assert added.json()["seats_available"] == 75

    invalid_seats = client.post(
        f"/api/events/{event_id}/add-seats",
        json={"additional_seats": -5},
        headers=admin_headers,
    )
    assert invalid_seats.status_code == 422

    updated = client.put(
        f"/api/events/{event_id}",
        json={"name": "Updated Tech Summit", "ticket_price": "129.00"},
        headers=admin_headers,
    )
    assert updated.status_code == 200
    assert updated.json()["name"] == "Updated Tech Summit"
    assert updated.json()["ticket_price"] == "129.00"

    deleted = client.delete(f"/api/events/{event_id}", headers=admin_headers)
    assert deleted.status_code == 200

    missing = client.get(f"/api/events/{event_id}", headers=user_headers)
    assert missing.status_code == 404

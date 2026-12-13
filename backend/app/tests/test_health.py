from fastapi.testclient import TestClient


def test_health_check_returns_ok_and_connected_db(client: TestClient) -> None:
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "connected"}

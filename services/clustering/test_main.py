from fastapi.testclient import TestClient
from main import app

client = TestClient(app)


def test_health():
    assert client.get("/health").json()["status"] == "ok"


def test_cluster_returns_assignments():
    response = client.post("/cluster", json={
        "ids": ["a", "b", "c", "d"],
        "records": [[1, 1], [1.2, 0.9], [9, 9], [9.2, 8.9]],
        "clusters": 2,
        "seed": 17,
    })
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert len(payload["assignments"]) == 4
    assert payload["silhouette"] is not None


def test_rejects_mismatched_ids():
    response = client.post("/cluster", json={
        "ids": ["a", "b"],
        "records": [[1], [2], [3]],
        "clusters": 2,
    })
    assert response.status_code == 422


def test_rejects_inconsistent_dimensions():
    response = client.post("/cluster", json={
        "ids": ["a", "b", "c"],
        "records": [[1], [2, 3], [4]],
        "clusters": 2,
    })
    assert response.status_code == 422

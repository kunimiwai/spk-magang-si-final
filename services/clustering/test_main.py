from fastapi.testclient import TestClient
from main import app, silhouette
import numpy as np
import pytest

client = TestClient(app)


def test_health():
    assert client.get("/health").json()["status"] == "ok"


def test_cluster_returns_assignments_and_k_evaluation():
    response = client.post("/cluster", json={
        "ids": ["a", "b", "c", "d"],
        "records": [[1, 1, 2], [1.2, 0.9, 1.8], [9, 9, 8], [9.2, 8.9, 8.2]],
        "clusters": 2,
        "seed": 17,
    })
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert len(payload["assignments"]) == 4
    assert payload["silhouette"] is not None
    assert [item["clusters"] for item in payload["evaluation"]] == [1, 2, 3]


def test_rejects_mismatched_ids():
    response = client.post("/cluster", json={
        "ids": ["a", "b"],
        "records": [[1, 2, 3], [2, 3, 4], [3, 4, 5]],
        "clusters": 2,
    })
    assert response.status_code == 422


def test_rejects_inconsistent_dimensions():
    response = client.post("/cluster", json={
        "ids": ["a", "b", "c"],
        "records": [[1, 2, 3], [2, 3], [4, 5, 6]],
        "clusters": 2,
    })
    assert response.status_code == 422


def test_rejects_scores_outside_scale():
    response = client.post("/cluster", json={
        "ids": ["a", "b", "c"],
        "records": [[1, 2, 3], [2, 3, 4], [120, 5, 6]],
        "clusters": 2,
    })
    assert response.status_code == 422


def test_singleton_cluster_has_zero_silhouette_contribution():
    matrix = np.asarray([[0.0, 0.0], [0.1, 0.1], [10.0, 10.0]])
    a = np.linalg.norm(matrix[0] - matrix[1])
    b0 = np.linalg.norm(matrix[0] - matrix[2])
    b1 = np.linalg.norm(matrix[1] - matrix[2])
    expected = ((b0 - a) / b0 + (b1 - a) / b1) / 3
    assert silhouette(matrix, [0, 0, 1]) == pytest.approx(expected)


def test_silhouette_handles_non_contiguous_cluster_ids():
    matrix = np.asarray([[0.0, 0.0], [0.1, 0.1], [10.0, 10.0]])
    contiguous = silhouette(matrix, [0, 0, 1])
    non_contiguous = silhouette(matrix, [0, 0, 2])
    assert non_contiguous == pytest.approx(contiguous)

def test_cluster_reports_z_score_population_statistics():
    records = [[10, 20, 30], [20, 30, 40], [30, 40, 50], [40, 50, 60]]
    response = client.post("/cluster", json={
        "ids": ["a", "b", "c", "d"],
        "records": records,
        "clusters": 2,
    })
    assert response.status_code == 200
    standardization = response.json()["parameters"]["standardization"]
    matrix = np.asarray(records, dtype=float)
    assert standardization["features"] == ["scoreDta", "scorePsi", "scoreSia"]
    assert standardization["means"] == pytest.approx(np.mean(matrix, axis=0).tolist())
    assert standardization["standardDeviations"] == pytest.approx(np.std(matrix, axis=0).tolist())

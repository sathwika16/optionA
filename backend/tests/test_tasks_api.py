from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient

from app.db.base import Base, get_db
from app.main import app


engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


Base.metadata.create_all(bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db
client = TestClient(app)


def reset_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)


def test_full_task_workflow():
    reset_db()

    create_res = client.post(
        "/api/tasks",
        json={"title": "Write docs", "description": "Document setup"},
    )
    assert create_res.status_code == 201
    created_task = create_res.json()
    assert created_task["status"] == "created"

    task_id = created_task["id"]

    status_res = client.patch(
        f"/api/tasks/{task_id}/status",
        json={"status": "in_progress"},
    )
    assert status_res.status_code == 200
    assert status_res.json()["status"] == "in_progress"

    comment_res = client.post(
        f"/api/tasks/{task_id}/comments",
        json={"content": "Started implementation"},
    )
    assert comment_res.status_code == 200
    assert len(comment_res.json()["comments"]) == 1

    list_res = client.get("/api/tasks")
    assert list_res.status_code == 200
    data = list_res.json()
    assert data["total"] == 1
    assert data["limit"] == 50
    assert data["offset"] == 0
    assert len(data["items"]) == 1
    assert data["items"][0]["title"] == "Write docs"
    assert data["items"][0]["comments"][0]["content"] == "Started implementation"


def test_missing_task_returns_404_on_status_update():
    reset_db()

    res = client.patch("/api/tasks/999/status", json={"status": "done"})
    assert res.status_code == 404
    assert res.json()["detail"] == "Task not found"


def test_missing_task_returns_404_on_comment():
    reset_db()

    res = client.post("/api/tasks/999/comments", json={"content": "hello"})
    assert res.status_code == 404
    assert res.json()["detail"] == "Task not found"


def test_list_tasks_supports_status_filter_and_pagination():
    reset_db()

    one = client.post("/api/tasks", json={"title": "Task one", "description": ""}).json()
    two = client.post("/api/tasks", json={"title": "Task two", "description": ""}).json()

    client.patch(f"/api/tasks/{two['id']}/status", json={"status": "done"})

    filtered = client.get("/api/tasks?status=done")
    assert filtered.status_code == 200
    payload = filtered.json()
    assert payload["total"] == 1
    assert len(payload["items"]) == 1
    assert payload["items"][0]["title"] == "Task two"

    paged = client.get("/api/tasks?limit=1&offset=1")
    assert paged.status_code == 200
    page_payload = paged.json()
    assert page_payload["total"] == 2
    assert page_payload["limit"] == 1
    assert page_payload["offset"] == 1
    assert len(page_payload["items"]) == 1
    assert page_payload["items"][0]["title"] in {"Task one", "Task two"}

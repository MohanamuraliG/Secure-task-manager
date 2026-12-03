import uuid

from fastapi.testclient import TestClient


def _create_sample_task(
    client: TestClient,
    headers: dict[str, str],
    **overrides,
) -> dict:
    payload = {
        "title": "Sample Task",
        "description": "Task description",
        "status": "todo",
        "priority": "medium",
        **overrides,
    }
    res = client.post("/api/v1/tasks", json=payload, headers=headers)
    assert res.status_code == 201, res.text
    return res.json()


def test_tasks_require_authentication(client: TestClient):
    fake_id = str(uuid.uuid4())
    assert client.get("/api/v1/tasks").status_code == 401
    assert client.post("/api/v1/tasks", json={"title": "Unauth"}).status_code == 401
    assert client.get(f"/api/v1/tasks/{fake_id}").status_code == 401
    assert (
        client.patch(f"/api/v1/tasks/{fake_id}", json={"title": "X"}).status_code
        == 401
    )
    assert client.delete(f"/api/v1/tasks/{fake_id}").status_code == 401


def test_create_and_get_task(client: TestClient, auth_headers: dict[str, str]):
    create_res = client.post(
        "/api/v1/tasks",
        json={"title": "Write tests", "description": "Add pytest coverage"},
        headers=auth_headers,
    )
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["title"] == "Write tests"
    assert created["status"] == "todo"
    assert created["priority"] == "medium"

    get_res = client.get(f"/api/v1/tasks/{created['id']}", headers=auth_headers)
    assert get_res.status_code == 200
    assert get_res.json()["id"] == created["id"]


def test_update_task_partial_and_validation(
    client: TestClient,
    auth_headers: dict[str, str],
):
    task = _create_sample_task(client, auth_headers, title="Initial")

    patch_res = client.patch(
        f"/api/v1/tasks/{task['id']}",
        json={"status": "in_progress", "priority": "high"},
        headers=auth_headers,
    )
    assert patch_res.status_code == 200
    updated = patch_res.json()
    assert updated["title"] == "Initial"
    assert updated["status"] == "in_progress"
    assert updated["priority"] == "high"

    blank_res = client.patch(
        f"/api/v1/tasks/{task['id']}",
        json={"title": "   "},
        headers=auth_headers,
    )
    assert blank_res.status_code == 422


def test_delete_task(client: TestClient, auth_headers: dict[str, str]):
    task = _create_sample_task(client, auth_headers, title="Delete me")

    del_res = client.delete(f"/api/v1/tasks/{task['id']}", headers=auth_headers)
    assert del_res.status_code == 204

    get_res = client.get(f"/api/v1/tasks/{task['id']}", headers=auth_headers)
    assert get_res.status_code == 404


def test_list_tasks_pagination(client: TestClient, auth_headers: dict[str, str]):
    for i in range(5):
        _create_sample_task(client, auth_headers, title=f"Task {i}")

    page1 = client.get(
        "/api/v1/tasks",
        params={"page": 1, "page_size": 2},
        headers=auth_headers,
    )
    assert page1.status_code == 200
    data1 = page1.json()
    assert data1["total"] == 5
    assert data1["page"] == 1
    assert data1["page_size"] == 2
    assert data1["total_pages"] == 3
    assert len(data1["items"]) == 2

    page3 = client.get(
        "/api/v1/tasks",
        params={"page": 3, "page_size": 2},
        headers=auth_headers,
    )
    assert page3.status_code == 200
    assert len(page3.json()["items"]) == 1


def test_list_tasks_filtering_and_search(
    client: TestClient,
    auth_headers: dict[str, str],
):
    _create_sample_task(
        client,
        auth_headers,
        title="Deploy Docker",
        description="Build compose file",
        status="todo",
        priority="high",
    )
    _create_sample_task(
        client,
        auth_headers,
        title="Fix Login UI",
        description="Check Material UI styles",
        status="done",
        priority="low",
    )
    _create_sample_task(
        client,
        auth_headers,
        title="Database Migration",
        description="Run alembic upgrade",
        status="in_progress",
        priority="high",
    )

    by_status = client.get(
        "/api/v1/tasks",
        params={"status": "done"},
        headers=auth_headers,
    )
    assert by_status.status_code == 200
    assert [t["title"] for t in by_status.json()["items"]] == ["Fix Login UI"]

    by_priority = client.get(
        "/api/v1/tasks",
        params={"priority": "high"},
        headers=auth_headers,
    )
    assert by_priority.status_code == 200
    assert by_priority.json()["total"] == 2

    by_search = client.get(
        "/api/v1/tasks",
        params={"search": "ALEMBIC"},
        headers=auth_headers,
    )
    assert by_search.status_code == 200
    assert [t["title"] for t in by_search.json()["items"]] == [
        "Database Migration"
    ]


def test_list_tasks_sorting_due_date(
    client: TestClient,
    auth_headers: dict[str, str],
):
    _create_sample_task(
        client,
        auth_headers,
        title="No Due Date",
        due_date=None,
    )
    _create_sample_task(
        client,
        auth_headers,
        title="Later Due",
        due_date="2027-01-15T00:00:00Z",
    )
    _create_sample_task(
        client,
        auth_headers,
        title="Sooner Due",
        due_date="2026-12-20T00:00:00Z",
    )

    res = client.get(
        "/api/v1/tasks",
        params={"sort_by": "due_date", "sort_order": "asc"},
        headers=auth_headers,
    )
    assert res.status_code == 200
    titles = [t["title"] for t in res.json()["items"]]
    assert titles == ["Sooner Due", "Later Due", "No Due Date"]


def test_user_isolation(
    client: TestClient,
    auth_headers: dict[str, str],
    other_auth_headers: dict[str, str],
):
    alice_task = _create_sample_task(
        client,
        auth_headers,
        title="Alice Secret Task",
    )

    # Bob cannot see Alice's task in list
    bob_list = client.get("/api/v1/tasks", headers=other_auth_headers)
    assert bob_list.status_code == 200
    assert bob_list.json()["total"] == 0
    assert bob_list.json()["items"] == []

    # Bob cannot read, update, or delete Alice's task
    assert (
        client.get(
            f"/api/v1/tasks/{alice_task['id']}",
            headers=other_auth_headers,
        ).status_code
        == 404
    )
    assert (
        client.patch(
            f"/api/v1/tasks/{alice_task['id']}",
            json={"title": "Hacked"},
            headers=other_auth_headers,
        ).status_code
        == 404
    )
    assert (
        client.delete(
            f"/api/v1/tasks/{alice_task['id']}",
            headers=other_auth_headers,
        ).status_code
        == 404
    )

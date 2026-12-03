import json
import logging

from fastapi.testclient import TestClient

from app.core.logging import JsonFormatter


def test_request_id_header_generated_and_propagated(client: TestClient):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.headers.get("X-Request-ID")

    custom_id = "req-trace-12345"
    res_propagated = client.get("/health", headers={"X-Request-ID": custom_id})
    assert res_propagated.status_code == 200
    assert res_propagated.headers.get("X-Request-ID") == custom_id


def test_metrics_endpoint_exposes_prometheus_metrics(client: TestClient):
    client.get("/health")
    res = client.get("/metrics")
    assert res.status_code == 200
    assert "http_request_duration_seconds" in res.text


def test_json_formatter_outputs_valid_json():
    formatter = JsonFormatter()
    record = logging.LogRecord(
        name="app.request",
        level=logging.INFO,
        pathname=__file__,
        lineno=1,
        msg="HTTP request completed",
        args=(),
        exc_info=None,
    )
    record.request_id = "abc-123"
    record.status_code = 200

    parsed = json.loads(formatter.format(record))
    assert parsed["level"] == "INFO"
    assert parsed["message"] == "HTTP request completed"
    assert parsed["request_id"] == "abc-123"
    assert parsed["status_code"] == 200

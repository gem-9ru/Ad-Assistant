"""QA 2026-11-27: 분석 페이지 새로고침 복원(N-06), 빠진 열 오류 문장(N-01)."""
import pytest
from fastapi.testclient import TestClient

from server import app as app_module
from server.app import app


@pytest.fixture(autouse=True)
def _offline(monkeypatch):
    monkeypatch.setenv("COACH_OFFLINE", "1")
    monkeypatch.setenv("COACH_NO_LLM", "1")
    app_module._HITS.clear()


def test_result_can_be_fetched_again_by_code():
    c = TestClient(app)
    first = c.get("/analysis/example").json()
    again = c.get(f"/analysis/result/{first['code'].lower()}")
    assert again.status_code == 200 and again.json()["code"] == first["code"]
    assert again.json()["verdict"] == first["verdict"]
    gone = c.get("/analysis/result/ZZZZ")
    assert gone.status_code == 404 and "다시 올려" in gone.json()["detail"]


def test_result_lookup_is_rate_limited_for_public_callers():
    c = TestClient(app)
    public = {"cf-connecting-ip": "203.0.113.11"}
    codes = [c.get("/analysis/result/ZZZZ", headers=public).status_code for _ in range(app_module.RATE_PER_MIN + 1)]
    assert codes[-1] == 429


def test_missing_columns_fail_at_upload_with_their_names():
    """12/1 팀 수정안: 빠진 열은 분석하지 않고 400 + 열 이름 목록 (분석 페이지 오류 카드가 늘어놓는다)."""
    head = "보고 시작,광고 세트 이름,지출 금액 (KRW),노출,링크 클릭,랜딩 페이지 조회\n"
    r = TestClient(app).post("/analysis", files={"file": ("x.csv", (head + "2026-11-18,A,100,10,1,1\n").encode(), "text/csv")})
    assert r.status_code == 400 and r.json()["missing"] == ["노출 위치"] and "열 1개가 없어요: 노출 위치" in r.json()["error"]
    r = TestClient(app).post("/analysis", files={"file": ("x.csv", "광고 세트 이름,노출 위치,값\n가,피드,1\n".encode(), "text/csv")})
    assert r.status_code == 400 and r.json()["missing"][:2] == ["일", "노출 위치"]

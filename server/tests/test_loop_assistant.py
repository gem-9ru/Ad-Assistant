"""광고 어시스턴트 (v4 5장 공통 레이아웃·8장): 단계마다 첫 말풍선 + 추천 질문 2개, 질문엔 그 단계 결과 JSON만 주고 LLM이 설명."""
from fastapi.testclient import TestClient

from server.app import app
from server.engine.loop import assistant
from server.engine.loop import run as loop_run
from server.engine.meta_export import read_export

OVEN = "server/data/demo/오븐로그_메타AB_20261117-20261120.csv"
STEPS = ["AN-01", "AN-02", "AN-05", "AN-06"]   # 분석 페이지 3단계 + 패널의 예상 방문자(AN-05)


def oven():
    return loop_run.run(read_export(OVEN))


def test_every_step_has_an_opening_without_llm_and_no_suggestions():
    r = oven()
    for s in STEPS:
        o = assistant.opening(r, s)
        assert o["message"] and o["suggestions"] == []   # 묻기 칸을 뺐다 (추천 질문은 EX-03 챗봇만)


def test_opening_of_an01_names_the_field_and_first_alert():
    o = assistant.opening(oven(), "AN-01")
    assert o["message"] == "이번엔 **세로 소재 하나만** 바꿔서 테스트해요."   # 한 문장, 핵심어만 굵게 (2026-12-01 팀 UI 수정안)
    assert o["alerts"] and o["alerts"][0]["mark"] == "▲"


def test_an01_also_carries_upload_block_alerts():
    """분석 페이지는 차단이면 ①에 머문다 → 패널이 ①에서 업로드(AN-00) 차단 알림을 받아 '먼저 고칠 것'을 띄운다."""
    r = {**oven(), "alerts": [{"level": "block", "mark": "■", "kind": "missing_column", "text": "t", "todo": "d", "screen": "AN-00"}]}
    assert [a["kind"] for a in assistant.opening(r, "AN-01")["alerts"]] == ["missing_column"]
    assert assistant.opening(r, "AN-02")["alerts"] == []


def test_an05_forecast_uses_the_budget_the_panel_received():
    small, big = (assistant.opening(oven(), "AN-05", budget=b)["message"] for b in (3000, 30000))
    assert small.startswith("이대로면 방문자 **보통 ") and small != big


def test_alerts_of_merged_old_screens_show_on_the_step_that_took_them():
    """예전 AN-03·04 알림은 ②, AN-05 알림은 ③에서 (분석 페이지가 3단계로 줄며 그 단계들이 없어졌다).
    12/1 팀 수정안: 패널은 ①② 주의·차단만, ③은 차단만 — 참고(ⓘ)는 분석 페이지에만 (설명 문장과 겹쳤음)."""
    r = {**oven(), "alerts": [{"level": lv, "mark": "", "kind": k, "text": k, "todo": "", "screen": s}
                              for k, s, lv in (("a", "AN-03", "warn"), ("b", "AN-04", "warn"), ("i", "AN-03", "info"),
                                               ("c", "AN-05", "block"), ("d", "AN-05", "info"), ("e", "AN-06", "warn"))]}
    assert [a["kind"] for a in assistant.opening(r, "AN-02")["alerts"]] == ["a", "b"]
    assert [a["kind"] for a in assistant.opening(r, "AN-06")["alerts"]] == ["c"]


def test_context_for_a_step_is_only_that_steps_numbers():
    ctx = assistant.context(oven(), "EX-03")
    assert "matrix" in ctx and "backtest" not in ctx


class FakeClient:
    def __init__(self):
        self.sent = None
        self.messages = self

    def create(self, **kw):
        self.sent = kw
        return type("R", (), {"content": [type("B", (), {"type": "text", "text": "릴스에 세로 소재가 맞아요."})()]})()


def test_answer_sends_step_json_and_rules_to_llm():
    fake = FakeClient()
    a = assistant.answer(oven(), "EX-03", "왜 세로예요?", client=fake)
    assert a["source"] == "llm" and "세로" in a["message"]
    assert "JSON에 있는 숫자만" in fake.sent["system"]
    assert "형식·미디어" in fake.sent["messages"][0]["content"]
    # 모델이 먼저 생각(thinking)을 하므로 한도가 작으면 글 없이 끝난다 (400 → 글 없음 실측)
    assert fake.sent["max_tokens"] >= 1500


def test_answer_without_llm_falls_back_to_rules():
    a = assistant.answer(oven(), "EX-03", "왜 세로예요?", client=None)
    assert a["source"] == "rules" and a["message"]


def test_api_assistant_opening_and_bad_code():
    c = TestClient(app)
    code = c.get("/analysis/example").json()["code"]
    r = c.post("/assistant", json={"code": code, "step": "EX-03"}).json()
    assert len(r["suggestions"]) == 2
    assert c.post("/assistant", json={"code": "ZZZZ", "step": "AN-01"}).status_code == 404


def test_ex03_extension_chatbot_takes_over_the_change():
    o = assistant.opening(oven(), "EX-03")
    assert "형식·미디어" in o["message"] and "그대로" in o["message"]
    assert len(o["suggestions"]) == 2
    assert "matrix" in assistant.context(oven(), "EX-03")


def test_v42_speech_rules_are_in_the_system_prompt():
    # 분석 페이지와 확장 프로그램 챗봇(EX-03)이 같은 SYSTEM을 쓴다
    for rule in ("확실해요 / ○ 쪽이에요 / 아직 몰라요", "범위나 확률", "광고 덕분에 늘었어요", "5,000원씩 두 세트", "사장님 말을 먼저"):
        assert rule in assistant.SYSTEM
    fake = FakeClient()
    assistant.answer(oven(), "EX-03", "세로 소재는 어떻게 만들어요?", client=fake)
    assert fake.sent["system"] == assistant.SYSTEM


def test_v42_openings_use_owner_words_only():
    r = oven()
    for s in STEPS + ["EX-03"]:
        o = assistant.opening(r, s)
        for bad in ("유력", "보류", "₩", "코치"):
            assert bad not in o["message"], (s, bad)
    assert "보통" in assistant.opening(r, "AN-05")["message"] and "적게" in assistant.opening(r, "AN-05")["message"]


def test_no_llm_switch_stops_every_claude_client(monkeypatch):
    """COACH_NO_LLM=1이면 키가 있어도 클라이언트를 안 만든다 (문구·좋은 점·/assistant 모두 make_client를 쓴다).
    예전엔 /assistant만 스위치를 무시하고 Claude를 불렀다."""
    from server.engine import copywriter
    monkeypatch.setattr(copywriter, "_read_key", lambda: "sk-test")
    monkeypatch.setenv("COACH_NO_LLM", "1")
    assert copywriter.make_client() is None


def test_an06_opening_is_one_sentence_per_line():
    # 보내기만으로는 광고 관리자에서 아무것도 안 가리킨다: 패널의 [다음 테스트 세팅] → [광고 관리자 열기]를 눌러야 뭉치가 짚는다
    # 보낸 뒤 안내는 빼고(받은 카드가 대신한다), 한 줄에 한 문장씩 두 줄
    lines = assistant.opening(oven(), "AN-06")["message"].split("\n")
    assert lines[-1] == "왼쪽에서 예산·기간을 바꾸면 **예상 방문자**가 바로 바뀌어요."
    assert lines[0].startswith("왼쪽 **할 일 3개**만")   # 분석 페이지 ③ '광고 관리자에서 할 일 3개'와 같은 수 (체크리스트 줄 수와 무관)
    assert all("[확장 프로그램으로 보내기]" not in x for x in lines)

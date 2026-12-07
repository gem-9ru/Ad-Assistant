"""② 세팅·준비물 질문 말: 처음 하는 사장님이 답할 수 있게 (어려운 말·답할 수 없는 질문 없음)."""
from server.engine import specs


def _field(fid):
    return next(f for f in specs.fields("meta")["fields"] if f["id"] == fid)


def test_instagram_says_it_can_be_left_empty():
    assert "비워" in _field("meta.pre.ig_account")["why"]


def test_click_destination_has_no_objective_jargon():
    why = _field("meta.adset.conversion_location")["why"]
    assert "트래픽" not in why and "참여 목표" not in why


def test_language_asks_about_facebook_not_ads_manager():
    ask = _field("meta.pre.language")["ask"]
    assert "광고 관리자" not in ask and "페이스북" in ask


def test_payment_says_vat_may_be_added():
    pay = _field("meta.pre.payment")
    assert "부가세 10%" in pay["why"] and len(pay["why"]) < 90   # 질문 설명은 짧게 (2026-12-03 패널 점검: 네 문장은 길었음)
    say = pay["help"]["아직이에요"]["say"]
    assert "사업자등록번호" in say and "납세자 번호" in say   # 결제 설정 화면의 실제 칸 이름은 카드 등록 할 일에 (2026-11-26 크롬에서 확인)
    assert "부가세" not in say   # 같은 말 두 번 안 하기 (2026-12-02)


def test_budget_says_vat_is_extra():
    assert "부가세 별도" in _field("meta.adset.lifetime_budget")["why"]


def test_payment_says_tax_number_is_optional():
    assert "없으면 비워 둬도 광고는 낼 수 있어요" in _field("meta.pre.payment")["help"]["아직이에요"]["say"]

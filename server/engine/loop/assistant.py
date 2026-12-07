"""광고 어시스턴트: 분석 페이지(크롬 탭) 옆 확장 프로그램 사이드 패널의 설명 창구 (v4.2 AN-COM ④, 말 규칙 AN-TXT).

- 단계에 들어오면 알림 + 설명 한 문장씩 → 코드로 만든다 (LLM 없이도 항상 나옴).
- 묻기는 확장 프로그램 챗봇(EX-03)에만: 변경안 JSON만 LLM에 넘겨 쉬운 말로 풀게 한다. 숫자·결론은 만들지 않는다.
- 같은 알림은 처음 나오는 화면에서만 말풍선으로 설명한다 (알림의 screen 값).
"""
import json
import re
from typing import Dict, List, Optional

from .. import copywriter
from ..copywriter import MODEL
from .words import arm_short

KEYS = {"EX-03": ("next", "matrix")}   # 묻기는 확장 프로그램 챗봇(EX-03)에만 남았다: 그 변경안 JSON만 넘긴다
# 분석 페이지 3단계가 예전 단계 알림을 함께 보여 준다 (예전 AN-03·04는 ②, AN-05는 ③에 합쳐짐 · ①은 업로드 차단도)
SCREENS = {"AN-01": ("AN-00", "AN-01"), "AN-02": ("AN-02", "AN-03", "AN-04"), "AN-06": ("AN-05", "AN-06")}
# 패널에 띄울 알림 수준 (12/1 수정안: ① 11/17 알림 · ② 알림 신청 알림 · ③ 알림 빼기 — 차단은 늘 먼저)
PANEL_LEVELS = {"AN-01": ("block", "warn"), "AN-02": ("block", "warn"), "AN-06": ("block",)}
# 말 규칙 (설계서 v4.2 AN-TXT): 분석 페이지 어시스턴트와 확장 프로그램 챗봇(EX-03)이 같은 규칙을 쓴다.
SPEECH_RULES = (
    "말 규칙 5가지:\n"
    "① 판정은 '확실해요 / ○ 쪽이에요 / 아직 몰라요' 세 가지로만 말해 (90% 이상 / 70~90% / 70% 미만·표본 부족). "
    "'유의미하다', '우세하다', '유력', '보류' 같은 말은 쓰지 마.\n"
    "② 숫자는 아래 결과 JSON에 있는 것만 써. 예측은 항상 범위나 확률과 함께 말해 (예: '보통 13명 (적게 7명 ~ 많이 20명)', 'B가 나을 확률 79%'). "
    "JSON에 없는 숫자는 만들지 말고 '이 화면 자료에는 없어요'라고 말해.\n"
    "③ 광고 전후를 비교해서 '광고 덕분에 늘었어요'라고 단정하지 마. 효과는 같은 기간에 동시에 돌린 A/B 비교로만 말해.\n"
    "④ 돌려 본 적 없는 선택지(예: 세로 영상)는 결과를 예상하지 말고 '5,000원씩 두 세트로 돌려서 직접 비교해 보세요'라고 안내해.\n"
    "⑤ 용어는 사장님 말을 먼저, 영어 약어는 괄호로 (예: '광고 1,000번 보여주는 데 드는 돈 (CPM)', '클릭 1번에 드는 돈 (CPC)', "
    "'본 사람 중 누른 비율 (CTR)'). 금액은 '6,342원'처럼 '원'으로 쓰고 '₩'는 쓰지 마. 너 자신은 '광고 어시스턴트'라고 불러."
)
SYSTEM = ("너는 광고를 처음 하는 1인 가게 사장님을 돕는 '광고 어시스턴트'야. 쉬운 한국어 존댓말로 3문장 이내로 답해.\n"
          "판단(바꿀 칸·확률·알림)은 이미 코드가 정했어. 너는 그걸 풀어 설명만 한다. 결론을 바꾸거나 새 제안을 만들지 마.\n"
          "숫자는 아래 JSON에 있는 숫자만 써. 경고(알림)가 있으면 결론보다 먼저 말해.\n"
          + SPEECH_RULES)


def context(result: Dict, step: str) -> Dict:
    out = {}
    for k in KEYS.get(step, ()):
        if k == "matrix_rows":
            out["matrix_rows"] = (result.get("matrix") or {}).get("rows", [])
        elif k in result:
            out[k] = result[k]
    out["alerts"] = [a for a in result.get("alerts", []) if a["screen"] in SCREENS.get(step, (step,))]
    return out


def _forecast(result: Dict, budget: Optional[int] = None) -> Optional[Dict]:
    """AN-05 첫 말: 지금 세팅(나은 쪽)으로 세트당 예산을 쓰면 방문자 수 범위 (80%). budget: 사장님이 고른 세트당 금액."""
    from . import simulate
    arms = (result.get("summary") or {}).get("arms") or []
    if not arms:
        return None
    badge = (result.get("verdict") or {}).get("badge") or {}
    i = 0 if badge.get("better") == "A" or len(arms) == 1 else 1
    budget = budget or ((result.get("matrix") or {}).get("change") or {}).get("per_set") or 5000
    v = simulate.run(arms[i], budget, runs=20_000)["visits"]
    return {"arm": arm_short(arms[i]["name"], i).replace("(", " ").rstrip(")"), "budget": budget,
            "median": round(v["median"]), "lo": round(v["lo"]), "hi": round(v["hi"])}


def opening(result: Dict, step: str, budget: Optional[int] = None) -> Dict:
    """단계 첫 말 (사이드 패널): 알림이 먼저(alerts), 그다음 이 단계 설명(message).
    분석 페이지 단계(AN-*)의 message는 한 줄에 한 문장, 줄은 '\\n'으로 나누고 핵심어만 **굵게** (패널이 블록 하나씩 그린다)."""
    m = result.get("matrix") or {}
    c = m.get("change") or (result.get("next") or {}).get("change") or {}
    alerts = [a for a in result.get("alerts", []) if a["screen"] in SCREENS.get(step, (step,))]
    if step in PANEL_LEVELS:   # 12/1 팀 수정안: 패널은 할 일 + 꼭 볼 알림 하나만, 참고(ⓘ)는 분석 페이지에 (설명 문장과 같은 말이 겹쳤음)
        alerts = [a for a in alerts if a["level"] in PANEL_LEVELS[step]]
    label = c.get("label", "")
    what = c.get("what") or f"{label} 칸"
    sug: List[str] = []   # 추천 질문은 EX-03 챗봇만 (분석 패널은 묻기 칸을 뺐다, 2026-12-01)
    if step == "AN-01":
        one = what if what.endswith("소재") else f"{label} 칸"
        msg = f"이번엔 **{one} 하나만** 바꿔서 테스트해요."
    elif step == "AN-02":
        blocked = next((r for r in m.get("rows", []) if r["status"] == "blocked"), None)
        row1 = next((r for r in m.get("rows", []) if r["row"] == "1" and r.get("detail")), None)
        cheap = re.match(r"(.+?)가 (\d+%) 싸요", row1["signal"]) if row1 else None   # matrix 1번 줄: '수동가 15% 싸요 · 확실해요'
        if blocked:
            msg = f"**{blocked['stage']}** 단계에서 처음 막혔어요."
        elif cheap:
            name = "수동 노출 위치" if "수동" in cheap[1] else cheap[1]
            msg = f"광고비가 {cheap[2]} 싼 **{name}**는 그대로 두세요."   # 분석 페이지와 같은 말 ('보이는 값'은 뜻이 안 읽혔음, 2026-12-03)
        elif row1:
            msg = f"**{row1['signal'].split(' · ')[0]}**."
        else:
            msg = "보여지고 → 눌리고 → 페이지에 오기까지 크게 막힌 곳은 없었어요."
    elif step == "AN-05":   # 분석 페이지에는 없는 단계: 패널이 바꿀 칸을 받은 뒤 고른 금액(budget)으로 부른다
        f = _forecast(result, budget)
        msg = (f"이대로면 방문자 **보통 {f['median']}명**(적게 {f['lo']}명 ~ 많이 {f['hi']}명)이 예상돼요."
               if f else "예산을 바꾸면 **예상 방문자**도 바뀌어요.")
    elif step == "EX-03":
        msg = (f"{c.get('reason', '')} 지금 세트는 그대로 두고, 복제한 세트에서 '{c.get('path', label)}' 칸만 바꾸세요. "
               "두 세트를 같은 날 같이 돌려야 비교할 수 있어요.")
        sug = ["세로 소재는 어떻게 만들어요?" if "세로" in c.get("new", "") else "이 칸을 왜 바꿔요?", "바꾸고 나서 언제 다시 봐요?"]
    else:   # AN-06 ③ 준비하기
        # 분석 페이지 ③ '광고 관리자에서 할 일 3개' (복제 · 바꿀 칸 · 예산·일정)와 같은 수
        msg = ((f"왼쪽 **할 일 3개**만 지키면 {what} 효과를 잴 수 있어요.\n" if c else "")
               + "왼쪽에서 예산·기간을 바꾸면 **예상 방문자**가 바로 바뀌어요.")
    return {"step": step, "message": msg, "suggestions": sug, "alerts": alerts}


def _fallback(result: Dict, step: str, question: str) -> str:
    c = (result.get("matrix") or {}).get("change") or {}
    base = opening(result, step)["message"]
    if c.get("reason"):
        base += f" 이유: {c['reason']}"
    return base + " (지금은 설명 도우미에 연결하지 못해서 정해진 설명으로 답했어요.)"


def answer(result: Dict, step: str, question: str, client=None) -> Dict:
    question = (question or "").strip()[:300]
    if client is not None and question:
        try:
            resp = client.messages.create(
                model=MODEL, max_tokens=2000, system=SYSTEM,   # 생각 + 3문장
                messages=[{"role": "user", "content": json.dumps({"화면": step, "결과": context(result, step), "질문": question},
                                                                 ensure_ascii=False, default=str)}])
            text = copywriter.reply_text(resp).strip()
            if text:
                return {"message": text, "source": "llm"}
        except Exception:  # noqa: BLE001 (키·네트워크 문제 → 정해진 설명)
            pass
    return {"message": _fallback(result, step, question), "source": "rules"}

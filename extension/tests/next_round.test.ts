// 다음 테스트(분석 페이지 다녀온 뒤 두 번째 세팅): 복제한 세트가 여럿일 때 뭉치가 헤매거나 다른 세트로 가지 않는다 (12/1 사용자)
// 화면 모양은 2026-12-01 실제 광고 관리자 초안에서 본 그대로: 왼쪽 목록 줄은 aria-label이 화면 이름이고 data-id가 주소의 selected_*_ids와 같다,
// 사본 2개로 복제하면 두 사본을 한꺼번에 고치는 화면(selected_adset_ids=두 id)이 열린다, 목록 탭 글자는 '광고 세트 1개 선택됨'.
import { beforeEach, describe, expect, it } from "vitest";
import { currentLevel, goToLevel, locate } from "../entrypoints/adsmanager.content/locate";
import { Guide } from "../entrypoints/adsmanager.content/guideRunner";
import type { GuideStepItem } from "../lib/guide";
import { GUIDE } from "../lib/guideList";

const step = (id: string, find: GuideStepItem["entry"]["find"], extra: Partial<GuideStepItem["entry"]> = {}): GuideStepItem => ({
  entry: { id, mode: "create", page: {}, find, say: "여기", done: "manual", fallback: { image: "x.png", text: `'${id}' 칸을 찾아 주세요` }, ...extra },
});
const go = (level: string, sets: string, ads: string) =>
  history.pushState({}, "", `/adsmanager/manage/${level}/edit/standalone?act=1&selected_campaign_ids=C&selected_adset_ids=${sets}&selected_ad_ids=${ads}`);

/** 왼쪽 목록: 캠페인 · 지난 세트(S0) · 사본(S1) · 사본(S2), 세트마다 광고 하나. 줄을 누르면 그 화면으로 (고른 것은 주소에 남는다) */
function tree() {
  const rows = [["캠페인", "C", "c"], ["광고 세트", "S0", "지난 세트"], ["광고", "A0", "a0"], ["광고 세트", "S1", "사본1"], ["광고", "A1", "a1"], ["광고 세트", "S2", "사본2"], ["광고", "A2", "a2"]];
  document.body.innerHTML = `<div role="grid">${rows.map(([l, id, t]) => `<div role="row"><div role="rowheader" aria-label="${l}" data-id="${id}">${t}</div></div>`).join("")}</div>`;
  const opened: string[] = [];
  document.querySelectorAll<HTMLElement>("[role=rowheader]").forEach((r) => r.addEventListener("click", () => {
    const id = r.dataset.id!;
    opened.push(id);
    const q = new URLSearchParams(location.search);
    const level = { "캠페인": "campaigns", "광고 세트": "adsets", "광고": "ads" }[r.getAttribute("aria-label")!]!;
    if (level === "adsets") go(level, id, `A${id.slice(1)}`);
    else if (level === "ads") go(level, `S${id.slice(1)}`, id);
    else go(level, q.get("selected_adset_ids")!, q.get("selected_ad_ids")!);
    document.getElementById("page")?.remove();
    if (level === "adsets") document.body.insertAdjacentHTML("beforeend", `<div id="page"><h3 role="heading">예산 및 일정</h3></div>`);
  }));
  return opened;
}

beforeEach(() => { document.documentElement.lang = "ko"; history.pushState({}, "", "/"); });

describe("다음 테스트: 왼쪽 목록에 세트가 여럿", () => {
  it("goToLevel clicks the row of the set that is open (address id = row data-id), not the first (old) set", () => {
    const opened = tree();
    go("campaigns", "S2", "A2");
    expect(goToLevel(document, "adset")).toBe(true);
    expect(goToLevel(document, "ad")).toBe(true);
    expect(opened).toEqual(["S2", "A2"]);
  });

  it("in Meta's 'two copies at once' editor, asks for one copy and never fills (both sets would change)", () => {
    tree();
    go("adsets", "S1,S2", "A1,A2");
    document.body.insertAdjacentHTML("beforeend", `<div id="page"><h3 role="heading">예산 및 일정</h3></div>`);
    const seen: number[] = [];
    const g = new Guide(document, [step("meta.adset.end_date", [{ heading: "예산 및 일정" }], { auto: "endDate", level: "adset" }, ), step("z", [{ aria: "없음" }])], 0, (i) => seen.push(i), 0);
    g.skipSurvey();
    g.setAuto(true);
    let now = 0;
    for (let i = 0; i < 4; i++) { now += 3000; g.autoStep(now); g.tick(); }
    expect(g.view().notice).toMatch(/광고 세트 2개를 한꺼번에 고치는 화면이에요 → 왼쪽 목록에서 '- 사본' 세트 하나를 눌러/);
    expect(g.view().waiting).toBe("owner");
    g.apply();   // [다 했어요]를 눌러도 칸을 건너뛰지 않는다
    expect(seen).toEqual([]);
    document.querySelector<HTMLElement>('[data-id="S2"]')!.click();   // 사장님이 사본 하나를 연다
    g.tick();
    g.autoStep(now + 3000);
    expect(g.view().notice).toBeUndefined();
    expect(g.view().waiting).toBeUndefined();   // 기다림이 풀려 이어서 짚는다
    expect(g.view().target?.textContent).toBe("예산 및 일정");
  });

  it("survey goes around and comes back to the same copy", async () => {
    const opened = tree();
    go("adsets", "S2", "A2");
    const g = new Guide(document, [step("meta.campaign.x", [{ aria: "없음" }], { level: "campaign" }), step("meta.adset.y", [{ heading: "예산 및 일정" }], { level: "adset" })], 0, () => {}, 0);
    await g.survey({ wait: async () => {} });
    expect(opened).toEqual(["C", "S2"]);   // 지난 세트(S0)로 가지 않는다
    expect(new URLSearchParams(location.search).get("selected_adset_ids")).toBe("S2");
  });

  it("on the list screen (copied but no editor open), says to open the editor instead of scanning the list", () => {
    history.pushState({}, "", "/adsmanager/manage/adsets");
    document.body.innerHTML = `<div role="button">복제</div>`;
    const g = new Guide(document, [step("meta.campaign.budget_strategy", [{ labelledBy: "광고 세트 예산" }], { auto: "campaignBudget", level: "campaign" })], 0, () => {}, 0);
    expect(g.view().notice).toMatch(/수정 화면에 있어요 → 목록에서 광고 세트 이름을 눌러 수정 화면을 열어/);
  });
});

describe("복제 칸 (실제 목록 화면)", () => {
  const dup = GUIDE.find((e) => e.id === "next.duplicate")!;
  it("on the campaigns tab points at the '광고 세트 1개 선택됨' tab, on the sets tab at 복제", () => {
    document.body.innerHTML = `<div role="tab">캠페인 1개 선택됨</div><div role="tab">광고 세트 1개 선택됨</div><div role="tab">광고 1개 선택됨</div><div role="button">복제</div>`;
    history.pushState({}, "", "/adsmanager/manage/campaigns");
    expect(locate(document, dup.find)?.textContent).toBe("광고 세트 1개 선택됨");
    history.pushState({}, "", "/adsmanager/manage/adsets");
    expect(locate(document, dup.find)?.textContent).toBe("복제");
    expect(currentLevel(document)).toBe("list");
  });

  it("edit-guide '광고' tab hints don't grab the '광고 세트' tab", () => {
    document.body.innerHTML = `<div role="tab">광고 세트 1개 선택됨</div><div role="tab">광고 1개 선택됨</div>`;
    const media = GUIDE.find((e) => e.id === "meta.ad.media" && e.mode === "edit")!;
    expect(locate(document, media.find)?.textContent).toBe("광고 1개 선택됨");
  });

  // 2026-12-04 실제 화면: '광고 세트 복제' 창엔 '사본 수' 칸이 없고 '권장 사항 적용'(릴스 음악·동영상 추가)이 기본 체크 → 세트 B에 사진 없는 '- 사본' 광고가 더 생김
  it("the card says 뭉치 unticks 권장 사항 적용 and no longer asks for 사본 수", () => {
    expect(dup.card!.rows).toContainEqual({ name: "권장 사항 적용", value: "체크 풀기 (뭉치가 풀어요)" });
    expect(dup.card!.rows?.some((r) => r.name === "사본 수")).toBe(false);
  });

  it("when the duplicate dialog opens, 뭉치 unticks 권장 사항 적용 itself and never presses the dialog's 복제", () => {
    history.pushState({}, "", "/adsmanager/manage/adsets");
    document.body.innerHTML = `<div role="button" id="listdup">복제</div>`;
    const g = new Guide(document, [{ entry: dup }, step("next", [{ aria: "없음" }], { auto: "owner" })], 0, () => {}, 0);
    g.skipSurvey();
    g.setAuto(true);
    g.autoStep(1);
    expect(g.view().waiting).toBe("owner");   // 목록의 '복제'는 사장님이
    document.body.insertAdjacentHTML("beforeend", `<div role="dialog"><h2>광고 세트 복제</h2>
      <label><input type="checkbox" id="rec" checked>권장 사항 적용</label>
      <label><input type="checkbox" checked>릴스에 음악 추가하기</label><label><input type="checkbox" checked>동영상 추가</label>
      <div role="button" id="dlgdup">복제</div></div>`);
    let dupPressed = 0;
    document.getElementById("dlgdup")!.addEventListener("click", () => { dupPressed += 1; });
    g.tick();
    expect(g.view().target?.id).toBe("rec");
    expect(g.view().owner).toBeFalsy();
    for (let i = 2; i < 8; i++) { g.tick(); g.autoStep(i * 5000); }
    expect((document.getElementById("rec") as HTMLInputElement).checked).toBe(false);
    expect(dupPressed).toBe(0);
    expect(g.view().waiting).toBe("owner");   // 창의 '복제'는 사장님이 누른다
  });
});

describe("게시 칸은 '동의하고 게시'가 있는 광고 화면으로 간다 (2026-12-02 사용자: 광고 세트 화면에 멈춰 있음)", () => {
  function screens() {
    document.body.innerHTML = `<div role="grid">
      <div role="row"><div role="rowheader" aria-label="캠페인" data-id="C">c</div></div>
      <div role="row"><div role="rowheader" aria-label="광고 세트" data-id="S">s</div></div>
      <div role="row"><div role="rowheader" aria-label="광고" data-id="A">a</div></div></div>`;
    let published = 0;
    const draw = (level: string) => {
      document.getElementById("page")?.remove();
      document.body.insertAdjacentHTML("beforeend", level === "ads"
        ? `<div id="page"><div role="button" id="pub">동의하고 게시</div></div>`
        : `<div id="page"><h3 role="heading">예산 및 일정</h3><div role="button">다음</div></div>`);
      document.getElementById("pub")?.addEventListener("click", () => { published += 1; });
    };
    document.querySelectorAll<HTMLElement>("[role=rowheader]").forEach((r) => r.addEventListener("click", () => {
      const level = { "캠페인": "campaigns", "광고 세트": "adsets", "광고": "ads" }[r.getAttribute("aria-label")!]!;
      go(level, "S", "A");
      draw(level);
    }));
    go("adsets", "S", "A");
    draw("adsets");
    return () => published;
  }
  const publish = (): GuideStepItem => step("meta.publish", [{ role: "button", text: "동의하고 게시" }, { role: "button", text: "게시" }], { publish: true, auto: "stop", level: "ad" });

  it("after the last set step, moves to the ad screen and points at 동의하고 게시 without pressing it", () => {
    const published = screens();
    const g = new Guide(document, [step("meta.money_check", [{ heading: "예산 및 일정" }], { auto: "owner", level: "adset" }), publish()], 0, () => {}, 0);
    g.skipSurvey();
    g.apply();   // 돈 확인을 마침 → 게시 칸
    g.tick();
    expect(currentLevel(document)).toBe("ad");
    expect(g.view().target?.id).toBe("pub");
    g.setAuto(true);
    for (let i = 1; i < 5; i++) g.autoStep(i * 5000);
    expect(published()).toBe(0);   // 뭉치는 게시를 누르지 않는다
    expect(g.view().waiting).toBe("publish");
  });

  it("[다음 칸] on the publish step from another screen moves there instead of counting as published", () => {
    screens();
    const seen: number[] = [];
    const g = new Guide(document, [publish()], 0, (i) => seen.push(i), 0);
    g.skipSurvey();
    g.apply();
    expect(currentLevel(document)).toBe("ad");
    expect(seen).toEqual([]);   // 아직 '게시했어요'로 넘기지 않음
  });
});

describe("'그대로' 세트로 뭉치가 옮겨 가서 금액·날짜를 맞춘다 (2026-12-02 사용자)", () => {
  it("clicks the other set's row, moves on when that set is open, and never picks the set already checked", () => {
    tree();
    go("adsets", "S1", "A1");   // 바꾼 세트(사본1)에서 돈 확인까지 끝남
    const keep = GUIDE.find((e) => e.id === "next.keep_set")!;
    const seen: number[] = [];
    const g = new Guide(document, [{ entry: keep }, step("meta.adset.lifetime_budget", [{ heading: "예산 및 일정" }], { level: "adset" })], 0, (i) => seen.push(i), 0);
    g.skipSurvey();
    expect(g.view().card?.title).toBe("'그대로' 세트로 옮겨 갈게요");
    expect(["S0", "S2"]).toContain(g.view().target?.dataset.id);   // 지금 열린 S1이 아닌 세트 줄
    g.apply();   // 뭉치가 그 줄을 누른다
    g.tick();
    expect(new URLSearchParams(location.search).get("selected_adset_ids")).not.toBe("S1");
    expect(seen).toEqual([1]);   // 다른 세트가 열려 다음 칸(그 세트의 총예산)으로
  });

  it("with no other set in the list, shows the instruction instead of '찾는 중'", () => {
    document.body.innerHTML = `<div role="grid"><div role="row"><div role="rowheader" aria-label="광고 세트" data-id="S1">사본</div></div></div>`;
    go("adsets", "S1", "A1");
    const keep = GUIDE.find((e) => e.id === "next.keep_set")!;
    const g = new Guide(document, [{ entry: keep }], 0, () => {}, 0);
    expect(g.view().text).toBe("왼쪽 목록에서 바꾼 세트 말고 다른 세트를 눌러 주세요");
  });
});

describe("이름 (2026-12-02 사용자: '- 사본'끼리 헷갈림)", () => {
  it("next test renames the two copies: B = changed field, A = 그대로 (A·B order matches the analysis page)", async () => {
    const { nextTestSteps } = await import("../lib/guide");
    const settings = [{ fieldId: "meta.adset.start_date", label: "시작", value: "2026-12-03" }, { fieldId: "meta.ad.media", label: "미디어 · 자르기", value: "세로 소재" },
      { fieldId: "meta.adset.name", label: "광고 세트 이름", value: "수제쿠키_30-59세여성_1117" }];
    const { send } = nextTestSteps(GUIDE, settings, "meta.ad.media", undefined, "수제 쿠키");
    const names = send.filter((s) => s.entry.id === "meta.adset.name").map((s) => s.value);
    expect(names).toEqual(["수제쿠키_B_미디어·자르기_1203", "수제쿠키_A_그대로_1203"]);
    const ids = send.map((s) => s.entry.id);
    expect(ids.indexOf("meta.adset.name", ids.indexOf("next.keep_set"))).toBe(ids.indexOf("next.keep_set") + 1);   // 옮겨 간 세트 이름부터
  });

  it("a set with two ads: on the set screen it asks which ad, not '광고 2개를 한꺼번에 고치는 화면'", () => {
    tree();
    go("adsets", "S1", "A1,A9");   // 세트 화면인데 주소엔 그 세트 광고 2개
    const g = new Guide(document, [step("meta.ad.media", [{ aria: "없음" }], { auto: "owner", level: "ad" })], 0, () => {}, 0);
    expect(g.view().notice).toBe("이 세트에 광고가 2개예요 → 왼쪽 목록에서 바꿀 광고를 눌러 주세요. 열리면 이어서 짚을게요.");
  });
});

describe("다음 테스트 사진 칸: 복제한 광고엔 '크리에이티브 설정'이 없다 (2026-12-02 실제 화면)", () => {
  it("uses the edit guide and points at the '+' (Add more media) next to the current photo", async () => {
    const { nextTestSteps } = await import("../lib/guide");
    const { send } = nextTestSteps(GUIDE, [{ fieldId: "meta.ad.media", label: "미디어", value: "세로 소재" }], "meta.ad.media");
    const media = send.find((s) => s.entry.id === "meta.ad.media")!;
    expect(media.entry.mode).toBe("edit");
    expect(media.entry.stages).toBeUndefined();
    document.body.innerHTML = `<h3 role="heading">광고 크리에이티브</h3><div role="button" aria-label="Add more media" id="plus"></div><div role="button">미디어 맞춤 설정</div>`;
    go("ads", "S1", "A1");
    const g = new Guide(document, [media], 0, () => {}, 0);
    expect(g.view().target?.id).toBe("plus");
    expect(g.view().card?.title).toBe("새 사진을 더하세요");
  });
});

describe("'그대로' 세트로 옮기기는 열린 창(사진 고르기)을 마친 뒤에 (2026-12-02 실제 화면)", () => {
  it("waits while a dialog is open, then moves once it closes", () => {
    const opened = tree();
    go("ads", "S1", "A1");
    document.body.insertAdjacentHTML("beforeend", `<div role="dialog" id="dlg"><div role="button">다음</div></div>`);
    const keep = GUIDE.find((e) => e.id === "next.keep_set")!;
    const g = new Guide(document, [{ entry: keep }, step("x", [{ aria: "없음" }])], 0, () => {}, 0);
    g.skipSurvey();
    expect(g.view().text).toMatch(/열린 창 오른쪽 아래 '다음'으로 끝까지 넘긴 뒤 '완료'/);
    g.apply();
    expect(opened).toEqual([]);   // 창이 열린 동안엔 세트 줄을 누르지 않는다
    document.getElementById("dlg")!.remove();   // 사장님이 창을 마침
    g.tick();
    expect(g.view().target?.getAttribute("aria-label")).toBe("광고 세트");
  });
});

describe("처음 만들 때 캠페인·광고 세트 이름 (2026-12-02 사용자: 자동으로 들어가게)", () => {
  it("settings saved before the name steps existed still get names; names already there stay", async () => {
    const { withNames } = await import("../lib/settings");
    const old = [{ fieldId: "meta.adset.start_date", label: "시작", value: "2026-12-03" }, { fieldId: "meta.adset.age_gender", label: "연령·성별", value: "30–59세 · 여성" }];
    const got = withNames(old, "수제 쿠키");
    expect(got.find((s) => s.fieldId === "meta.campaign.name")!.value).toBe("수제쿠키_트래픽_2612");
    expect(got.find((s) => s.fieldId === "meta.adset.name")!.value).toBe("수제쿠키_30-59세여성_1203");
    const mine = [...old, { fieldId: "meta.campaign.name", label: "캠페인 이름", value: "내가_지은_이름" }];
    expect(withNames(mine, "수제 쿠키").find((s) => s.fieldId === "meta.campaign.name")!.value).toBe("내가_지은_이름");
  });

  it("the name steps type into Meta's name boxes (placeholder on the edit screen)", () => {
    const camp = GUIDE.find((e) => e.id === "meta.campaign.name" && e.mode === "create")!;
    document.body.innerHTML = `<input placeholder="여기에 캠페인 이름을 입력하세요..." value="새 트래픽 캠페인" id="n">`;
    go("campaigns", "S1", "A1");
    const g = new Guide(document, [{ entry: camp, value: "수제쿠키_트래픽_2612" }, step("z", [{ aria: "없음" }])], 0, () => {}, 0);
    g.skipSurvey();
    g.apply();   // 뭉치가 넣는다 (자동 진행이면 저절로)
    expect((document.getElementById("n") as HTMLInputElement).value).toBe("수제쿠키_트래픽_2612");
  });
});

describe("사본 세트가 여럿이면 뭉치가 첫 '- 사본' 세트를 직접 연다 (2026-12-04 사용자: 이름 바꾸기가 '직접'이면 안 됨)", () => {
  function copies() {
    const rows = [["캠페인", "C", "수제쿠키_트래픽_2612"], ["광고 세트", "S1", "수제쿠키_1205 - 사본"], ["광고", "A1", "새 트래픽 광고"],
      ["광고 세트", "S2", "수제쿠키_1205 - 사본"], ["광고", "A2", "새 트래픽 광고"], ["광고 세트", "S0", "수제쿠키_1205"], ["광고", "A0", "새 트래픽 광고"]];
    document.body.innerHTML = `<div role="grid">${rows.map(([l, id, t]) => `<div role="row"><div role="rowheader" aria-label="${l}" data-id="${id}">${t}<span role="button">복제</span></div></div>`).join("")}</div>`;
    const opened: string[] = [];
    document.querySelectorAll<HTMLElement>('[role=rowheader][aria-label="광고 세트"]').forEach((r) => r.addEventListener("click", () => {
      opened.push(r.dataset.id!);
      go("adsets", r.dataset.id!, `A${r.dataset.id!.slice(1)}`);
      document.getElementById("nm")?.remove();
      document.body.insertAdjacentHTML("beforeend", `<input id="nm" placeholder="여기에 광고 세트 이름을 입력하세요...">`);
    }));
    go("adsets", "S1,S2", "A1,A2");   // 복제 직후: 메타가 사본 둘을 한꺼번에 고치는 화면을 연다
    document.body.insertAdjacentHTML("beforeend", `<input id="nm" placeholder="여기에 광고 세트 이름을 입력하세요...">`);
    return opened;
  }
  const name = (): GuideStepItem => ({ ...step("meta.adset.name", [{ placeholder: "여기에 광고 세트 이름을 입력하세요..." }], { auto: "type", level: "adset", done: "manual" }), value: "수제쿠키_B_총예산_1205" });

  it("opens the first copy itself and types the name there (not into the two-at-once screen)", async () => {
    const opened = copies();
    const g = new Guide(document, [name(), step("next", [{ aria: "없음" }], { auto: "owner" })], 0, () => {}, 0);
    g.skipSurvey();
    g.setAuto(true);
    g.autoStep(1);
    expect(opened).toEqual(["S1"]);
    expect((document.getElementById("nm") as HTMLInputElement).value).toBe("");   // 둘을 한꺼번에 고치는 화면에선 넣지 않았다
    for (let i = 2; i < 8; i++) { g.tick(); g.autoStep(i * 5000); }
    expect((document.getElementById("nm") as HTMLInputElement).value).toBe("수제쿠키_B_총예산_1205");
    expect(g.view().owner).toBeFalsy();
  });
});

describe("'1번 칸부터 다시 안내' (2026-12-04 사용자: 1번 칸으로 가도 바로 넘어감)", () => {
  it("goTo(0) stays on step 1 even though its done-signal is already on screen", () => {
    document.body.innerHTML = `<span id="cat">특별 광고 카테고리</span><input id="nm" aria-label="캠페인 이름">`;
    const steps = [step("first", [{ aria: "없음" }], { doneWhen: [{ aria: "캠페인 이름" }] }), step("second", [{ aria: "캠페인 이름" }]), step("third", [{ aria: "없음" }])];
    const seen: number[] = [];
    const g = new Guide(document, steps, 2, (i) => seen.push(i), 0);
    g.goTo(0);
    expect(seen.at(-1)).toBe(0);
    g.tick();
    expect(seen.at(-1)).toBe(0);
  });
});

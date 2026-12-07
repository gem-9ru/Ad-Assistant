// 12/1 팀 수정안 "문단 대신 칸 이름 → 넣을 값": 광고 관리자 위 말풍선 카드
// (제목 · '캠페인 › 예산' + 빨간 '직접' · 칸 이름 → 값 ≤3줄 · 회색 한 줄 · 빨간 실패 한 줄 · 세 칸 진행 막대 · [위치 보기]를 눌러야 사진)
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Character } from "../entrypoints/adsmanager.content/Character";
import { Guide, type GuideView } from "../entrypoints/adsmanager.content/guideRunner";
import { stepsFor, validateGuide, type GuideEntry } from "../lib/guide";
import { GUIDE } from "../lib/guideList";

const noop = () => {};
const card = { title: "예산을 광고 세트별로 바꾸세요", section: "예산",
  rows: [{ name: "예산 전략", value: "광고 세트 예산" }, { name: "예산 일부를 다른 광고 세트와 공유하기", value: "끄기" }],
  memo: "켜 두면 한 세트가 정한 예산보다 더 쓸 수 있어요" };
const base: GuideView = { index: 2, total: 18, found: true, text: "예산", card, group: { name: "캠페인", at: 3, of: 3 } };
const show = (view: GuideView) => render(<Character view={view} onDone={noop} onBack={noop} onClose={noop} onToggleAuto={noop} />);

describe("말풍선 카드", () => {
  it("칸 이름 → 값을 한 줄씩, 제목·위치 줄·회색 한 줄", () => {
    const { container } = show(base);
    expect(container.querySelector(".coach-title")!.textContent).toBe("예산을 광고 세트별로 바꾸세요");
    expect(container.querySelector(".coach-where")!.textContent).toBe("캠페인 › 예산");
    const rows = [...container.querySelectorAll(".coach-rows > div")].map((d) => [d.querySelector("dt")!.textContent, d.querySelector("dd")!.textContent]);
    expect(rows).toEqual([["예산 전략", "광고 세트 예산"], ["예산 일부를 다른 광고 세트와 공유하기", "끄기"]]);
    expect(container.querySelector(".coach-memo")!.textContent).toBe("켜 두면 한 세트가 정한 예산보다 더 쓸 수 있어요");
    expect(container.querySelector(".coach-hand")).toBeNull();   // 뭉치가 하는 칸엔 '직접' 없음
  });
  it("직접 할 칸: 위치 줄 끝 빨간 '직접' + [다 했어요 · ◀], 자동 진행 단추 없음", () => {
    const { container } = show({ ...base, owner: true, waiting: "owner", auto: true });
    expect(container.querySelector(".coach-where")!.textContent).toBe("캠페인 › 예산 · 직접");
    expect(container.querySelector(".coach-hand")!.textContent).toBe("직접");
    const names = [...container.querySelectorAll(".coach-actions button")].map((b) => b.getAttribute("aria-label") ?? b.textContent);
    expect(names).toEqual(["다 했어요", "이전 칸"]);
  });
  it("뭉치가 넣는 칸: [◀ · 다음 칸 · 자동 진행]", () => {
    const { container } = show(base);
    const names = [...container.querySelectorAll(".coach-actions button")].map((b) => b.getAttribute("aria-label") ?? b.textContent);
    expect(names).toEqual(["이전 칸", "다음 칸", "자동 진행"]);
  });
  it("실패하면 빨간 한 줄 (화면 읽기가 바로 알림)", () => {
    show({ ...base, owner: true, waiting: "owner", failed: "'공유하기'가 아직 켜져 있어요" });
    expect(screen.getByRole("alert").textContent).toBe("■ '공유하기'가 아직 켜져 있어요");
  });
  it("진행 막대는 세 칸 (캠페인 · 광고 세트 · 광고): 지난 묶음은 가득, 지금 묶음은 그만큼", () => {
    const { container } = show({ ...base, group: { name: "광고 세트", at: 3, of: 6 } });
    const fills = [...container.querySelectorAll(".coach-progress b")].map((b) => (b as HTMLElement).style.width);
    expect(fills).toEqual(["100%", "50%", "0%"]);
    expect(container.querySelector(".coach-count")!.textContent).toBe("광고 세트 3/6");
    expect(container.querySelector(".coach-dots")).toBeNull();
  });
  it("못 찾은 칸의 사진은 [위치 보기]를 눌러야 보인다", () => {
    const { container } = show({ ...base, found: false, image: "guide/x.png", text: "화면에서 '예산' 칸을 찾아 주세요", owner: true, waiting: "owner" });
    expect(container.querySelector(".coach-shot")).toBeNull();
    const btn = screen.getByRole("button", { name: "위치 보기" });
    expect(btn.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(btn);
    expect(container.querySelector(".coach-shot")).not.toBeNull();
    expect(btn.getAttribute("aria-expanded")).toBe("true");
  });
  it("찾은 칸엔 [위치 보기] 없음", () => {
    show({ ...base, owner: true, image: "guide/x.png" });
    expect(screen.queryByRole("button", { name: "위치 보기" })).toBeNull();
  });
});

describe("안내 목록의 카드", () => {
  it("모든 칸에 카드가 있고 값 줄은 3줄까지", () => {
    expect(GUIDE.filter((e) => !e.card).map((e) => e.id)).toEqual([]);
    expect(validateGuide([{ ...GUIDE[0]!, card: { title: "t", section: "s", rows: [1, 2, 3, 4].map((n) => ({ name: `${n}`, value: "v" })) } }], [GUIDE[0]!.id]))
      .toContain(`${GUIDE[0]!.id}: 말풍선 값 줄은 3줄까지`);
  });
  it("Guide: {value.1}·{value.2}를 채우고, 묶음 안 순서를 센다 (광고 세트 7/8)", () => {
    document.documentElement.lang = "ko";
    document.body.innerHTML = "";
    const settings = GUIDE.filter((e) => e.mode === "create").map((e) => ({ fieldId: e.id, label: e.id, value: e.id === "meta.adset.age_gender" ? "30–49세 · 여성" : "v" }));
    const steps = stepsFor("create", GUIDE, settings, []);
    const at = steps.findIndex((s) => s.entry.id === "meta.adset.age_gender");
    const v = new Guide(document, steps, at, noop, 0).view();
    expect(v.card!.title).toBe("연령·성별을 맞출게요");
    expect(v.card!.rows).toEqual([{ name: "연령", value: "30–49세" }, { name: "성별", value: "여성" }]);
    expect(v.group).toEqual({ name: "광고 세트", at: 7, of: 8 });   // 맨 앞에 광고 세트 이름
    const budget = steps.findIndex((s) => s.entry.id === "meta.campaign.budget_strategy");
    expect(new Guide(document, steps, budget, noop, 0).view().group).toEqual({ name: "캠페인", at: 4, of: 4 });   // 목표·이름·특별 카테고리·예산 전략
  });
  it("Guide: 뭉치가 넣는 칸도 사장님 차례가 되면 '…하세요' 제목 + 빨간 한 줄", async () => {
    document.documentElement.lang = "ko";
    document.body.innerHTML = "<h2>예산</h2>";
    const e = GUIDE.find((x) => x.id === "meta.campaign.budget_strategy")! as GuideEntry;
    const g = new Guide(document, [{ entry: e }], 0, noop, 0);
    expect(g.view().card!.title).toBe("예산을 광고 세트별로 바꿀게요");
    g.apply();   // 고를 칸이 화면에 없다 → 사장님 차례
    await new Promise((r) => setTimeout(r, 50));
    expect(g.view().waiting).toBe("owner");
    expect(g.view().card!.title).toBe("예산을 광고 세트별로 바꾸세요");
    expect(g.view().failed).toBe("예산 칸이 아직 위 값과 달라요");   // 12/1 수정안: 사정 말고 지금 상태만
  });
});

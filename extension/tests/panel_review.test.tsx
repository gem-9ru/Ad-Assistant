// 사이드 패널 세부: 효능 말 거르기 · 준비물 요약 · 최소 금액 확인
import { describe, expect, it, vi } from "vitest";
import { claimWord } from "../entrypoints/sidepanel/steps/FindStep";

describe("찾기: 상품 이름에 없는 성분·효능 말은 문구에 넣지 않는다", () => {
  it("'수제 버터 쿠키'에 저당·글루텐프리는 빼고, 답례품·마카다미아는 둔다", () => {
    expect(claimWord("수제 버터 쿠키", "저당쿠키")).toBe("저당");
    expect(claimWord("수제 버터 쿠키", "글루텐프리쿠키")).toBe("글루텐프리");
    expect(claimWord("수제 버터 쿠키", "답례품쿠키")).toBeNull();
    expect(claimWord("수제 버터 쿠키", "마카다미아쿠키")).toBeNull();
    expect(claimWord("저당 수제 쿠키", "저당쿠키")).toBeNull();   // 상품이 정말 저당이면 둔다
  });
});

import { fireEvent, render, screen } from "@testing-library/react";
import type { Field } from "../lib/api";
import { initialState } from "../lib/flow";
import PrepStep from "../entrypoints/sidepanel/steps/PrepStep";
import { Question } from "../entrypoints/sidepanel/steps/QuestionStep";

const pre = (id: string, label: string, options: string[] | null, required = false): Field =>
  ({ id, kind: options ? "precheck" : "question", label, ask: `${label}?`, options, default: options?.[0] ?? "", why: "", stage: "사전 점검", required } as Field);
const PREP: Field[] = [
  pre("meta.pre.fb_login", "페이스북 개인 계정", ["로그인할 수 있어요", "계정이 없어요"], true),
  pre("meta.pre.fb_page", "대표 계정 – Facebook 페이지", ["있어요", "없어요"], true),
  pre("meta.pre.ig_account", "대표 계정 – Instagram 프로필", null),
  pre("meta.pre.language", "광고 관리자 화면 언어", ["한국어예요", "다른 말이에요"]),
];

describe("준비물", () => {
  it("페이스북 계정이 없으면 페이지는 묻지 않고, 요약에 '계정을 만든 뒤'로 적는다", () => {
    render(<PrepStep state={{ ...initialState(), answers: { "meta.pre.fb_login": "계정이 없어요" } }} dispatch={() => {}} fields={PREP} />);
    expect(screen.getByRole("heading").textContent).toContain("Instagram");   // 페이지 질문을 건너뜀
  });
  it("인스타를 비워 두면 ✓, 화면 언어가 다른 말이면 ▲", () => {
    render(<PrepStep state={{ ...initialState(), answers: { "meta.pre.fb_login": "계정이 없어요", "meta.pre.ig_account": "", "meta.pre.language": "다른 말이에요" } }} dispatch={() => {}} fields={PREP} />);
    const row = (t: string) => screen.getAllByRole("listitem").find((li) => li.textContent!.includes(t))!.textContent!;
    expect(row("Instagram")).toMatch(/^✓/);
    expect(row("화면 언어")).toMatch(/^▲/);
    expect(row("Facebook 페이지")).toContain("페이스북 계정을 만든 뒤 만들어요");
    expect(screen.queryByText(/안녕하세요/)).toBeNull();   // 다시 볼 땐 처음 인사 없음
  });
});

describe("총예산이 하루 최소보다 적으면 알고 고르게", () => {
  it("3,000원 · 7일이면 확인 체크 전엔 [다음]이 안 눌린다", () => {
    const won: Field = { id: "meta.adset.lifetime_budget", kind: "question", label: "총예산", ask: "총예산?", options: ["1만 원", "3만 원"], default: "3만 원", why: "", custom: "won" } as Field;
    const onAnswer = vi.fn();
    render(<Question field={won} answers={{ "meta.adset.end_date": "7일" }} keywords={[]} checked={[]} onCheck={() => {}} onAnswer={onAnswer} />);
    fireEvent.click(screen.getByRole("button", { name: "금액 직접 넣기" }));
    fireEvent.change(screen.getByLabelText("기간 전체 총예산 (원)"), { target: { value: "3000" } });
    expect((screen.getByRole("button", { name: "다음" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "다음" }));
    expect(onAnswer).toHaveBeenCalledWith("3,000원");
  });
});

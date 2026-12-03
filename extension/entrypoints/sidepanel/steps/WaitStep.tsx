import type { FlowEvent, FlowState } from "../../../lib/flow";
import { stepsFor } from "../../../lib/guide";
import { GUIDE } from "../../../lib/guideList";
import { BACK_BUTTON, Coach, PrimaryButton, QUIET_BUTTON } from "../ui/Coach";
import GuideStep from "./GuideStep";

/** 종료일 다음 날 → '12월 7일' */
function nextDay(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const n = new Date(y!, m! - 1, d! + 1);
  return `${n.getMonth() + 1}월 ${n.getDate()}일`;
}

const md = (iso: string) => { const [, m, d] = iso.split("-").map(Number); return `${m}월 ${d}일`; };

/** 광고를 켠 뒤: 결과를 보러 올 날 + 돈이 얼마까지만 나가는지 + 내보내기 안내 + 올리기 (끝나기 전엔 작은 버튼). */
export default function WaitStep({ state, dispatch }: { state: FlowState; dispatch: (ev: FlowEvent) => void }) {
  const day = state.endDate ? nextDay(state.endDate) : null;
  const [y, m, d] = (state.startDate ?? "").split("-").map(Number);
  const later = y && m && d ? new Date(y, m - 1, d) > new Date() : false;   // 예약 광고: 시작일이 오늘보다 뒤
  const end = state.endDate?.slice(0, 10);
  const running = end ? new Date(`${end}T23:59:59`) >= new Date() : false;   // 아직 안 끝남 → 분석은 작은 버튼
  const over = Boolean(end) && !running;   // 광고가 끝남
  const budget = state.settings.find((x) => x.fieldId === "meta.adset.lifetime_budget")?.value;
  return (
    <section className="flex flex-col gap-5">
      {running && state.settings.length > 0 && (
        // 게시를 안 했는데 넘어왔을 때 (뭉치 [다음 칸]을 게시 칸에서 누름 등): 게시 칸으로 돌아간다
        <button type="button" onClick={() => dispatch({ type: "backToGuide", index: Math.max(0, stepsFor("create", GUIDE, state.settings, []).length - 1) })} className={BACK_BUTTON}>← 아직 게시 안 했어요 · 안내로 돌아가기</button>
      )}
      <Coach>
        {!running && end ? "광고가 끝났어요. 결과 파일을 받아 분석해 볼 차례예요 → 아래 [결과 분석하기]를 눌러 주세요." : <>
        {later && `광고는 ${m}월 ${d}일에 시작해요. `}
        {day ? `${day}에 결과를 보러 오세요.` : "광고가 끝나면 결과를 보러 오세요."} 알림은 따로 가지 않아요. 그날 이 패널을 다시 열면 이 화면이 그대로 있어요.</>}
      </Coach>
      {!over && (budget || end) && (   // 끝난 뒤에는 '나가요·멈춰요'(앞으로 일)를 빼고 할 일 하나만
        <p className="rounded-card border border-line bg-paper px-3 py-2 text-body">
          {budget && `광고 세트 하나에 총 ${budget}까지만 나가요${state.plan ? " (두 세트라 합계는 2배)" : ""}. `}   {/* 분석 계획을 받은 뒤의 광고 = 두 세트 비교 */}
          {end && `${md(end)}이 지나면 저절로 멈춰요.`}
        </p>
      )}
      {(!over || state.guide?.mode === "export") && (   // 끝난 뒤에는 [결과 분석하기] 다음 화면에 내보내기 안내가 있다 (안내 중이면 그대로 보여 줌)
        // 단추 대신 받는 법을 바로 (아직 받을 결과가 없어 뭉치를 부를 때가 아니다 · 끝난 뒤 '결과 받기' 화면에 [광고 관리자에서 짚어 주기], 2026-12-02 사용자)
        <section aria-label="결과 받는 법" className="flex flex-col gap-2 rounded-card border border-line bg-paper px-3 py-3">
          <p className="text-label font-semibold">{day ? `${day}부터` : "광고가 끝난 뒤"} 결과 파일을 이렇게 받아요</p>
          {/* 언제 받을지가 먼저: 일찍 받으면 기간 합계가 모자라 비교가 틀린다 (2026-12-02 사용자) */}
          <p className="text-caption text-soft">광고가 기간 끝까지 돈 뒤에 받아야 합계가 맞아요. 일찍 받으면 숫자가 모자라 비교가 틀릴 수 있어요.</p>
          {/* [광고 관리자에서 짚어 주기]를 누르면 따로 화면을 띄우지 않고, 이 자리의 목록이 뭉치 안내 목록이 된다 (2026-12-03 사용자) */}
          {state.guide?.mode === "export" ? <GuideStep state={state} dispatch={dispatch} embedded /> : <>
          {/* 뭉치 내보내기 안내 목록과 같은 모양·같은 문장 (안내 목록 guide/meta_traffic.json에서, 2026-12-02 사용자) */}
          <ol className="flex flex-col gap-1">
            {stepsFor("export", GUIDE, [], []).map((s, n) => (
              <li key={s.entry.id} className="flex items-center gap-2.5 px-0.5 py-1 text-caption">
                <span aria-hidden="true" className="inline-grid size-5.5 shrink-0 place-items-center rounded-badge border-2 border-line bg-paper text-small font-bold text-soft">{n + 1}</span>
                <span>{s.entry.fallback.text}</span>
              </li>
            ))}
          </ol>
          {/* 목록만으론 사장님이 칸을 직접 찾아야 한다 → 같은 목록으로 뭉치가 광고 관리자에서 짚는다 (2026-12-02 사용자) */}
          <PrimaryButton onClick={() => dispatch({ type: "startExport", go: true })}>광고 관리자에서 짚어 주기</PrimaryButton>
          </>}
        </section>
      )}
      {running ? (
        <>
          {/* 끝나기 전엔 작은 글자 버튼: 큰 버튼과 같은 무게면 미리 누르기 쉽다 (QA R-01) */}
          <button type="button" onClick={() => dispatch({ type: "startUpload" })}
            className={QUIET_BUTTON}>
            지금 결과 분석하기
          </button>
        </>
      ) : <PrimaryButton onClick={() => dispatch({ type: "startUpload" })}>결과 분석하기</PrimaryButton>}
    </section>
  );
}

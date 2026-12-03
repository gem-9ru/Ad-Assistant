import { useEffect, useRef, useState, type ReactNode } from "react";
import { askAssistant, BadInput, plan as fetchPlan, type AssistantAlert } from "../../../lib/api";
import { ANALYSIS_STEPS, type AnalysisTab } from "../../../lib/analysisTab";
import type { FlowEvent, Plan, Step } from "../../../lib/flow";
import { ADS_MANAGER_URL } from "../../../lib/guideList";
import { Coach, ErrorLine, PrimaryButton, SECONDARY_BUTTON } from "../ui/Coach";
import { isLoginPage } from "./GuideStep";
import { nextMoney } from "./PlanStep";

const SHAPE: Record<AssistantAlert["level"], { mark: string; name: string; box: string }> = {
  block: { mark: "■", name: "차단", box: "border-[1.5px] border-block-line bg-block-bg text-block-ink" },
  warn: { mark: "▲", name: "주의", box: "border-[1.5px] border-warn-line bg-warn-bg text-warn" },
  info: { mark: "ⓘ", name: "참고", box: "border-[1.5px] border-info-line bg-info-bg text-info-ink" },
};

/** 분석 페이지에 없는 용어만 접어서 (2026-12-01 팀 UI 수정안: 묻기 칸 대신) */
const TERMS: Record<string, [string, string][]> = {
  "AN-02": [["CPM이 뭐예요?", "광고를 1,000번 보여 주는 데 드는 돈이에요. 낮을수록 같은 돈으로 더 많이 보여 줘요."]],
};

/** '분석 데이터'에서 체크하는 열 (나머지 필수 열은 표 위 '열: 성과 및 클릭'에 있다, 2026-12-02 실제 화면) */
const BREAKDOWN = ["일", "노출 위치"];

const ADS = /^https:\/\/(adsmanager|business)\.facebook\.com\//;

/** 광고 관리자 탭을 앞으로 (없으면 지금 창에 새로 연다). 그 탭에서는 패널이 ③ 결과 화면·뭉치 안내로 바뀐다.
 *  사이드 패널은 창마다 따로라서 지금 창의 탭을 먼저 찾는다 (다른 창으로 넘어가면 이 패널은 분석 화면 그대로). */
async function goAds() {
  // 로그인이 풀려 로그인 화면이 된 광고 관리자 탭도 그 탭으로 친다 (새 탭을 또 열지 않게, GuideStep과 같은 기준)
  const find = async (q: { currentWindow?: boolean }) => (await browser.tabs.query(q).catch(() => [])).find((x) => ADS.test(x.url ?? "") || isLoginPage(x.url));
  const t = (await find({ currentWindow: true })) ?? (await find({}));
  if (t?.id == null) { await browser.tabs.create({ url: ADS_MANAGER_URL }); return; }
  await browser.tabs.update(t.id, { active: true });
  if (t.windowId != null) await browser.windows?.update?.(t.windowId, { focused: true });
}

/** 지금 왼쪽 분석 페이지에서 누를 것 한 줄 (웹 화면의 실제 버튼 이름) */
function todoFor(step: string | null, offline: boolean): string {
  if (step === "AN-01" && offline) return "왼쪽 결론 화면의 안내를 따라 주세요.";   // 알림을 못 받아 차단인지 모름 → 없을 수 있는 버튼 이름은 빼고
  if (step === "AN-01") return "왼쪽 결론 카드의 [이 테스트 준비하기 →]를 눌러요.";
  if (step === "AN-06") return "왼쪽에서 세트당 예산·기간을 고르고 [○원 · ○일로 보내기 →]를 눌러요.";
  return "왼쪽 아래 [준비하기 ▶]를 눌러요.";
}

/** 한 단계의 첫 말: 알림 + 설명 줄(한 줄에 한 문장) */
interface View { alerts: AssistantAlert[]; lines: string[] }

/** 분석 페이지 옆 광고 어시스턴트: 분석 페이지를 크롬 탭에 펼쳐 두면, 이 사이드 패널이 그 단계에 맞춰
 *  할 일 한 줄 + 접힌 알림 + 설명 한 문장씩을 보여 준다. 앞 단계 내용은 쌓지 않고 지금 단계 것만 (2026-12-01 팀 UI 수정안).
 *  같은 알림은 처음 나오는 단계에서만 (서버가 단계별로 준다). AN-06 [확장 프로그램으로 보내기]를 누르면 테스트안을 받아 EX-03으로 이어진다. */
export default function AnalysisAssistant({ tab, dispatch, handled, plan, flowStep }: { tab: AnalysisTab; dispatch: (ev: FlowEvent) => void;
  /** 이미 받은 보내기 (저장된 상태). 탭을 오가도 같은 보내기는 다시 받지 않는다 */
  handled?: string;
  /** 받아 둔 테스트안 (보내기를 받았으면 '받았어요' 카드에 쓴다) */
  plan?: Plan | null;
  /** 확장 흐름의 지금 단계: 내보내기 안내는 광고를 켠 뒤 결과를 받기 전(wait·upload)에만 */
  flowStep?: Step }) {
  const [views, setViews] = useState<Record<string, View>>({});
  const [forecast, setForecast] = useState<string | null>(null);   // 받은 금액으로 본 예상 방문자 한 줄
  const [loading, setLoading] = useState(false);   // 단계 첫 말을 기다리는 중
  const [sendError, setSendError] = useState<string | null>(null);
  const [gone, setGone] = useState(false);   // 서버가 결과를 못 찾음(다시 켜져 지워짐) → 다시 시도·코드 넣기로는 안 된다
  const [receiving, setReceiving] = useState(false);   // 보내기를 받아 오는 중
  const [offline, setOffline] = useState(false);   // 이 단계 설명·알림을 못 받음
  const [retry, setRetry] = useState(0);
  const seen = useRef(new Set<string>());
  const sent = useRef<string | null>(null);
  const { code, step } = tab;
  const canExport = flowStep === "wait" || flowStep === "upload";   // 결과 화면(plan)에서는 안 띄움: 내보내기 안내와 PlanStep이 겹친다
  const exportGuide = () => { dispatch({ type: "startExport", go: true }); void goAds(); };

  // 다른 결과(코드)로 바뀌면 새로 시작
  useEffect(() => { seen.current = new Set(); setViews({}); }, [code]);

  useEffect(() => {
    if (!code || !step || seen.current.has(step)) return;
    seen.current.add(step);
    setLoading(true);
    askAssistant(code, step).finally(() => setLoading(false)).then((o) => {
      setOffline(false);
      setViews((v) => ({ ...v, [step]: { alerts: o.alerts ?? [], lines: o.message.split("\n").filter(Boolean) } }));
    }, () => { setOffline(true); setViews((v) => ({ ...v, [step]: { alerts: [], lines: ["지금은 어시스턴트에 연결하지 못했어요. 분석 페이지의 내용은 그대로 보실 수 있어요."] } })); });
  }, [code, step]);

  // AN-06 [확장 프로그램으로 보내기] → 테스트안을 받아 둔다. 받으면 아래 '받았어요' 카드의 버튼 하나로 광고 관리자(EX-03 결과 화면)에 간다
  useEffect(() => {
    if (!code || !tab.send || sent.current === tab.send || handled === tab.send) return;
    const mine = tab.send;
    sent.current = mine;
    setSendError(null);
    setReceiving(true);
    // 답이 오면 '지금 기다리는 보내기'인지 본다: 빨리 두 번 보내면 늦게 온 옛 답(옛 금액)이 새 답을 덮지 않게
    fetchPlan(code).finally(() => { if (sent.current === mine) setReceiving(false); }).then((got) => {
      if (sent.current !== mine) return;
      // 사장님이 ③에서 고른 예산·기간이 있으면 그 값으로 (서버 계획은 기본값 per_set·days)
      const p = { ...got, change: { ...got.change, ...(tab.budget ? { per_set: tab.budget, picked: true } : {}), ...(tab.days ? { days: tab.days } : {}) } };
      dispatch({ type: "planLoaded", plan: p, sent: mine });
    }, (e: Error) => { if (sent.current !== mine) return; sent.current = null; setGone(e instanceof BadInput); setSendError(e.message); });
  }, [code, tab.send, tab.budget, tab.days, dispatch, handled, retry]);

  const got = code && plan && tab.send && handled === tab.send ? plan : null;   // 이번 보내기를 받았음
  const amount = got ? nextMoney(got, []).amount : null;
  // 받은 금액(메타 하루 최소로 올린 값 포함)으로 예상 방문자 한 줄
  useEffect(() => {
    setForecast(null);
    if (!code || !amount) return;
    let alive = true;
    askAssistant(code, "AN-05", undefined, amount).then((o) => { if (alive) setForecast(o.message); }, () => {});
    return () => { alive = false; };
  }, [code, amount]);

  if (!code && tab.miss) {
    // 올린 파일에 열이 빠짐 (분석 페이지 오류 카드와 같은 이름): 아래 차단 화면과 같은 모양
    // 12/1 수정안: 빨간 할 일 '파일에 노출 위치 열이 없어요' + 체크하는 곳 한 문장 + 왜 필요한지는 접는 줄
    const pick = tab.miss.filter((m) => BREAKDOWN.includes(m)), cols = tab.miss.filter((m) => !BREAKDOWN.includes(m));
    const where = [pick.length ? `표 위 **분석 데이터 › ${pick.join(" · ")}**에 체크` : "", cols.length ? `표 위 **열**을 **성과 및 클릭**으로` : ""].filter(Boolean).join("하고 ");
    return <FixFirst text={<>파일에 <b>{tab.miss.join(" · ")}</b> 열이 없어요. 체크해서 다시 받아 주세요.</>} todo={<Bold text={`${where}${cols.length ? " 두면" : "하면"} 돼요.`} />}
      why="일은 날짜별로, 노출 위치는 인스타·페이스북 자리별로 나눠 봐야 어디서 돈이 새는지 알 수 있어요. 지출 금액·노출·링크 클릭·랜딩 페이지 조회는 보여지고 → 눌리고 → 들어오기까지 계산에 써요."
      onGuide={canExport ? exportGuide : undefined} />;
  }
  if (!code) {
    // AN-00 업로드: 아직 결과가 없으면 정해진 안내만 (할 일 한 줄 + 파일이 없을 때 갈 곳)
    return (
      <section aria-label="분석 페이지 어시스턴트" className="flex flex-col gap-3">
        <p className="text-caption font-semibold text-accent-ink">분석 페이지 · 업로드</p>
        <Todo>왼쪽에 결과 파일(CSV)을 올리고 [분석 시작 ▶]을 눌러요.</Todo>
        <Coach>받을 때 <b>일</b>과 <b>노출 위치</b>를 꼭 체크해 주세요.</Coach>
        {canExport && <button type="button" onClick={exportGuide} className={SECONDARY_BUTTON}>파일이 없어요 · 받는 곳 짚어 주기</button>}
        <Fold summary="CSV는 어디서 받아요?">광고 관리자 › 광고 세트 탭 › 표 위 '열'은 '성과 및 클릭'으로, '분석 데이터'에서 '일 · 노출 위치'에 체크한 뒤 내보내기로 CSV를 받아요. 광고가 끝난 뒤 받아야 기간 합계가 맞아요.</Fold>
        <Fold summary="광고 설정은 왜 필요해요?">내 광고 설정이 있어야 '내 세팅 카드'에서 칸마다 바꿀지·둘지를 알려 드려요. 확장 프로그램 ② 세팅에서 만든 값은 자동으로 넘어가요.</Fold>
      </section>
    );
  }

  const view = step ? views[step] : undefined;
  const block = got ? undefined : view?.alerts.find((a) => a.level === "block");
  if (block) {
    // 차단(합계 안 맞음 등): 분석은 못 하니 업로드 화면처럼 고칠 것 하나만
    // 다시 내보내면 고쳐지는 차단만 안내 버튼 (랜딩 페이지 조회가 빈 경우는 픽셀 문제라 내보내기 안내가 소용없다)
    return <FixFirst text={block.text} todo={block.todo} onGuide={canExport && /내보내/.test(block.todo) ? exportGuide : undefined} />;
  }

  const lines = got ? (forecast ? [forecast] : []) : view?.lines ?? [];
  return (
    <section aria-label="분석 페이지 어시스턴트" className="flex flex-col gap-2 rounded-card bg-accent-soft p-3">
      <p className="text-caption font-semibold text-accent-ink">분석 페이지 · {step ? `${ANALYSIS_STEPS[step]} (3단계 중)` : ""}</p>
      {got ? (
        <section aria-label="받은 바꿀 칸" className="flex flex-col gap-2 rounded-card border-2 border-accent bg-paper px-4 py-3">
          <p className="text-label font-semibold text-accent-ink">✓ 바꿀 칸을 받았어요</p>
          <p className="text-caption text-soft">{got.change.path ?? got.change.label}</p>
          <p className="text-body font-bold">{got.change.now ? `${got.change.now} → ` : ""}{(got.change as { new_short?: string }).new_short ?? got.change.new}</p>
          {money(got) && <p className="text-label font-semibold">{money(got)}</p>}
          <PrimaryButton onClick={() => void goAds()}>광고 관리자에서 다음 테스트 준비 ▶</PrimaryButton>
          <p className="text-center text-caption text-soft">게시는 사장님이 직접 해요</p>
        </section>
      ) : sendError && gone ? (
        <div className="rounded-button bg-paper px-3 py-2">
          <ErrorLine message="분석 결과가 서버에서 지워졌어요 (서버를 다시 켜면 지워져요). 왼쪽 분석 페이지에서 파일을 다시 올리고 보내 주세요." />
        </div>
      ) : sendError ? (
        <div className="flex flex-col gap-1 rounded-button bg-paper px-3 py-2">
          <ErrorLine message={`바꿀 칸을 받지 못했어요. ${sendError}`} onRetry={() => setRetry((n) => n + 1)} />
          <p className="text-label">그래도 안 되면 광고 관리자 패널의 '보내기가 안 되면: 코드 6자리로 넣기'에 <b className="tracking-widest">{code}</b>를 넣어 주세요.</p>
        </div>
      ) : <Todo>{receiving ? "보낸 바꿀 칸을 받는 중이에요…" : todoFor(step, offline)}</Todo>}
      <div className="flex flex-col gap-2" aria-live="polite">
        {!got && view?.alerts.map((a, i) => (
          <Fold key={i} tone={SHAPE[a.level].box} summary={<><span aria-hidden="true" className="mr-2 font-bold">{SHAPE[a.level].mark}</span><span className="sr-only">{SHAPE[a.level].name} </span>{a.later ?? a.text}</>}>{a.later ? `${a.text}${/[.!?)]$/.test(a.text) ? "" : "."} ${a.todo}` : a.todo}</Fold>
        ))}
        {lines.map((l, i) => <p key={i} className="rounded-button bg-paper px-3 py-2 text-body"><Bold text={l} /></p>)}
        {!got && step && TERMS[step]?.map(([q, a]) => <Fold key={q} summary={q}>{a}</Fold>)}
        {loading && <p role="status" className="text-caption text-soft">이 단계 설명을 불러오는 중…</p>}
      </div>
    </section>
  );
}

/** 먼저 고칠 것 (빨간 할 일 + 고치는 법 + 내보내기 안내 버튼): 차단 알림 · 빠진 열 */
function FixFirst({ text, todo, why, onGuide }: { text: ReactNode; todo: ReactNode; why?: string; onGuide?: () => void }) {
  return (
    <section aria-label="분석 페이지 어시스턴트" className="flex flex-col gap-3">
      <p className="text-caption font-semibold text-accent-ink">분석 페이지 · 업로드</p>
      <Todo block>{text}</Todo>
      <Coach>{todo}</Coach>
      {onGuide && <button type="button" onClick={onGuide} className={SECONDARY_BUTTON}>체크하는 곳 짚어 주기 ▶</button>}
      {why && <Fold summary="왜 이 열이 꼭 있어야 해요?">{why}</Fold>}
    </section>
  );
}

/** 받은 금액·기간 한 줄: 다음 테스트 화면(PlanStep)과 같은 계산 (메타 하루 최소보다 적으면 올린 금액) */
function money(p: Plan): string {
  const days = (p.change as { days?: number }).days;
  const m = nextMoney(p, []);
  return [m.amount ? `세트당 ${m.amount.toLocaleString()}원` : "", days ? `${days}일` : ""].filter(Boolean).join(" · ");
}

/** 서버 설명의 **핵심어**만 굵게 */
function Bold({ text }: { text: string }) {
  return <>{text.split("**").map((t, i) => (i % 2 ? <b key={i}>{t}</b> : t))}</>;
}

/** 첫 줄만 보이고 누르면 펼치는 한 줄 (알림·용어·자주 묻는 것) */
function Fold({ summary, children, tone = "bg-paper text-accent-ink" }: { summary: ReactNode; children: ReactNode; tone?: string }) {
  return (
    <details className={`group rounded-button px-3 py-1 text-body ${tone}`}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 font-semibold [&::-webkit-details-marker]:hidden">
        <span>{summary}</span>
        <span aria-hidden="true" className="text-caption transition-transform group-open:rotate-90">▶</span>
      </summary>
      <p className="pb-2 text-label font-normal text-ink">{children}</p>
    </details>
  );
}

/** 지금 할 일 한 줄 (패널 맨 위 고정). block: 분석 전에 먼저 고칠 것 (빨간 테두리) */
function Todo({ children, block = false }: { children: ReactNode; block?: boolean }) {
  return (
    <p aria-live="polite" className={`rounded-button border-2 px-3 py-2 text-body font-semibold ${block ? "border-block-line bg-block-bg" : "border-accent bg-paper"}`}>
      <span className={`mr-1.5 text-label ${block ? "text-block-ink" : "text-accent-ink"}`}>{block ? "먼저 고칠 것" : "할 일"}</span>{children}
    </p>
  );
}

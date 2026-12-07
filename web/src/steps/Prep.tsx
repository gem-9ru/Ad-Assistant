import { useEffect, useRef, useState } from "react";
import { simulateGrid, type GridRow, type Result } from "../api";
import { Simulator } from "../blocks/Simulator";
import { AlertMark, BigButton, Fold, Folds, Ghost, md, spaced, Sub, TestTag, won } from "../ui";
import { armName } from "./shared";
import { Mungchi } from "../ui/Mungchi";
import type { Result as R } from "../api";
import { Backtest } from "./PrepBacktest";
import { Evidence } from "./PrepEvidence";
import { oneLine } from "./Conclusion";

/** ③ 준비하기 (최종안 · 기존 AN-05 + AN-06 합침): 지금 세트 vs 새 세트 → 예산 슬라이더(결과 한 줄) → 광고 관리자에서 할 일 3개 → 보내기.
 *  예산은 칩 대신 슬라이더 1개 (최종안 A: '왜 하필 이 금액?'이 안 나오게). 3,000~30,000원 1,000원 단위 결과표를 서버가 한 번에 계산해 두고,
 *  움직일 때마다 '방문자 보통 ○명 (적게 ~ 많이)' 한 줄만 바뀐다. 처음 위치는 추천 금액(서버 per_set, 하루 최소를 넘는 가장 작은 금액).
 *  이 페이지는 결제·게시를 하지 않는다. */
export function Prep({ r, onSend, onReload, onBack }: { r: Result; onSend?: (budget: number, days: number) => void; onReload?: () => void; onBack?: () => void }) {
  const c = r.matrix.change ?? r.next.change;
  const keep = r.matrix.keep[0];
  const checklist = c.checklist ?? r.alerts.filter((a) => a.level === "warn").map((a) => a.todo);
  const during = checklist.filter((t) => !/같은 날|똑같이|바꾸는 칸은/.test(t));   // 할 일 3개(복제·바꿀 칸·예산·일정)에 이미 들어간 줄은 빼고
  const [days, setDays] = useState(c.days ?? (r.check.read.days === 7 ? 7 : 4));
  const perSet = c.per_set ?? 6000;
  const [budget, setBudget] = useState(perSet);
  const [touched, setTouched] = useState(false);   // 사장님이 슬라이더를 움직였는지 (안 움직였으면 추천 금액을 따라간다)
  const { grid, error, mid, manyFrom } = useGrid(r, days);
  const armsAll = r.summary.arms;
  const bi = r.verdict?.badge.better === "A" || armsAll.length < 2 ? 0 : 1;
  const who = armsAll[bi] ? armName(armsAll[bi]!.name, bi) : "지금 세트";
  const rows = grid ?? [];
  const lo = rows[0]?.budget ?? 3000, hi = rows[rows.length - 1]?.budget ?? 100000;
  // 눈금 자리: 3만 원까지 왼쪽 절반, 그 위 10만 원까지 오른쪽 절반 (최종안(1) — 작은 금액을 자세히)
  const at = (b: number) => (b <= mid ? ((b - lo) / (mid - lo || 1)) * 50 : 50 + ((b - mid) / (hi - mid || 1)) * 50);
  const row = rows.find((x) => x.budget === budget);
  const idx = Math.max(0, rows.findIndex((x) => x.budget === budget));
  const tested = Math.max(lo, ...rows.filter((x) => x.daily_tried).map((x) => x.budget));       // 써 본 범위 (하루 최대 × 기간)
  // 추천 = 서버 금액(per_set) 이상이면서 고른 기간에 하루 최소를 넘는 가장 작은 칸 (7일이면 더 커진다). 범위 밖이면 끝 칸
  // + 판정할 만큼 모이는 금액(hard 아님)부터: 추천이 ▲ '아직 몰라요' 구간에 들어가지 않게 (예산 위험 수정안의 '걸리는 점')
  const start = rows.find((x) => x.budget >= perSet && !x.below_daily_min && !x.hard)?.budget
    ?? rows.find((x) => x.budget >= perSet && !x.below_daily_min)?.budget ?? rows[rows.length - 1]?.budget ?? perSet;
  // 결과표가 오거나 기간이 바뀌면: 안 움직였으면 추천으로, 움직였는데 표에 없는 금액이면 가장 가까운 칸으로
  useEffect(() => {
    if (!rows.length) return;
    if (!touched) setBudget(start);
    else if (!rows.some((x) => x.budget === budget)) setBudget(rows.reduce((a, x) => (Math.abs(x.budget - budget) < Math.abs(a.budget - budget) ? x : a)).budget);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grid, start]);
  // 끄는 동안의 손잡이 자리(0~1000): 손잡이·보라 막대·금액 말풍선은 손을 그대로 따라가고 금액만 가까운 칸으로 (떼면 그 칸에 붙음, 2026-12-02 사용자 '부드럽지 않아')
  const [drag, setDrag] = useState<number | null>(null);
  const dragging = useRef(false);
  const shown = drag !== null ? drag / 10 : at(budget);
  // 예산 위험 구간 (2026-12-02 수정안): 기준은 서버 결과표 그대로 — ■ 하루 최소 미만(below_daily_min), ▲ 두 세트 합쳐 클릭 30번이 모일 가능성 80% 미만(hard, rules.yaml judge_min),
  // ● 써 본 적 없는 금액(daily_tried 아님), ▲ 반복 노출(rules.yaml many_from 위)
  const minOk = rows.find((x) => !x.below_daily_min)?.budget ?? hi;        // 이 금액부터 하루 최소를 넘는다
  const judgeOk = rows.find((x) => !x.hard && x.budget >= minOk)?.budget ?? hi;   // 하루 최소를 넘는 금액 중 판정할 만큼 모이는 첫 금액 (최소 아래 금액은 세지 않음)
  const zoneOf = (x?: GridRow): Zone => (!x ? "ok" : x.below_daily_min ? "min" : x.hard ? "few" : x.budget > manyFrom ? "repeat" : !x.daily_tried ? "guess" : "ok");
  const zone = zoneOf(row);
  const daily = won(Math.round(budget / days / 10) * 10);
  const pick = (i: number) => { const x = rows[Math.min(rows.length - 1, Math.max(0, i))]; if (x) { setBudget(x.budget); setTouched(true); } };
  const nearest = (pos: number) => rows.reduce((best, x, i) => (Math.abs(at(x.budget) - pos) < Math.abs(at(rows[best]!.budget) - pos) ? i : best), 0);
  const bt = r.backtest;

  // 옆 광고 어시스턴트(확장 프로그램 패널)로 보낸다. 패널이 안 열려 있을 때를 위해 코드도 복사해 둔다.
  // 보낸 결과는 버튼 아래에 남긴다 (코드는 패널이 안 열려 있을 때 꼭 필요해서 잠깐 뜨는 알림에만 두지 않음)
  const [sent, setSent] = useState<{ budget: number; copied: boolean } | null>(null);
  // ■·▲ 금액이면 '알고 보낼게요'를 체크해야 보낸다 (2026-12-02 수정안). 금액·기간을 바꾸면 다시 체크
  const [ack, setAck] = useState("");
  const risky = zone === "min" || zone === "few" || zone === "repeat";
  const ackKey = `${budget}·${days}`;
  function send() {
    onSend?.(budget, days);
    navigator.clipboard.writeText(r.code).then(() => setSent({ budget, copied: true }), () => setSent({ budget, copied: false }));
  }
  function download() {
    const blob = new Blob([JSON.stringify({ code: r.code, change: c, budget_per_set: budget, keep: r.matrix.keep, dont: r.matrix.dont, checklist }, null, 2)], { type: "application/json" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `광고어시스턴트_계획_${r.code}.json` });
    a.click();
    URL.revokeObjectURL(a.href);
  }
  const btLine = bt.ok && bt.arms ? `${bt.train_days?.length ? `${md(bt.train_days[0])}~${md(bt.train_days[bt.train_days.length - 1]).split("/").pop()}` : ""}로 ${md(bt.test_day)} 예측 → ${bt.arms.every((a) => a.visits.inside && a.link_clicks.inside) ? "A·B 실제값 모두 범위 안" : "범위를 벗어난 세트가 있어요"}` : null;

  return (
    <>
      <div className="grid gap-3.5 sm:grid-cols-2">
        <section aria-label="지금 세트" className="flex flex-col gap-1 rounded-card border border-line bg-surface px-5 py-4 text-label shadow-card">
          <span className="text-caption text-soft">지금 세트 · 그대로</span>
          <b className="text-lead font-extrabold">{c.now ? c.now.replace(/(\d)장/g, "$1") : "지금 그대로"}</b>
          <span className="text-caption text-soft">{keep ? `${keep.title ?? `${keep.path.split(" › ").pop()} ${keep.value.split(/[(,]/)[0]!.trim()}`} · ` : ""}나머지 그대로</span>
        </section>
        <section aria-label="새 세트" className="flex flex-col gap-1 rounded-card border-2 border-accent bg-linear-160 from-surface to-accent-faint px-5 py-4 text-label shadow-card">
          <span className="text-caption text-soft">새 세트 · 복제해서 이 칸만</span>
          <span className="flex flex-wrap items-center gap-2"><b className="text-lead font-extrabold">{c.new_short ?? c.new}</b> <TestTag text={c.tag ?? "테스트 제안"} /></span>
          <span className="text-caption text-soft">{spaced(c.path ?? c.label)}</span>
        </section>
      </div>

      <section aria-labelledby="budget-title" className="flex flex-col gap-2 rounded-card border border-line bg-surface p-card shadow-card">
        <h2 id="budget-title" className="text-body font-extrabold"><span aria-hidden="true">💰 </span>세트당 얼마로 돌릴까요?</h2>
        {error && !grid && <p role="alert" className="flex flex-wrap items-center gap-2 text-body text-block-ink">{error} {onReload && <button type="button" onClick={onReload} className="inline-flex min-h-11 items-center rounded-button border-[1.5px] border-accent bg-surface px-4 text-label font-semibold text-accent-ink hover:bg-accent-soft">파일 다시 올리기</button>}</p>}
        {grid && (
          <div className="relative mt-11 mb-6">
            {/* 길: 써 본 범위(실선) · 그 위는 가설(점선) · 빗금 = 하루 금액이 메타 최소보다 적은 금액 · 보라 = 지금 금액까지 · 추천 눈금 */}
            <span aria-hidden="true" className="absolute top-1/2 left-0 h-3 -translate-y-1/2 rounded-l-badge bg-line" style={{ width: `${at(tested)}%` }} />
            <span aria-hidden="true" className="rail-guess absolute top-1/2 right-0 h-3 -translate-y-1/2 rounded-r-badge" style={{ left: `${at(tested)}%` }} />
            <span aria-hidden="true" className="absolute top-1/2 left-0 h-3 -translate-y-1/2 rounded-badge bg-linear-90 from-accent-line to-accent" style={{ width: `${shown}%` }} />
            {/* 기준선 (수정안): ■ 하루 최소(빨간 실선) · ▲ 판정(주황 점선) · 써 본 범위(배 색) · ▲ 반복 노출(주황 점점선). 뜻은 아래 구간 설명 */}
            <span aria-hidden="true" className="hatch-block absolute top-1/2 left-0 h-3 -translate-y-1/2 rounded-l-badge" style={{ width: `${at(minOk)}%` }} />
            {judgeOk > minOk && <span aria-hidden="true" className="hatch-warn absolute top-1/2 h-3 -translate-y-1/2" style={{ left: `${at(minOk)}%`, width: `${at(judgeOk) - at(minOk)}%` }} />}
            {manyFrom < hi && <span aria-hidden="true" className="rail-repeat absolute top-1/2 right-0 h-3 -translate-y-1/2 rounded-r-badge" style={{ left: `${at(manyFrom)}%` }} />}
            <span aria-hidden="true" className="absolute -top-1.5 -bottom-1.5 border-l-2 border-block" style={{ left: `${at(minOk)}%` }} />
            {judgeOk > minOk && <span aria-hidden="true" className="absolute -top-1.5 -bottom-1.5 border-l-2 border-dashed border-warn-mark" style={{ left: `${at(judgeOk)}%` }} />}
            {tested < hi && <span aria-hidden="true" className="absolute top-0 h-full border-l-2 border-belly-strong" style={{ left: `${at(tested)}%` }} />}
            {manyFrom < hi && <>
              <span aria-hidden="true" className="absolute -top-1.5 -bottom-1.5 border-l-2 border-dotted border-warn-mark" style={{ left: `${at(manyFrom)}%` }} />
              <span aria-hidden="true" className="absolute -top-6 -translate-x-1/2 whitespace-nowrap rounded-badge bg-warn-bg px-1.5 text-small font-bold text-warn" style={{ left: `${at(manyFrom)}%` }}>▲ 반복 노출</span>
            </>}
            <span aria-hidden="true" className="absolute -bottom-6 -translate-x-1/2 rounded-badge bg-belly px-2 text-small font-bold text-belly-ink" style={{ left: `${at(start)}%` }}>추천</span>
            <span aria-hidden="true" className={`absolute -top-11 whitespace-nowrap rounded-button px-2.5 py-0.5 text-label font-extrabold text-on-accent ${ZONE[zone].bubble} ${edge(shown)}`} style={{ left: `${shown}%` }}>{ZONE[zone].mark}{plain(budget)}</span>
            {/* 길이 두 구간이라 위치(0~1000)로 움직이고 가장 가까운 금액에 붙는다. 화살표 키는 한 칸씩 */}
            <input type="range" className="budget-range relative" min={0} max={1000} step={1} value={drag ?? Math.round(at(budget) * 10)} style={{ ["--knob-color" as string]: ZONE[zone].knob }}
              onPointerDown={() => { dragging.current = true; }}
              onPointerUp={() => { dragging.current = false; setDrag(null); }}
              onPointerCancel={() => { dragging.current = false; setDrag(null); }}
              onBlur={() => { dragging.current = false; setDrag(null); }}
              onChange={(e) => {
                if (dragging.current) { setDrag(Number(e.target.value)); pick(nearest(Number(e.target.value) / 10)); return; }   // 끄는 중: 한 칸 옮기기 규칙은 쓰지 않는다 (앞뒤로 튀었음)
                // 화면 낭독기는 0.1칸씩 올리고 내려서, 같은 금액에 다시 붙으면 그 방향으로 한 칸 옮긴다
                const pos = Number(e.target.value) / 10, i = nearest(pos);
                pick(i === idx && Math.abs(pos - at(budget)) > 0.05 ? idx + Math.sign(pos - at(budget)) : i);
              }}
              onKeyDown={(e) => {
                const move = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key];
                if (move !== undefined) { e.preventDefault(); pick(idx + move); }
                else if (e.key === "Home") { e.preventDefault(); pick(0); }
                else if (e.key === "End") { e.preventDefault(); pick(rows.length - 1); }
              }}
              aria-label="세트당 총액" aria-valuemin={lo} aria-valuemax={hi} aria-valuenow={budget} aria-valuetext={`${plain(budget)}${budget === start ? " (추천)" : ""}`} />
          </div>
        )}
        {grid && <p aria-hidden="true" className="relative h-5 text-caption text-soft">
          {[[lo, "3천"], [10000, "1만"], [20000, "2만"], [mid, "3만"], [50000, "5만"], [hi, "10만 원"]].map(([b, t], i, all) => (
            <span key={b} className={`absolute whitespace-nowrap ${i === 0 ? "" : i === all.length - 1 ? "-translate-x-full" : "-translate-x-1/2"}`} style={{ left: `${at(Number(b))}%` }}>{t}</span>
          ))}
        </p>}
        {grid && <p className="text-caption text-soft">{(mid / 10000).toLocaleString()}만 원까지는 1,000원씩, 그 위는 5,000원씩 움직여요</p>}
        {grid && (
          // 구간 설명 (수정안): 금액은 고른 기간(4일·7일)에 맞춰 서버 결과표에서
          <ul aria-label="구간 설명" className="flex flex-col gap-1 rounded-soft bg-sunk px-3 py-2.5 text-caption text-soft">
            <li><span aria-hidden="true" className="hatch-block mr-1.5 inline-block h-2 w-5 rounded-badge align-middle" /><b className="text-block-ink">■</b> {plain(minOk)} 미만 · 안 나갈 수 있음</li>
            {judgeOk > minOk && <li><span aria-hidden="true" className="hatch-warn mr-1.5 inline-block h-2 w-5 rounded-badge align-middle" /><b className="text-warn">▲</b> {plain(judgeOk)} 미만 · 판정하기엔 적음</li>}
            <li><span aria-hidden="true" className="mr-1.5 inline-block h-2 w-5 rounded-badge bg-linear-90 from-accent-line to-accent align-middle" />✓ {plain(tested)}까지 · 써 본 범위</li>
            {tested < hi && <li><span aria-hidden="true" className="rail-guess mr-1.5 inline-block h-2 w-5 rounded-badge align-middle" />● 그 위 · 가설</li>}
            {manyFrom < hi && <li><span aria-hidden="true" className="rail-repeat mr-1.5 inline-block h-2 w-5 rounded-badge align-middle" /><b className="text-warn">▲</b> {plain(manyFrom)} 넘으면 · 반복 노출</li>}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <div role="radiogroup" aria-label="기간" className="flex gap-1.5">
            {[4, 7].map((d) => (
              <label key={d} className={`cursor-pointer rounded-badge border-2 px-3.5 py-1 text-label font-bold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent ${days === d ? "border-accent bg-accent text-on-accent shadow-press-sm" : "border-line bg-surface text-soft"}`}>
                <input type="radio" name="days" className="sr-only" checked={days === d} onChange={() => setDays(d)} />{d}일
              </label>
            ))}
          </div>
          <span className="text-label text-soft">하루 약 {won(Math.round(budget / days / 10) * 10)}</span>
        </div>
        {!grid && !error && <p role="status" className="text-body text-soft">계산하는 중…</p>}
        {row && (
          <div aria-live="polite" className="flex flex-col gap-2 pt-1">
            <p className="flex flex-wrap items-baseline gap-x-2 text-lead"><b className="text-number font-extrabold text-accent">방문자 보통 {Math.round(row.visits.median)}명</b>
              <span className="text-soft">(적게 {Math.round(row.visits.lo)}명 ~ 많이 {Math.round(row.visits.hi)}명)</span>
              {!row.daily_tried && <span className="rounded-badge border-[1.5px] border-dashed border-disabled-line bg-hold-bg px-2 text-caption font-bold text-hold">가설</span>}</p>
            <p className="text-caption text-soft">지금 세팅({who})으로 계산 · 10번 중 8번은 이 안에 들어요{c.what ? ` · ${c.what} 효과는 아직 재 본 적 없어요` : ""}</p>
            {/* 지금 구간 한 줄 (수정안: ■ 빨강 · ▲ 주황 · ● 참고 · ✓ 괜찮아요) */}
            <p role="status" className={`flex items-start gap-2 rounded-soft border-[1.5px] px-4 py-2.5 text-label ${ZONE[zone].box}`}>
              <span aria-hidden="true" className="font-bold">{ZONE[zone].sign}</span>
              <span><b>{ZONE[zone].title}</b> {zoneLine(zone, { daily, dailyMin: won(row.daily_min ?? 0), minOk: plain(minOk), judgeOk: plain(judgeOk), judge: Math.round(row.judge * 100), days })}</span>
            </p>
            {/* 금액 점검 4줄 (수정안): 걸리는 줄만 강조 */}
            <ul aria-label="금액 점검" className="flex flex-col gap-1.5 border-t border-dashed border-line pt-3 text-label">
              <li className="text-caption font-bold text-soft">금액 점검</li>
              {([
                [!row.below_daily_min, "■", "text-block-ink bg-block-bg", `하루 최소 넘김 (하루 ${daily} / 최소 ${won(row.daily_min ?? 0)})`, `하루 최소보다 적음 (하루 ${daily} / 최소 ${won(row.daily_min ?? 0)})`],
                [!row.hard, "▲", "text-warn bg-warn-bg", `판정할 만큼 모일 듯 (두 세트 클릭 30번 가능성 ${Math.round(row.judge * 100)}%)`, `판정하기엔 적음 (두 세트 클릭 30번 가능성 ${Math.round(row.judge * 100)}%)`],
                [row.daily_tried, "●", "text-accent-ink bg-accent-faint", "써 본 금액 범위 안", "써 본 적 없는 금액 → 가설"],
                [budget <= manyFrom, "▲", "text-warn bg-warn-bg", "반복 노출 걱정 없는 금액", `${plain(manyFrom)} 넘음 → 반복 노출 주의`],
              ] as const).map(([pass, sign, on, ok, bad], i) => (
                <li key={i} className={`flex items-center gap-2 rounded-soft px-2.5 py-1.5 ${pass ? "bg-sunk" : `${on} font-bold`}`}>
                  <span aria-hidden="true" className={`w-5 text-center font-bold ${pass ? "text-ok" : ""}`}>{pass ? "✓" : sign}</span>
                  <span className="sr-only">{pass ? "괜찮음" : "주의"}</span>{pass ? ok : bad}
                </li>
              ))}
            </ul>
          </div>
        )}
        <Folds label="이 숫자는 어떻게 나왔나요?">
          <Fold label={<><span aria-hidden="true">🔎 </span>이 숫자는 어떻게 나왔나요?</>} preview="금액 2배·4배 비교 · 실선/점선 뜻 · 계산 방법">
            <Simulator r={r} onReload={onReload} part="compare" budget={budget} days={days} grid={grid} />
          </Fold>
        </Folds>
        <p className="mt-2 flex items-start gap-2 rounded-soft border-[1.5px] border-info-line bg-info-bg px-4 py-2.5 text-label text-info-ink">
          <span aria-hidden="true" className="font-bold text-info">i</span>
          <span>금액은 <b>제안만</b> 해요. 예산은 광고 관리자에서 직접 넣고, 이 페이지는 결제·게시를 하지 않아요.</span>
        </p>
      </section>

      {/* 12/1 팀 수정안: 체크리스트를 광고 관리자 순서 3단계 한 상자로. 패널(assistant.py AN-06)도 '할 일 3개'라고 말한다 */}
      <section aria-labelledby="check-title" className="flex flex-col gap-3 rounded-card border-2 border-accent bg-surface p-card shadow-card">
        <h2 id="check-title" className="text-body font-extrabold"><span aria-hidden="true">📝 </span>광고 관리자에서 할 일 3개</h2>
        <ol className="overflow-hidden rounded-card border border-line">
          {([
            ["광고 세트 탭 › 복제", "지난 세트를 복제해 2개 (그대로 · 바꿀 세트)", ""],
            [spaced(c.path ?? c.label), c.new_short ?? c.new, "바꾸는 칸은 이것 하나만"],
            ["두 세트 모두 › 예산 및 일정", `총예산 ${plain(budget)} · ${days}일`, `두 세트 똑같이 · 같은 날 시작, ${r.alerts.some((a) => a.kind === "no_delivery" && a.first === false) ? "끝날 때까지 둘 다 켜 두기" : "하루 여유 있게"}`],
          ] as const).map(([where, what, note], i) => (
            <li key={i} className={`flex items-start gap-4 border-t border-line px-4 py-3 first:border-t-0 ${i === 1 ? "bg-accent-faint" : ""}`}>
              <b className="text-body text-accent-ink">{i + 1}</b>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-caption text-soft">{where}</span>
                <b className="text-body">{what}</b>
                {note && <span className="text-caption text-soft">{note}</span>}
              </span>
              {i === 1 && <TestTag text={c.tag ?? "테스트 제안"} />}
            </li>
          ))}
        </ol>
        {/* 위 3단계에 안 들어가는 서버 체크리스트 줄 (돌리는 동안 지킬 것: N일 그대로 · 딱 하루만 연장 등) */}
        {during.length > 0 && (
          <div className="flex flex-col gap-1 text-label">
            <b className="text-caption text-soft">돌리는 동안</b>
            <ul className="list-disc pl-5">{during.map((t) => <li key={t}>{boldOnce(spaced(t.replace(/^\d+일 동안/, `${days}일 동안`)))}</li>)}</ul>
          </div>
        )}
        <p className="text-caption text-soft">확장 프로그램이 이 순서대로 칸을 짚어 줘요 · 게시는 사장님이 직접</p>
      </section>


      {row && (
        // 보내기 전 확인 (수정안): 지금 고른 금액을 다시 보여 주고, 위험 구간이면 이유 한 줄 + 체크
        <section aria-label="보내기 전 확인" className={`flex flex-col gap-2 rounded-soft border-2 px-4 py-3.5 print:hidden ${zone === "min" ? "border-block-line bg-block-bg" : risky ? "border-warn-line bg-warn-bg" : "border-accent-line bg-accent-soft"}`}>
          <p className="text-body font-extrabold">이 금액으로 보낼까요?</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-label">
            <dt className="text-soft">세트당</dt><dd className="font-extrabold">{plain(budget)} · {days}일 (하루 약 {daily})</dd>
            <dt className="text-soft">두 세트 합계</dt><dd className="font-extrabold">{plain(budget * 2)}</dd>
            <dt className="text-soft">예상 방문자</dt><dd className="font-extrabold">세트당 보통 {Math.round(row.visits.median)}명 ({Math.round(row.visits.lo)}~{Math.round(row.visits.hi)}명)</dd>
          </dl>
          {zone !== "ok" && <p className={`text-caption ${ZONE[zone].box.split(" ").pop()}`}>{whyLine(zone, { daily, dailyMin: won(row.daily_min ?? 0), judge: Math.round(row.judge * 100), many: plain(manyFrom) })}</p>}
          {risky && (
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-label font-bold">
              <input type="checkbox" className="size-5 accent-(--tone-accent)" checked={ack === ackKey} onChange={(e) => setAck(e.target.checked ? ackKey : "")} />
              위 내용을 알고 이 금액으로 보낼게요
            </label>
          )}
        </section>
      )}

      <div className="flex flex-wrap items-center gap-3.5 print:hidden">
        {onBack && <Ghost onClick={onBack}>◀ 왜 그런지</Ghost>}
        <button type="button" onClick={download} className="inline-flex min-h-11 items-center rounded-button border-[1.5px] border-accent bg-surface px-4 text-label font-semibold text-accent-ink hover:bg-accent-soft">계획 파일</button>
        <button type="button" onClick={() => window.print()} className="inline-flex min-h-11 items-center rounded-button border-[1.5px] border-accent bg-surface px-4 text-label font-semibold text-accent-ink hover:bg-accent-soft">PDF 받기</button>
        <span className="ml-auto flex items-center gap-3.5">
          <BigButton onClick={send} disabled={!row || (risky && ack !== ackKey)}>{risky ? "그래도 이 금액으로 보내기 →" : `${plain(budget)} · ${days}일로 보내기 →`}</BigButton>
          <Mungchi pose="run" className="w-20 max-sm:hidden" />
        </span>
      </div>
      {sent && (
        <p role="status" className="-mt-2 flex flex-wrap items-center gap-2 rounded-soft border-[1.5px] border-ok-line bg-ok-bg px-4 py-2.5 text-label text-ok-ink">
          <AlertMark level="ok" />
          <span>패널로 보냈어요 · 세트당 {plain(sent.budget)} · 코드 <b className="tracking-widest tabular-nums">{r.code}</b>{sent.copied ? " (복사됨)" : ""}</span>
          <span className="text-soft">패널이 닫혀 있었다면 받지 못했어요 → 확장 프로그램 아이콘을 눌러 패널을 열고, ③ 분석 › [코드 6자리로 넣기]에 이 코드를 넣어 주세요</span>
        </p>
      )}
      {/* 최종안: 접기는 '더 자세히' 1개. 보내기 전 확인이 할 일 3개 바로 아래·보내기 단추 바로 위에 오게 단추 아래로 (예산 위험 수정안) */}
      <Folds label="더 자세히">
        <Fold label="더 자세히" preview="전체 예산으로 정하기 (Test & Roll) · 예측이 맞았나 · 근거">
          <Sub title="전체 예산으로 정하기" note="Test & Roll: 전체의 약 8~20%"><Simulator r={r} onReload={onReload} part="roll" budget={budget} days={days} /></Sub>
          {btLine && <Sub title="예측이 맞았나?" note={btLine}><Backtest r={r} /></Sub>}
          <Sub title="근거" note="메타 공식 신호 · 우리 실측 2건 · 논문 · 가상 케이스 · 한계"><Evidence r={r} /></Sub>
        </Fold>
      </Folds>
    </>
  );
}

/** 금액 말풍선이 양 끝에서 카드 밖으로 나가지 않게: 왼쪽 끝은 왼쪽 맞춤, 오른쪽 끝은 오른쪽 맞춤 */
const edge = (pos: number) => (pos < 6 ? "-translate-x-[0.75rem]" : pos > 94 ? "-translate-x-[calc(100%-0.75rem)]" : "-translate-x-1/2");

/** '돌리는 동안' 줄의 '딱 하루만'은 굵게 (최종안: '될 때까지 늘린 것 아니냐'는 질문을 막는 규칙이라 눈에 띄게) */
function boldOnce(t: string) {
  const i = t.indexOf("딱 하루만");
  return i < 0 ? t : <>{t.slice(0, i)}<b>딱 하루만</b>{t.slice(i + 5)}</>;
}

/** 한 줄 답: '지금 세트는 그대로 두고, 세로 소재를 넣은 세트 하나만 더 만들면 돼요' */
export function prepLine(r: R) {
  return oneLine(r.matrix.change ?? r.next.change, "지금 세트는 그대로 두고, ").replace("세트를 하나 더 만들어, 지금 세트와 같이 돌려 보면 돼요", "세트 하나만 더 만들면 돼요");
}

/** 금액 글자는 '10,000원' (슬라이더 눈금끼리 같은 모양으로) */
const plain = (b: number) => `${b.toLocaleString()}원`;

/** 슬라이더 결과표를 기간마다 한 번 받아 둔다 (움직일 때마다 서버에 묻지 않음, 4일↔7일은 기억). 새 세트도 지금 이긴 세트처럼 반응한다고 가정. */
function useGrid(r: Result, days: number) {
  const [got, setGot] = useState<Record<number, { rows: GridRow[]; mid: number; many_from: number }>>({});
  const [error, setError] = useState<string | null>(null);
  const arms = r.summary.arms;
  const arm = arms[r.verdict?.badge.better === "A" || arms.length < 2 ? 0 : 1];
  useEffect(() => {
    if (!arm || got[days]) return;
    let live = true;
    setError(null);
    simulateGrid(r.code, arm.name, days).then((g) => { if (live) setGot((x) => ({ ...x, [days]: g })); }, (e: Error) => { if (live) setError(e.message); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r.code, arm?.name, days]);
  // 새 기간의 표가 오는 동안은 앞 기간의 표를 그대로 둔다 (슬라이더가 사라졌다 나타나며 깜빡이지 않게)
  const last = useRef<{ rows: GridRow[]; mid: number; many_from: number } | undefined>(undefined);
  if (got[days]) last.current = got[days];
  const g = got[days] ?? last.current;
  return { grid: demoFew(g?.rows ?? null), error, mid: g?.mid ?? 30000, manyFrom: g?.many_from ?? 50000 };
}

type Zone = "min" | "few" | "repeat" | "guess" | "ok";
/** 구간별 모양 (토큰만): 손잡이 고리·금액 말풍선·안내 상자. 주황 말풍선 글자는 어두운 warn 바탕(대비 8.4:1) — 밝은 주황(warn-mark) 위 흰 글자는 3.1:1이라 고리·선에만 */
const ZONE: Record<Zone, { mark: string; sign: string; title: string; bubble: string; knob: string; box: string }> = {
  min: { mark: "■ ", sign: "■", title: "광고가 안 나갈 수 있어요", bubble: "bg-block", knob: "var(--tone-block)", box: "border-block-line bg-block-bg text-block-ink" },
  few: { mark: "▲ ", sign: "▲", title: "결론이 '아직 몰라요'로 끝날 수 있어요", bubble: "bg-warn", knob: "var(--tone-warn-mark)", box: "border-warn-line bg-warn-bg text-warn" },
  repeat: { mark: "▲ ", sign: "▲", title: "반복 노출 주의 · 가설", bubble: "bg-warn", knob: "var(--tone-warn-mark)", box: "border-warn-line bg-warn-bg text-warn" },
  guess: { mark: "", sign: "●", title: "가설", bubble: "bg-accent", knob: "var(--tone-accent)", box: "border-info-line bg-info-bg text-info-ink" },
  ok: { mark: "", sign: "✓", title: "괜찮아요", bubble: "bg-accent", knob: "var(--tone-accent)", box: "border-ok-line bg-ok-bg text-ok-ink" },
};

/** 구간 한 줄의 설명 (이유 → 할 일) */
function zoneLine(z: Zone, v: { daily: string; dailyMin: string; minOk: string; judgeOk: string; judge: number; days: number }): string {
  if (z === "min") return `하루 ${v.daily}은 메타 하루 최소(약 ${v.dailyMin})보다 적어요. ${v.days === 7 ? "기간을 4일로 줄이거나 " : ""}세트당 ${v.minOk} 이상으로 올려 주세요.`;
  if (z === "few") return `두 세트 합쳐 클릭 30번이 모일 가능성이 ${v.judge}%예요. 세트당 ${v.judgeOk} 이상이면 판단할 만큼 모일 가능성이 커요.`;
  if (z === "repeat") return "같은 사람에게 여러 번 보여서, 방문자가 금액만큼 늘지 않을 수 있어요.";
  if (z === "guess") return `하루 ${v.daily}은 아직 써 본 적 없어요. 숫자는 참고만 해 주세요.`;
  return "하루 최소를 넘고, 써 본 범위 안이에요.";
}

/** 보내기 전 확인의 이유 한 문장 (수정안 그대로: 할 일은 위 구간 줄에 있으니 여기선 왜인지만) */
function whyLine(z: Zone, v: { daily: string; dailyMin: string; judge: number; many: string }): string {
  if (z === "min") return `■ 하루 ${v.daily}은 메타 하루 최소(약 ${v.dailyMin})보다 적어서 광고가 안 나갈 수 있어요.`;
  if (z === "few") return `▲ 두 세트 합쳐 클릭 30번이 모일 가능성이 ${v.judge}%라 결론이 '아직 몰라요'로 끝날 수 있어요.`;
  if (z === "repeat") return `▲ ${v.many}이 넘어서 같은 사람에게 반복해서 보일 수 있어요.`;
  return "● 아직 써 본 적 없는 금액이라 예상 방문자는 참고만 해 주세요.";
}

/** 내 컴퓨터(localhost)에서만: 주소에 ?demo=few면 하루 최소를 넘는 첫 4칸을 '클릭 30번 가능성 60%'로 바꿔 ▲ 판정 구간을 보여 준다.
 *  예시 데이터엔 이 구간이 없어서 화면 확인용 (2026-12-03 사용자). 공개 페이지(ad-report)에서는 아무 일도 안 한다 */
function demoFew(rows: GridRow[] | null): GridRow[] | null {
  if (!rows || typeof location === "undefined" || location.hostname !== "localhost" || new URLSearchParams(location.search).get("demo") !== "few") return rows;
  const from = rows.findIndex((x) => !x.below_daily_min);
  return rows.map((x, i) => (i >= from && i < from + 4 ? { ...x, hard: true, judge: 0.6 } : x));
}

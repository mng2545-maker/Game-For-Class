"use strict";
/*
  Access Inspector: game engine.
  Content lives in data.js and pictures in art.js. This file holds the rules:
  Phase 1 (inspect and fix), Phase 2 (walk through as a visitor) and the
  five wrap-up screens.
*/
(function () {
  const D = window.GAME_DATA;
  const ART = window.ROOM_ART;
  const app = document.getElementById("app");
  const statusEl = document.getElementById("status");
  const liveEl = document.getElementById("live");

  const MINUS = "−";
  const ROOM = Object.fromEntries(D.rooms.map((r, i) => [r.id, Object.assign({ index: i }, r)]));
  const ALL_SPOTS = D.rooms.flatMap((r) => r.spots);
  const BARRIERS = ALL_SPOTS.filter((id) => D.spots[id].barrier);
  const VISITORS = Object.keys(D.visitors);
  const WRAP = ["end1", "end2", "end3", "end4", "end5"];
  const WRAP_NAMES = ["Results", "Two views", "Insights", "Who's responsible?", "Discussion"];

  let S;
  function newGame() {
    S = {
      screen: "start",
      room: 0, // Phase 1 room index
      spot: null, // spot being inspected
      step: "call", // "call" or "fix"
      decisions: {}, // spot id -> { call: "barrier" | "ok", fix: fix id | null }
      p2: null, // the Phase 2 visit in progress
      results: {}, // visitor id -> finished visit
      lastVisitor: null,
      resp: {}, // barrier id -> "landlord" | "city" | "law"
      returnTo: "start",
      focus: null,
      scrollTop: false,
    };
  }

  /* ------------------------------------------------------------ helpers */
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const money = (n) => "$" + n.toLocaleString("en-US");
  const ico = (c) => `<span class="ico" aria-hidden="true">${c}</span>`;
  function joinList(a) {
    if (a.length <= 2) return a.join(" and ");
    return a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
  }

  function fixOf(id) {
    const d = S.decisions[id];
    if (!d || !d.fix) return null;
    return D.spots[id].fixes.find((f) => f.id === d.fix) || null;
  }
  const isFixed = (id) => !!(fixOf(id) && fixOf(id).works);
  function spent(except) {
    let t = 0;
    for (const id in S.decisions) if (id !== except && fixOf(id)) t += fixOf(id).cost;
    return t;
  }
  const budgetLeft = (except) => D.budget - spent(except);
  const fixLabel = (f) => (f.id === "none" ? f.label : `${f.label} (${money(f.cost)})`);
  function rightCall(id) {
    const d = S.decisions[id];
    return !!d && (d.call === "barrier") === D.spots[id].barrier;
  }
  const points = () => ALL_SPOTS.filter(rightCall).length * 10;
  function fixesMap() {
    const m = {};
    for (const id of ALL_SPOTS) if (isFixed(id)) m[id] = fixOf(id).id;
    return m;
  }

  // What the inspector decided, as words plus an icon (never color alone).
  function decisionHTML(id) {
    const d = S.decisions[id];
    if (!d) return "Not inspected yet";
    if (d.call === "ok") return `${ico("✔")} Marked OK`;
    const f = fixOf(id);
    if (!f || f.id === "none") return `${ico("⚠")} Flagged as a barrier · No fix`;
    if (f.status) return `${ico("⚠")} Flagged as a barrier · ${esc(f.status)}`;
    return `${ico("⚠")} Flagged as a barrier · Fix: ${esc(fixLabel(f))}`;
  }
  function decisionWords(id) {
    const tmp = document.createElement("div");
    tmp.innerHTML = decisionHTML(id);
    tmp.querySelectorAll(".ico").forEach((n) => n.remove());
    return tmp.textContent.trim();
  }

  function say(msg) {
    liveEl.textContent = "";
    window.setTimeout(() => (liveEl.textContent = msg), 60);
  }

  /* ------------------------------------------------------------ rendering */
  function go(screen) {
    S.screen = screen;
    S.scrollTop = true;
    render();
  }

  function render() {
    app.innerHTML = SCREENS[S.screen]();
    renderStatus();
    if (S.scrollTop) window.scrollTo(0, 0);
    S.scrollTop = false;
    const target = (S.focus && app.querySelector(`[data-key="${S.focus}"]`)) || app.querySelector("h1");
    S.focus = null;
    if (target) {
      if (!/^(BUTTON|A|SUMMARY|INPUT)$/.test(target.tagName) && !target.hasAttribute("tabindex"))
        target.setAttribute("tabindex", "-1");
      target.focus();
    }
  }

  function renderStatus() {
    let html = "";
    if (S.screen === "p1room" || S.screen === "p1inspect") {
      const l = S.screen === "p1inspect" ? budgetLeft(S.spot) : budgetLeft();
      html =
        `<span class="chip">Phase 1: Inspect</span>` +
        `<span class="chip">Room ${S.room + 1} of ${D.rooms.length}</span>` +
        `<span class="chip strong">Budget left: ${money(l)}</span>`;
    } else if (S.screen === "p2room" && S.p2) {
      const v = D.visitors[S.p2.v];
      const pips = Array.from({ length: D.startEnergy }, (_, i) => `<span class="pip${i < S.p2.energy ? " on" : ""}"></span>`).join("");
      html =
        `<span class="chip">Phase 2: ${esc(v.name)}</span>` +
        `<span class="chip">Room ${S.p2.step + 1} of ${v.route.length}</span>` +
        `<span class="chip strong">Energy: ${S.p2.energy} of ${D.startEnergy} <span class="pips" aria-hidden="true">${pips}</span></span>`;
    }
    statusEl.innerHTML = html;
    statusEl.hidden = !html;
  }

  // A room picture. Markers are a mouse/touch shortcut; the buttons under the
  // picture do the same thing and are what keyboards and screen readers use.
  function scene(room, fx, withMarkers, extraAlt) {
    const alt = room.alt + (extraAlt ? " " + extraAlt : "");
    const pic = room.photo
      ? `<img src="${esc(room.photo)}" alt="${esc(alt)}">`
      : `<div class="art" role="img" aria-label="${esc(alt)}">${ART[room.id](fx)}</div>`;
    const marks = withMarkers
      ? room.spots
          .map((id, i) => {
            const s = D.spots[id];
            const done = !!S.decisions[id];
            return `<span class="marker${done ? " done" : ""}" style="left:${s.marker.x}%;top:${s.marker.y}%" data-act="inspect" data-arg="${id}" title="${esc(s.inspect)}" aria-hidden="true">${i + 1}${done ? "✓" : ""}</span>`;
          })
          .join("")
      : "";
    return `<figure class="scene">${pic}${marks}</figure>`;
  }

  function checklistHTML(s) {
    return s.checklist.map((c) => `<p><strong>${esc(c.id)}:</strong> ${esc(c.text)}</p>`).join("");
  }

  /* ------------------------------------------------------------ screens */
  const SCREENS = {
    start() {
      return `
      <section class="hero">
        <p class="eyebrow">A two-phase accessibility game</p>
        <h1>${esc(D.title)}</h1>
        <p class="lead">${esc(D.tagline)}</p>
      </section>
      <section class="card">
        <h2>How to play</h2>
        <ol class="steps">
          <li><strong>Phase 1: Inspect.</strong> You're an accessibility inspector with a ${money(D.budget)} repair budget. Walk through five rooms and inspect three spots in each. Flag the barriers, mark the rest OK, and decide what to fix.</li>
          <li><strong>Phase 2: Walk through it.</strong> Then you become a visitor: Maya, who uses a wheelchair, or Rosa, who has low vision. Every barrier you missed or didn't fix is now in your way.</li>
        </ol>
        <p>One play-through takes about 5 to 10 minutes. You can replay Phase 2 as the other visitor.</p>
        <p>${esc(D.basedOn)}</p>
      </section>
      <p class="note">${ico("ⓘ")} <strong>Cost note:</strong> ${esc(D.costNote)}</p>
      <div class="actions">
        <button class="btn primary big" data-act="begin">Start Phase 1: Inspect</button>
        <button class="btn secondary" data-act="sources">See the sources</button>
      </div>
      <p class="credit">${esc(D.aiCredit)}</p>`;
    },

    p1room() {
      const room = D.rooms[S.room];
      const doneCount = room.spots.filter((id) => S.decisions[id]).length;
      const last = S.room === D.rooms.length - 1;
      const next = last ? "Finish the inspection" : `Go to Room ${S.room + 2}: ${esc(D.rooms[S.room + 1].name)}`;
      return `
      <p class="eyebrow">Phase 1: Inspect · Room ${S.room + 1} of ${D.rooms.length}</p>
      <h1>${esc(room.name)}</h1>
      <p>${esc(room.p1)} Click a numbered spot on the picture, or use the buttons below.</p>
      ${scene(room, {}, true)}
      <h2 class="sr-only">Spots to inspect</h2>
      <ul class="spots">
        ${room.spots
          .map(
            (id, i) => `<li><button class="spot-btn${S.decisions[id] ? " done" : ""}" data-act="inspect" data-arg="${id}" data-key="spot-${id}">
              <span class="num" aria-hidden="true">${i + 1}</span>
              <span class="spot-text"><span class="spot-label">${esc(D.spots[id].inspect)}</span>
              <span class="spot-status">${decisionHTML(id)}</span></span></button></li>`
          )
          .join("")}
      </ul>
      <div class="actions">
        ${
          doneCount === room.spots.length
            ? `<button class="btn primary" data-act="nextRoom" data-key="next">${next}</button>`
            : `<p class="hint">Inspect all three spots to move on (${doneCount} of ${room.spots.length} done).</p>`
        }
      </div>`;
    },

    p1inspect() {
      const id = S.spot;
      const s = D.spots[id];
      const room = D.rooms[S.room];
      const d = S.decisions[id];
      const n = room.spots.indexOf(id) + 1;
      const cur = d
        ? `<p class="current">Your current call: ${decisionHTML(id)}. Choosing again replaces it${fixOf(id) && fixOf(id).cost ? " and refunds the cost" : ""}.</p>`
        : "";
      let body;
      if (S.step === "call") {
        body = `
        <p class="observe">${esc(s.see)}</p>
        <details class="checklist"><summary>Check the checklist</summary>${checklistHTML(s)}</details>
        <h2>Flag as a barrier, or mark OK?</h2>
        <div class="choice-row">
          <button class="btn choice" data-act="call" data-arg="barrier">${ico("⚠")} Flag as a barrier</button>
          <button class="btn choice" data-act="call" data-arg="ok">${ico("✔")} Mark it OK</button>
        </div>`;
      } else {
        const avail = budgetLeft(id);
        body = `
        <p class="observe">${esc(s.see)}</p>
        <h2>Choose a fix</h2>
        <p>You have <strong>${money(avail)}</strong> left to spend.</p>
        <div class="options">
          ${s.fixes
            .map((f) => {
              const tooMuch = f.cost > avail;
              return `<button class="btn option" data-act="fix" data-arg="${f.id}"${tooMuch ? " disabled" : ""}>
                <span>${esc(fixLabel(f))}</span>
                ${f.note ? `<span class="sub">${esc(f.note)}</span>` : ""}
                ${tooMuch ? `<span class="sub">Not enough budget left</span>` : ""}</button>`;
            })
            .join("")}
        </div>
        <div class="actions"><button class="btn secondary" data-act="backToCall">Back: change my call</button></div>`;
      }
      return `
      <p class="eyebrow">Phase 1 · ${esc(room.name)} · Spot ${n} of ${room.spots.length}</p>
      <h1>${esc(s.name)}</h1>
      ${cur}
      ${body}
      <div class="actions"><button class="btn secondary" data-act="toRoom">Back to the room${d ? " (keep my call)" : ""}</button></div>`;
    },

    p1summary() {
      return `
      <p class="eyebrow">Phase 1 complete</p>
      <h1>Your inspection report</h1>
      <div class="stats">
        <div class="stat"><span class="stat-num">${points()}</span> <span class="stat-label">inspector points out of ${ALL_SPOTS.length * 10}</span></div>
        <div class="stat"><span class="stat-num">${money(spent())}</span> <span class="stat-label">spent of your ${money(D.budget)} budget</span></div>
      </div>
      <p>You earned 10 points for each correct call, barrier or OK. You'll find out which calls were right when you walk through the building yourself.</p>
      <h2>What you flagged and fixed</h2>
      ${D.rooms
        .map(
          (r) => `<h3>${esc(r.name)}</h3><ul class="report">${r.spots
            .map((id) => `<li><span class="report-name">${esc(D.spots[id].name)}</span><span class="report-call">${decisionHTML(id)}</span></li>`)
            .join("")}</ul>`
        )
        .join("")}
      <div class="actions"><button class="btn primary big" data-act="toP2">Continue to Phase 2</button></div>`;
    },

    p2intro() {
      return `
      <p class="eyebrow">Phase 2: Walk through it</p>
      <h1>Now you're the visitor.</h1>
      <p class="lead">Every barrier you missed or chose not to fix is now in your way.</p>
      <p>You start with <strong>${D.startEnergy} energy</strong>. Each barrier costs energy to work around. If your energy runs out, or you hit a barrier you can't get past, you go home without reaching your goal.</p>
      <h2>Choose who to play</h2>
      <div class="visitors">
        ${VISITORS.map((vid) => {
          const v = D.visitors[vid];
          const r = S.results[vid];
          return `<section class="card visitor" aria-labelledby="v-${vid}">
            <h3 id="v-${vid}">${esc(v.name)}, ${v.age}</h3>
            <p>${esc(v.about)}</p>
            <p><strong>Goal:</strong> ${esc(v.goal)}</p>
            <p><strong>Needs:</strong> ${esc(v.needs)}</p>
            ${r ? `<p class="tag">${outcomeIcon(r)} Already played: ${outcomeWords(r)}</p>` : ""}
            <button class="btn primary" data-act="pick" data-arg="${vid}">Play as ${esc(v.name)}${r ? " again" : ""}</button>
          </section>`;
        }).join("")}
      </div>`;
    },

    p2room() {
      const p = S.p2;
      const v = D.visitors[p.v];
      const st = v.route[p.step];
      const room = ROOM[st.room];
      const changes = room.spots.filter(isFixed).map((id) => fixOf(id).label);
      const extra = changes.length ? `Changes from Phase 1: ${changes.join("; ")}.` : "";
      const entries = p.log.map((e, i) => [e, i]).filter(([e]) => e.step === p.step);
      const cur = p.over ? null : pendingSpot();
      const last = p.step === v.route.length - 1;
      let tail;
      if (p.over) tail = endCard();
      else if (cur) tail = encounterCard(cur);
      else if (last) tail = goalCard();
      else {
        const nx = v.route[p.step + 1];
        tail = `<div class="actions"><button class="btn primary" data-act="nextStep" data-key="next">Go on to Room ${p.step + 2}: ${esc(nx.title || ROOM[nx.room].name)}</button></div>`;
      }
      return `
      <p class="eyebrow">Phase 2 · Playing as ${esc(v.name)} · Room ${p.step + 1} of ${v.route.length}</p>
      <h1>${esc(st.title || room.name)}</h1>
      ${p.step === 0 ? `<p class="intro">${esc(v.intro)}</p>` : ""}
      ${scene(room, fixesMap(), false, extra)}
      <p class="lead">${esc(st.text)}</p>
      ${entries.length ? `<ol class="log">${entries.map(([e, i]) => logItem(e, i)).join("")}</ol>` : ""}
      ${tail}`;
    },

    end1() {
      const r = S.results[S.lastVisitor];
      const v = D.visitors[r.v];
      const others = VISITORS.filter((id) => id !== r.v && S.results[id]);
      return `
      <p class="eyebrow">Wrap-up 1 of 5</p>
      <h1>Results</h1>
      <h2>Phase 1: You as the inspector</h2>
      <div class="stats">
        <div class="stat"><span class="stat-num">${points()}</span> <span class="stat-label">inspector points out of ${ALL_SPOTS.length * 10}</span></div>
        <div class="stat"><span class="stat-num">${money(spent())}</span> <span class="stat-label">spent of your ${money(D.budget)} budget</span></div>
      </div>
      <h2>Phase 2: You as ${esc(v.name)}</h2>
      <div class="stats">
        <div class="stat ${outcomeClass(r)}"><span class="stat-num">${outcomeIcon(r)} ${outcomeWords(r)}</span> <span class="stat-label">${esc(v.name)}'s goal</span></div>
        <div class="stat"><span class="stat-num">${r.energy} of ${D.startEnergy}</span> <span class="stat-label">energy left</span></div>
      </div>
      <p class="lead">${esc(r.text)}</p>
      ${others
        .map((id) => {
          const o = S.results[id];
          return `<p>${outcomeIcon(o)} Earlier, as ${esc(D.visitors[id].name)}: ${esc(o.text)} (${o.energy} of ${D.startEnergy} energy left)</p>`;
        })
        .join("")}
      ${wrapNav(1)}`;
    },

    end2() {
      const vids = VISITORS.filter((id) => S.results[id]);
      const missed = BARRIERS.filter((id) => S.decisions[id].call === "ok").length;
      const unfixed = BARRIERS.filter((id) => S.decisions[id].call === "barrier" && !isFixed(id)).length;
      const rows = ALL_SPOTS.map((id) => {
        const vd = verdict(id);
        return `<tr class="${vd.cls === "ok" ? "" : "attn"}">
          <th scope="row">${esc(D.spots[id].short)}${D.spots[id].audit ? `<span class="audit">${esc(D.spots[id].audit)}</span>` : ""}</th>
          <td>${decisionHTML(id)}</td>
          ${vids.map((vid) => `<td>${visitorCell(id, vid)}</td>`).join("")}
          <td class="verdict ${vd.cls}">${ico(vd.icon)} ${esc(vd.text)}</td>
        </tr>`;
      }).join("");
      return `
      <p class="eyebrow">Wrap-up 2 of 5</p>
      <h1>Two views</h1>
      <p>Here's what you decided as the inspector, next to what happened when you were the visitor. Rows that need a second look are shaded and labeled.</p>
      <p><strong>You missed ${missed} of ${BARRIERS.length} barriers and flagged but didn't fix ${unfixed}.</strong></p>
      <div class="table-wrap" role="region" aria-label="Two views comparison table" tabindex="0">
        <table class="twoviews">
          <caption class="sr-only">What you decided as the inspector, and what each visitor ran into</caption>
          <thead><tr><th scope="col">Spot</th><th scope="col">As the inspector</th>${vids
            .map((vid) => `<th scope="col">As ${esc(D.visitors[vid].name)}</th>`)
            .join("")}<th scope="col">Verdict</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <blockquote class="quote">
        <p>${esc(D.twoViews.point)}</p>
        <p class="big-quote">“${esc(D.twoViews.quote)}”</p>
        <p class="cite">(${esc(D.twoViews.cite)})</p>
      </blockquote>
      ${wrapNav(2)}`;
    },

    end3() {
      const free = BARRIERS.filter((id) => D.spots[id].fixes.some((f) => f.works && f.cost === 0));
      const cheap = [];
      BARRIERS.forEach((id) =>
        D.spots[id].fixes.forEach((f) => {
          if (f.works && f.cost > 0 && f.cost <= 150) cheap.push([id, f]);
        })
      );
      cheap.sort((a, b) => a[1].cost - b[1].cost);
      const usedFix = (id, f) => S.decisions[id] && S.decisions[id].fix === f.id;
      let best = 0, low = 0, lowReport = 0;
      BARRIERS.forEach((id) => {
        const costs = D.spots[id].fixes.filter((f) => f.works).map((f) => f.cost);
        best += Math.max(...costs);
        low += Math.min(...costs);
        lowReport += D.spots[id].fixes.some((f) => f.id === "report") ? 0 : Math.min(...costs);
      });
      return `
      <p class="eyebrow">Wrap-up 3 of 5</p>
      <h1>Insights</h1>
      <section class="card">
        <h2>The building did this, not their bodies</h2>
        <p>${esc(D.insights.social)}</p>
      </section>
      <section class="card">
        <h2>Some fixes cost nothing</h2>
        <p>Two fixes cost $0 and helped both visitors:</p>
        <ul class="checks">${free
          .map((id) => {
            const f = D.spots[id].fixes.find((x) => x.works && x.cost === 0);
            return `<li>${usedFix(id, f) ? `${ico("✔")} You did this:` : `${ico("✖")} You didn't do this:`} ${esc(f.label)} ($0)</li>`;
          })
          .join("")}</ul>
        <p>Other fixes cost $150 or less:</p>
        <ul class="checks">${cheap
          .map(([id, f]) => `<li>${usedFix(id, f) ? `${ico("✔")} You did this:` : `${ico("✖")} You didn't do this:`} ${esc(f.label)} (${money(f.cost)})</li>`)
          .join("")}</ul>
      </section>
      <section class="card">
        <h2>Trade-offs</h2>
        <p>Fixing every barrier the most thorough way would cost <strong>${money(best)}</strong>, more than your ${money(D.budget)} budget. Choosing the cheapest fix that works for each one costs <strong>${money(low)}</strong>. Report the sidewalk to the city instead of patching it, and that drops to <strong>${money(lowReport)}</strong>.</p>
        <p>You spent <strong>${money(spent())}</strong>. ${esc(D.insights.tradeoff)}</p>
      </section>
      ${wrapNav(3)}`;
    },

    end4() {
      const answered = BARRIERS.filter((id) => S.resp[id]).length;
      const right = BARRIERS.filter((id) => S.resp[id] === D.spots[id].who).length;
      const names = { landlord: "Landlord", city: "City", law: "The law" };
      const items = BARRIERS.map((id) => {
        const s = D.spots[id];
        const a = S.resp[id];
        let fb = "";
        if (a === "law") fb = `<p class="feedback warn">${ico("⚠")} ${esc(D.law.lawButton)}</p>`;
        else if (a) {
          const ok = a === s.who;
          fb = `<p class="feedback ${ok ? "ok" : "bad"}">${ok ? `${ico("✔")} Right.` : `${ico("✖")} Not quite: it's the ${s.who}.`} ${esc(s.whoWhy)}</p>`;
        }
        return `<li class="match">
          <p class="match-name" id="m-${id}">${esc(s.short)}</p>
          <div class="choice-row" role="group" aria-labelledby="m-${id}">
            ${["landlord", "city", "law"]
              .map((w) => `<button class="btn choice small" data-act="resp" data-arg="${id}:${w}" data-key="resp-${id}-${w}" aria-pressed="${a === w}">${names[w]}</button>`)
              .join("")}
          </div>
          ${fb}
        </li>`;
      }).join("");
      return `
      <p class="eyebrow">Wrap-up 4 of 5</p>
      <h1>Who's responsible?</h1>
      <p>For each barrier, choose who should fix it: the landlord, the city, or the law.</p>
      <p class="score"><strong>${right} of ${BARRIERS.length} right</strong> (${answered} answered)</p>
      <ol class="matches">${items}</ol>
      <section class="card law">
        <h2>${ico("⚖")} The law</h2>
        <p>${esc(D.law.prompt)}</p>
        <details><summary>Hint: laws to look up</summary><p>${esc(D.law.hint)}</p></details>
      </section>
      ${wrapNav(4)}`;
    },

    end5() {
      return `
      <p class="eyebrow">Wrap-up 5 of 5</p>
      <h1>Discussion</h1>
      <ol class="questions">${D.discussion.map((q) => `<li>${esc(q)}</li>`).join("")}</ol>
      <h2>Play again</h2>
      <div class="actions">
        ${VISITORS.map((vid) => {
          const played = !!S.results[vid];
          return `<button class="btn ${played ? "secondary" : "primary"}" data-act="pick" data-arg="${vid}">Play Phase 2 as ${esc(D.visitors[vid].name)}${played ? " again" : ""}</button>`;
        }).join("")}
        <button class="btn secondary" data-act="sources">See the sources</button>
        <button class="btn secondary" data-act="restart">Start over with a new inspection</button>
      </div>
      ${wrapNav(5)}`;
    },

    sources() {
      return `
      <p class="eyebrow">Sources</p>
      <h1>Sources</h1>
      ${D.sources
        .map((g) => `<h2>${esc(g.group)}</h2><ul class="sources">${g.items.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>`)
        .join("")}
      <p class="note">${ico("ⓘ")} ${esc(D.costNote)}</p>
      <p class="credit">${esc(D.aiCredit)}</p>
      <div class="actions"><button class="btn primary" data-act="back">Back</button></div>`;
    },
  };

  /* ------------------------------------------------------------ Phase 2 parts */
  function pendingSpot() {
    const p = S.p2;
    const st = D.visitors[p.v].route[p.step];
    const done = p.log.filter((e) => e.step === p.step).length;
    return st.spots[done] || null;
  }

  // Smooth moments and spots that were fine play out on their own; the game
  // stops at the next barrier the visitor has to deal with.
  function autoResolve() {
    const p = S.p2;
    let id;
    while (!p.over && (id = pendingSpot())) {
      const s = D.spots[id];
      if (s.barrier && !isFixed(id)) return;
      const f = fixOf(id);
      if (s.barrier) p.log.push({ step: p.step, spot: id, kind: "smooth", text: f.smooth[p.v], fixLabel: f.label });
      else p.log.push({ step: p.step, spot: id, kind: "normal", text: s.normal[p.v], wasted: f && f.cost > 0 ? f : null });
    }
  }

  function whyLabel(id) {
    const d = S.decisions[id];
    if (d.call === "ok") return "You didn't flag this one.";
    const f = fixOf(id);
    if (f && f.status) return "You reported this to the city, but it hasn't been fixed yet.";
    return "You flagged this, but chose not to fix it.";
  }

  function encounterOptions(enc) {
    return enc.blocking ? enc.options : enc.options.concat([{ label: "Turn back and go home", turnBack: true }]);
  }

  function encounterCard(id) {
    const p = S.p2;
    const s = D.spots[id];
    const enc = s.encounter[p.v];
    return `<section class="moment bad current" aria-labelledby="enc-h">
      <p class="tag">${ico("⚠")} ${esc(whyLabel(id))}</p>
      <h2 id="enc-h">${esc(s.short)}${enc.blocking ? " (this one can end your visit)" : ""}</h2>
      <p>${esc(enc.text)}</p>
      <p><strong>What do you do?</strong></p>
      <div class="options">
        ${encounterOptions(enc)
          .map((o, i) => {
            let cost = "";
            if (o.cost) cost = `${MINUS}${o.cost} energy${p.energy - o.cost <= 0 ? ", uses up your last energy" : ""}`;
            else if (o.leave || o.turnBack) cost = "ends your visit";
            return `<button class="btn option" data-act="choose" data-arg="${i}"><span>${esc(o.label)}</span><span class="sub">${cost}</span></button>`;
          })
          .join("")}
      </div>
    </section>`;
  }

  function logItem(e, i) {
    if (e.kind === "smooth")
      return `<li class="moment ok" data-key="log-${i}"><p class="tag">${ico("✔")} Fixed in Phase 1: ${esc(e.fixLabel)}</p><p>${esc(e.text)}</p></li>`;
    if (e.kind === "normal")
      return `<li class="moment ok" data-key="log-${i}"><p class="tag">${ico("✔")} No barrier here</p><p>${esc(e.text)}</p>${
        e.wasted ? `<p class="sub">You spent ${money(e.wasted.cost)} here on “${esc(e.wasted.label)}”, but it was already fine.</p>` : ""
      }</li>`;
    return `<li class="moment bad" data-key="log-${i}"><p class="tag">${ico("⚠")} ${esc(e.why)}</p><p>${esc(e.text)}</p>
      <p class="result"><strong>You chose:</strong> ${esc(e.choice)}${e.cost ? ` <span class="cost">(${MINUS}${e.cost} energy)</span>` : ""}</p></li>`;
  }

  function endCard() {
    return `<section class="moment end">
      <h2>${ico("✖")} Visit over</h2>
      <p>${esc(buildResult().text)}</p>
      <div class="actions"><button class="btn primary" data-act="finish">See your results</button></div>
    </section>`;
  }

  function goalCard() {
    const r = buildResult();
    return `<section class="moment goal" >
      <h2 data-key="goal">${ico("✔")} ${r.help.length ? "Goal reached, with help" : "Goal reached"}</h2>
      <p>${esc(r.text)}</p>
      <div class="actions"><button class="btn primary" data-act="finish">See your results</button></div>
    </section>`;
  }

  function buildResult() {
    const p = S.p2;
    const v = D.visitors[p.v];
    const help = [...new Set(p.log.filter((e) => e.help).map((e) => e.help))];
    const reached = !p.over;
    let text;
    if (reached) text = help.length ? `${v.successHelp} ${joinList(help)}.` : v.success;
    else if (p.over.reason === "left") text = p.over.text;
    else {
      const room = ROOM[v.route[p.step].room];
      text =
        v.failByRoom[room.id] ||
        `${v.name} ${p.over.reason === "energy" ? "ran out of energy" : "turned back"} ${room.where} and went home ${v.missSuffix}.`;
    }
    return { v: p.v, reached, help, energy: p.energy, text, log: p.log.slice() };
  }

  function outcomeWords(r) {
    return r.reached ? (r.help.length ? "Reached with help" : "Reached") : "Not reached";
  }
  function outcomeIcon(r) {
    return ico(r.reached ? (r.help.length ? "⚠" : "✔") : "✖");
  }
  function outcomeClass(r) {
    return r.reached ? (r.help.length ? "warn" : "ok") : "bad";
  }

  /* ------------------------------------------------------------ wrap-up parts */
  function verdict(id) {
    const s = D.spots[id];
    const d = S.decisions[id];
    const f = fixOf(id);
    if (s.barrier) {
      if (d.call === "ok") return { cls: "bad", icon: "✖", text: "Missed barrier" };
      if (!f || !f.works) return { cls: "warn", icon: "⚠", text: f && f.status ? "Flagged, but only reported" : "Flagged, but not fixed" };
      return { cls: "ok", icon: "✔", text: "Spotted and fixed" };
    }
    if (d.call === "ok") return { cls: "ok", icon: "✔", text: "Correctly marked OK" };
    return { cls: "warn", icon: "⚠", text: f && f.cost ? `Was fine all along (you spent ${money(f.cost)})` : "Was fine all along" };
  }

  function visitorCell(id, vid) {
    const r = S.results[vid];
    const e = r.log.find((x) => x.spot === id);
    if (e) {
      if (e.kind === "smooth") return `${ico("✔")} Went smoothly`;
      if (e.kind === "normal") return `${ico("✔")} No problem`;
      return `${ico("✖")} Ran into it: ${esc(e.choice)}${e.cost ? ` (${MINUS}${e.cost} energy)` : ""}`;
    }
    const onRoute = D.visitors[vid].route.some((st) => st.spots.includes(id));
    return onRoute ? `${ico("–")} Didn't get this far` : `${ico("–")} Not on her route`;
  }

  function wrapNav(n) {
    const back = n > 1 ? `<button class="btn secondary" data-act="wrap" data-arg="${n - 2}">Back: ${WRAP_NAMES[n - 2]}</button>` : "";
    const next = n < WRAP.length ? `<button class="btn primary" data-act="wrap" data-arg="${n}">Next: ${WRAP_NAMES[n]}</button>` : "";
    return `<nav class="actions wrap-nav" aria-label="Wrap-up screens">${back}${next}</nav>`;
  }

  /* ------------------------------------------------------------ actions */
  function backToRoom() {
    const room = D.rooms[S.room];
    const next = room.spots.find((id) => !S.decisions[id]);
    S.focus = next ? `spot-${next}` : "next";
    go("p1room");
  }

  const ACTIONS = {
    begin() {
      S.room = 0;
      go("p1room");
    },
    inspect(id) {
      S.spot = id;
      S.step = "call";
      go("p1inspect");
    },
    call(c) {
      if (c === "ok") {
        S.decisions[S.spot] = { call: "ok", fix: null };
        say(`${D.spots[S.spot].name}: marked OK.`);
        backToRoom();
      } else {
        S.step = "fix";
        go("p1inspect");
      }
    },
    fix(fid) {
      S.decisions[S.spot] = { call: "barrier", fix: fid };
      say(`${D.spots[S.spot].name}: ${decisionWords(S.spot)}. Budget left: ${money(budgetLeft())}.`);
      backToRoom();
    },
    backToCall() {
      S.step = "call";
      go("p1inspect");
    },
    toRoom() {
      backToRoom();
    },
    nextRoom() {
      if (S.room < D.rooms.length - 1) {
        S.room += 1;
        go("p1room");
      } else go("p1summary");
    },
    toP2() {
      go("p2intro");
    },
    pick(vid) {
      S.p2 = { v: vid, energy: D.startEnergy, step: 0, log: [], over: null };
      autoResolve();
      go("p2room");
    },
    choose(idx) {
      const p = S.p2;
      const id = pendingSpot();
      const enc = D.spots[id].encounter[p.v];
      const o = encounterOptions(enc)[Number(idx)];
      const at = p.log.length;
      p.log.push({ step: p.step, spot: id, kind: "encounter", why: whyLabel(id), text: enc.text, choice: o.label, cost: o.cost || 0, help: o.help || null });
      if (o.leave) p.over = { reason: "left", text: o.leave };
      else if (o.turnBack) p.over = { reason: "turned" };
      else {
        p.energy = Math.max(0, p.energy - o.cost);
        if (p.energy === 0) p.over = { reason: "energy" };
      }
      if (!p.over) autoResolve();
      say(p.over ? "Your visit is over." : `Energy: ${p.energy} of ${D.startEnergy}.`);
      S.focus = `log-${at}`;
      render();
    },
    nextStep() {
      S.p2.step += 1;
      autoResolve();
      go("p2room");
    },
    finish() {
      const r = buildResult();
      S.results[r.v] = r;
      S.lastVisitor = r.v;
      go("end1");
    },
    wrap(i) {
      go(WRAP[Number(i)]);
    },
    resp(arg) {
      const [id, w] = arg.split(":");
      S.resp[id] = w;
      const s = D.spots[id];
      say(w === "law" ? D.law.lawButton : w === s.who ? `Right. ${s.whoWhy}` : `Not quite: it's the ${s.who}. ${s.whoWhy}`);
      S.focus = `resp-${id}-${w}`;
      render();
    },
    sources() {
      S.returnTo = S.screen;
      go("sources");
    },
    back() {
      go(S.returnTo || "start");
    },
    restart() {
      newGame();
      go("start");
    },
  };

  app.addEventListener("click", (e) => {
    const el = e.target.closest("[data-act]");
    if (!el || el.disabled) return;
    const fn = ACTIONS[el.dataset.act];
    if (fn) fn(el.dataset.arg);
  });

  newGame();
  render();
})();

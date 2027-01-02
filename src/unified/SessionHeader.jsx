import { useEffect, useState } from "preact/hooks";
import { Check, ChevronDown, Clock3, Dumbbell, X } from "lucide-preact";
import { Matrix } from "./Matrix.jsx";
import { SessionAnatomy } from "./Anatomy.jsx";
import { pad, sum } from "./domain.js";

function clockLabel(seconds) {
  return Math.floor(seconds / 60) + ":" + pad(seconds % 60);
}

// Limit the number of segments for long sessions and packing lists.
export function Segments({ done, total }) {
  const size = Math.min(total, 28);
  return (
    <span class="segments" aria-hidden="true">
      {Array.from({ length: size }, (_, i) => (
        <i key={i} class={(i + 1) * total <= done * size ? "logged" : ""} />
      ))}
    </span>
  );
}

export function SetCount({ item }) {
  const done = item.logs.filter((l) => l.done).length;
  return (
    <span class="setCount">
      <span>
        {done}
        <i> / </i>
        {item.logs.length}
      </span>
      <Segments done={done} total={item.logs.length} />
    </span>
  );
}

export function ExerciseList({ session, select }) {
  const finished = session.items.map((i) => i.logs.every((l) => l.done));
  return (
    <div class="roster">
      <div class="listHeading">
        <h3>Exercises</h3>
        <span>
          {finished.filter(Boolean).length} of {session.items.length} complete
        </span>
      </div>
      <section class="exerciseList">
        {session.items.map((item, k) => {
          const here = k === session.index;
          return (
            <button
              key={item.id || k}
              type="button"
              class={
                "item exerciseHead " +
                (here ? "here " : "") +
                (finished[k] ? "finished" : "")
              }
              aria-current={here ? "step" : undefined}
              onClick={() => select(k)}
            >
              <span class="indexBubble">
                {finished[k] ? (
                  <Check size={17} aria-label="Complete" />
                ) : (
                  k + 1
                )}
              </span>
              <span>
                <b>{item.ex.name}</b>
                {!finished[k] && (
                  <small>
                    {here ? "Current · " : ""}
                    {item.min}–{item.max}{" "}
                    {item.ex.trackingType.includes("duration")
                      ? "seconds"
                      : "reps"}
                  </small>
                )}
              </span>
              <SetCount item={item} />
            </button>
          );
        })}
      </section>
    </div>
  );
}

// Keep clock updates local. The draft already stores an absolute deadline,
// so suspending the app or browsing the exercise library never pauses rest.
export function SessionHeader({ session, edit, close, scroll, restEnabled }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const refresh = () => tick(Date.now());
    const interval = setInterval(refresh, 1000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  if (!session) return null;
  const item = session.items[session.index];
  const now = Date.now();
  const done = sum(session.items, (i) => i.logs.filter((l) => l.done).length);
  const total = sum(session.items, (i) => i.logs.length);
  const rest = Math.max(0, Math.ceil(((session.rest || 0) - now) / 1000));
  const fraction = Math.min(1, rest / (session.restDuration || item.rest || 1));
  function adjust(action) {
    edit((x) => {
      const a = x.active;
      if (a?.id !== session.id) return;
      if (action === "skip") a.rest = 0;
      else if (action === "extend") {
        a.rest = Math.max(Date.now(), a.rest) + 15000;
        a.restDuration = (a.restDuration || item.rest) + 15;
      } else {
        a.restDuration = item.rest;
        a.rest = Date.now() + 1000 * item.rest;
      }
    });
  }
  function jump() {
    const area = scroll.current;
    const roster = area.querySelector(".roster");
    if (!roster) return;
    area.scrollTo({
      top: area.scrollTop > 80 ? 0 : roster.offsetTop,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  return (
    <header class="sessionTop">
      <div class="sheethead sessHead">
        <SessionAnatomy exercise={item.ex} />
        <div class="stamp">
          <Dumbbell size={18} />
          Workout <i />{" "}
          <time>
            {clockLabel(Math.max(0, Math.floor((now - session.at) / 1000)))}
          </time>
        </div>
        <button type="button" class="circle" aria-label="Close" onClick={close}>
          <X size={19} />
        </button>
        <h2>{session.title}</h2>
        <button
          type="button"
          class="completion"
          onClick={jump}
          aria-label={
            done + " of " + total + " sets. Jump between sets and exercises"
          }
        >
          <span>
            <strong>{done}</strong> / {total} sets <ChevronDown size={15} />
          </span>
          <Segments done={done} total={total} />
        </button>
      </div>
      {(restEnabled || rest > 0) && (
        <div class="timerBar">
          <svg
            class="ring"
            aria-hidden="true"
            width="32"
            height="32"
            viewBox="0 0 32 32"
            fill="none"
            stroke-width="2"
            stroke-linecap="round"
          >
            <circle cx="16" cy="16" r="13" stroke="#a7cfdf35" />
            <circle
              cx="16"
              cy="16"
              r="13"
              stroke="currentColor"
              pathLength="100"
              stroke-dasharray="100"
              stroke-dashoffset={rest ? 100 * (1 - fraction) : 0}
              transform="rotate(-90 16 16)"
            />
            <path
              d={rest ? "M16 9v7l4 2" : "m10 16 4 4 8-8"}
              stroke="currentColor"
            />
          </svg>
          {rest ? (
            <>
              <span>Rest</span>
              <time role="timer">
                <Matrix text={clockLabel(rest)} />
              </time>
              <button
                type="button"
                class="extend"
                aria-label="Add 15 seconds"
                onClick={() => adjust("extend")}
              >
                +15s
              </button>
              <button
                type="button"
                class="pill skip"
                onClick={() => adjust("skip")}
              >
                Skip rest
              </button>
            </>
          ) : (
            <>
              <span class="ready">
                {done === total ? "All sets logged" : "Ready for your next set"}
              </span>
              {item.rest > 0 && (
                <button
                  type="button"
                  class="extend"
                  aria-label="Start rest"
                  onClick={() => adjust("start")}
                >
                  <Clock3 size={16} /> Rest
                </button>
              )}
            </>
          )}
        </div>
      )}
    </header>
  );
}

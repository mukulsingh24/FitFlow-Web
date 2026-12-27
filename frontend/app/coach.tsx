import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  Check,
  Droplet,
  Dumbbell,
  Eraser,
  NotebookPen,
  Scale,
  Sparkles,
  Undo2,
  Utensils,
} from "lucide-react";
import {
  interpret,
  todayStats,
  type Draft,
  type LogAction,
  type Reply,
} from "@/lib/coach";
import type { Data } from "@/lib/fitness";
import type { Action } from "@/lib/client";
import { Rings, type Context } from "./dashboard";
import "./coach.css";

type Message = Reply & {
  mine?: boolean;
  receipt?: Draft;
  undo?: Action;
  removed?: boolean;
};
type Props = Pick<Context, "data" | "now" | "open"> & {
  active: boolean;
  busy: boolean;
  save: (action: Action) => Promise<Data | undefined>;
};

const shortcuts = [
  [Utensils, "I had 2 rotis and 100 g paneer", "peach"],
  [Droplet, "I drank 500 ml of water", "sky"],
  [Dumbbell, "I did 3 sets of 10 squats", "lime"],
  [Scale, "I weigh 72.5 kg", "lilac"],
] as const;

// Undo is limited to the records returned by the signed-in user's own save.
function reversal(action: LogAction, saved: Data): Action {
  switch (action.type) {
    case "batch":
      return {
        type: "batch",
        rows: action.rows.map(({ key }) => ({
          key,
          payload: null,
          previous: saved.entries.find((e) => e.key === key)!.revision,
        })),
      };
    case "workout":
      return { type: "undo", resource: "workouts", id: saved.workouts[0].id };
    case "water":
      return { type: "undo", resource: "water", id: saved.water[0].id };
    case "weight":
      return { type: "undo", resource: "weight", id: saved.weights[0].id };
  }
}

export function Coach({ active, data, now, open, busy, save }: Props) {
  const [chat, setChat] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [working, setWorking] = useState(false);
  const composer = useRef<HTMLInputElement>(null);
  const messages = useRef<HTMLDivElement>(null);
  const waiting = useRef(false);
  const last = chat.at(-1);
  const disabled = working || busy;
  useEffect(() => {
    if (active && messages.current)
      messages.current.scrollTop = messages.current.scrollHeight;
  }, [active, chat, working]);

  if (!active) return null;
  const { sum, ml, target, training } = todayStats(data, now);
  const add = (msg: Message) =>
    setChat((history) => [...history.slice(-99), msg]);

  function fill(example: string) {
    setInput(example);
    composer.current?.focus();
  }
  async function commit(action: Action, draft?: Draft, undo?: Message) {
    if (waiting.current || busy) return;
    waiting.current = true;
    setWorking(true);
    try {
      const saved = await save(action);
      if (!saved) throw Error("Please wait for the current save to finish.");
      if (undo) {
        setChat((history) =>
          history.map((m) =>
            m === undo ? { ...m, removed: true, undo: undefined } : m,
          ),
        );
        add({ text: "Undone. I removed that entry from your journal." });
      } else if (draft) {
        add({
          text: "Saved to FitFlow",
          receipt: draft,
          undo: reversal(draft.action, saved),
        });
      }
    } catch (e) {
      const reason =
        e instanceof Error && !(e instanceof TypeError) && e.name === "Error"
          ? e.message
          : "I couldn’t confirm that change. Refresh your journal before trying again.";
      add({ text: reason });
    } finally {
      waiting.current = false;
      setWorking(false);
    }
  }
  async function send(value: string) {
    const text = value.trim();
    if (!text || disabled || waiting.current) return;
    const command = text.toLowerCase().replace(/[.!]$/, "");
    setInput("");
    add({ mine: true, text });
    if (/^(undo|undo last|undo that)$/.test(command)) {
      const recent = chat
        .slice()
        .reverse()
        .find((m) => m.undo && !m.removed);
      if (recent?.undo) await commit(recent.undo, undefined, recent);
      else
        add({
          text: "I can undo entries saved in this chat. There aren’t any to undo.",
        });
      return;
    }
    if (/^(no|skip|cancel|stop|nevermind|never mind)$/.test(command)) {
      add({ text: "Okay, no changes made." });
      return;
    }
    if (
      /^(yes|save|save it|confirm|ok|okay|log it)$/.test(command) &&
      last?.draft
    ) {
      await commit(last.draft.action, last.draft);
      return;
    }
    const reply = interpret(text, data, new Date(), last?.follow);
    if (reply.draft && !reply.draft.review)
      await commit(reply.draft.action, reply.draft);
    else add(reply);
  }
  return (
    <div className="coachLayout">
      <section className="chat" aria-label="Flow coach">
        <div className="chatHead between">
          <div className="coachBrand">
            <span>
              <Sparkles />
            </span>
            <h1>Flow coach</h1>
          </div>
          {chat.length > 0 && (
            <button
              className="text"
              disabled={disabled}
              onClick={() => {
                setChat([]);
                setInput("");
              }}
            >
              <Eraser />
              Clear chat
            </button>
          )}
        </div>
        <div className="thread" ref={messages} role="log" aria-live="polite">
          {chat.length === 0 ? (
            <div className="chatStart">
              <h2>What would you like to log?</h2>
              <p>
                Tell me what you ate, drank or lifted, or record a weigh-in.
                I’ll save clear entries to your journal and ask if I need
                details.
              </p>
              <div className="coachExamples">
                {shortcuts.map(([Icon, example, color]) => (
                  <button key={example} onClick={() => fill(example)}>
                    <span className={"circle " + color}>
                      <Icon />
                    </span>
                    {example}
                    <ArrowUpRight />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            chat.map((m, i) => (
              <div className={"chatLine" + (m.mine ? " mine" : "")} key={i}>
                {m.receipt ? (
                  <div className="receipt">
                    <div className="between">
                      <span>
                        <Check />
                        {m.removed ? "Removed" : m.text}
                      </span>
                      {m.undo && !m.removed && (
                        <button
                          className="text"
                          disabled={disabled}
                          onClick={() => commit(m.undo!, undefined, m)}
                        >
                          <Undo2 />
                          Undo
                        </button>
                      )}
                    </div>
                    <strong>{m.receipt.title}</strong>
                    <small>{m.receipt.detail}</small>
                  </div>
                ) : (
                  <div className="bubble">
                    {m.text}
                    {m.draft && (
                      <>
                        <strong>{m.draft.title}</strong>
                        <small>{m.draft.detail}</small>
                        {m === last && !working && (
                          <div className="chatChoices">
                            <button
                              disabled={disabled}
                              onClick={() => send("Save")}
                              className="btn"
                            >
                              Save
                            </button>
                            <button
                              className="btn outline"
                              onClick={() => send("Cancel")}
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </>
                    )}
                    {m === last && m.suggestions?.length ? (
                      <div className="chatChoices">
                        {m.suggestions.map((s) => (
                          <button
                            key={s}
                            className="btn outline"
                            onClick={() => fill(s)}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    ) : null}
                    {m.form && m === last && (
                      <button
                        className="text manual"
                        onClick={() => open(m.form!)}
                      >
                        <NotebookPen />
                        Enter manually
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
          {working && <small role="status">Updating your journal…</small>}
        </div>
        <div className="compose">
          <div className="prompts">
            {["Today’s summary", "Protein left?", "How much water?"].map(
              (q) => (
                <button
                  key={q}
                  disabled={disabled}
                  onClick={() => send(q.replace("’", "'"))}
                >
                  {q}
                </button>
              ),
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send(input);
            }}
          >
            <input
              autoComplete="off"
              aria-label="Message Flow coach"
              ref={composer}
              maxLength={450}
              placeholder={
                last?.follow ? "Reply with the details…" : "Message Flow coach…"
              }
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button
              type="submit"
              className="circle"
              disabled={disabled || !input.trim()}
              aria-label="Send message"
            >
              <ArrowUp />
            </button>
          </form>
          <small>
            Chat stays in this tab. Saved entries sync to your account.
          </small>
        </div>
      </section>
      <aside className="coachSide">
        <section className="card daily">
          <h2>Today’s totals</h2>
          <Rings
            levels={[
              sum.kcal / target.kcal,
              sum.protein / target.protein,
              ml / 3000,
            ]}
          />
          {[
            [Math.round(sum.kcal) + " kcal", "Calories"],
            [Math.round(sum.protein) + " g", "Protein"],
            [ml + " ml", "Water"],
            [training.length, "Workouts"],
          ].map(([value, title]) => (
            <div key={title} className="between">
              <span>{title}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </section>
        <div className="coachTip">
          <strong>Need to change something?</strong>
          <p>
            Use Undo on a saved message, then send the corrected entry. Clearing
            the chat keeps your logs.
          </p>
        </div>
      </aside>
    </div>
  );
}

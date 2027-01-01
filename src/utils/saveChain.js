// Which save a stored list was made over (SWEEP-25). Two tabs that write within the same few milliseconds do not see
// each other's save (each browser process writes its own copy of localStorage), and the later one stands. Weighed
// against this tab's last write, the other's list then looks as if it had undone what was just added here. So each saved
// value names itself and the saves before it, newest first (`saves`, its last key), and what this tab changed is
// weighed against the newest save both tabs had seen. useResumeStore.js does the same for the résumés.
const KEPT = 12;
const SAVES = /,"saves":"([\w ]+)"\}$/;
const savesOf = (raw) => SAVES.exec(String(raw ?? '').slice(-200))?.[1].split(' ') ?? [];

/** `raw` as the store wrote it, without its `saves`. */
export const unsigned = (raw) => (savesOf(raw).length ? raw.replace(SAVES, '}') : raw);

/** One store's saves, for one tab. */
export function saveChain() {
  const lists = new Map(); // save → the list it held, for the last ones this tab wrote or took
  let last = [];
  const note = (saves, list) => {
    last = saves;
    if (!saves.length) return;
    lists.set(saves[0], list);
    if (lists.size > KEPT) lists.delete(lists.keys().next().value);
  };
  return {
    /** `body` (an object's JSON) named as the next save; the same name while `held`, what storage holds, reads the same. */
    sign(body, held) {
      const saves = last.length && held === `${body.slice(0, -1)},"saves":"${last.join(' ')}"}` ? last : [Math.random().toString(36).slice(2, 9), ...last].slice(0, KEPT);
      return `${body.slice(0, -1)},"saves":"${saves.join(' ')}"}`;
    },
    /** This tab wrote or took `raw`, which holds `list`. */
    held(raw, list) { note(savesOf(raw), list); },
    /** The list of the newest save that `raw` was made over and this tab knows, else null. */
    seen(raw) { return lists.get(savesOf(raw).find((id) => lists.has(id))) ?? null; },
  };
}

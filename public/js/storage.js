import { MODES } from './protocol.js';
import { isValid } from './score.js';

const KEY = 'alertness-test.sessions';
const TYPES = ['response', 'timeout', 'false-start', 'held'];

const isTrial = (t) =>
  t && TYPES.includes(t.type) &&
  (t.rt === null || Number.isFinite(t.rt)) &&
  ((t.type !== 'response' && t.type !== 'timeout') || (t.rt > 0 && Number.isFinite(t.shownAt)));

const isSession = (s) =>
  s && typeof s.id === 'string' && Object.hasOwn(MODES, s.mode) &&
  !Number.isNaN(Date.parse(s.startedAt)) && Array.isArray(s.trials) &&
  s.trials.every(isTrial) && s.trials.some(isValid);

// localStorage can be missing, blocked, full or edited by hand. When it does
// not work, history still lasts until the page is closed.
export class History {
  constructor(getStorage = () => window.localStorage) {
    this.getStorage = getStorage;
    this.persistent = true;
    this.sessions = this.read();
  }

  read() {
    try {
      const saved = JSON.parse(this.getStorage().getItem(KEY) ?? '[]');
      return Array.isArray(saved) ? saved.filter(isSession) : [];
    } catch (error) {
      if (!(error instanceof SyntaxError)) this.persistent = false;
      return [];
    }
  }

  write() {
    try {
      this.getStorage().setItem(KEY, JSON.stringify(this.sessions));
      this.persistent = true;
    } catch {
      this.persistent = false;
    }
    return this.persistent;
  }

  // Another tab may have saved a session since this one loaded.
  refresh() {
    if (this.persistent) this.sessions = this.read();
  }

  add(session) {
    this.refresh();
    this.sessions.push(session);
    return this.write();
  }

  remove(id) {
    this.refresh();
    this.sessions = this.sessions.filter((s) => s.id !== id);
    return this.write();
  }

  clear() {
    this.sessions = [];
    return this.write();
  }
}

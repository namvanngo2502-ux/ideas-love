// Vercel serverless function. Lưu dữ liệu vào Upstash Redis qua REST (không cần cài thư viện).
// - Đáp án và phần thưởng của đề hẹn hò chỉ rời server khi người đoán đã đoán trúng.
// - Check-in tâm trạng là dữ liệu riêng của từng người; người kia chỉ thấy phần được chia sẻ.
//   Điều này chỉ đúng khi mỗi người có mã riêng (CODE_A, CODE_B), nên tính năng bị khoá nếu thiếu.
const crypto = require("crypto");

// Nhận mọi tên biến Redis kiểu Upstash: KV_REST_API_URL, UPSTASH_REDIS_REST_URL, STORAGE_KV_REST_API_URL...
const envBy = (re) => {
  const k = Object.keys(process.env).find((k) => re.test(k) && process.env[k]);
  return k ? process.env[k] : undefined;
};
const URL_ = envBy(/REST_(API_)?URL$/);
const TOKEN = envBy(/REST_(API_)?TOKEN$/);
const CODE_A = process.env.CODE_A, CODE_B = process.env.CODE_B, SHARED = process.env.COUPLE_CODE;
const SECURE = !!(CODE_A && CODE_B);
const KEY = "ideas"; // đề hẹn hò: field = id hex; check-in: field = "ci:<A|B>:<yyyy-mm-dd>"

const QKEYS = ["q1", "q2", "q3", "q4", "q5", "q6", "q7", "q9"];
const NKEYS = [...QKEYS, "trigger", "safety"];
const TRIG = ["none", "work", "media", "love", "family", "other"];
const SAFE = ["none", "fleeting", "repeated", "plan", "skip"];

const norm = (s) =>
  String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, " ").trim();
const sha = (s) => crypto.createHash("sha256").update(String(s)).digest();
const same = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));
const todayLocal = () => new Date(Date.now() + (Number(process.env.TZ_OFFSET_HOURS) || 7) * 36e5).toISOString().slice(0, 10);
const str = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const bad = (status, msg) => ({ status, msg });
const validDate = (d) => {
  try { return /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(d + "T00:00:00Z").toISOString().slice(0, 10) === d; } catch { return false; }
};

function identify(code, claimed) {
  const c = typeof code === "string" ? code : "";
  if (SECURE) return same(c, CODE_A) ? "A" : same(c, CODE_B) ? "B" : null;
  return SHARED && same(c, SHARED) && (claimed === "A" || claimed === "B") ? claimed : null;
}

async function redis(...cmd) {
  const r = await fetch(URL_, { method: "POST", headers: { Authorization: "Bearer " + TOKEN }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}
const get = async (id) => {
  const v = await redis("HGET", KEY, id);
  return v ? JSON.parse(v) : null;
};
// ponytail: đọc rồi ghi cả bản ghi, hai người ghi cùng lúc cùng một đề thì bản ghi sau thắng. Đủ cho hai người, dùng Lua/WATCH nếu cần chặt hơn.
const put = (x) => redis("HSET", KEY, x.id, JSON.stringify(x));
async function all() {
  const a = (await redis("HGETALL", KEY)) || [];
  const ideas = [], checkins = [];
  for (let i = 0; i < a.length; i += 2) (a[i].startsWith("ci:") ? checkins : ideas).push(JSON.parse(a[i + 1]));
  ideas.sort((p, q) => p.createdAt - q.createdAt);
  return { ideas, checkins };
}

function view(x, who, today) {
  if (x.authorId === who) return x;
  const future = x.date > today;
  return {
    id: x.id, date: x.date, authorId: x.authorId,
    clues: future ? [] : x.clues.slice(0, x.revealed),
    revealed: x.revealed, guesses: x.guesses, solved: x.solved, stars: x.stars, claimed: x.claimed,
    reward: x.solved ? x.reward : null,
    answer: x.solved ? x.answer : null,
  };
}

// Người kia chỉ thấy check-in đã chia sẻ; câu 10 và ghi chú câu 10 cần thêm lựa chọn riêng.
function ciView(c, who) {
  if (c.who === who) return c;
  if (!c.shared) return null;
  const notes = { ...c.notes };
  if (!c.shareSafety) delete notes.safety;
  return { who: c.who, date: c.date, scores: c.scores, trigger: c.trigger, notes, safety: c.shareSafety ? c.safety : null, shared: true, shareSafety: c.shareSafety, updatedAt: c.updatedAt };
}

async function checkin(b, who, today) {
  if (!SECURE) throw bad(403, "Cần đặt CODE_A và CODE_B trên Vercel (mỗi người một mã) để dữ liệu tâm trạng thật sự riêng tư.");
  const date = str(b.date, 10);
  if (!validDate(date) || date > today) throw bad(400, "Ngày không hợp lệ.");
  const field = `ci:${who}:${date}`;
  if (b.action === "delcheckin") return redis("HDEL", KEY, field);

  const src = b.scores && typeof b.scores === "object" ? b.scores : {};
  const scores = {};
  for (const k of QKEYS) {
    if (src[k] === undefined || src[k] === null) continue;
    if (!Number.isInteger(src[k]) || src[k] < 0 || src[k] > 4) throw bad(400, "Điểm phải từ 0 đến 4.");
    scores[k] = src[k];
  }
  const trigger = TRIG.includes(b.trigger) ? b.trigger : null;
  const safety = SAFE.includes(b.safety) ? b.safety : null;
  const notes = {};
  for (const k of NKEYS) { const t = str(b.notes && b.notes[k], 300); if (t) notes[k] = t; }
  if (!Object.keys(scores).length && !trigger && !safety && !Object.keys(notes).length) throw bad(400, "Hãy trả lời ít nhất một câu.");
  const shared = !!b.shared;
  return redis("HSET", KEY, field, JSON.stringify({ who, date, scores, trigger, safety, notes, shared, shareSafety: shared && !!b.shareSafety, updatedAt: Date.now() }));
}

async function act(b, who, today) {
  const a = b.action;
  if (a === "checkin" || a === "delcheckin") return checkin(b, who, today);
  if (a === "create") {
    const date = str(b.date, 10), answer = str(b.answer, 60);
    if (!validDate(date) || !norm(answer)) throw bad(400, "Thiếu ngày hoặc đáp án.");
    if (!Array.isArray(b.clues) || b.clues.length !== 5) throw bad(400, "Cần đủ 5 gợi ý.");
    if ((await all()).ideas.some((x) => x.date === date && x.authorId === who)) throw bad(409, "Ngày này bạn đã ra đề rồi.");
    return put({
      id: crypto.randomBytes(6).toString("hex"), date, authorId: who,
      clues: b.clues.map((c) => str(c, 200)), answer, alts: str(b.alts, 120),
      reward: str(b.reward, 80) || "Một cái ôm thật chặt",
      revealed: 1, guesses: [], solved: false, stars: 0, claimed: false, createdAt: Date.now(),
    });
  }
  const id = str(b.id, 40);
  const x = /^[0-9a-f]{12}$/.test(id) ? await get(id) : null;
  if (!x) throw bad(404, "Không tìm thấy đề này.");
  const mine = x.authorId === who;
  if (a === "del") {
    if (!mine) throw bad(403, "Chỉ người ra đề mới xoá được.");
    return redis("HDEL", KEY, x.id);
  }
  if (a === "claim") {
    if (!mine || !x.solved) throw bad(403, "Chưa thể đánh dấu.");
    x.claimed = !x.claimed;
    return put(x);
  }
  if (a === "mark") {
    if (!mine || x.solved || !Number.isInteger(b.i) || !x.guesses[b.i]) throw bad(403, "Chưa thể chấm.");
    x.guesses[b.i].ok = true; x.solved = true; x.stars = 6 - x.revealed;
    return put(x);
  }
  if (a === "more" || a === "guess") {
    if (mine || x.solved || x.date > today) throw bad(403, "Bạn chưa đoán được đề này.");
    if (a === "more") { x.revealed = Math.min(5, x.revealed + 1); return put(x); }
    const t = str(b.text, 60);
    if (!norm(t)) throw bad(400, "Hãy nhập câu trả lời.");
    if (x.guesses.length >= 50) throw bad(429, "Đoán nhiều quá rồi, nhờ người ra đề chấm giúp nhé.");
    const ok = [x.answer, ...x.alts.split(",")].map(norm).filter(Boolean).includes(norm(t));
    x.guesses.push({ t, ok });
    if (ok) { x.solved = true; x.stars = 6 - x.revealed; }
    return put(x);
  }
  throw bad(400, "Thao tác không hợp lệ.");
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    const miss = [];
    if (!URL_) miss.push("URL Redis");
    if (!TOKEN) miss.push("token Redis");
    if (!SECURE && !SHARED) miss.push("mã đăng nhập (CODE_A và CODE_B, hoặc COUPLE_CODE)");
    if (miss.length) return res.status(500).json({ error: "Máy chủ chưa cấu hình: thiếu " + miss.join(", ") + "." });
    if (SECURE && CODE_A === CODE_B) return res.status(500).json({ error: "CODE_A và CODE_B phải khác nhau." });

    const who = identify(req.headers["x-code"], req.headers["x-user"]);
    if (!who) {
      await new Promise((r) => setTimeout(r, 600)); // làm chậm việc dò mã
      return res.status(401).json({ error: "Mã chưa đúng." });
    }
    const today = todayLocal();
    if (req.method === "POST") {
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
      await act(body, who, today);
    } else if (req.method !== "GET") {
      return res.status(405).json({ error: "Method not allowed" });
    }
    const { ideas, checkins } = await all();
    res.status(200).json({
      who, secure: SECURE,
      ideas: ideas.map((x) => view(x, who, today)),
      checkins: checkins.map((c) => ciView(c, who)).filter(Boolean).sort((p, q) => (p.date < q.date ? -1 : 1)),
    });
  } catch (e) {
    if (e && e.status) return res.status(e.status).json({ error: e.msg });
    console.error(e);
    res.status(500).json({ error: "Lỗi máy chủ, bạn thử lại nhé." });
  }
};

// Vercel serverless function. Lưu dữ liệu vào Upstash Redis qua REST (không cần cài thư viện).
// Đáp án, alts và phần thưởng chỉ rời server khi người đoán đã đoán trúng.
const crypto = require("crypto");

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const KEY = "ideas";

const norm = (s) =>
  String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, " ").trim();
const sha = (s) => crypto.createHash("sha256").update(String(s)).digest();
const todayLocal = () => new Date(Date.now() + (Number(process.env.TZ_OFFSET_HOURS) || 7) * 36e5).toISOString().slice(0, 10);
const str = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const bad = (status, msg) => ({ status, msg });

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
// ponytail: đọc rồi ghi cả đề, hai người ghi cùng lúc cùng một đề thì bản ghi sau thắng. Đủ cho hai người, dùng Lua/WATCH nếu cần chặt hơn.
const put = (x) => redis("HSET", KEY, x.id, JSON.stringify(x));
async function all() {
  const a = (await redis("HGETALL", KEY)) || [];
  const out = [];
  for (let i = 1; i < a.length; i += 2) out.push(JSON.parse(a[i]));
  return out.sort((p, q) => p.createdAt - q.createdAt);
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

async function act(b, who, today) {
  const a = b.action;
  if (a === "create") {
    const date = str(b.date, 10), answer = str(b.answer, 60);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !norm(answer)) throw bad(400, "Thiếu ngày hoặc đáp án.");
    if (!Array.isArray(b.clues) || b.clues.length !== 5) throw bad(400, "Cần đủ 5 gợi ý.");
    if ((await all()).some((x) => x.date === date && x.authorId === who)) throw bad(409, "Ngày này bạn đã ra đề rồi.");
    return put({
      id: crypto.randomBytes(6).toString("hex"), date, authorId: who,
      clues: b.clues.map((c) => str(c, 200)), answer, alts: str(b.alts, 120),
      reward: str(b.reward, 80) || "Một cái ôm thật chặt",
      revealed: 1, guesses: [], solved: false, stars: 0, claimed: false, createdAt: Date.now(),
    });
  }
  const x = await get(str(b.id, 40));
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
    if (!URL_ || !TOKEN || !process.env.COUPLE_CODE)
      return res.status(500).json({ error: "Máy chủ chưa cấu hình: thiếu Redis hoặc COUPLE_CODE." });
    const who = req.headers["x-user"];
    const okCode = crypto.timingSafeEqual(sha(req.headers["x-code"] || ""), sha(process.env.COUPLE_CODE));
    if (!okCode || (who !== "A" && who !== "B")) {
      await new Promise((r) => setTimeout(r, 600)); // làm chậm việc dò mã
      return res.status(401).json({ error: "Mã cặp đôi chưa đúng." });
    }
    const today = todayLocal();
    if (req.method === "POST") {
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
      await act(body, who, today);
    } else if (req.method !== "GET") {
      return res.status(405).json({ error: "Method not allowed" });
    }
    res.status(200).json({ ideas: (await all()).map((x) => view(x, who, today)) });
  } catch (e) {
    if (e && e.status) return res.status(e.status).json({ error: e.msg });
    console.error(e);
    res.status(500).json({ error: "Lỗi máy chủ, bạn thử lại nhé." });
  }
};

// Chạy: node test.js  (Redis giả trong bộ nhớ, không cần mạng)
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const store = new Map();
global.fetch = async (_, o) => {
  const [c, , f, v] = JSON.parse(o.body);
  let result;
  if (c === "HGET") result = store.get(f) ?? null;
  else if (c === "HSET") { store.set(f, v); result = 1; }
  else if (c === "HDEL") { store.delete(f); result = 1; }
  else if (c === "HGETALL") result = [...store.entries()].flat();
  return { json: async () => ({ result }) };
};
process.env.STORAGE_KV_REST_API_URL = "http://fake"; // tên có tiền tố vẫn được nhận
process.env.STORAGE_KV_REST_API_TOKEN = "t";

function load(env) {
  for (const k of ["COUPLE_CODE", "CODE_A", "CODE_B"]) delete process.env[k];
  Object.assign(process.env, env);
  delete require.cache[require.resolve("./api/ideas.js")];
  const h = require("./api/ideas.js");
  store.clear();
  return (method, code, who, body) =>
    new Promise((resolve) => {
      const res = { setHeader() {}, status(s) { this.s = s; return this; }, json(j) { resolve({ s: this.s || 200, j }); } };
      h({ method, headers: { "x-code": code, "x-user": who }, body }, res);
    });
}
const day = (n) => new Date(Date.now() + 7 * 36e5 + n * 864e5).toISOString().slice(0, 10);
const clues = ["1", "2", "3", "4", "5"];

async function legacy() {
  const call = load({ COUPLE_CODE: "secret" });
  assert.equal((await call("GET", "sai", "A")).s, 401);
  let r = await call("POST", "secret", "A", { action: "create", date: day(0), answer: "Đi xem phim", alts: "coi phim, đi rạp", clues, reward: "Một cái ôm" });
  assert.equal(r.s, 200);
  assert.equal((await call("POST", "secret", "A", { action: "create", date: day(0), answer: "x", clues })).s, 409);
  const id = r.j.ideas[0].id;

  r = await call("GET", "secret", "B");
  assert.deepEqual(r.j.ideas[0].clues, ["1"]);
  assert.ok(!JSON.stringify(r.j).includes("xem phim") && !JSON.stringify(r.j).includes("ôm"));
  r = await call("POST", "secret", "B", { action: "guess", id, text: "đi dạo" });
  assert.equal(r.j.ideas[0].solved, false);
  r = await call("POST", "secret", "B", { action: "more", id });
  assert.equal(r.j.ideas[0].clues.length, 2);
  assert.equal((await call("POST", "secret", "B", { action: "del", id })).s, 403);
  assert.equal((await call("POST", "secret", "B", { action: "guess", id: "ci:A:" + day(0), text: "x" })).s, 404);
  r = await call("POST", "secret", "B", { action: "guess", id, text: "DI XEM PHIM" });
  assert.equal(r.j.ideas[0].solved, true);
  assert.equal(r.j.ideas[0].stars, 4);
  assert.equal(r.j.ideas[0].reward, "Một cái ôm");

  r = await call("POST", "secret", "A", { action: "create", date: day(-1), answer: "Đi dạo", clues });
  const id2 = r.j.ideas.find((x) => x.date === day(-1)).id;
  await call("POST", "secret", "B", { action: "guess", id: id2, text: "ra công viên" });
  r = await call("POST", "secret", "A", { action: "mark", id: id2, i: 0 });
  assert.equal(r.j.ideas.find((x) => x.id === id2).solved, true);
  r = await call("POST", "secret", "A", { action: "claim", id });
  assert.equal(r.j.ideas.find((x) => x.id === id).claimed, true);

  r = await call("POST", "secret", "A", { action: "create", date: day(1), answer: "Picnic", clues });
  const id3 = r.j.ideas.find((x) => x.date === day(1)).id;
  assert.deepEqual((await call("GET", "secret", "B")).j.ideas.find((x) => x.id === id3).clues, []);
  assert.equal((await call("POST", "secret", "B", { action: "guess", id: id3, text: "picnic" })).s, 403);
  r = await call("POST", "secret", "A", { action: "del", id: id3 });
  assert.ok(!r.j.ideas.some((x) => x.id === id3));

  // dùng chung một mã thì dữ liệu tâm trạng bị khoá
  r = await call("POST", "secret", "A", { action: "checkin", date: day(0), scores: { q1: 1 } });
  assert.equal(r.s, 403);
}

async function secure() {
  const call = load({ CODE_A: "ma-a", CODE_B: "ma-b" });
  const T = day(0);
  assert.equal((await call("GET", "sai", "A")).s, 401);
  assert.equal((await call("GET", "ma-a", "B")).j.who, "A"); // mã quyết định người dùng, không tin x-user

  const entry = { action: "checkin", date: T, scores: { q1: 3, q4: 1 }, trigger: "work", safety: "fleeting", notes: { q1: "hơi nặng", safety: "ghi chú riêng" } };
  let r = await call("POST", "ma-a", "A", { ...entry, shared: false });
  assert.equal(r.s, 200);
  assert.equal(r.j.checkins.length, 1);
  assert.equal((await call("GET", "ma-b", "B")).j.checkins.length, 0); // chưa chia sẻ thì người kia không thấy

  r = await call("POST", "ma-a", "A", { ...entry, shared: true, shareSafety: false });
  let c = (await call("GET", "ma-b", "B")).j.checkins[0];
  assert.equal(c.who, "A");
  assert.equal(c.safety, null);
  assert.equal(c.notes.q1, "hơi nặng");
  assert.ok(!("safety" in c.notes));
  assert.ok(!JSON.stringify((await call("GET", "ma-b", "B")).j).includes("ghi chú riêng"));

  await call("POST", "ma-a", "A", { ...entry, shared: true, shareSafety: true });
  c = (await call("GET", "ma-b", "B")).j.checkins[0];
  assert.equal(c.safety, "fleeting");
  assert.equal(c.notes.safety, "ghi chú riêng");

  await call("POST", "ma-a", "A", { ...entry, shared: false, shareSafety: true }); // thu hồi chia sẻ
  assert.equal((await call("GET", "ma-b", "B")).j.checkins.length, 0);

  assert.equal((await call("POST", "ma-a", "A", { ...entry, scores: { q1: 9 } })).s, 400);
  assert.equal((await call("POST", "ma-a", "A", { ...entry, date: day(1) })).s, 400);
  assert.equal((await call("POST", "ma-a", "A", { ...entry, date: "2026-13-45" })).s, 400);
  assert.equal((await call("POST", "ma-a", "A", { action: "checkin", date: T })).s, 400);

  await call("POST", "ma-b", "B", { action: "delcheckin", date: T }); // B chỉ xoá được của mình
  assert.equal((await call("GET", "ma-a", "A")).j.checkins.length, 1);
  assert.equal((await call("POST", "ma-a", "A", { action: "delcheckin", date: T })).j.checkins.length, 0);

  // hai mã trùng nhau là cấu hình sai
  const same = load({ CODE_A: "x", CODE_B: "x" });
  assert.equal((await same("GET", "x", "A")).s, 500);
  // thiếu cấu hình thì báo rõ thiếu gì
  const none = load({});
  const miss = await none("GET", "x", "A");
  assert.equal(miss.s, 500);
  assert.ok(miss.j.error.includes("mã đăng nhập"));
}

function ui() {
  const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
  const pure = html.match(/\/\*pure\*\/([\s\S]*?)\/\*end\*\//)[1];
  const m = new Function(pure + ";return{QUESTIONS,dayIdx,weekly,lowStretch,triggerCounts,add}")();
  const today = "2026-12-04";
  // g = mức "tốt" của mọi câu: câu 1, 2, 3, 7 đảo chiều (điểm thấp là tốt)
  const mk = (date, g, trigger) => ({ date, trigger, scores: Object.fromEntries(m.QUESTIONS.filter((q) => q.o).map((q) => [q.k, q.bad ? 4 - g : g])) });
  const days = (from, n, g) => Array.from({ length: n }, (_, i) => mk(m.add(today, from - i), g));

  assert.equal(m.dayIdx(mk(today, 4)), 100);
  assert.equal(m.dayIdx(mk(today, 0)), 0);
  assert.equal(m.dayIdx(mk(today, 2)), 50);
  assert.equal(m.dayIdx({ date: today, scores: {} }), null);
  assert.equal(m.dayIdx({ date: today, scores: { q1: 0 } }), 100); // lo lắng 0 là tốt nhất
  assert.equal(m.dayIdx({ date: today, scores: { q4: 0 } }), 0); // hứng thú 0 là tệ nhất

  let w = m.weekly([...days(0, 3, 3), ...days(-7, 3, 1)], today);
  assert.ok(w.ok && w.status === "up" && Math.round(w.delta) === 50);
  assert.ok(w.items.every((x) => x.status === "up"));
  w = m.weekly([...days(0, 3, 1), ...days(-7, 3, 3)], today);
  assert.equal(w.status, "down");
  w = m.weekly([...days(0, 3, 2), ...days(-7, 3, 2)], today);
  assert.equal(w.status, "same");
  w = m.weekly([...days(0, 2, 3), ...days(-7, 3, 1)], today); // tuần này chỉ có 2 ngày
  assert.ok(!w.ok && w.status === "na");

  assert.equal(m.lowStretch(days(0, 7, 1), today), true);
  assert.equal(m.lowStretch(days(0, 6, 1), today), false);
  assert.equal(m.lowStretch(days(0, 7, 3), today), false);

  const tc = m.triggerCounts([mk(today, 2, "work"), mk(m.add(today, -1), 2, "work"), mk(m.add(today, -2), 2, "love"), mk(m.add(today, -3), 2, "none")], today);
  assert.deepEqual(tc, [["work", 2], ["love", 1]]);
}

(async () => {
  await legacy();
  await secure();
  ui();
  console.log("test.js: OK");
})().catch((e) => { console.error(e); process.exit(1); });

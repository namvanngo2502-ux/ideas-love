// Chạy: node test.js  (dùng Redis giả trong bộ nhớ, không cần mạng)
const assert = require("assert");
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
process.env.KV_REST_API_URL = "http://fake";
process.env.KV_REST_API_TOKEN = "t";
process.env.COUPLE_CODE = "secret";
const handler = require("./api/ideas.js");
const call = (method, who, body, code = "secret") =>
  new Promise((resolve) => {
    const res = { setHeader() {}, status(s) { this.s = s; return this; }, json(j) { resolve({ s: this.s || 200, j }); } };
    handler({ method, headers: { "x-code": code, "x-user": who }, body }, res);
  });

(async () => {
  const day = (n) => new Date(Date.now() + 7 * 36e5 + n * 864e5).toISOString().slice(0, 10);
  const clues = ["1", "2", "3", "4", "5"];
  assert.equal((await call("GET", "A", null, "sai")).s, 401);

  let r = await call("POST", "A", { action: "create", date: day(0), answer: "Đi xem phim", alts: "coi phim, đi rạp", clues, reward: "Một cái ôm" });
  assert.equal(r.s, 200);
  assert.equal((await call("POST", "A", { action: "create", date: day(0), answer: "x", clues })).s, 409);
  const id = r.j.ideas[0].id;

  // người đoán chỉ thấy gợi ý 1, không thấy đáp án và phần thưởng
  r = await call("GET", "B");
  assert.deepEqual(r.j.ideas[0].clues, ["1"]);
  assert.ok(!JSON.stringify(r.j).includes("xem phim") && !JSON.stringify(r.j).includes("ôm"));

  r = await call("POST", "B", { action: "guess", id, text: "đi dạo" });
  assert.equal(r.j.ideas[0].solved, false);
  r = await call("POST", "B", { action: "more", id });
  assert.equal(r.j.ideas[0].clues.length, 2);
  assert.equal((await call("POST", "B", { action: "del", id })).s, 403);

  r = await call("POST", "B", { action: "guess", id, text: "DI XEM PHIM" });
  assert.equal(r.j.ideas[0].solved, true);
  assert.equal(r.j.ideas[0].stars, 4);
  assert.equal(r.j.ideas[0].reward, "Một cái ôm");

  // người ra đề: đáp án khác tính đúng, chấm tay, đánh dấu quà
  r = await call("POST", "A", { action: "create", date: day(-1), answer: "Đi dạo", clues });
  const id2 = r.j.ideas.find((x) => x.date === day(-1)).id;
  await call("POST", "B", { action: "guess", id: id2, text: "ra công viên" });
  r = await call("POST", "A", { action: "mark", id: id2, i: 0 });
  assert.equal(r.j.ideas.find((x) => x.id === id2).solved, true);
  r = await call("POST", "A", { action: "claim", id });
  assert.equal(r.j.ideas.find((x) => x.id === id).claimed, true);

  // đề ngày mai bị khoá với người đoán
  r = await call("POST", "A", { action: "create", date: day(1), answer: "Picnic", clues });
  const id3 = r.j.ideas.find((x) => x.date === day(1)).id;
  assert.deepEqual((await call("GET", "B")).j.ideas.find((x) => x.id === id3).clues, []);
  assert.equal((await call("POST", "B", { action: "guess", id: id3, text: "picnic" })).s, 403);

  r = await call("POST", "A", { action: "del", id: id3 });
  assert.ok(!r.j.ideas.some((x) => x.id === id3));
  console.log("test.js: OK");
})().catch((e) => { console.error(e); process.exit(1); });

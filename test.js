// Chạy: node test.js  (Redis giả trong bộ nhớ, không cần mạng)
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const store = new Map();
let aiCalls = [], aiBad = false, itunesCalls = [], wxCalls = [], aqCalls = [], iqFail = false, owmPm = 35.4;
const song = (id, host = "audio-ssl.itunes.apple.com", genre = "Dance") => ({ kind: "song", primaryGenreName: genre, trackId: id, trackName: "Bài " + id, artistName: "NS", previewUrl: `https://${host}/p${id}.m4a`, artworkUrl100: "https://is1-ssl.mzstatic.com/a/100x100bb.jpg", trackViewUrl: "https://music.apple.com/vn/song/" + id });
const _o_body = (a) => a[1].body;
global.fetch = async function (_, o) {
  if (String(_).startsWith("https://itunes.apple.com/search")) {
    const term = decodeURIComponent(new URL(_).searchParams.get("term"));
    itunesCalls.push(term);
    const results = term.includes("zzz") ? [] : [song(5), song(2), song(9), song(7), song(3, "evil.example.com"), song(8, "audio-ssl.itunes.apple.com", "Country"), { kind: "feature-movie", trackId: 1, trackName: "x", previewUrl: "https://a.apple.com/x" }];
    return { json: async () => ({ results }) };
  }
  const u = String(_);
  if (u.startsWith("https://geocoding-api.open-meteo.com/")) {
    const q = decodeURIComponent(new URL(u).searchParams.get("name"));
    return { json: async () => ({ results: q.includes("zzz") ? undefined : [{ name: "Hà Nội", admin1: "Hà Nội", country: "Việt Nam", latitude: 21.0245, longitude: 105.84117 }] }) };
  }
  if (u.startsWith("https://api.open-meteo.com/")) { wxCalls.push(u); return { json: async () => ({ current: { time: "2026-12-10T13:45", temperature_2m: 22.4, apparent_temperature: 23, relative_humidity_2m: 70, weather_code: 3, is_day: 1, wind_speed_10m: 9 }, daily: { temperature_2m_max: [25], temperature_2m_min: [18], precipitation_probability_max: [30] } }) }; }
  if (u.startsWith("https://api.openai.com/")) {
    aiCalls.push(JSON.parse(_o_body(arguments)));
    return aiBad ? { ok: false, status: 401, json: async () => ({ error: { message: "Incorrect API key provided: sk-abc123XYZ." } }) } : { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify({ nhan_xet: " Hôm nay bạn hơi mệt. ", nguyen_nhan: ["Ngủ ít", 5, "Công việc dồn"], giai_phap: ["Đi ngủ sớm", "", "Đi bộ 10 phút"], luu_y: "" }) } }] }) };
  }
  if (u.startsWith("https://api.openweathermap.org/")) { aqCalls.push(u); return { json: async () => ({ list: [{ main: { aqi: 3 }, components: { pm2_5: owmPm } }] }) }; }
  if (u.startsWith("https://api.airvisual.com/")) { aqCalls.push(u); return { json: async () => (iqFail ? { status: "fail" } : { status: "success", data: { current: { pollution: { aqius: 87, mainus: "p2" } } } }) }; }
  if (u.startsWith("https://air-quality-api.open-meteo.com/")) { aqCalls.push(u); return { json: async () => ({ current: { us_aqi: 42 } }) }; }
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
  return (method, code, who, body, query) =>
    new Promise((resolve) => {
      const res = { setHeader() {}, status(s) { this.s = s; return this; }, json(j) { resolve({ s: this.s || 200, j }); } };
      h({ method, headers: { "x-code": code, "x-user": who }, body, query }, res);
    });
}
const day = (n) => new Date(Date.now() + 7 * 36e5 + n * 864e5).toISOString().slice(0, 10);
const clues = ["1", "2", "3", "4", "5"];

async function legacy() {
  const call = load({ COUPLE_CODE: "secret" });
  assert.equal((await call("GET", "sai", "A")).s, 401);
  let r = await call("POST", "secret", "A", { action: "create", date: day(0), answer: "Đi xem phim", alts: "coi phim, đi rạp", clues, rewards: ["Quà 1 gợi ý", "Quà 3 gợi ý", "Quà 5 gợi ý"] });
  assert.equal(r.s, 200);
  assert.equal((await call("POST", "secret", "A", { action: "create", date: day(0), answer: "x", clues })).s, 409);
  const id = r.j.ideas[0].id;

  r = await call("GET", "secret", "B");
  assert.deepEqual(r.j.ideas[0].clues, ["1"]);
  assert.ok(!JSON.stringify(r.j).includes("xem phim") && !JSON.stringify(r.j).includes("Quà"));
  r = await call("POST", "secret", "B", { action: "guess", id, text: "đi dạo" });
  assert.equal(r.j.ideas[0].solved, false);
  r = await call("POST", "secret", "B", { action: "more", id });
  assert.equal(r.j.ideas[0].clues.length, 2);
  assert.equal((await call("POST", "secret", "B", { action: "del", id })).s, 403);
  assert.equal((await call("POST", "secret", "B", { action: "guess", id: "ci:A:" + day(0), text: "x" })).s, 404);
  r = await call("POST", "secret", "B", { action: "guess", id, text: "DI XEM PHIM" });
  assert.equal(r.j.ideas[0].solved, true);
  assert.equal(r.j.ideas[0].stars, 4);
  assert.equal(r.j.ideas[0].reward, "Quà 3 gợi ý"); // mở 2 gợi ý thì nhận quà mức giữa

  r = await call("POST", "secret", "A", { action: "create", date: day(-1), answer: "Đi dạo", clues });
  const id2 = r.j.ideas.find((x) => x.date === day(-1)).id;
  await call("POST", "secret", "B", { action: "guess", id: id2, text: "ra công viên" });
  r = await call("POST", "secret", "A", { action: "mark", id: id2, i: 0 });
  assert.equal(r.j.ideas.find((x) => x.id === id2).solved, true);
  assert.equal((await call("GET", "secret", "B")).j.ideas.find((x) => x.id === id2).reward, "Massage vai 10 phút"); // 1 gợi ý: quà lớn nhất, mặc định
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

  const entry = { action: "checkin", date: T, scores: { q1: 3, q4nhac: 1 }, triggers: ["work", "none", "love", "bogus"], safety: "fleeting", notes: { q1: "hơi nặng", safety: "ghi chú riêng" } };
  let r = await call("POST", "ma-a", "A", { ...entry, shared: false });
  assert.equal(r.s, 200);
  assert.equal(r.j.checkins.length, 1);
  assert.equal((await call("GET", "ma-b", "B")).j.checkins.length, 0); // chưa chia sẻ thì người kia không thấy

  r = await call("POST", "ma-a", "A", { ...entry, shared: true, shareSafety: false });
  let c = (await call("GET", "ma-b", "B")).j.checkins[0];
  assert.equal(c.who, "A");
  assert.equal(c.safety, null);
  assert.equal(c.notes.q1, "hơi nặng");
  assert.deepEqual(c.triggers, ["work", "love"]); // "none" bị bỏ khi có lựa chọn khác, giá trị lạ bị loại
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

  // lời nhắn: chỉ hai người trong cuộc thấy, người nhận đánh dấu đã xem
  assert.equal((await call("POST", "ma-a", "A", { action: "sendmsg", text: "   " })).s, 400);
  r = await call("POST", "ma-a", "A", { action: "sendmsg", text: "Nhớ bạn <b>nhiều</b>" });
  assert.equal(r.s, 200);
  assert.equal(r.j.messages.length, 1);
  assert.equal(r.j.messages[0].read, false);
  r = await call("GET", "ma-b", "B");
  assert.equal(r.j.messages[0].from, "A");
  assert.equal(r.j.messages[0].to, "B");
  r = await call("POST", "ma-a", "A", { action: "readmsg" }); // người gửi không tự đánh dấu đã xem
  assert.equal(r.j.messages[0].read, false);
  r = await call("POST", "ma-b", "B", { action: "readmsg" });
  assert.equal(r.j.messages[0].read, true);
  r = await call("POST", "ma-a", "A", { action: "sendmsg", sticker: "om" });
  assert.equal(r.s, 200);
  assert.equal(r.j.messages.at(-1).sticker, "om");
  assert.equal((await call("POST", "ma-a", "A", { action: "sendmsg", sticker: "<script>" })).s, 400); // mã lạ không được lưu
  const stk = fs.readFileSync(path.join(__dirname, "index.html"), "utf8").match(/const STICKERS=\{([\s\S]*?)\n\};/)[1];
  assert.deepEqual([...stk.matchAll(/^ (\w+):\{l:/gm)].map((x) => x[1]), JSON.parse(fs.readFileSync(path.join(__dirname, "api/ideas.js"), "utf8").match(/const STICKERS = (\[.*?\]);/)[1]));
  assert.equal((await call("POST", "ma-b", "B", { action: "sendmsg", text: "x".repeat(400) })).j.messages.at(-1).text.length, 300);

  // nhạc hằng ngày theo gu EDM/house (iTunes Search API giả)
  assert.equal((await call("GET", "sai", "A", undefined, { music: "1", q: "x" })).s, 401);
  r = await call("GET", "ma-a", "A", undefined, { music: "1", q: "summer" });
  assert.equal(r.s, 200);
  assert.ok(["house", "deep house", "progressive house", "future house", "tropical house", "edm", "dance pop"].includes(r.j.taste));
  assert.ok(itunesCalls[0].endsWith(" summer") && itunesCalls[0].startsWith(r.j.taste));
  assert.ok([2, 5, 7, 9].includes(r.j.track.id)); // bỏ bản có host lạ, mục không phải bài hát và thể loại không hợp gu
  assert.ok(r.j.track.art.includes("300x300") && r.j.track.preview.startsWith("https://"));
  const sg1 = await call("GET", "ma-b", "B", undefined, { music: "1", q: "summer", s: "0" });
  const sg2 = await call("GET", "ma-b", "B", undefined, { music: "1", q: "summer", s: "0" });
  assert.equal(sg1.j.track.id, sg2.j.track.id, "cùng số ngẫu nhiên thì cùng bài");
  const ids = new Set();
  for (let s = 0; s < 14; s++) ids.add((await call("GET", "ma-a", "A", undefined, { music: "1", q: "summer", s: String(s) })).j.track.id);
  assert.ok(ids.size > 1, "mỗi lần truy cập (số ngẫu nhiên khác) ra bài khác");
  assert.ok(itunesCalls.filter((x) => x.endsWith(" summer")).length <= 7, "có bộ nhớ đệm");
  r = await call("GET", "ma-a", "A", undefined, { music: "1", q: "zzz" });
  assert.equal(r.j.term, r.j.taste); // ghép chủ đề không có bài thì tìm theo gu nhạc
  assert.ok(r.j.track);

  // tư vấn AI sau check-in
  const AD = { action: "advice", date: day(-1), items: [{ l: "Lo lắng", v: 1, a: 2.5 }, { l: "Giấc ngủ", v: 9, a: null }, { l: "x".repeat(60), v: 2, a: null }], trig: ["Công việc"] };
  await call("POST", "ma-a", "A", { action: "checkin", date: day(-1), scores: { q1: 1 }, notes: { q1: "bí mật" }, triggers: [] });
  assert.equal((await call("GET", "ma-a", "A")).j.ai, false, "chưa có OPENAI_API_KEY");
  assert.equal((await call("POST", "ma-a", "A", AD)).s, 501);
  process.env.OPENAI_API_KEY = "sk-test";
  assert.equal((await call("GET", "ma-a", "A")).j.ai, true);
  assert.equal((await call("POST", "ma-a", "A", AD)).s, 403, "chưa bật trong cài đặt");
  await call("POST", "ma-a", "A", { action: "setpref", autoShare: false, ai: true });
  assert.equal((await call("POST", "ma-a", "A", { ...AD, date: day(-3) })).s, 404, "chưa có check-in ngày đó");
  r = await call("POST", "ma-a", "A", AD);
  assert.equal(r.s, 200);
  assert.deepEqual([r.j.advice[day(-1)].nx, r.j.advice[day(-1)].nn, r.j.advice[day(-1)].gp], ["Hôm nay bạn hơi mệt.", ["Ngủ ít", "Công việc dồn"], ["Đi ngủ sớm", "Đi bộ 10 phút"]]);
  const sent = JSON.parse(aiCalls[0].messages[1].content);
  assert.deepEqual(sent.thanh_phan.map((x) => x.diem), [1, 2], "bỏ điểm ngoài thang (9)");
  assert.equal(sent.thanh_phan[1].thanh_phan.length, 40, "nhãn dài bị cắt");
  assert.deepEqual(sent.yeu_to_kich_hoat, ["Công việc"]);
  assert.ok(!JSON.stringify(aiCalls[0]).includes("bí mật"), "không gửi ghi chú");
  assert.ok(!JSON.stringify(aiCalls[0]).includes("sk-test"), "khoá không nằm trong nội dung gửi");
  await call("POST", "ma-a", "A", AD);
  assert.equal(aiCalls.length, 1, "dùng lại kết quả đã lưu");
  assert.deepEqual((await call("GET", "ma-b", "B")).j.advice, {}, "người kia không thấy tư vấn");
  await call("POST", "ma-a", "A", { ...AD, again: true });
  assert.equal(aiCalls.length, 2);
  aiBad = true; r = await call("POST", "ma-a", "A", { ...AD, again: true }); aiBad = false;
  assert.equal(r.s, 502);
  assert.ok(r.j.error.includes("401") && r.j.error.includes("Incorrect API key") && !r.j.error.includes("abc123"), "báo nguyên nhân từ OpenAI nhưng che khoá");
  assert.equal(aiCalls[aiCalls.length - 1].max_completion_tokens, 1500);
  assert.equal(aiCalls[aiCalls.length - 1].temperature, undefined);
  for (let i = 0; i < 3; i++) await call("POST", "ma-a", "A", { ...AD, again: true });
  assert.equal((await call("POST", "ma-a", "A", { ...AD, again: true })).s, 429, "tối đa 5 lượt mỗi ngày");
  await call("POST", "ma-b", "B", { action: "setpref", ai: true });
  await call("POST", "ma-b", "B", { action: "checkin", date: day(-1), scores: { q1: 0 }, safety: "plan" });
  const before = aiCalls.length;
  assert.equal((await call("POST", "ma-b", "B", AD)).j.result.flag, true);
  assert.equal(aiCalls.length, before, "câu an toàn có nguy cơ thì không gọi AI");
  delete process.env.OPENAI_API_KEY;
  // thời tiết theo vị trí đã cài
  r = await call("GET", "ma-a", "A", undefined, { weather: "1" });
  assert.deepEqual(r.j, { loc: null });
  assert.equal((await call("POST", "ma-a", "A", { action: "setloc", q: " " })).s, 400);
  assert.equal((await call("POST", "ma-a", "A", { action: "setloc", q: "zzz" })).s, 404);
  r = await call("POST", "ma-a", "A", { action: "setloc", q: "Hà Nội" });
  assert.deepEqual(r.j.loc, { name: "Hà Nội, Việt Nam", lat: 21.024, lon: 105.841 });
  assert.equal((await call("GET", "ma-b", "B")).j.loc, null, "mỗi người một vị trí");
  r = await call("GET", "ma-a", "A", undefined, { weather: "1" });
  assert.deepEqual([r.j.temp, r.j.time, r.j.hi, r.j.rain, r.j.air.v, r.j.air.src], [22.4, "2026-12-10T13:45", 25, 30, 42, "Open-Meteo"]); // chưa có IQAIR_KEY
  await call("GET", "ma-a", "A", undefined, { weather: "1" });
  assert.equal(wxCalls.length, 1, "có bộ nhớ đệm 15 phút");
  process.env.IQAIR_KEY = "k"; wxCalls.length = 0;
  // module mới (cache trống): có IQAIR_KEY thì dùng AirVisual, lỗi thì rơi về Open-Meteo
  let c2 = load({ CODE_A: "ma-a", CODE_B: "ma-b" });
  await c2("POST", "ma-a", "A", { action: "setloc", q: "Hà Nội" });
  assert.deepEqual((await c2("GET", "ma-a", "A", undefined, { weather: "1" })).j.air, { v: 87, main: "p2", src: "IQAir" });
  assert.ok(aqCalls.some((x) => x.includes("key=k")));
  c2 = load({ CODE_A: "ma-a", CODE_B: "ma-b" }); iqFail = true;
  await c2("POST", "ma-a", "A", { action: "setloc", q: "Hà Nội" });
  assert.equal((await c2("GET", "ma-a", "A", undefined, { weather: "1" })).j.air.src, "Open-Meteo");
  // IQAir lỗi nhưng có OPENWEATHER_KEY: đổi PM2.5 sang AQI thang US
  process.env.OPENWEATHER_KEY = "o";
  for (const [pm, aqi] of [[35.4, 100], [12, 50], [0, 0], [55.5, 151], [900, 500]]) {
    owmPm = pm; c2 = load({ CODE_A: "ma-a", CODE_B: "ma-b" });
    await c2("POST", "ma-a", "A", { action: "setloc", q: "Hà Nội" });
    const air = (await c2("GET", "ma-a", "A", undefined, { weather: "1" })).j.air;
    assert.deepEqual([air.v, air.src], [aqi, "OpenWeatherMap"], "PM2.5 " + pm);
  }
  assert.ok(aqCalls.some((x) => x.includes("appid=o")));
  delete process.env.OPENWEATHER_KEY;
  iqFail = false; delete process.env.IQAIR_KEY;
  await call("POST", "ma-a", "A", { action: "setloc", q: "Hà Nội" });
  assert.equal((await call("POST", "ma-a", "A", { action: "clearloc" })).j.loc, null);

  // nhật ký khuyết điểm: riêng tư theo từng người
  const fl = { action: "addflaw", date: T, title: "Nói lớn tiếng", cat: "cx", freq: 2, sev: 3, lesson: "Hít thở trước", status: "open" };
  assert.equal((await call("POST", "ma-b", "B", { ...fl, title: " " })).s, 400);
  assert.equal((await call("POST", "ma-b", "B", { ...fl, freq: 5 })).s, 400);
  assert.equal((await call("POST", "ma-b", "B", { ...fl, sev: "2" })).s, 400);
  assert.equal((await call("POST", "ma-b", "B", { ...fl, date: day(1) })).s, 400);
  r = await call("POST", "ma-b", "B", { ...fl, freqOther: " 2 lần mỗi tuần ", pen: "Xin lỗi trực tiếp", title: "Có tần suất riêng", desc: " Tối qua mình về trễ " });
  assert.deepEqual([r.j.flaws[0].freqOther, r.j.flaws[0].pen, r.j.flaws[0].freq, r.j.flaws[0].desc], ["2 lần mỗi tuần", "Xin lỗi trực tiếp", 2, "Tối qua mình về trễ"]);
  await call("POST", "ma-b", "B", { action: "delflaw", id: r.j.flaws[0].id });
  r = await call("POST", "ma-b", "B", { ...fl, cat: "hack", status: "zzz" });
  assert.equal(r.s, 200);
  assert.equal(r.j.flaws.length, 1);
  assert.deepEqual([r.j.flaws[0].cat, r.j.flaws[0].status], ["kh", "open"]); // giá trị lạ về mặc định
  assert.equal((await call("GET", "ma-a", "A")).j.flaws.length, 0, "A không thấy nhật ký của B");
  const fid = r.j.flaws[0].id;
  assert.equal((await call("POST", "ma-a", "A", { action: "editflaw", id: fid, status: "fixed" })).s, 404);
  assert.equal((await call("POST", "ma-a", "A", { action: "delflaw", id: fid })).s, 404);
  r = await call("POST", "ma-b", "B", { action: "editflaw", id: fid, status: "fixed", lesson: "Dừng 5 giây", sev: 9 });
  assert.deepEqual([r.j.flaws[0].status, r.j.flaws[0].lesson, r.j.flaws[0].sev], ["fixed", "Dừng 5 giây", 3]); // sev lạ giữ nguyên
  await call("POST", "ma-b", "B", { action: "cleanday", date: day(-1) });
  r = await call("POST", "ma-b", "B", { action: "cleanday", date: day(-1) });
  assert.equal(r.j.flaws.filter((f) => f.clean).length, 1, "mỗi ngày chỉ một dấu không mắc lỗi");
  assert.equal((await call("POST", "ma-b", "B", { action: "editflaw", id: r.j.flaws.find((f) => f.clean).id, status: "fixed" })).s, 400);
  r = await call("POST", "ma-b", "B", { action: "delflaw", id: fid });
  assert.equal(r.j.flaws.length, 1);
  await call("POST", "ma-b", "B", { action: "delflaw", id: r.j.flaws[0].id });

  // sự kiện sắp tới: ai thêm thì người đó xoá
  const ev = { action: "addevent", title: "Đi Đà Lạt", date: day(10), note: "Anh đặt vé rồi" };
  assert.equal((await call("POST", "ma-b", "B", { ...ev, title: " " })).s, 400);
  assert.equal((await call("POST", "ma-b", "B", { ...ev, date: day(-1) })).s, 400);
  assert.equal((await call("POST", "ma-b", "B", { ...ev, date: "2026-13-40" })).s, 400);
  assert.equal((await call("POST", "ma-b", "B", { ...ev, time: "25:00" })).s, 400);
  assert.equal((await call("POST", "ma-b", "B", { ...ev, time: "7pm" })).s, 400);
  assert.equal((await call("POST", "ma-b", "B", { ...ev, date: day(0), time: "00:00" })).s, 400); // giờ đã qua trong hôm nay
  assert.equal((await call("POST", "ma-b", "B", { ...ev, title: "Có giờ", time: "19:30" })).s, 200);
  assert.equal((await call("GET", "ma-a", "A")).j.events.find((e) => e.title === "Có giờ").time, "19:30");
  await call("POST", "ma-b", "B", { action: "delevent", id: (await call("GET", "ma-a", "A")).j.events.find((e) => e.title === "Có giờ").id });
  r = await call("POST", "ma-b", "B", ev);
  assert.equal(r.s, 200);
  r = await call("GET", "ma-a", "A");
  assert.equal(r.j.events.length, 1);
  assert.equal(r.j.events[0].authorId, "B");
  assert.equal((await call("POST", "ma-a", "A", { action: "delevent", id: r.j.events[0].id })).s, 403);
  r = await call("POST", "ma-b", "B", { action: "delevent", id: r.j.events[0].id });
  assert.equal(r.j.events.length, 0);

  // đặt tên, tuỳ chọn tự chia sẻ, chỉnh câu hỏi
  r = await call("POST", "ma-a", "A", { action: "setnames", A: "Lan", B: "Minh" });
  assert.deepEqual((await call("GET", "ma-b", "B")).j.cfg.names, { A: "Lan", B: "Minh" });
  r = await call("POST", "ma-a", "A", { action: "setpref", autoShare: true, autoSafety: true });
  assert.deepEqual(r.j.pref, { autoShare: true, autoSafety: true, ai: false });
  assert.ok(!("autoShare" in ((await call("GET", "ma-b", "B")).j.pref || {})));
  const items = JSON.parse(JSON.stringify(ui().QUESTIONS));
  items[0].t = "Lo lắng (đã sửa)";
  items.splice(1, 0, { k: "cmoi", s: "Câu mới", t: "Câu mới", d: "", o: ["a", "b", "c", "d", "e"] });
  r = await call("POST", "ma-a", "A", { action: "setq", items });
  assert.equal(r.s, 200);
  assert.equal(r.j.cfg.items[0].t, "Lo lắng (đã sửa)");
  assert.equal(r.j.cfg.items.find((x) => x.k === "q4nhac").g, "hungthu");
  assert.equal((await call("POST", "ma-a", "A", { action: "checkin", date: T, scores: { cmoi: 4 } })).s, 200);
  assert.equal((await call("POST", "ma-a", "A", { action: "setq", items: items.filter((x) => x.k !== "safety") })).s, 400);
  assert.equal((await call("POST", "ma-a", "A", { action: "setq", items: items.map((x) => (x.k === "q1" ? { ...x, o: ["a", "b"] } : x)) })).s, 400);
  r = await call("POST", "ma-b", "B", { action: "resetq" });
  assert.equal(r.j.cfg.items, null);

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
  const m = new Function(pure + ";return{QUESTIONS,dayIdx,weekly,lowStretch,triggerCounts,add,aspects,metricOf,metricOptions,cheer,cheerText,trigOf,LOVE_MSGS,evCopy,daysTo,leftText,evAt,songTheme,advPayload,flawTitles,wheelData,flawLv,flawDayLevel,flawHeat,flawCheer,PEN,wmo,aqiInfo,wxTime,flawDays,flawWeekly,flawStats,FCAT,FSTAT,set q(v){QUESTIONS=v}}")();
  return m;
}
function uiTests(m) {
  const today = "2026-12-04";
  const scaleQs = m.QUESTIONS.filter((q) => q.o);
  // mọi câu thang điểm đều có đúng 5 mức; mã câu khớp với danh sách API chấp nhận
  assert.ok(scaleQs.every((q) => q.o.length === 5 && q.o.every((x) => x.trim())));
  const api = fs.readFileSync(path.join(__dirname, "api/ideas.js"), "utf8").match(/const QKEYS = (\[.*?\]);/)[1];
  assert.deepEqual(JSON.parse(api), scaleQs.map((q) => q.k));
  // g = mức "tốt" của mọi câu (0 tệ nhất, 4 tốt nhất)
  const mk = (date, g, triggers) => ({ date, triggers, scores: Object.fromEntries(scaleQs.map((q) => [q.k, g])) });
  const days = (from, n, g) => Array.from({ length: n }, (_, i) => mk(m.add(today, from - i), g));

  assert.equal(m.dayIdx(mk(today, 4)), 100);
  assert.equal(m.dayIdx(mk(today, 0)), 0);
  assert.equal(m.dayIdx(mk(today, 2)), 50);
  assert.equal(m.dayIdx({ date: today, scores: {} }), null);
  assert.equal(m.dayIdx({ date: today, scores: { q1: 4 } }), 100); // lo lắng: 4 là không lo lắng
  assert.equal(m.dayIdx({ date: today, scores: { q1: 0 } }), 0);
  // nhóm sở thích chỉ tính là một mặt: 6 sở thích = 0, lo lắng = 4 thì chỉ số 50, không bị kéo xuống
  const hs = Object.fromEntries(scaleQs.filter((q) => q.g === "hungthu").map((q) => [q.k, 0]));
  assert.equal(scaleQs.filter((q) => q.g === "hungthu").length, 6);
  assert.equal(m.dayIdx({ date: today, scores: { ...hs, q1: 4 } }), 50);
  assert.equal(m.metricOf({ scores: { q4nhac: 4, q4phim: 2 } }, "g:hungthu"), 75);
  assert.equal(m.metricOf({ scores: { q4nhac: 4 } }, "q4nhac"), 100);
  assert.equal(m.metricOf({ scores: {} }, "q1"), null);
  assert.ok(m.metricOptions().some((o) => o[0] === "g:hungthu") && m.metricOptions().some((o) => o[0] === "q6them"));

  let w = m.weekly([...days(0, 3, 3), ...days(-7, 3, 1)], today);
  assert.ok(w.ok && w.status === "up" && Math.round(w.delta) === 50);
  assert.ok(w.items.every((x) => x.status === "up") && w.items.every((x) => x.a.label));
  w = m.weekly([...days(0, 3, 1), ...days(-7, 3, 3)], today);
  assert.equal(w.status, "down");
  w = m.weekly([...days(0, 3, 2), ...days(-7, 3, 2)], today);
  assert.equal(w.status, "same");
  w = m.weekly([...days(0, 2, 3), ...days(-7, 3, 1)], today);
  assert.ok(!w.ok && w.status === "na");

  assert.equal(m.lowStretch(days(0, 7, 1), today), true);
  assert.equal(m.lowStretch(days(0, 6, 1), today), false);
  assert.equal(m.lowStretch(days(0, 7, 3), today), false);

  const tc = m.triggerCounts([mk(today, 2, ["work", "love"]), mk(m.add(today, -1), 2, ["work"]), { ...mk(m.add(today, -2), 2), trigger: "love" }, mk(m.add(today, -3), 2, ["none"])], today);
  assert.deepEqual(tc, [["work", 2], ["love", 2]]);
  assert.deepEqual(m.trigOf({ trigger: "work" }), ["work"]);

  // lời động viên
  let c = m.cheer([mk(today, 3)], today);
  assert.equal(c.status, "first");
  c = m.cheer([mk(m.add(today, -1), 1), mk(today, 3)], today);
  assert.equal(c.status, "up");
  assert.equal(c.gap, 1);
  assert.ok(m.cheerText(c).join(" ").includes("tốt hơn lần check-in hôm qua khoảng 50 điểm"));
  assert.ok(c.best);
  c = m.cheer([mk(m.add(today, -3), 3), mk(today, 1)], today);
  assert.equal(c.status, "down");
  assert.ok(m.cheerText(c).join(" ").includes("3 ngày trước"));
  c = m.cheer([mk(m.add(today, -1), 2), mk(today, 2)], today);
  assert.equal(c.status, "same");
  assert.equal(m.cheer([mk(today, 2)], m.add(today, -1)), null);
  c = m.cheer([{ date: today, scores: { q1: 4 }, safety: "plan" }], today);
  assert.ok(c.flagged && m.cheerText(c).length === 1);
  assert.equal(m.songTheme(null), "love");
  assert.equal(m.songTheme({ title: "Chuyến đi Đà Lạt" }), "summer");
  assert.equal(m.songTheme({ title: "Sinh nhật Ngan" }), "party");
  assert.equal(m.songTheme({ title: "Kỷ niệm 1 năm" }), "love");
  assert.equal(m.songTheme({ title: "Xem phim" }), "love");
  // thời tiết
  assert.deepEqual([m.wmo(0, true)[1], m.wmo(0, false)[0] !== m.wmo(0, true)[0], m.wmo(63, true)[1], m.wmo(999, true)[1]], ["Trời quang", true, "Có mưa", "Thời tiết"]);
  assert.deepEqual([50, 51, 150, 151, 301].map((v) => m.aqiInfo(v)[1]), [0, 1, 2, 3, 5]);
  assert.equal(m.wxTime("2026-12-10T13:45"), "13:45 10/12");
  assert.equal(m.wxTime(undefined), "");
  // danh sách lỗi để chọn lại
  const tt = (title, date, extra = {}) => ({ title, date, ...extra });
  assert.deepEqual(m.flawTitles([tt("Về trễ", "2026-12-01"), tt("nói lớn tiếng", "2026-12-02"), tt("Nói lớn tiếng", "2026-12-03"), { clean: true, date: "2026-12-04" }, tt("Quên báo", "2026-12-05")]), ["Nói lớn tiếng", "Quên báo", "Về trễ"]);
  assert.deepEqual(m.flawTitles([]), []);
  // bánh xe tâm trạng
  const ent = (date, v) => ({ date, scores: Object.fromEntries(m.QUESTIONS.filter((q) => q.k && q.type !== "multi").map((q) => [q.k, v])) });
  assert.equal(m.wheelData([ent(today, 2)], m.add(today, -3)), null);
  let wd = m.wheelData([ent(m.add(today, -1), 2), ent(today, 2)], today);
  assert.deepEqual([wd.items.length, wd.items[0].v, wd.items[0].avg, wd.hi, wd.lo, wd.hasPrev], [wd.items.length, 50, 50, [], [], true]);
  wd = m.wheelData([ent(m.add(today, -1), 1), ent(m.add(today, -9), 4), ent(today, 4)], today);
  assert.equal(wd.items[0].avg, 25, "chỉ lấy 7 ngày trước đó");
  assert.equal(wd.hi.length, wd.items.length, "cao hơn thường lệ ở mọi thành phần");
  assert.equal(m.wheelData([ent(today, 3)], today).hasPrev, false);
  const ap = m.advPayload([ent(m.add(today, -1), 1), ent(today, 3)], today, { work: "Công việc" });
  assert.ok(ap.items.length > 0 && ap.items.every((x) => x.v === 3 && x.a === 1));
  assert.equal(m.advPayload([ent(today, 3)], m.add(today, -5), {}), null);
  // heatmap nhật ký
  const hk = (sev, freq = 0, extra = {}) => ({ date: today, sev, freq, ...extra });
  assert.deepEqual([[], [{ clean: true, date: today }], [hk(0), hk(1)], [hk(0), hk(1), hk(0)], [hk(2)], [hk(2), hk(2)], [hk(1, 3)], [hk(2), hk(3)], [hk(4)], [hk(3), hk(0)]].map(m.flawDayLevel), [null, 0, 0, 1, 1, 2, 1, 3, 3, 3]);
  const hm = m.flawHeat([hk(3), hk(0, 0, { date: m.add(today, -1) }), { clean: true, date: m.add(today, -2) }, hk(2, 0, { date: m.add(today, -40) })], today);
  assert.deepEqual([hm.cells.length, hm.cells[29].lv, hm.cells[28].lv, hm.cells[27].lv, hm.cells[0].lv, hm.counts], [30, 3, 0, 0, null, [2, 0, 0, 1]]);
  // lời động viên nhật ký
  const ck = (fs, kind, fl) => m.flawCheer(fs, today, kind, fl);
  assert.equal(ck([hk(1)], "log").cat, "first");
  assert.equal(ck([hk(1), hk(1, 0, { date: m.add(today, -1) })], "log").cat, "log");
  assert.equal(ck([], "fixed").cat, "fixed");
  assert.equal(ck([{ clean: true, date: today }], "clean").cat, "clean");
  assert.equal(ck([0, 1, 2].map((i) => ({ clean: true, date: m.add(today, -i) })), "clean").cat, "streak");
  const bad = [...[0, 1, 2].map((i) => hk(4, 4, { date: m.add(today, -i) })), ...[7, 8, 9].map((i) => hk(0, 0, { date: m.add(today, -i) }))];
  assert.equal(ck(bad, "log").cat, "down");
  assert.equal(ck([...[0, 1, 2].map((i) => hk(0, 0, { date: m.add(today, -i) })), ...[7, 8, 9].map((i) => hk(4, 4, { date: m.add(today, -i) }))], "log").cat, "up");
  assert.equal(ck([hk(1)], "log", { pen: "Xin lỗi trực tiếp" }).pen, "Xin lỗi trực tiếp");
  assert.equal(ck([hk(1)], "log", { pen: m.PEN[0] }).pen, "", "Không có thì không nhắc hình phạt");
  // nhật ký khuyết điểm
  const F = (date, freq, sev, extra = {}) => ({ date, freq, sev, cat: "cx", status: "open", ...extra });
  let fd = m.flawDays([F(today, 4, 4), F(today, 0, 0), { date: m.add(today, -1), clean: true }, F(m.add(today, -2), 1, 1)]);
  assert.deepEqual(fd.map((x) => [x.date, x.v, x.n]), [[m.add(today, -2), 16, 1], [m.add(today, -1), 0, 0], [today, 100, 2]]); // tối đa 100
  const wk = (cur, prev) => [...[0, 1, 2].map((i) => F(m.add(today, -i), ...cur)), ...[7, 8, 9].map((i) => F(m.add(today, -i), ...prev))];
  let fw = m.flawWeekly(wk([0, 0], [3, 3]), today);
  assert.ok(fw.ok && fw.status === "up" && fw.delta < 0);
  assert.equal(m.flawWeekly(wk([3, 3], [0, 0]), today).status, "down");
  assert.equal(m.flawWeekly(wk([1, 1], [1, 1]), today).status, "same");
  assert.equal(m.flawWeekly([F(today, 0, 0), F(m.add(today, -8), 0, 0)], today).status, "na"); // chưa đủ 3 ngày mỗi tuần
  const fst = m.flawStats([F(today, 1, 1, { status: "fixed" }), F(today, 1, 1, { cat: "gt", status: "fixing" }), F(today, 1, 1), { date: today, clean: true }, F(m.add(today, -40), 1, 1)], today);
  assert.deepEqual([fst.total, fst.fixed, fst.fixing, fst.cats[0]], [4, 1, 1, ["cx", 2]]);
  const apiSrc = fs.readFileSync(path.join(__dirname, "api/ideas.js"), "utf8");
  assert.deepEqual(JSON.parse(apiSrc.match(/FCATS = (\[.*?\]), FSTATS/)[1]), m.FCAT.map((x) => x[0]));
  assert.deepEqual(JSON.parse(apiSrc.match(/FSTATS = (\[.*?\]);/)[1]), m.FSTAT.map((x) => x[0]));
  // đếm ngược sự kiện
  assert.equal(m.daysTo("2026-12-07", "2026-12-17"), 10);
  assert.equal(m.leftText(3 * 36e5 + 20 * 6e4), "3 giờ 20 phút");
  assert.equal(m.leftText(45 * 6e4 - 1000), "45 phút");
  assert.equal(m.leftText(-5), "0 phút");
  assert.equal(m.evAt({ date: "2026-12-07", time: "19:30" }).getHours(), 19);
  assert.equal(m.evAt({ date: "2026-12-07" }).getHours(), 0);
  assert.equal(m.evCopy(0, "X").kick, "Hôm nay rồi!");
  assert.equal(m.evCopy(1, "X").kick, "Chỉ còn 1 ngày!");
  assert.equal(m.evCopy(5, "X").kick, "Sắp tới rồi!");
  assert.equal(m.evCopy(20, "X").kick, "Đếm ngược nè");
  assert.equal(m.evCopy(90, "X").kick, "Một điều đẹp đang chờ");
  for (const n of [0, 1, 3, 10, 45]) for (let i = 0; i < 3; i++) assert.ok(m.evCopy(n + i, "Đà Lạt").text.includes("Đà Lạt") && (n + i === 0 || m.evCopy(n + i, "Đà Lạt").text.includes(String(n + i)) || n + i === 1));
  // lời nhắn theo bối cảnh
  const sc = (o, date = today, extra = {}) => ({ date, scores: Object.fromEntries(scaleQs.map((q) => [q.k, 3])), ...extra, ...(o ? { scores: { ...Object.fromEntries(scaleQs.map((q) => [q.k, 3])), ...o } } : {}) });
  assert.ok(Object.values(m.LOVE_MSGS).every((l) => l.length === 10 && l.every((x) => x.trim())));
  assert.equal(m.cheer([sc({ q1: 0 })], today).cat, "worry");
  assert.equal(m.cheer([sc({ q4tuonglai: 0 })], today).cat, "hope");
  assert.equal(m.cheer([sc({ q5: 1 })], today).cat, "joy");
  assert.equal(m.cheer([sc({ q9: 0 })], today).cat, "love");
  assert.equal(m.cheer([sc(null, today, { triggers: ["love"] })], today).cat, "love");
  assert.equal(m.cheer([sc({ q1: 1, q9: 1 })], today).cat === "worry" || m.cheer([sc({ q1: 1, q9: 1 })], today).cat === "love", true);
  assert.equal(m.cheer([sc({ q1: 1, q9: 1 })], today).msg, m.cheer([sc({ q1: 1, q9: 1 })], today).msg); // cùng ngày thì cùng lời nhắn
  assert.ok(m.LOVE_MSGS[m.cheer([sc(null)], today).cat].includes(m.cheer([sc(null)], today).msg));
  assert.ok(m.cheerText(m.cheer([sc({ q1: 0 })], today)).join(" ").includes(m.cheer([sc({ q1: 0 })], today).msg));
  // câu hỏi tuỳ chỉnh: thêm câu vào nhóm sở thích
  m.q = [...m.QUESTIONS, { k: "q4khac", s: "Vẽ", g: "hungthu", gl: "Hứng thú", t: "Vẽ", d: "", o: ["a", "b", "c", "d", "e"] }];
  assert.equal(m.aspects().find((a) => a.key === "g:hungthu").items.length, 7);
}

(async () => {
  await legacy();
  await secure();
  uiTests(ui());
  console.log("test.js: OK");
})().catch((e) => { console.error(e); process.exit(1); });

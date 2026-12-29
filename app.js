const $ = id => document.getElementById(id);
const SUPABASE_URL = "https://ocwvpdholoipjwinvslq.supabase.co";
const SUPABASE_KEY = "sb_publishable_-7K3jkcqV_7yy2LwnQwM9g_3Pkeyq8t";
const sb = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;
let currentUser = null;
const items = Array.isArray(window.JEOBAL_PRICES?.items) ? window.JEOBAL_PRICES.items : [];
const guide = window.JEOBAL_GUIDE || {};
const draftKey = "jeobal-item-drafts-v1";
let drafts = {};
const draftFor = name => Object.prototype.hasOwnProperty.call(drafts,name) ? drafts[name] : null;
const offers = {give: new Map(), receive: new Map()};
const format = n => new Intl.NumberFormat("ko-KR", {maximumFractionDigits: 3}).format(n);
const initials = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const pages = ["trade", "market", "board", "calculator"];
let side = "give", itemLimit = 24, marketLimit = 40, activeCategory = "전체";
let selectedGuide = null;
const displayName = name => draftFor(name)?.name || guide[name]?.name || name;
const displayValue = item => {
  const d = draftFor(item.name);
  return typeof d?.value === "number" && Number.isFinite(d.value) ? d.value : item.value;
};

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}
function normalize(s) { return s.toLowerCase().replace(/\s/g, ""); }
function consonants(s) {
  return Array.from(s, c => {
    const n = c.charCodeAt(0) - 0xac00;
    return n >= 0 && n <= 11171 ? initials[Math.floor(n / 588)] : c;
  }).join("");
}
function matches(item, query) {
  const q = normalize(query);
  return [item.name,displayName(item.name),...(guide[item.name]?.aliases || [])].some(name =>
    normalize(name).includes(q) || normalize(consonants(name)).includes(q));
}
function showPage() {
  const current = pages.includes(location.hash.slice(1)) ? location.hash.slice(1) : "trade";
  pages.forEach(p => $(p).hidden = p !== current);
  $("market-source").hidden = current === "calculator";
  document.querySelectorAll("[data-page]").forEach(a => {
    const active = a.dataset.page === current;
    a.classList.toggle("active", active);
    if (active) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  window.scrollTo(0, 0);
}
function art(name) {
  const box = el("span", "item-art");
  box.setAttribute("aria-hidden", "true");
  const shapes = [
    '<path d="M12 2 21 9 17 20 7 20 3 9Z"/><path d="m3 9 9 4 9-4M12 2v11l-5 7m5-7 5 7"/>',
    '<path d="M8 3h8v4l3 4v8l-3 2H8l-3-2v-8l3-4Z"/><path d="M8 7h8M6 13h12m-8 4h4"/>',
    '<path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z"/><path d="m12 8 3 5-3 4-3-4Z"/>'
  ];
  const index = Array.from(name).reduce((n,c) => n+c.charCodeAt(0),0) % shapes.length;
  box.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round">' + shapes[index] + '</svg>';
  return box;
}
function quantity(value) { return Math.max(1, Math.min(999999, Math.floor(Number(value) || 1))); }
function priceLabel(item) {
  const value = displayValue(item);
  return value == null ? "시세 미등록" : format(value) + " 강방";
}
function add(target, item, amount) {
  if (displayValue(item) == null) return;
  offers[target].set(item.name, Math.min(999999, (offers[target].get(item.name) || 0) + quantity(amount)));
  renderOffers();
}
function total(target) {
  let n = 0;
  offers[target].forEach((qty, name) => {
    const item = items.find(i => i.name === name);
    n += qty * (item ? displayValue(item) : 0);
  });
  return n;
}
function result() {
  const give = total("give"), receive = total("receive");
  $("give-total").textContent = format(give) + " 강방";
  $("receive-total").textContent = format(receive) + " 강방";
  if (!give || !receive) {
    $("verdict").textContent = "거래 대기";
    $("difference").textContent = "양쪽에 아이템을 추가하면 차이를 계산합니다.";
    return;
  }
  const diff = (receive-give)/give*100;
  $("verdict").textContent = diff > 10 ? "이득" : diff < -10 ? "손해" : "비슷한 거래";
  $("difference").textContent = "받는 가치 기준 " + (diff >= 0 ? "+" : "") + format(diff) + "% · 차이 " + format(Math.abs(receive-give)) + " 강방";
}
function renderOffers() {
  ["give", "receive"].forEach(target => {
    const list = $(target+"-list");
    list.replaceChildren();
    if (!offers[target].size) list.append(el("p","offer-empty","아직 추가한 아이템이 없습니다."));
    offers[target].forEach((qty, name) => {
      const row = el("div","offer-row"), input = el("input"), remove = el("button","remove","×");
      input.type = "number"; input.min = "1"; input.max = "999999"; input.value = qty;
      input.setAttribute("aria-label", name + " 수량");
      input.addEventListener("change", () => {
        input.value = quantity(input.value);
        offers[target].set(name, Number(input.value)); result();
      });
      remove.setAttribute("aria-label", name + " 삭제");
      remove.addEventListener("click", () => {offers[target].delete(name); renderOffers();});
      row.append(el("span","",displayName(name)),input,remove); list.append(row);
    });
  });
  result();
}
function sorted(list, mode) {
  return list.sort((a,b) => (mode !== "name" && (displayValue(a) == null || displayValue(b) == null))
    ? (displayValue(a) == null ? 1 : 0) - (displayValue(b) == null ? 1 : 0)
    : mode === "high" ? displayValue(b)-displayValue(a) : mode === "low" ? displayValue(a)-displayValue(b) : a.name.localeCompare(b.name,"ko"));
}
let sectionFilter = "";
function belongsTo(item, category) {
  return category === "전체" || itemCategory(item) === category ||
    (guide[item.name]?.groups || []).some(g => g.startsWith(category + " · "));
}
function renderSectionFilter() {
  const select = $("section-filter");
  if (!select) return;
  const sections = [...new Set(items.filter(i => belongsTo(i, activeCategory))
    .flatMap(i => guide[i.name]?.groups || [itemCategory(i) + " · " + (guide[i.name]?.section || "기타")])
    .filter(s => activeCategory === "전체" || s.startsWith(activeCategory + " · ")))];
  select.replaceChildren(new Option("전체 세부 분류", ""));
  sections.forEach(s => select.append(new Option(s, s)));
  select.value = sectionFilter;
  if (select.value !== sectionFilter) { sectionFilter = ""; select.value = ""; }
}
function itemCategory(item) {
  return guide[item.name]?.category || "기타";
}
function renderCategoryButtons() {
  const wrap = $("cat-filter");
  if (!wrap) return;
  const cats = ["전체", ...new Set(items.flatMap(i => [itemCategory(i), ...(guide[i.name]?.groups || []).map(g => g.split(" · ")[0])]))].filter(Boolean);
  wrap.replaceChildren();
  renderSectionFilter();
  cats.forEach(cat => {
    const btn = el("button", "cat-btn", cat);
    btn.type = "button";
    btn.setAttribute("aria-pressed", String(cat === activeCategory));
    btn.addEventListener("click", () => {
      activeCategory = cat;
      sectionFilter = "";
      itemLimit = 24;
      renderCategoryButtons();
      renderItems();
    });
    wrap.append(btn);
  });
}
function renderItems() {
  const list = items.filter(i => belongsTo(i, activeCategory) &&
    (!sectionFilter || (guide[i.name]?.groups || [itemCategory(i) + " · " + (guide[i.name]?.section || "기타")]).includes(sectionFilter)) &&
    matches(i,$("search").value)).sort((a,b) => items.indexOf(a) - items.indexOf(b));
  const grid = $("items"); grid.replaceChildren();
  list.slice(0,itemLimit).forEach(item => {
    const card = el("div","item-card"), button = el("button","item-add"), info = el("span","item-info");
    info.append(el("b","",displayName(item.name)),el("small","",priceLabel(item)));
    button.type = "button";
    button.title = item.priceText || priceLabel(item);
    button.disabled = displayValue(item) == null;
    if (button.disabled) button.title = "정보에서 시세를 등록한 뒤 비교할 수 있습니다.";
    button.append(art(item.name),info,el("span","plus","+"));
    button.addEventListener("click", () => {
      add(side,item,$("qty").value);
      button.lastChild.textContent = "✓";
      setTimeout(() => {button.lastChild.textContent = "+";}, 900);
    });
    const more = el("button","item-info-button","정보");
    more.type = "button";
    more.setAttribute("aria-label",displayName(item.name)+" 정보");
    more.addEventListener("click",() => openGuide(item));
    card.append(button,more); grid.append(card);
  });
  $("no-results").hidden = !!list.length || !items.length;
  $("more").hidden = list.length <= itemLimit;
  $("more").textContent = "더 보기 (" + Math.min(itemLimit,list.length) + " / " + list.length + ")";
}
function renderMarket() {
  const list = sorted(items.filter(i => matches(i,$("market-search").value)), $("sort").value);
  const container = $("market-list"); container.replaceChildren();
  if (!list.length) container.append(el("p","empty","검색 결과가 없습니다."));
  list.slice(0,marketLimit).forEach(item => {
    const row = el("div","market-row"), button = el("button","","비교");
    button.disabled = displayValue(item) == null;
    button.addEventListener("click", () => {
      add("give",item,1); location.hash = "trade";
    });
    const info = el("button","","정보");
    info.addEventListener("click",() => openGuide(item));
    row.append(art(item.name),el("b","",displayName(item.name)),el("strong","",priceLabel(item)),info,button);
    container.append(row);
  });
  $("market-more").hidden = list.length <= marketLimit;
}
function describe(g) {
  if (g.description) return g.description;
  let sentence = "";
  if (g.category === "무기") sentence = [g.world,g.type].filter(Boolean).join(" · ")+" 계열 장비입니다.";
  else if (g.category === "스킬") {
    sentence = [g.type, g.mana && "마나 "+g.mana, g.cooldown && "재사용 "+g.cooldown].filter(Boolean).join(" · ")+" 스킬입니다.";
    if (g.effectTags?.length) sentence += " 확인된 효과 분류는 "+g.effectTags.join(", ")+"입니다.";
  } else if (g.category === "마나코어 재료") sentence = "마나코어에 넣어 경험치를 얻는 데 쓰이는 재료입니다.";
  else if (g.category === "전리품") sentence = "게임에서 획득하는 전리품입니다.";
  else if (g.category === "스킨") sentence = "외형에 관련된 스킨 항목입니다.";
  else sentence = g.category+" 분류의 거래 항목입니다.";
  if (g.uses?.length) sentence += " 제작에 쓰이는 예로 "+g.uses.join(", ")+" 등이 있습니다.";
  return sentence;
}
function openGuide(item) {
  selectedGuide = item;
  const g = guide[item.name] || {name:item.name,category:"분류 확인 중",unverified:true};
  $("guide-title").textContent = displayName(item.name);
  $("guide-category").textContent = [g.category, g.section].filter(Boolean).join(" · ");
  const body = $("guide-body"); body.replaceChildren();
  function block(title) {
    const section = el("section","guide-block");
    section.append(el("h3","",title)); body.append(section); return section;
  }
  const desc = block("아이템 설명");
  desc.append(el("p","",draftFor(item.name)?.description || describe(g)));
  if (g.unverified) desc.append(el("p","","정식 명칭과 획득처는 아직 대조하지 못했습니다."));
  if (g.drops?.length) {
    const drops = block("획득처 · 몬스터");
    const list = el("ul");
    g.drops.forEach(d => {
      const line = el("li");
      line.append(el("p","",d.mob+" · "+(d.method ? d.method+" 시 " : "")+d.chance+(d.quantity ? " · "+d.quantity : "")));
      const area = d.areas?.map(a => a.area+" ("+a.level+")").join(", ");
      line.append(el("p","",area ? "위키에 언급된 지역 · "+area : "지역 · 확인 중"));
      line.append(el("p","",d.timing?.length ? "등장 간격 · "+d.timing.join(", ") : "등장 간격 · 확인 중"));
      list.append(line);
    });
    drops.append(list);
  } else if (g.conditional) {
    block("획득 조건").append(el("p","","별도의 획득 조건이 있습니다. 아래 위키에서 상세 조건을 확인하세요."));
  }
  if (g.recipe?.length) {
    const recipe = block("제작 재료"), list = el("ul");
    g.recipe.forEach(r => list.append(el("li","",r.name+" · "+r.qty)));
    recipe.append(list);
  }
  if (g.recipeUses?.length) block("제작에 사용").append(el("p","",g.recipeUses.join(", ")));
  if (!g.drops?.length && !g.recipe?.length && !g.conditional)
    block("획득 정보").append(el("p","","획득 장소와 시점은 확인 중입니다."));
  const refs = block("자료 확인");
  const links = [[g.source || "https://weve.wiki/w/제목 없는 RPG 게임/아이템","위브위키 아이템 문서"],
    ["https://weve.wiki/w/제목 없는 RPG 게임/사냥터 목록","사냥터 목록"]];
  links.forEach(([url,label]) => {
    const a = el("a","",label+" ↗"); a.href=url; a.target="_blank"; a.rel="noopener"; refs.append(a,document.createTextNode(" · "));
  });
  $("item-guide").showModal();
}
const DEV_PASS = "033230";
const devUnlockKey = "jeobal-dev-unlocked";
function isDevUnlocked() {
  return sessionStorage.getItem(devUnlockKey) === "1";
}
function ensureDevAccess() {
  if (isDevUnlocked()) return true;
  const input = window.prompt("개발자 비밀번호를 입력하세요.");
  if (input === null) return false;
  if (input !== DEV_PASS) {
    window.alert("비밀번호가 올바르지 않습니다.");
    return false;
  }
  sessionStorage.setItem(devUnlockKey, "1");
  return true;
}
function editSelected() {
  if (!selectedGuide || !ensureDevAccess()) return;
  const g = guide[selectedGuide.name] || {name:selectedGuide.name,category:"분류 확인 중"};
  $("edit-name").value = displayName(selectedGuide.name);
  $("edit-value").value = displayValue(selectedGuide);
  $("edit-description").value = draftFor(selectedGuide.name)?.description ?? describe(g);
  $("edit-message").textContent = "";
  $("item-guide").close(); $("edit-dialog").showModal();
}
async function saveDraft(reset) {
  if (!selectedGuide || !isDevUnlocked()) return;
  const key = selectedGuide.name, name = $("edit-name").value.trim(), value = Number($("edit-value").value);
  if (!reset && !name) { $("edit-message").textContent = "이름을 입력해 주세요."; return; }
  if (!reset && (!Number.isFinite(value) || value < 0)) { $("edit-message").textContent = "올바른 시세(0 이상 숫자)를 입력해 주세요."; return; }
  const message = $("edit-message");
  if (!sb) { message.textContent = "공유 서버에 연결할 수 없습니다. 다시 시도해 주세요."; return; }
  message.textContent = "공유 서버에 저장하는 중입니다.";
  try {
    const description = $("edit-description").value.trim();
    const result = reset
      ? await sb.from("item_overrides").delete().eq("item_key", key)
      : await sb.from("item_overrides").upsert({item_key:key, name, value, description, updated_at:new Date().toISOString()});
    if (result.error) throw result.error;
    if (reset) delete drafts[key];
    else drafts[key] = {name, value, description};
    $("edit-dialog").close(); renderItems(); renderMarket(); renderOffers(); openGuide(selectedGuide);
  } catch (_) {
    message.textContent = "공유 서버에 저장하지 못했습니다. 변경 내용은 아직 공개되지 않았습니다.";
  }
}
const boardKey = "jeobal-board-v1";
const localBoardKey = "jeobal-board-local-v2";
let boardPosts = [], localBoardPosts = [], boardLoadSequence = 0;
const replyDrafts = new Map(), openThreads = new Set();
try {
  const previous = JSON.parse(localStorage.getItem(boardKey) || "[]");
  const saved = JSON.parse(localStorage.getItem(localBoardKey) || "null");
  localBoardPosts = Array.isArray(saved) ? saved : (Array.isArray(previous) ? previous.filter(p => typeof p.createdAt === "number" && Number(p.id) > 1000000000000) : []);
} catch (_) {}
function saveBoard() {
  try { localStorage.setItem(localBoardKey, JSON.stringify(localBoardPosts)); } catch (_) {}
}
function boardStatus(message, kind = "") {
  const status = $("board-status");
  if (status) { status.textContent = message; status.dataset.kind = kind; }
}
function normalizeReplies(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    try { const parsed = JSON.parse(value); return Array.isArray(parsed) ? parsed : []; } catch (_) {}
  }
  return [];
}
function remotePost(r) {
  return {id:r.id, type:r.type, nick:r.author_name, item:r.item_name,
    price:Number(r.price), note:r.note || "", replies:normalizeReplies(r.replies), createdAt:r.created_at};
}
function renderBoard() {
  const list = $("board-list");
  if (!list) return;
  list.replaceChildren();
  const posts = [...boardPosts, ...localBoardPosts.map(p => ({...p, localOnly:true}))];
  if (!posts.length) {
    list.append(el("p", "empty", "등록된 거래 글이 없습니다."));
    return;
  }
  posts.forEach(post => {
    const key = String(post.id);
    const card = el("article", "board-card"), head = el("div", "board-head");
    head.append(el("span", "board-badge " + (post.type === "buy" ? "buy" : "sell"), post.type === "buy" ? "삽니다" : "팝니다"),
      el("strong", "", post.item), el("span", "board-price", format(post.price) + " 강방"));
    card.append(head, el("p", "board-meta", post.nick + " · " + new Date(post.createdAt).toLocaleString("ko-KR")));
    if (post.note) card.append(el("p", "board-note", post.note));
    if (post.localOnly) {
      card.append(el("p", "board-meta", "이 브라우저에만 남은 글입니다."));
      const publish = el("button", "text-button", "공개 다시 올리기");
      publish.type = "button";
      publish.addEventListener("click", async () => {
        publish.disabled = true;
        const ok = await publishBoardPost({type:post.type, author_name:post.nick, item_name:post.item,
          price:post.price, note:post.note || "", replies:normalizeReplies(post.replies)});
        if (ok) { localBoardPosts = localBoardPosts.filter(p => String(p.id) !== key); saveBoard(); renderBoard(); }
        else publish.disabled = false;
      });
      card.append(publish); list.append(card); return;
    }
    const editPrice = el("button", "text-button", "가격 변경");
    editPrice.type = "button";
    editPrice.addEventListener("click", async () => {
      const input = window.prompt("새 희망 가격(강방)을 입력하세요.", String(post.price));
      if (input === null) return;
      const price = Number(input);
      if (!input.trim() || !Number.isFinite(price) || price < 0) return;
      try {
        const {error} = await sb.from("trade_posts").update({price}).eq("id", post.id);
        if (error) throw error;
        await loadRemoteBoard();
      } catch (_) { boardStatus("가격 변경을 저장하지 못했습니다.", "error"); }
    });
    head.append(editPrice);
    const thread = el("details", "board-thread");
    thread.open = openThreads.has(key);
    thread.addEventListener("toggle", () => {
      if (thread.open) openThreads.add(key); else openThreads.delete(key);
    });
    thread.append(el("summary", "", "채팅 " + post.replies.length + "개"));
    const replies = el("div", "board-replies");
    post.replies.forEach(r => {
      const row = el("div", "board-reply");
      row.append(el("strong", "", String(r.nick || "익명")), el("p", "", String(r.message || "")));
      replies.append(row);
    });
    thread.append(replies);
    const form = el("form", "board-reply-form");
    const nick = el("input"), message = el("input"), submit = el("button", "", "채팅 보내기");
    nick.placeholder = "닉네임"; nick.maxLength = 20; nick.required = true;
    message.placeholder = "이 글에 채팅 남기기"; message.maxLength = 300; message.required = true;
    submit.type = "submit";
    const draft = replyDrafts.get(key) || {};
    nick.value = draft.nick || ""; message.value = draft.message || "";
    const remember = () => replyDrafts.set(key, {nick:nick.value, message:message.value});
    nick.addEventListener("input", remember); message.addEventListener("input", remember);
    const feedback = el("p", "board-feedback");
    feedback.setAttribute("role", "status");
    form.append(nick, message, submit, feedback);
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const author = nick.value.trim(), body = message.value.trim();
      if (!author || !body) return;
      remember(); submit.disabled = true;
      feedback.textContent = "보내는 중입니다.";
      const ok = await sendBoardReply(post.id, {nick:author, message:body, createdAt:Date.now()});
      if (ok) {
        replyDrafts.set(key, {nick:author, message:""});
        openThreads.add(key); renderBoard(); await loadRemoteBoard();
      } else { submit.disabled = false; feedback.textContent = "채팅을 저장하지 못했습니다. 다시 시도해 주세요."; }
    });
    thread.append(form); card.append(thread); list.append(card);
  });
}
async function publishBoardPost(post) {
  if (!sb) { boardStatus("공유 서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.", "error"); return false; }
  try {
    const {data, error} = await sb.from("trade_posts").insert({...post, user_id:currentUser?.id || null}).select().single();
    if (error || !data) throw error || new Error("No post returned");
    ++boardLoadSequence;
    const entry = remotePost(data);
    boardPosts = [entry, ...boardPosts.filter(p => p.id !== entry.id)];
    renderBoard(); boardStatus("거래 글이 공개되었습니다.", "ok");
    return true;
  } catch (_) {
    boardStatus("거래 글을 공개하지 못했습니다. 입력 내용은 유지됩니다. 서버 연결 또는 저장 설정을 확인해 주세요.", "error");
    return false;
  }
}
async function sendBoardReply(id, reply) {
  if (!sb) { boardStatus("공유 서버에 연결할 수 없습니다.", "error"); return false; }
  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      const {data:row, error:readError} = await sb.from("trade_posts").select("replies").eq("id", id).single();
      if (readError || !row) throw readError || new Error("Post missing");
      const next = [...normalizeReplies(row.replies), reply];
      let update = sb.from("trade_posts").update({replies:next}).eq("id", id);
      update = row.replies == null ? update.is("replies", null) : update.eq("replies", JSON.stringify(row.replies));
      const {data, error} = await update.select("id,replies").maybeSingle();
      if (error) throw error;
      if (data) {
        ++boardLoadSequence;
        const post = boardPosts.find(p => p.id === id);
        if (post) post.replies = normalizeReplies(data.replies);
        boardStatus("채팅을 보냈습니다.", "ok"); return true;
      }
    }
  } catch (_) {}
  boardStatus("채팅을 저장하지 못했습니다. 입력 내용을 확인하고 다시 시도해 주세요.", "error");
  return false;
}

function updateAuthUI() {
  const discordBtn = $("login-discord"), googleBtn = $("login-google"), userEl = $("auth-user"), logoutBtn = $("logout-btn");
  if (!discordBtn) return;
  const loggedIn = !!currentUser;
  discordBtn.hidden = loggedIn;
  googleBtn.hidden = loggedIn;
  userEl.hidden = !loggedIn;
  logoutBtn.hidden = !loggedIn;
  if (loggedIn) {
    const label = currentUser.user_metadata?.full_name || currentUser.user_metadata?.name || currentUser.email || "사용자";
    userEl.textContent = label;
    if ($("board-nick") && !$("board-nick").value) $("board-nick").value = label.slice(0, 20);
  }
}
async function loadRemoteOverrides() {
  if (!sb) return;
  const { data, error } = await sb.from("item_overrides").select("*");
  if (error || !Array.isArray(data)) return;
  const merged = {};
  data.forEach(row => {
    merged[row.item_key] = { name: row.name, value: Number(row.value), description: row.description || "" };
  });
  drafts = merged;
  renderItems(); renderMarket(); renderOffers();
}
async function loadRemoteBoard() {
  if (!sb) {
    boardStatus("공유 서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요.", "error");
    renderBoard();
    return;
  }
  const sequence = ++boardLoadSequence;
  try {
    const {data, error} = await sb.from("trade_posts").select("*").order("created_at", {ascending:false}).limit(100);
    if (error || !Array.isArray(data)) throw error || new Error("Invalid response");
    if (sequence !== boardLoadSequence) return;
    const next = data.map(remotePost);
    if (JSON.stringify(next) !== JSON.stringify(boardPosts)) {
      boardPosts = next;
      renderBoard();
    }
    boardStatus("공유 거래 글 " + boardPosts.length + "개 · 자동 새로고침 중", "ok");
  } catch (error) {
    if (sequence !== boardLoadSequence) return;
    const code = /^[A-Z0-9_]{2,20}$/.test(String(error?.code || "")) ? String(error.code) : "";
    const network = /fetch|network|connection/i.test(String(error?.message || ""));
    boardStatus(network ? "거래 서버에 연결하지 못했습니다. 다시 불러오기를 눌러 주세요."
      : "거래 글을 불러오지 못했습니다." + (code ? " 오류 코드 " + code : "") + " 다시 불러오기를 눌러 주세요.", "error");
    renderBoard();
  }
}

function initSupabase() {
  if (!sb) { loadRemoteBoard(); return; }
  $("login-discord")?.addEventListener("click", () => sb.auth.signInWithOAuth({ provider: "discord", options: { redirectTo: location.href.split("#")[0] } }));
  $("login-google")?.addEventListener("click", () => sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.href.split("#")[0] } }));
  $("logout-btn")?.addEventListener("click", async () => { await sb.auth.signOut(); currentUser = null; updateAuthUI(); });
  sb.auth.getSession().then(({ data }) => { currentUser = data?.session?.user || null; updateAuthUI(); });
  sb.auth.onAuthStateChange((_event, session) => { currentUser = session?.user || null; updateAuthUI(); });
  loadRemoteOverrides();
  loadRemoteBoard();
  sb.channel("jeobal-realtime")
    .on("postgres_changes", { event: "*", schema: "public", table: "item_overrides" }, () => loadRemoteOverrides())
    .on("postgres_changes", { event: "*", schema: "public", table: "trade_posts" }, () => loadRemoteBoard())
    .subscribe();
}

function start() {
  showPage(); window.addEventListener("hashchange",showPage);
  if (!items.length) $("load-error").hidden = false;
  $("count").textContent = items.length ? "시세 " + format(items.length) + "종" : "시세 자료 없음";
  const date = window.JEOBAL_PRICES?.fetchedAt;
  if (date) $("updated").textContent = "자료 확인 " + new Intl.DateTimeFormat("ko-KR", {
    timeZone:"Asia/Seoul",month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"
  }).format(new Date(date));
  document.querySelectorAll("[data-side]").forEach(button => button.addEventListener("click", () => {
    side = button.dataset.side;
    document.querySelectorAll("[data-side]").forEach(b => b.setAttribute("aria-pressed",String(b === button)));
  }));
  $("search").addEventListener("input", () => {itemLimit = 24; renderItems();});
  $("market-search").addEventListener("input", () => {marketLimit = 40; renderMarket();});
  $("sort").addEventListener("change", () => {marketLimit = 40; renderMarket();});
  $("more").addEventListener("click", () => {itemLimit += 24; renderItems();});
  $("market-more").addEventListener("click", () => {marketLimit += 40; renderMarket();});
  $("clear").addEventListener("click", () => {offers.give.clear(); offers.receive.clear(); renderOffers();});
  $("guide-close").addEventListener("click",() => $("item-guide").close());
  $("guide-edit").addEventListener("click",editSelected);
  $("edit-close").addEventListener("click",() => $("edit-dialog").close());
  $("edit-reset").addEventListener("click",() => saveDraft(true));
  $("edit-form").addEventListener("submit",event => { event.preventDefault(); saveDraft(false); });
  $("guide-add").addEventListener("click",() => {
    if (selectedGuide) add(side,selectedGuide,$("qty").value);
    $("item-guide").close(); location.hash = "trade";
  });
  $("board-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const form = $("board-form"), button = form.querySelector('[type="submit"]');
    const price = Number($("board-price").value);
    const nick = $("board-nick").value.trim(), item = $("board-item").value.trim();
    if (!nick || !item || !Number.isFinite(price) || price < 0) return;
    const post = {type:$("board-type").value, author_name:nick, item_name:item,
      price, note:$("board-note").value.trim(), replies:[]};
    if (button) button.disabled = true;
    boardStatus("거래 글을 올리는 중입니다.");
    const ok = await publishBoardPost(post);
    if (ok) form.reset();
    if (button) button.disabled = false;
  });
  $("board-refresh")?.addEventListener("click", loadRemoteBoard);
  setInterval(() => { if (!document.hidden) loadRemoteOverrides(); }, 30000);
  setInterval(() => {
    if (!document.hidden && location.hash === "#board") loadRemoteBoard();
  }, 20000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && location.hash === "#board") loadRemoteBoard();
  });

  $("section-filter")?.addEventListener("change", event => {
    sectionFilter = event.target.value; itemLimit = 24; renderItems();
  });
  renderCategoryButtons();
  renderItems(); renderMarket(); renderOffers(); renderBoard();
  initSupabase();
}
start();

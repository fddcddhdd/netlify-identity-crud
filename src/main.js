import { getUser, handleAuthCallback, login, logout, signup } from "@netlify/identity";
import "./styles.css";

const app = document.querySelector("#app");

const state = {
  identityUser: null,
  currentUser: null,
  games: [],
  records: [],
  editingGameId: null,
  editingRecordId: null,
  gameFilter: "",
  difficultyFilter: "all"
};

const escapeHtml = (value = "") =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

const showMessage = (message, isError = false) => {
  const area = document.querySelector("#message");
  if (!area) return;
  area.hidden = false;
  area.textContent = message;
  area.className = isError ? "message error" : "message success";
};

const hideMessage = () => {
  const area = document.querySelector("#message");
  if (!area) return;
  area.hidden = true;
  area.textContent = "";
};

const formatDate = (value) => {
  if (!value) return "-";
  return new Date(value).toLocaleString("ja-JP");
};

const isAdmin = () => Boolean(state.currentUser?.isAdmin);
const isLoggedIn = () => Boolean(state.currentUser);

const authHeaders = async () => {
  if (!state.identityUser?.jwt) return {};
  const token = await state.identityUser.jwt();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const api = async (path, options = {}) => {
  const headers = {
    "Content-Type": "application/json",
    ...(await authHeaders()),
    ...(options.headers ?? {})
  };

  const response = await fetch(path, {
    credentials: "same-origin",
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error ?? "API通信に失敗しました。");
  }
  return data;
};

const loadMe = async () => {
  state.identityUser = await getUser();
  const data = await api("/.netlify/functions/me").catch(() => ({ user: null }));
  state.currentUser = data.user ?? null;
};

const loadGames = async () => {
  const data = await api("/.netlify/functions/games");
  state.games = data.games ?? [];
};

const loadRecords = async () => {
  if (!isLoggedIn()) {
    state.records = [];
    return;
  }
  const data = await api("/.netlify/functions/records");
  state.records = data.records ?? [];
};

const loadAll = async () => {
  await loadMe();
  await loadGames();
  await loadRecords();
};

const filteredGames = () => {
  const keyword = state.gameFilter.trim().toLowerCase();
  return state.games.filter((game) => {
    const text = [game.title, game.category, game.summary, ...(game.tags ?? [])].join(" ").toLowerCase();
    const keywordOk = !keyword || text.includes(keyword);
    const difficultyOk = state.difficultyFilter === "all" || game.difficulty === state.difficultyFilter;
    return keywordOk && difficultyOk;
  });
};

const recordForGame = (gameId) => state.records.find((record) => record.gameId === gameId);

const gameOptionsHtml = (selectedId = "") =>
  state.games
    .map(
      (game) =>
        `<option value="${escapeHtml(game.id)}" ${game.id === selectedId ? "selected" : ""}>${escapeHtml(game.title)}</option>`
    )
    .join("");

const renderShell = () => {
  app.innerHTML = `
    <header class="hero">
      <p class="eyebrow">NETLIFY IDENTITY + FUNCTIONS + BLOBS</p>
      <h1>ボードゲーム一覧管理</h1>
      <p class="lead">未ログインでもゲーム一覧を見られます。一般ユーザは自分の記録を管理し、管理ユーザはゲーム一覧を編集できます。</p>
    </header>

    <div id="message" class="message" hidden></div>

    <section id="auth-area" class="card"></section>

    <section class="toolbar card">
      <div>
        <label>キーワード検索</label>
        <input id="game-filter" type="search" value="${escapeHtml(state.gameFilter)}" placeholder="例：初心者、交渉、カタン" />
      </div>
      <div>
        <label>難易度</label>
        <select id="difficulty-filter">
          <option value="all" ${state.difficultyFilter === "all" ? "selected" : ""}>すべて</option>
          <option value="初級" ${state.difficultyFilter === "初級" ? "selected" : ""}>初級</option>
          <option value="中級" ${state.difficultyFilter === "中級" ? "selected" : ""}>中級</option>
          <option value="上級" ${state.difficultyFilter === "上級" ? "selected" : ""}>上級</option>
        </select>
      </div>
      <button id="reload-button" type="button" class="secondary">再読み込み</button>
    </section>

    <main class="layout">
      <section class="main-column">
        <div class="section-title">
          <h2>ゲーム一覧</h2>
          <span>${state.games.length}件登録済み</span>
        </div>
        <div id="games-area" class="game-grid"></div>
      </section>

      <aside class="side-column">
        <section id="record-area" class="card"></section>
        <section id="admin-area" class="card" ${isAdmin() ? "" : "hidden"}></section>
      </aside>
    </main>
  `;

  renderAuth();
  renderGames();
  renderRecordArea();
  renderAdminArea();
  bindShellEvents();
};

const renderAuth = () => {
  const authArea = document.querySelector("#auth-area");

  if (isLoggedIn()) {
    const roles = state.currentUser.roles?.length ? state.currentUser.roles.join(", ") : "roleなし";
    authArea.innerHTML = `
      <div class="user-bar">
        <div>
          <strong>${escapeHtml(state.currentUser.email)}</strong>
          <span class="badge ${isAdmin() ? "admin" : ""}">${isAdmin() ? "管理ユーザ" : "一般ユーザ"}</span>
          <p class="muted">roles: ${escapeHtml(roles)}</p>
        </div>
        <button id="logout-button" type="button" class="secondary">ログアウト</button>
      </div>
    `;
    document.querySelector("#logout-button").addEventListener("click", async () => {
      await logout();
      state.currentUser = null;
      state.identityUser = null;
      state.records = [];
      showMessage("ログアウトしました。");
      renderShell();
    });
    return;
  }

  authArea.innerHTML = `
    <div class="auth-grid">
      <form id="login-form" class="stack">
        <h2>ログイン</h2>
        <label>メールアドレス<input name="email" type="email" autocomplete="email" required /></label>
        <label>パスワード<input name="password" type="password" autocomplete="current-password" required /></label>
        <button type="submit">ログイン</button>
      </form>
      <form id="signup-form" class="stack">
        <h2>新規登録</h2>
        <label>名前<input name="name" type="text" autocomplete="name" /></label>
        <label>メールアドレス<input name="email" type="email" autocomplete="email" required /></label>
        <label>パスワード<input name="password" type="password" autocomplete="new-password" minlength="8" required /></label>
        <button type="submit">登録する</button>
        <p class="muted">確認メールを有効にしている場合は、メール確認後にログインできます。</p>
      </form>
    </div>
  `;

  document.querySelector("#login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    hideMessage();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      await login(form.get("email"), form.get("password"));
      await loadAll();
      showMessage("ログインしました。");
      renderShell();
    } catch (error) {
      showMessage(error.message, true);
    }
  });

  document.querySelector("#signup-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    hideMessage();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      await signup(form.get("email"), form.get("password"), {
        full_name: form.get("name") || undefined
      });
      formElement.reset();
      showMessage("登録しました。確認メールが届く設定の場合は、メール内のリンクを開いてからログインしてください。");
    } catch (error) {
      showMessage(error.message, true);
    }
  });
};

const renderGames = () => {
  const gamesArea = document.querySelector("#games-area");
  const games = filteredGames();

  if (!games.length) {
    gamesArea.innerHTML = `<p class="muted">条件に合うゲームがありません。</p>`;
    return;
  }

  gamesArea.innerHTML = games
    .map((game) => {
      const record = recordForGame(game.id);
      const recordBadge = record
        ? `<span class="badge">${record.status === "played" ? "遊んだ" : "遊びたい"}${record.rating ? ` ★${record.rating}` : ""}</span>`
        : "";
      const tags = (game.tags ?? []).map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("");
      const adminActions = isAdmin()
        ? `
          <div class="item-actions">
            <button class="small secondary" data-game-action="edit" data-id="${escapeHtml(game.id)}">編集</button>
            <button class="small danger" data-game-action="delete" data-id="${escapeHtml(game.id)}">削除</button>
          </div>
        `
        : "";
      return `
        <article class="game-card">
          <div class="game-head">
            <div>
              <h3>${escapeHtml(game.title)}</h3>
              <p class="muted">${escapeHtml(game.category)} / ${escapeHtml(game.players)} / ${escapeHtml(game.minutes)}分 / ${escapeHtml(game.difficulty)}</p>
            </div>
            ${recordBadge}
          </div>
          <p>${escapeHtml(game.summary)}</p>
          <div class="tags">${tags}</div>
          ${adminActions}
        </article>
      `;
    })
    .join("");
};

const renderRecordArea = () => {
  const area = document.querySelector("#record-area");
  if (!isLoggedIn()) {
    area.innerHTML = `
      <h2>自分の記録</h2>
      <p class="muted">ログインすると「遊びたい」「遊んだ」やメモを保存できます。</p>
    `;
    return;
  }

  const editing = state.records.find((record) => record.id === state.editingRecordId);
  const recordsHtml = state.records.length
    ? state.records
        .map(
          (record) => `
            <article class="mini-item">
              <div>
                <strong>${escapeHtml(record.gameTitle)}</strong>
                <p class="muted">${record.status === "played" ? "遊んだ" : "遊びたい"} / 評価 ${escapeHtml(record.rating ?? 0)} / ${formatDate(record.updatedAt)}</p>
                <p>${escapeHtml(record.memo || "メモなし")}</p>
                ${isAdmin() ? `<p class="muted">ユーザ: ${escapeHtml(record.ownerEmail)}</p>` : ""}
              </div>
              <div class="item-actions compact">
                <button class="small secondary" data-record-action="edit" data-id="${escapeHtml(record.id)}">編集</button>
                <button class="small danger" data-record-action="delete" data-id="${escapeHtml(record.id)}">削除</button>
              </div>
            </article>
          `
        )
        .join("")
    : `<p class="muted">まだ記録がありません。</p>`;

  area.innerHTML = `
    <h2>${isAdmin() ? "ユーザ記録" : "自分の記録"}</h2>
    <form id="record-form" class="stack">
      <input name="id" type="hidden" value="${escapeHtml(editing?.id ?? "")}" />
      <label>ゲーム<select name="gameId" required>${gameOptionsHtml(editing?.gameId ?? "")}</select></label>
      <label>状態
        <select name="status" required>
          <option value="want" ${editing?.status === "want" ? "selected" : ""}>遊びたい</option>
          <option value="played" ${editing?.status === "played" ? "selected" : ""}>遊んだ</option>
        </select>
      </label>
      <label>評価
        <select name="rating">
          ${[0, 1, 2, 3, 4, 5]
            .map((value) => `<option value="${value}" ${Number(editing?.rating ?? 0) === value ? "selected" : ""}>${value}</option>`)
            .join("")}
        </select>
      </label>
      <label>メモ<textarea name="memo" rows="4" maxlength="500" placeholder="例：次回は4人で遊びたい">${escapeHtml(editing?.memo ?? "")}</textarea></label>
      <div class="button-row">
        <button type="submit">${editing ? "記録を更新" : "記録を保存"}</button>
        ${editing ? `<button id="cancel-record-edit" type="button" class="secondary">キャンセル</button>` : ""}
      </div>
    </form>
    <div class="list">${recordsHtml}</div>
  `;

  document.querySelector("#record-form").addEventListener("submit", onRecordSubmit);
  document.querySelector("#cancel-record-edit")?.addEventListener("click", () => {
    state.editingRecordId = null;
    renderRecordArea();
  });
};

const renderAdminArea = () => {
  const area = document.querySelector("#admin-area");
  if (!area || !isAdmin()) return;

  const editing = state.games.find((game) => game.id === state.editingGameId);
  area.innerHTML = `
    <h2>管理者メニュー</h2>
    <p class="muted">ゲームマスタを追加・編集・削除できます。</p>
    <form id="game-form" class="stack">
      <input name="id" type="hidden" value="${escapeHtml(editing?.id ?? "")}" />
      <label>ゲーム名<input name="title" value="${escapeHtml(editing?.title ?? "")}" required /></label>
      <label>人数<input name="players" value="${escapeHtml(editing?.players ?? "")}" placeholder="例：2〜4人" required /></label>
      <label>時間<input name="minutes" type="number" min="1" max="600" value="${escapeHtml(editing?.minutes ?? 30)}" required /></label>
      <label>難易度
        <select name="difficulty">
          <option value="初級" ${editing?.difficulty === "初級" ? "selected" : ""}>初級</option>
          <option value="中級" ${!editing || editing?.difficulty === "中級" ? "selected" : ""}>中級</option>
          <option value="上級" ${editing?.difficulty === "上級" ? "selected" : ""}>上級</option>
        </select>
      </label>
      <label>カテゴリ<input name="category" value="${escapeHtml(editing?.category ?? "")}" placeholder="例：交渉・カード" required /></label>
      <label>タグ<input name="tags" value="${escapeHtml((editing?.tags ?? []).join("、"))}" placeholder="例：初心者向け、短時間" /></label>
      <label>紹介文<textarea name="summary" rows="4" maxlength="240" required>${escapeHtml(editing?.summary ?? "")}</textarea></label>
      <div class="button-row">
        <button type="submit">${editing ? "ゲームを更新" : "ゲームを追加"}</button>
        ${editing ? `<button id="cancel-game-edit" type="button" class="secondary">キャンセル</button>` : ""}
      </div>
    </form>
    <button id="seed-button" type="button" class="secondary full">初期ゲーム一覧に戻す</button>
  `;

  document.querySelector("#game-form").addEventListener("submit", onGameSubmit);
  document.querySelector("#cancel-game-edit")?.addEventListener("click", () => {
    state.editingGameId = null;
    renderShell();
  });
  document.querySelector("#seed-button").addEventListener("click", onSeedClick);
};

const bindShellEvents = () => {
  document.querySelector("#game-filter").addEventListener("input", (event) => {
    state.gameFilter = event.currentTarget.value;
    renderGames();
  });

  document.querySelector("#difficulty-filter").addEventListener("change", (event) => {
    state.difficultyFilter = event.currentTarget.value;
    renderGames();
  });

  document.querySelector("#reload-button").addEventListener("click", async () => {
    try {
      hideMessage();
      await loadAll();
      renderShell();
      showMessage("再読み込みしました。");
    } catch (error) {
      showMessage(error.message, true);
    }
  });

  document.querySelector("#games-area").addEventListener("click", onGameActionClick);
};

const onRecordSubmit = async (event) => {
  event.preventDefault();
  hideMessage();
  const formElement = event.currentTarget;
  const form = new FormData(formElement);
  const id = String(form.get("id") ?? "");
  const payload = {
    gameId: form.get("gameId"),
    status: form.get("status"),
    rating: form.get("rating"),
    memo: form.get("memo")
  };

  try {
    if (id) {
      await api("/.netlify/functions/records", {
        method: "PUT",
        body: JSON.stringify({ id, ...payload })
      });
      showMessage("記録を更新しました。");
    } else {
      await api("/.netlify/functions/records", {
        method: "POST",
        body: JSON.stringify(payload)
      });
      showMessage("記録を保存しました。");
    }
    state.editingRecordId = null;
    await loadRecords();
    renderShell();
  } catch (error) {
    showMessage(error.message, true);
  }
};

const onGameSubmit = async (event) => {
  event.preventDefault();
  hideMessage();
  const formElement = event.currentTarget;
  const form = new FormData(formElement);
  const id = String(form.get("id") ?? "");
  const payload = {
    title: form.get("title"),
    players: form.get("players"),
    minutes: form.get("minutes"),
    difficulty: form.get("difficulty"),
    category: form.get("category"),
    tags: form.get("tags"),
    summary: form.get("summary")
  };

  try {
    if (id) {
      await api("/.netlify/functions/games", {
        method: "PUT",
        body: JSON.stringify({ id, ...payload })
      });
      showMessage("ゲームを更新しました。");
    } else {
      await api("/.netlify/functions/games", {
        method: "POST",
        body: JSON.stringify(payload)
      });
      showMessage("ゲームを追加しました。");
    }
    state.editingGameId = null;
    await loadGames();
    renderShell();
  } catch (error) {
    showMessage(error.message, true);
  }
};

const onGameActionClick = async (event) => {
  const button = event.target.closest("button[data-game-action]");
  if (!button) return;
  const id = button.dataset.id;
  const game = state.games.find((current) => current.id === id);
  if (!game) return;

  if (button.dataset.gameAction === "edit") {
    state.editingGameId = id;
    renderShell();
    document.querySelector("#admin-area")?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }

  if (button.dataset.gameAction === "delete") {
    const ok = window.confirm(`「${game.title}」を削除しますか？`);
    if (!ok) return;
    try {
      hideMessage();
      await api(`/.netlify/functions/games?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      showMessage("ゲームを削除しました。");
      await loadGames();
      renderShell();
    } catch (error) {
      showMessage(error.message, true);
    }
  }
};

app.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-record-action]");
  if (!button) return;
  const id = button.dataset.id;
  const record = state.records.find((current) => current.id === id);
  if (!record) return;

  if (button.dataset.recordAction === "edit") {
    state.editingRecordId = id;
    renderRecordArea();
    document.querySelector("#record-area")?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }

  if (button.dataset.recordAction === "delete") {
    const ok = window.confirm(`「${record.gameTitle}」の記録を削除しますか？`);
    if (!ok) return;
    try {
      hideMessage();
      await api(`/.netlify/functions/records?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      showMessage("記録を削除しました。");
      await loadRecords();
      renderShell();
    } catch (error) {
      showMessage(error.message, true);
    }
  }
});

const onSeedClick = async () => {
  const ok = window.confirm("編集済みのゲーム一覧を初期データに戻しますか？");
  if (!ok) return;

  try {
    hideMessage();
    await api("/.netlify/functions/seed", { method: "POST" });
    await loadGames();
    state.editingGameId = null;
    renderShell();
    showMessage("初期ゲーム一覧に戻しました。");
  } catch (error) {
    showMessage(error.message, true);
  }
};

const start = async () => {
  renderShell();
  try {
    await handleAuthCallback();
  } catch (error) {
    console.warn("認証コールバック処理をスキップしました。", error);
  }

  try {
    await loadAll();
    renderShell();
  } catch (error) {
    showMessage(error.message, true);
  }
};

start();

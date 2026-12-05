window.__ModuleLoader__.load({
  id: '@local/dsh-yuanmu-douyin-workbench',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const NS = 'douyinWorkbench';
    const PANEL_ID = 'dsh-yuanmu-douyin-workbench';
    const API_TIMEOUT_MS = 150 * 1000;
    const WEB_TIMEOUT_MS = 4 * 60 * 1000;
    const PAGE_SIZE = 30;

    /* ---------- dictionaries (zh / en key sets must stay identical) ---------- */
    const ZH = {
      panel: '抖音运营', kicker: 'DOUYIN × OPS WORKBENCH — CREATOR DESK', titleLead: '抖音 ', titleRest: '运营工作台',
      subtitle: '扫码登录抖音开放 CLI，看自己的作品与收藏，再把拆解、热点、对标、复盘交给 AI 会话。',
      refresh: '刷新', refreshedAt: '上次刷新', cliVersion: 'CLI', loggedIn: '已登录', loggedOut: '未登录', expired: '登录已过期',
      cliMissing: '没有找到 douyin-open-cli。可以一键安装（执行官方安装脚本），或按指南手动安装：', retry: '重试', installBtn: '一键安装 douyin-open-cli', installing: '正在安装（约 1~2 分钟）…', installOk: '安装完成，正在初始化…', installFailed: '安装失败，请按指南手动安装：', installDone: '安装成功，请刷新或点击重试。',
      installNetTitle: '下载官方安装脚本失败（三种方式都没连上 CDN）', installNetHint: '通常是网络/代理问题：确认这台机器能打开下方的官方指南链接；公司网络请先设置系统代理或 HTTP(S)_PROXY 环境变量，再点「重试」。',
      installAttempts: '尝试记录', manualTitle: '手动安装（复制到 PowerShell 执行）', copyCmd: '复制命令', installLog: '安装日志',
      modeInstallCli: '安装CLI', handToAi: '交给 AI 会话安装', handingOver: '正在把诊断信息交给 AI 会话…', installHandoverNote: '已自动开了一个 AI 会话接着装（带上了面的诊断信息）。装完后回到这里点「刷新」。', workDirLabel: 'AI 会话工作目录：',
      tabHot: '热点搜索', webLayer: '网页补位', webLoggedIn: '已登录抖音网页：{name}', webLoggedOut: '未登录抖音网页', webNoBrowser: '未找到 Edge/Chrome', webNoKit: '缺少 huashu-douyin-kit 补位脚本', webRunning: '浏览器运行中', webStopped: '浏览器未启动',
      webOpen: '打开抖音网页登录', webOpening: '正在启动浏览器…', webCheck: '检查登录', webChecking: '检查中…', webOpenHint: '会弹出一个独立的 Edge/Chrome 窗口（专用配置，不影响你日常浏览器）。在里面扫码登录抖音后回来点「检查登录」。登录态保存在本机工作目录。',
      webLoginRequired: '这项任务需要网页补位：请先点上方「打开抖音网页登录」，登录后再点一次。', webBlocked: '抖音风控或限流：请在浏览器里手动过验证，半小时内不要连续搜索。',
      webWhy: '抖音已于 2026-12-05 收回 CLI 的搜索 / 评论 / 他人作品 / 发布接口，CLI 现在只剩「自己的作品、文稿、收藏夹」。带「网页补位」标签的任务只能走你的抖音网页登录态；浏览器只在你点「打开抖音网页登录」时才会启动。',
      hotPlaceholder: '输入关键词，例如「AI编程」「光伏」', hotDays7: '近 7 天', hotDays30: '近 30 天', hotDays0: '不限', hotSearch: '搜索', hotSearching: '搜索中（约 30~60 秒）…', hotBrief: '交给 AI 聚类成简报', hotEmpty: '还没有搜索结果。输入关键词开始。', hotNote: '一次会话只搜 3~5 个词；撞到限流就停半小时。结果已保存为 JSON，AI 简报会基于它。', hotBreakdown: '拆解', hotResultCount: '{n} 条结果', hotSaved: '数据文件：{path}',
      loginTitle: '扫码登录抖音开放平台', loginHint: '登录会申请当前 CLI 版本的全部默认权限（作品列表、作品文稿、收藏夹）。不想用了可在抖音「设置—授权管理」撤销。',
      loginBtn: '生成登录二维码', loginLoading: '正在获取二维码…', qrExpires: '二维码有效期至', qrHint: '请用抖音「扫一扫」扫描二维码并确认授权，然后点下方按钮检查登录结果。',
      checkLogin: '我已扫码，检查登录', checking: '检查中…', stillPending: '还没收到授权确认，扫完再点一次检查。', loginOk: '登录成功，正在读取作品…', loginFailed: '登录失败：{message}',
      consentNote: '登录前请阅读 CLI 使用说明并知悉可能风险。', openConsent: '打开 CLI 使用说明',
      statWorks: '作品（已加载）', statDigg: '获赞', statComment: '评论', statCollect: '收藏', statShare: '分享',
      tabWorks: '我的作品', tabFavorites: '我的收藏', tabKit: '百宝箱',
      loading: '读取中…', emptyWorks: '接口返回的作品为空。空列表不代表未登录；可在「设置—授权管理」确认已授予作品列表权限。',
      emptyFavorites: '收藏夹为空或尚未同步。', loadError: '读取失败：{message}', authRequired: '登录态失效或缺少权限，请重新扫码登录。',
      colTitle: '作品', colDate: '发布', colDigg: '赞', colComment: '评', colCollect: '藏', colShare: '享',
      docBtn: '文稿', docLoading: '读取中…', reviewBtn: '单条复盘', docTitle: '作品文稿', docEmpty: '这条作品没有可用文稿。', docClose: '关闭',
      docUnavailable: '接口返回 item_id not available：当前作品不可读取文稿。', copy: '复制', copied: '已复制',
      noTitle: '（无标题）', by: '作者', open: '打开 ↗',
      kitTitle: '把任务交给 AI 会话', kitHint: '输入链接、分享口令、关键词或主页，再点一张卡片。会话会使用 huashu-douyin-kit skill；带「网页补位」标签的任务会先由工作台在你的抖音网页登录态里抓好数据再交给会话。',
      kitInput: '粘贴抖音链接 / 分享口令 / 关键词 / 账号主页…', kitNeedInput: '这张卡片需要先在上方输入内容。', kitRun: '交给 AI →', kitRunning: '正在开会话…',
      kitSent: '任务已发出，正在跳转到会话「抖音·{title}」', kitFailed: '开会话失败：{message}', kitJumpManual: '任务已发出，请在左侧会话列表打开「抖音·{title}」。',
      layerCli: 'CLI', layerWeb: '网页补位', layerVideo: '视频理解', paused: '暂停', modeNeedInput: '需要输入',
      modeReview: '作品复盘', modeReviewDesc: '拉取我的作品，产出 CSV、互动结构分析与每日快照。',
      modeBreakdown: '拆解爆款', modeBreakdownDesc: '丢一条链接：数据、高赞评论、口播稿、前3秒、剪辑节奏。',
      modeHot: '关键词热点', modeHotDesc: '关键词近期高赞视频，聚类成简报和选题。',
      modeAccount: '对标账号', modeAccountDesc: '别人主页的近况、爆款、系列与互动比值。',
      modeDigest: '今日抖音', modeDigestDesc: '按兴趣词看今天的高赞，写一份速览。',
      modePublish: '发布助手', modePublishDesc: '准备标题、话题、封面；停在发布前一步等你确认。',
      noteTitle: '能做与不能做', noteBody: 'CLI 目前只剩「自己的作品、自己作品的文稿、收藏夹」。替你刷抖音、自动评论别人、批量搬运：不做。所有写操作都会先给你看再执行。',
    };
    const EN = {
      panel: 'Douyin ops', kicker: 'DOUYIN × OPS WORKBENCH — CREATOR DESK', titleLead: 'Douyin ', titleRest: 'operations workbench',
      subtitle: 'Sign in to the Douyin Open CLI by QR code, browse your own videos and favorites, then hand breakdown, trend, competitor and review tasks to an AI session.',
      refresh: 'Refresh', refreshedAt: 'Last refresh', cliVersion: 'CLI', loggedIn: 'Signed in', loggedOut: 'Not signed in', expired: 'Sign-in expired',
      cliMissing: 'douyin-open-cli was not found. Install it in one click (runs the official installer), or follow the guide:', retry: 'Retry', installBtn: 'Install douyin-open-cli', installing: 'Installing (1–2 minutes)…', installOk: 'Installed. Initializing…', installFailed: 'Install failed. Please install manually per the guide:', installDone: 'Installed. Refresh or click Retry.',
      installNetTitle: 'Could not download the official installer (all three routes failed)', installNetHint: 'Usually a network/proxy issue: make sure this machine can open the official guide link below. On a corporate network set the system proxy or HTTP(S)_PROXY first, then click Retry.',
      installAttempts: 'Attempts', manualTitle: 'Manual install (paste into PowerShell)', copyCmd: 'Copy command', installLog: 'Install log',
      modeInstallCli: 'Install CLI', handToAi: 'Let an AI session install it', handingOver: 'Handing the diagnostics to an AI session…', installHandoverNote: 'An AI session has been opened to continue the install (with the diagnostics above). Come back here and click Refresh when it finishes.', workDirLabel: 'AI session work dir: ',
      tabHot: 'Trend search', webLayer: 'Web layer', webLoggedIn: 'Douyin web signed in: {name}', webLoggedOut: 'Douyin web not signed in', webNoBrowser: 'Edge/Chrome not found', webNoKit: 'huashu-douyin-kit web script missing', webRunning: 'Browser running', webStopped: 'Browser not running',
      webOpen: 'Open Douyin web to sign in', webOpening: 'Starting browser…', webCheck: 'Check sign-in', webChecking: 'Checking…', webOpenHint: 'A separate Edge/Chrome window opens (dedicated profile; your everyday browser is untouched). Scan the QR code to sign in to Douyin there, then come back and click Check sign-in. The session stays on this machine.',
      webLoginRequired: 'This task needs the web layer: click "Open Douyin web to sign in" above, sign in, then try again.', webBlocked: 'Douyin rate limit or captcha: pass the check in the browser and avoid searching for half an hour.',
      webWhy: 'On 2026-12-05 Douyin removed search, comments, other creators\' videos and publishing from the CLI; only your own videos, transcripts and favorites remain. Cards tagged "Web layer" must use your Douyin web sign-in. The browser starts only when you click "Open Douyin web to sign in".',
      hotPlaceholder: 'Keyword, e.g. "AI coding" or "solar"', hotDays7: 'Last 7 days', hotDays30: 'Last 30 days', hotDays0: 'Any time', hotSearch: 'Search', hotSearching: 'Searching (30–60 s)…', hotBrief: 'Hand to AI for a brief', hotEmpty: 'No results yet. Type a keyword to start.', hotNote: 'Only 3–5 keywords per session; stop for half an hour when throttled. Results are saved as JSON and the AI brief uses that file.', hotBreakdown: 'Breakdown', hotResultCount: '{n} results', hotSaved: 'Data file: {path}',
      loginTitle: 'Sign in to Douyin Open Platform', loginHint: 'Signing in requests every default scope of the current CLI version (own videos, transcripts, favorites). Revoke it in Douyin Settings → Authorization.',
      loginBtn: 'Show sign-in QR code', loginLoading: 'Requesting the QR code…', qrExpires: 'QR code valid until', qrHint: 'Open Douyin, scan the code, confirm the authorization, then check below.',
      checkLogin: 'I have scanned — check', checking: 'Checking…', stillPending: 'No authorization yet. Scan first, then check again.', loginOk: 'Signed in. Loading your videos…', loginFailed: 'Sign-in failed: {message}',
      consentNote: 'Read the CLI usage notice and understand the risks before signing in.', openConsent: 'Open CLI usage notice',
      statWorks: 'Videos (loaded)', statDigg: 'Likes', statComment: 'Comments', statCollect: 'Favorites', statShare: 'Shares',
      tabWorks: 'My videos', tabFavorites: 'Favorites', tabKit: 'Toolbox',
      loading: 'Loading…', emptyWorks: 'The API returned no videos. An empty list does not mean you are signed out; check the video-list scope in Douyin Settings → Authorization.',
      emptyFavorites: 'Favorites are empty or not synced yet.', loadError: 'Failed to load: {message}', authRequired: 'Your sign-in expired or lacks a scope. Scan the QR code again.',
      colTitle: 'Video', colDate: 'Published', colDigg: 'Likes', colComment: 'Comments', colCollect: 'Favs', colShare: 'Shares',
      docBtn: 'Transcript', docLoading: 'Loading…', reviewBtn: 'Review', docTitle: 'Transcript', docEmpty: 'No transcript is available for this video.', docClose: 'Close',
      docUnavailable: 'The API says item_id not available: this video has no readable transcript.', copy: 'Copy', copied: 'Copied',
      noTitle: '(untitled)', by: 'by', open: 'Open ↗',
      kitTitle: 'Hand a task to an AI session', kitHint: 'Paste a link, share code, keyword or profile, then click a card. The session uses the huashu-douyin-kit skill; cards tagged "Web layer" first get their data fetched by the workbench in your Douyin web session.',
      kitInput: 'Paste a Douyin link / share code / keyword / profile…', kitNeedInput: 'This card needs input above first.', kitRun: 'Run in AI →', kitRunning: 'Opening a session…',
      kitSent: 'Task sent; switching to session "抖音·{title}"', kitFailed: 'Could not open a session: {message}', kitJumpManual: 'Task sent. Open "抖音·{title}" in the session list on the left.',
      layerCli: 'CLI', layerWeb: 'Web layer', layerVideo: 'Video AI', paused: 'Paused', modeNeedInput: 'Needs input',
      modeReview: 'Account review', modeReviewDesc: 'Pulls your videos; CSV, engagement structure and daily snapshots.',
      modeBreakdown: 'Breakdown', modeBreakdownDesc: 'One link: stats, top comments, transcript, first 3 s, editing rhythm.',
      modeHot: 'Keyword trends', modeHotDesc: 'Recent top videos for a keyword, clustered into a brief and topics.',
      modeAccount: 'Competitor', modeAccountDesc: 'Another profile: recent posts, hits, series, engagement ratios.',
      modeDigest: 'Daily digest', modeDigestDesc: 'Today\'s top videos for your interests, as a quick read.',
      modePublish: 'Publish prep', modePublishDesc: 'Title, hashtags, cover; stops right before publishing for your confirmation.',
      noteTitle: 'Can and cannot', noteBody: 'The CLI only exposes your own videos, their transcripts and your favorites. Scrolling for you, auto-commenting on others, bulk copying: never. Every write is shown to you first.',
    };
    const DICTIONARIES = { zh: ZH, en: EN };

    const MODES = [
      { key: 'review', title: 'modeReview', desc: 'modeReviewDesc', layers: ['cli'], needsInput: false },
      { key: 'breakdown', title: 'modeBreakdown', desc: 'modeBreakdownDesc', layers: ['web', 'video'], needsInput: true },
      { key: 'hot', title: 'modeHot', desc: 'modeHotDesc', layers: ['web'], needsInput: true },
      { key: 'account', title: 'modeAccount', desc: 'modeAccountDesc', layers: ['web'], needsInput: true },
      { key: 'digest', title: 'modeDigest', desc: 'modeDigestDesc', layers: ['web'], needsInput: true },
      { key: 'publish', title: 'modePublish', desc: 'modePublishDesc', layers: ['web'], needsInput: true },
    ];
    const LAYER_LABEL = { cli: 'layerCli', web: 'layerWeb', video: 'layerVideo' };
    const CONSENT_URL = 'https://lf3-cdn-tos.draftstatic.com/obj/ies-hotsoon-draft/microapp/86028a46-aa98-44d8-96eb-7b6add11cbe9.html';

    /* ---------- helpers ---------- */
    function fill(text, values) {
      return String(text).replace(/\{(\w+)\}/g, (match, key) => (key in values ? String(values[key]) : match));
    }
    function errText(reason) {
      if (reason?.name === 'AbortError') return `timeout ${API_TIMEOUT_MS / 1000}s`;
      return String(reason?.message ?? reason);
    }
    const fmtNum = (n) => {
      const v = Number(n ?? 0);
      if (!Number.isFinite(v)) return '—';
      if (v >= 10000) return `${(v / 10000).toFixed(v >= 100000 ? 0 : 1)}w`;
      return String(v);
    };
    const fmtDate = (sec) => {
      if (!sec) return '—';
      try {
        const d = new Date(sec * 1000);
        const p = (x) => String(x).padStart(2, '0');
        return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
      } catch { return '—'; }
    };
    function api(path, body, timeoutMs = API_TIMEOUT_MS) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const options = { method: body === undefined ? 'GET' : 'POST', credentials: 'same-origin', signal: controller.signal };
      if (body !== undefined) { options.headers = { 'content-type': 'application/json' }; options.body = JSON.stringify(body); }
      return fetch(`dsh-yuanmu-douyin-workbench/${path}`, options)
        .then(async (response) => {
          const text = await response.text();
          let payload = null;
          try { payload = text === '' ? null : JSON.parse(text); } catch { payload = null; }
          if (!response.ok) { const e = new Error(payload?.message ?? `HTTP ${response.status}`); e.status = response.status; e.code = payload?.code; throw e; }
          return payload;
        })
        .finally(() => clearTimeout(timer));
    }

    /* ---------- panel icon (original glyph; currentColor follows the sidebar) ---------- */
    function PanelIcon(props) {
      const size = props?.size ?? 20;
      return h('svg', { viewBox: '0 0 64 64', width: size, height: size, 'aria-hidden': true, style: { display: 'block' } },
        h('path', {
          d: 'M45 24.7c-3.6 0-6.9-1.7-9-4.4v16.9a11.6 11.6 0 1 1-11.6-11.6c.5 0 1 0 1.5.1v6a5.8 5.8 0 1 0 4.3 5.6V14.5h5.8a9 9 0 0 0 9 8.4z',
          fill: 'currentColor',
        }));
    }

    /* ---------- theme tokens ---------- */
    const T = {
      bg: 'var(--dsw-alias-bg-base)',
      layer: 'var(--dsw-alias-bg-layer-1)',
      layer2: 'var(--dsw-alias-bg-layer-2)',
      border: 'var(--dsw-alias-border-l1)',
      borderStrong: 'var(--dsw-alias-border-l2)',
      ink: 'var(--dsw-alias-label-primary)',
      muted: 'var(--dsw-alias-label-secondary)',
      accent: 'var(--dsw-alias-brand-primary)',
      ok: 'var(--dsw-alias-state-success-primary)',
      warn: 'var(--dsw-alias-state-warn-primary)',
      err: 'var(--dsw-alias-state-error-primary)',
      idle: 'var(--dsw-alias-state-idle-primary)',
    };
    const SANS = "system-ui,-apple-system,'Segoe UI','PingFang SC','Microsoft YaHei',sans-serif";
    const MONO = "ui-monospace,'SF Mono',Menlo,Consolas,monospace";

    /* ---------- page ---------- */
    function Page(props) {
      const t = props.t;
      const layout = props.layout;
      const uiWorkspace = props.uiWorkspace;

      const [status, setStatus] = React.useState(null);
      const [statusError, setStatusError] = React.useState(null);
      const [videos, setVideos] = React.useState(null);
      const [favorites, setFavorites] = React.useState(null);
      const [listError, setListError] = React.useState(null);
      const [tab, setTab] = React.useState('works');
      const [refreshedAt, setRefreshedAt] = React.useState(null);
      const [spinning, setSpinning] = React.useState(false);
      const [toast, setToast] = React.useState(null);
      const [qr, setQr] = React.useState(null); // { url, expiresAt, verificationUrl }
      const [qrLoading, setQrLoading] = React.useState(false);
      const [checking, setChecking] = React.useState(false);
      const [doc, setDoc] = React.useState(null); // { item, text, loading }
      const [kitInput, setKitInput] = React.useState('');
      const [running, setRunning] = React.useState(null);
      const toastTimer = React.useRef(null);

      const loggedIn = Boolean(status?.loggedIn);

      function showToast(message) {
        setToast(message);
        if (toastTimer.current) clearTimeout(toastTimer.current);
        toastTimer.current = setTimeout(() => setToast(null), 3800);
      }
      React.useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

      const loadStatus = React.useCallback(() => api('status')
        .then((payload) => { setStatus(payload); setStatusError(null); return payload; })
        .catch((reason) => { setStatusError(errText(reason)); return null; }), []);

      const loadLists = React.useCallback(() => Promise.all([
        api(`videos?count=${PAGE_SIZE}`).then((r) => { setVideos(r?.items ?? []); return true; }).catch((reason) => { setListError(errText(reason)); setVideos([]); return false; }),
        api(`favorites?count=${PAGE_SIZE}`).then((r) => { setFavorites(r?.items ?? []); return true; }).catch(() => { setFavorites([]); return false; }),
      ]), []);

      const loadAll = React.useCallback(() => loadStatus().then((s) => (s?.loggedIn ? loadLists() : null)), [loadStatus, loadLists]);

      React.useEffect(() => { loadAll(); }, [loadAll]);
      React.useEffect(() => { api('web/status').then(setWeb).catch(() => {}); }, []);

      async function openWebLogin() {
        if (webBusy) return;
        setWebBusy(true);
        setWebNeeded(false);
        try {
          const payload = await api('web/open', {}, WEB_TIMEOUT_MS);
          setWeb((current) => ({ ...(current ?? {}), available: true, running: true, loggedIn: Boolean(payload?.ok), nickname: payload?.nickname ?? null }));
          showToast(payload?.ok ? fill(t('webLoggedIn'), { name: payload?.nickname ?? '' }) : t('webLoggedOut'));
        } catch (reason) { showToast(errText(reason)); } finally { setWebBusy(false); }
      }

      async function checkWebLogin() {
        if (webBusy) return;
        setWebBusy(true);
        try {
          const payload = await api('web/login-check', {}, WEB_TIMEOUT_MS);
          setWeb((current) => ({ ...(current ?? {}), running: true, loggedIn: Boolean(payload?.ok), nickname: payload?.nickname ?? null }));
          showToast(payload?.ok ? fill(t('webLoggedIn'), { name: payload?.nickname ?? '' }) : t('webLoggedOut'));
        } catch (reason) { showToast(errText(reason)); } finally { setWebBusy(false); }
      }

      /** Run a kit mode; a 409 web-login-required opens the browser and tells the user. */
      async function runMode(mode, options) {
        if (running) return;
        const input = (options?.input ?? kitInput).trim();
        if (mode.needsInput && input === '') { showToast(t('kitNeedInput')); return; }
        setRunning(mode.key);
        try {
          const payload = await api('run', { mode: mode.key, input, ...(options?.dataPath ? { dataPath: options.dataPath } : {}) }, WEB_TIMEOUT_MS);
          showToast(fill(t('kitSent'), { title: t(mode.title) }));
          if (payload?.sessionId) jumpToSession(payload.sessionId, t(mode.title));
        } catch (reason) {
          if (reason?.code === 'web-login-required') { setWebNeeded(true); showToast(t('webLoginRequired')); }
          else if (reason?.code === 'web-blocked') showToast(t('webBlocked'));
          else showToast(fill(t('kitFailed'), { message: errText(reason) }));
        } finally { setRunning(null); }
      }

      async function searchHot() {
        const keyword = hotKeyword.trim();
        if (keyword === '' || hotBusy) return;
        setHotBusy(true);
        try {
          const payload = await api('web/search', { keyword, count: 20, days: hotDays, maxPages: 3, sort: 1 }, WEB_TIMEOUT_MS);
          setHotResults(payload?.items ?? []);
          setHotMeta({ keyword, saved: payload?.saved ?? null, count: (payload?.items ?? []).length });
          if (web && !web.loggedIn) setWeb({ ...web, loggedIn: true });
        } catch (reason) {
          if (reason?.code === 'web-login-required') { setWebNeeded(true); showToast(t('webLoginRequired')); }
          else if (reason?.code === 'web-blocked') showToast(t('webBlocked'));
          else showToast(fill(t('loadError'), { message: errText(reason) }));
        } finally { setHotBusy(false); }
      }

      function refresh() {
        if (spinning) return;
        setSpinning(true);
        setTimeout(() => setSpinning(false), 600);
        loadAll().then(() => setRefreshedAt(new Date()));
      }

      const [installing, setInstalling] = React.useState(false);
      const [installResult, setInstallResult] = React.useState(null);
      const [handingOver, setHandingOver] = React.useState(false);
      const [web, setWeb] = React.useState(null);
      const [webBusy, setWebBusy] = React.useState(false);
      const [webNeeded, setWebNeeded] = React.useState(false);
      const [hotKeyword, setHotKeyword] = React.useState('');
      const [hotDays, setHotDays] = React.useState(7);
      const [hotResults, setHotResults] = React.useState(null);
      const [hotMeta, setHotMeta] = React.useState(null);
      const [hotBusy, setHotBusy] = React.useState(false);

      async function beginLogin() {
        setQrLoading(true);
        try {
          const payload = await api('login/begin', {});
          if (payload?.status === 'success') { showToast(t('loginOk')); setQr(null); await loadAll(); return; }
          setQr({ url: payload?.qrUrl ?? null, expiresAt: payload?.expiresAt ?? null, verificationUrl: payload?.verificationUrl ?? null });
        } catch (reason) {
          showToast(fill(t('loginFailed'), { message: errText(reason) }));
        } finally { setQrLoading(false); }
      }

      async function oneClickInstall() {
        if (installing) return;
        if (!window.confirm('将下载并执行抖音官方安装脚本（douyin-open-cli 安装指南中的同一命令）；若本机网络装不上，会自动开一个 AI 会话接着装。是否继续？')) return;
        setInstalling(true);
        setInstallResult(null);
        try {
          const payload = await api('install/cli', {}, 15 * 60 * 1000);
          setInstallResult(payload);
          if (payload?.ok) showToast(t('installDone'));
          else {
            // The host could not install it (network / proxy / TLS interception). Hand the diagnostics
            // to a Harness session: the agent has its own shell, system cert store and can adapt step by step.
            await handInstallToSession(payload);
          }
        } catch (reason) {
          showToast(fill(t('installFailed'), { message: errText(reason) }));
        } finally {
          setInstalling(false);
          loadStatus();
        }
      }

      function installDiagnostics(payload) {
        const lines = [];
        if (payload?.hint) lines.push(`hint: ${payload.hint}`);
        (payload?.attempts ?? []).forEach((line, i) => lines.push(`${i + 1}) ${line}`));
        if (payload?.error) lines.push(`探测: ${payload.error}`);
        if (status?.cliPath) lines.push(`面板探测路径: ${status.cliPath}`);
        if (Array.isArray(status?.candidates)) lines.push(`已尝试: ${status.candidates.join(' | ')}`);
        lines.push(`platform: ${status?.platform ?? navigator.platform}`);
        return lines.join('\n');
      }

      async function handInstallToSession(payload) {
        setHandingOver(true);
        try {
          const result = await api('run', { mode: 'install-cli', input: installDiagnostics(payload) });
          showToast(fill(t('kitSent'), { title: t('modeInstallCli') }));
          if (result?.sessionId) jumpToSession(result.sessionId, t('modeInstallCli'));
        } catch (reason) {
          showToast(fill(t('kitFailed'), { message: errText(reason) }));
        } finally { setHandingOver(false); }
      }

      async function completeLogin() {
        if (checking) return;
        setChecking(true);
        try {
          const payload = await api('login/complete', {});
          if (payload?.status === 'success') { setQr(null); showToast(t('loginOk')); await loadAll(); }
          else showToast(t('stillPending'));
        } catch (reason) {
          showToast(fill(t('loginFailed'), { message: errText(reason) }));
        } finally { setChecking(false); }
      }

      async function openDoc(item) {
        setDoc({ item, text: '', loading: true });
        try {
          const payload = await api('video/text', { videoId: item.id });
          setDoc({ item, text: payload?.text ?? '', loading: false });
        } catch (reason) {
          setDoc({ item, text: '', loading: false, error: errText(reason) });
        }
      }

      function jumpToSession(sessionId, title) {
        try {
          layout?.selectPanel('conversation');
          if (uiWorkspace && typeof uiWorkspace.openSession === 'function') uiWorkspace.openSession(sessionId);
          else showToast(fill(t('kitJumpManual'), { title }));
        } catch { showToast(fill(t('kitJumpManual'), { title })); }
      }

      async function reviewVideo(item) {
        if (running) return;
        setRunning('video-review');
        const label = item.title || item.id;
        try {
          const payload = await api('run', { mode: 'video-review', input: `作品ID ${item.id}，标题「${label}」，发布于 ${fmtDate(item.when ?? item.createTime)}` });
          showToast(fill(t('kitSent'), { title: t('modeReview') }));
          if (payload?.sessionId) jumpToSession(payload.sessionId, t('modeReview'));
        } catch (reason) {
          showToast(fill(t('kitFailed'), { message: errText(reason) }));
        } finally { setRunning(null); }
      }

      const sums = (videos ?? []).reduce((acc, v) => ({ digg: acc.digg + v.digg, comment: acc.comment + v.comment, collect: acc.collect + v.collect, share: acc.share + v.share }), { digg: 0, comment: 0, collect: 0, share: 0 });

      /* ---- styles ---- */
      const s = {
        sheet: { minHeight: '100%', boxSizing: 'border-box', padding: '28px 40px 120px', color: T.ink, fontFamily: SANS, background: T.bg, overflow: 'auto' },
        kicker: { fontFamily: MONO, fontSize: 11, letterSpacing: '0.2em', color: T.muted, marginBottom: 6 },
        topbar: { display: 'flex', alignItems: 'flex-start', gap: 20, flexWrap: 'wrap' },
        titleWrap: { flex: 1, minWidth: 240 },
        title: { fontSize: 26, fontWeight: 600, letterSpacing: '-0.02em', margin: 0, lineHeight: 1.15 },
        titleAccent: { color: T.accent },
        subtitle: { fontSize: 13, color: T.muted, marginTop: 8, lineHeight: 1.7, maxWidth: 720 },
        toolbar: { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
        chip: (tone) => ({ display: 'inline-flex', alignItems: 'center', gap: 6, font: `12px ${SANS}`, padding: '5px 11px', borderRadius: 999, border: `1px solid ${tone === 'ok' ? T.ok : tone === 'warn' ? T.warn : T.borderStrong}`, color: tone === 'ok' ? T.ok : tone === 'warn' ? T.warn : T.muted, background: T.layer, whiteSpace: 'nowrap' }),
        dot: (tone) => ({ width: 8, height: 8, borderRadius: 999, background: tone === 'ok' ? T.ok : tone === 'warn' ? T.warn : T.idle }),
        btn: { font: `12.5px ${SANS}`, fontWeight: 500, padding: '7px 14px', border: `1px solid ${T.borderStrong}`, background: T.layer, color: T.ink, cursor: 'pointer', borderRadius: 6, whiteSpace: 'nowrap' },
        btnPrimary: { background: T.accent, color: '#fff', borderColor: T.accent },
        btnDisabled: { opacity: 0.55, cursor: 'default' },
        card: { border: `1px solid ${T.border}`, background: T.layer, borderRadius: 10, padding: 18, marginTop: 20 },
        cardTitle: { fontSize: 15, fontWeight: 600, margin: 0 },
        cardHint: { fontSize: 12.5, color: T.muted, marginTop: 6, lineHeight: 1.7 },
        warnCard: { border: `1px solid ${T.warn}`, background: T.layer, borderRadius: 10, padding: 16, marginTop: 20, color: T.ink, fontSize: 13, lineHeight: 1.7 },
        errCard: { border: `1px solid ${T.err}`, background: T.layer, borderRadius: 10, padding: 14, marginTop: 16, color: T.err, fontSize: 13, fontFamily: MONO },
        loginRow: { display: 'flex', gap: 24, marginTop: 14, flexWrap: 'wrap', alignItems: 'flex-start' },
        qrBox: { width: 232, height: 232, borderRadius: 10, background: '#fff', border: `1px solid ${T.borderStrong}`, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
        qrImg: { width: 216, height: 216, display: 'block' },
        qrMeta: { flex: 1, minWidth: 260, display: 'flex', flexDirection: 'column', gap: 10 },
        mono: { fontFamily: MONO, fontSize: 11.5, color: T.muted },
        link: { color: T.accent, textDecoration: 'none', font: `12.5px ${SANS}` },
        stats: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12, marginTop: 20 },
        stat: { border: `1px solid ${T.border}`, background: T.layer, borderRadius: 10, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 4 },
        statLabel: { fontFamily: MONO, fontSize: 11, letterSpacing: '0.12em', color: T.muted },
        statValue: { fontSize: 26, fontWeight: 600, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums lining-nums' },
        tabs: { display: 'flex', gap: 4, marginTop: 24, borderBottom: `1px solid ${T.borderStrong}` },
        tab: (active) => ({ font: `13px ${SANS}`, fontWeight: active ? 600 : 400, padding: '9px 16px', border: 'none', borderBottom: active ? `2px solid ${T.accent}` : '2px solid transparent', background: 'transparent', color: active ? T.ink : T.muted, cursor: 'pointer', marginBottom: -1 }),
        badge: (active) => ({ fontFamily: MONO, fontSize: 10.5, color: active ? T.accent : T.muted, background: T.layer2, borderRadius: 9, padding: '1px 7px', marginLeft: 6 }),
        table: { width: '100%', borderCollapse: 'collapse', marginTop: 12, fontSize: 13 },
        th: { textAlign: 'left', fontFamily: MONO, fontSize: 11, letterSpacing: '0.08em', color: T.muted, fontWeight: 500, padding: '8px 10px', borderBottom: `1px solid ${T.borderStrong}` },
        thNum: { textAlign: 'right' },
        td: { padding: '11px 10px', borderBottom: `1px solid ${T.border}`, verticalAlign: 'top', lineHeight: 1.5 },
        tdNum: { textAlign: 'right', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', fontFamily: MONO, fontSize: 12.5 },
        cellTitle: { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', fontWeight: 500, color: T.ink, maxWidth: 420 },
        cellSub: { fontFamily: MONO, fontSize: 11, color: T.muted, marginTop: 3 },
        actions: { display: 'flex', gap: 6, justifyContent: 'flex-end', flexWrap: 'wrap' },
        smallBtn: { font: `12px ${SANS}`, padding: '5px 10px', borderRadius: 6, border: `1px solid ${T.borderStrong}`, background: T.layer, color: T.ink, cursor: 'pointer', whiteSpace: 'nowrap' },
        empty: { padding: 36, color: T.muted, fontSize: 13, textAlign: 'center', border: `1px dashed ${T.borderStrong}`, borderRadius: 10, marginTop: 14 },
        kitGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 12, marginTop: 14 },
        kitCard: { border: `1px solid ${T.border}`, background: T.layer, borderRadius: 10, padding: 14, display: 'flex', flexDirection: 'column', gap: 8 },
        kitCardTitle: { fontSize: 14, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
        kitCardDesc: { fontSize: 12.5, color: T.muted, lineHeight: 1.65, flex: 1 },
        layerTag: { fontFamily: MONO, fontSize: 10, padding: '1px 7px', borderRadius: 999, border: `1px solid ${T.borderStrong}`, color: T.muted },
        input: { flex: 1, minWidth: 0, font: `13.5px ${SANS}`, padding: '10px 14px', borderRadius: 8, border: `1px solid ${T.borderStrong}`, background: T.layer, color: T.ink, outline: 'none' },
        inputRow: { display: 'flex', gap: 8, marginTop: 12 },
        drawerOverlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 80 },
        drawer: { position: 'fixed', top: 12, right: 12, bottom: 12, width: 520, maxWidth: 'calc(100vw - 24px)', background: T.bg, color: T.ink, border: `1px solid ${T.borderStrong}`, borderRadius: 12, boxShadow: '0 24px 64px rgba(0,0,0,0.35)', display: 'flex', flexDirection: 'column', overflow: 'hidden', zIndex: 85 },
        drawerHead: { display: 'flex', alignItems: 'center', gap: 10, padding: '14px 18px', borderBottom: `1px solid ${T.border}` },
        drawerBody: { flex: 1, overflow: 'auto', padding: '16px 18px 28px', fontSize: 13.5, lineHeight: 1.85, whiteSpace: 'pre-wrap', fontFamily: SANS },
        toast: { position: 'fixed', top: 16, left: '50%', transform: 'translateX(-50%)', padding: '9px 18px', fontSize: 13, fontFamily: SANS, background: T.ink, color: T.bg, borderRadius: 8, zIndex: 90, maxWidth: '70vw' },
        note: { marginTop: 22, padding: '12px 14px', borderLeft: `3px solid ${T.accent}`, background: T.layer, fontSize: 12.5, lineHeight: 1.7, color: T.muted, borderRadius: '0 8px 8px 0' },
      };

      React.useEffect(() => {
        if (doc === null) return undefined;
        const onKey = (event) => { if (event.key === 'Escape') setDoc(null); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
      }, [doc === null]);

      /* ---- header ---- */
      const statusChip = statusError !== null
        ? h('span', { style: s.chip('warn'), title: statusError }, h('span', { style: s.dot('warn') }), fill(t('loadError'), { message: String(statusError).slice(0, 60) }))
        : status === null
          ? h('span', { style: s.chip('idle') }, h('span', { style: s.dot('idle') }), t('loading'))
          : !status.cliFound
            ? h('span', { style: s.chip('warn') }, h('span', { style: s.dot('warn') }), 'CLI ✕')
            : h('span', { style: s.chip(loggedIn ? 'ok' : 'warn') },
                h('span', { style: s.dot(loggedIn ? 'ok' : 'warn') }),
                loggedIn ? t('loggedIn') : (status.credentialStatus === 'token_expired' || status.credentialStatus === 'scope_insufficient' ? t('expired') : t('loggedOut')),
                status.version ? h('span', { style: s.mono }, `· ${t('cliVersion')} ${status.version}`) : null);

      const header = h('div', { style: s.topbar },
        h('div', { style: s.titleWrap },
          h('div', { style: s.kicker }, t('kicker')),
          h('h1', { style: s.title }, t('titleLead'), h('span', { style: s.titleAccent }, t('titleRest'))),
          h('div', { style: s.subtitle }, t('subtitle'))),
        h('div', { style: s.toolbar },
          statusChip,
          h('button', {
            style: s.btn,
            title: refreshedAt === null ? t('refresh') : `${t('refreshedAt')} ${refreshedAt.toLocaleTimeString('zh-CN', { hour12: false })}`,
            onClick: refresh,
          }, h('span', { style: { display: 'inline-block', transform: spinning ? 'rotate(360deg)' : 'none', transition: spinning ? 'transform 0.6s linear' : 'none' } }, '↻'), ` ${t('refresh')}`, refreshedAt === null ? '' : ` · ${refreshedAt.toLocaleTimeString('zh-CN', { hour12: false })}`)));

      /* ---- status problems ---- */
      const problems = [];
      if (status !== null && !status.cliFound) {
        const diags = [
          status.spawnError ? `spawn: ${status.spawnError}` : null,
          status.platform ? `platform: ${status.platform}` : null,
          Array.isArray(status.candidates) && status.candidates.length > 0 ? `已探测：${status.candidates.join('  |  ')}` : null,
        ].filter(Boolean);
        problems.push(h('div', { key: 'cli', style: s.warnCard },
          `${t('cliMissing')}`,
          h('a', { style: s.link, href: 'https://lf-aihub.douyinpic.com/obj/developer/douyin-open-cli/douyin-open-cli-installation-guide.md', target: '_blank', rel: 'noopener noreferrer' }, 'douyin-open-cli-installation-guide.md'),
          ' ',
          h('button', { style: { ...s.smallBtn, marginLeft: 10 }, onClick: refresh }, t('retry')),
          h('div', { style: { marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' } },
            h('button', { style: { ...s.smallBtn, ...(installing ? s.btnDisabled : {}), borderColor: T.accent, color: T.accent }, disabled: installing, onClick: oneClickInstall }, installing ? t('installing') : t('installBtn'))),
          h('div', { style: { ...s.mono, marginTop: 8, wordBreak: 'break-all', lineHeight: 1.8 } }, diags.map((line, i) => h('div', { key: i }, line))),
          installResult && !installResult.ok && installResult.hint === 'network' ? h('div', { style: { ...s.errCard, marginTop: 10, whiteSpace: 'pre-wrap' } },
            h('div', { style: { fontWeight: 600, fontFamily: SANS, marginBottom: 6 } }, t('installNetTitle')),
            h('div', { style: { fontFamily: SANS, color: T.ink } }, t('installNetHint')),
            (installResult.attempts ?? []).length > 0 ? h('div', { style: { marginTop: 8 } }, `${t('installAttempts')}：`, (installResult.attempts ?? []).map((line, i) => h('div', { key: i }, `· ${line}`))) : null) : null,
          installResult && !installResult.ok && installResult.manual ? h('div', { style: { ...s.warnCard, marginTop: 10 } },
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' } },
              h('button', { style: { ...s.smallBtn, ...(handingOver ? s.btnDisabled : {}), borderColor: T.accent, color: T.accent }, disabled: handingOver, onClick: () => handInstallToSession(installResult) }, handingOver ? t('handingOver') : `🤖 ${t('handToAi')}`),
              h('span', { style: { fontWeight: 600 } }, t('manualTitle')),
              h('button', { style: s.smallBtn, onClick: () => { navigator.clipboard?.writeText(installResult.manual.powershell).then(() => showToast(t('copied'))).catch(() => {}); } }, t('copyCmd'))),
            h('div', { style: { ...s.cardHint, marginTop: 6 } }, t('installHandoverNote')),
            h('pre', { style: { margin: '8px 0 0', padding: 10, background: T.layer2, border: `1px solid ${T.border}`, borderRadius: 6, fontFamily: MONO, fontSize: 12, whiteSpace: 'pre-wrap', wordBreak: 'break-all', color: T.ink } }, installResult.manual.powershell),
            installResult.output ? h('details', { style: { marginTop: 8 } }, h('summary', { style: { cursor: 'pointer', font: `12px ${SANS}`, color: T.muted } }, t('installLog')), h('pre', { style: { margin: '6px 0 0', padding: 10, background: T.layer2, borderRadius: 6, fontFamily: MONO, fontSize: 11.5, whiteSpace: 'pre-wrap', wordBreak: 'break-all', maxHeight: 220, overflow: 'auto', color: T.muted } }, installResult.output)) : null) : null));
      }
      if (statusError !== null) problems.push(h('div', { key: 'err', style: s.errCard }, fill(t('loadError'), { message: statusError })));

      /* ---- login card ---- */
      let loginCard = null;
      if (status !== null && status.cliFound && !loggedIn) {
        const expires = qr?.expiresAt ? (() => { try { return new Date(qr.expiresAt).toLocaleTimeString('zh-CN', { hour12: false }); } catch { return qr.expiresAt; } })() : null;
        loginCard = h('div', { style: s.card },
          h('h2', { style: s.cardTitle }, t('loginTitle')),
          h('div', { style: s.cardHint }, t('loginHint')),
          h('div', { style: s.cardHint }, t('consentNote'), ' ', h('a', { style: s.link, href: CONSENT_URL, target: '_blank', rel: 'noopener noreferrer' }, t('openConsent'))),
          h('div', { style: s.loginRow },
            qr?.url
              ? h('div', { style: s.qrBox }, h('img', { style: s.qrImg, src: qr.url, alt: 'QR' }))
              : null,
            h('div', { style: s.qrMeta },
              h('button', { style: { ...s.btn, ...s.btnPrimary, ...(qrLoading ? s.btnDisabled : {}) }, disabled: qrLoading, onClick: beginLogin }, qrLoading ? t('loginLoading') : t('loginBtn')),
              qr?.url ? h('div', { style: s.mono }, `${t('qrExpires')} ${expires ?? '—'}`) : null,
              qr?.url ? h('div', { style: s.cardHint }, t('qrHint')) : null,
              qr?.url && !qr.verificationUrl ? null : (qr?.verificationUrl ? h('a', { style: s.link, href: qr.verificationUrl, target: '_blank', rel: 'noopener noreferrer' }, t('openConsent')) : null),
              qr?.url ? h('button', { style: { ...s.btn, ...(checking ? s.btnDisabled : {}) }, disabled: checking, onClick: completeLogin }, checking ? t('checking') : t('checkLogin')) : null)));
      }

      /* ---- stats + tabs ---- */
      const showData = loggedIn;
      const stats = showData ? h('div', { style: s.stats },
        [['statWorks', videos === null ? '…' : String(videos.length)],
          ['statDigg', fmtNum(sums.digg)], ['statComment', fmtNum(sums.comment)], ['statCollect', fmtNum(sums.collect)], ['statShare', fmtNum(sums.share)]]
          .map(([key, value]) => h('div', { style: s.stat, key }, h('span', { style: s.statLabel }, t(key)), h('div', { style: s.statValue }, value)))) : null;

      const tabs = showData ? h('div', { style: s.tabs },
        [['works', 'tabWorks', videos?.length ?? 0], ['favorites', 'tabFavorites', favorites?.length ?? 0], ['hot', 'tabHot', hotMeta?.count ?? 0], ['kit', 'tabKit', MODES.length]]
          .map(([key, label, count]) => h('button', { key, style: s.tab(tab === key), onClick: () => setTab(key) }, t(label), h('span', { style: s.badge(tab === key) }, String(count))))) : null;

      /* ---- list rows ---- */
      function renderList(items, kind) {
        if (items === null) return h('div', { style: s.empty }, t('loading'));
        if (listError !== null && kind === 'works' && items.length === 0) {
          const auth = /AUTH_REQUIRED|AUTH_|scope|token/i.test(listError);
          return h('div', null,
            h('div', { style: s.errCard }, fill(t('loadError'), { message: listError })),
            auth ? h('div', { style: s.warnCard, marginTop: 12 }, t('authRequired')) : null);
        }
        if (items.length === 0) return h('div', { style: s.empty }, kind === 'works' ? t('emptyWorks') : t('emptyFavorites'));
        return h('table', { style: s.table },
          h('thead', null, h('tr', null,
            h('th', { style: s.th }, t('colTitle')), h('th', { style: s.th }, kind === 'favorites' ? t('by') : t('colDate')),
            h('th', { style: { ...s.th, ...s.thNum } }, t('colDigg')), h('th', { style: { ...s.th, ...s.thNum } }, t('colComment')),
            h('th', { style: { ...s.th, ...s.thNum } }, t('colCollect')), h('th', { style: { ...s.th, ...s.thNum } }, t('colShare')),
            h('th', { style: s.th }))),
          h('tbody', null, items.map((item, index) => {
            const title = (item.title || item.desc || t('noTitle')).trim();
            const busyDoc = doc?.item?.id === item.id && doc.loading;
            return h('tr', { key: `${index}-${item.id}` },
              h('td', { style: s.td },
                item.url ? h('a', { style: { ...s.cellTitle, color: T.ink, textDecoration: 'none' }, href: item.url, target: '_blank', rel: 'noopener noreferrer', title }, title) : h('div', { style: s.cellTitle, title }, title),
                h('div', { style: s.cellSub }, `#${item.id}`)),
              h('td', { style: { ...s.td, fontFamily: MONO, fontSize: 12, color: T.muted, whiteSpace: 'nowrap' } }, kind === 'favorites' ? (item.author?.nickname || '—') : fmtDate(item.when ?? item.createTime)),
              h('td', { style: s.tdNum }, fmtNum(item.digg)), h('td', { style: s.tdNum }, fmtNum(item.comment)),
              h('td', { style: s.tdNum }, fmtNum(item.collect)), h('td', { style: s.tdNum }, fmtNum(item.share)),
              h('td', { style: s.td },
                h('div', { style: s.actions },
                  h('button', { style: { ...s.smallBtn, ...(busyDoc ? s.btnDisabled : {}) }, disabled: busyDoc, onClick: () => openDoc(item) }, busyDoc ? t('docLoading') : t('docBtn')),
                  kind === 'works' ? h('button', { style: { ...s.smallBtn, ...(running === 'video-review' ? s.btnDisabled : {}) }, disabled: Boolean(running), onClick: () => reviewVideo(item) }, t('reviewBtn')) : null)));
          })));
      }

      /* ---- web layer (status card shared by hot + kit tabs) ---- */
      const webOk = Boolean(web?.loggedIn);
      const webLabel = web === null ? t('loading')
        : !web.available ? t('webNoBrowser')
          : !web.kitScript ? t('webNoKit')
            : webOk ? fill(t('webLoggedIn'), { name: web.nickname ?? '' }) : t('webLoggedOut');
      const webCard = h('div', { style: { ...s.card, borderColor: webOk ? T.ok : T.border } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' } },
          h('h2', { style: { ...s.cardTitle, margin: 0 } }, t('webLayer')),
          h('span', { style: s.chip(webOk ? 'ok' : 'warn') }, h('span', { style: s.dot(webOk ? 'ok' : 'warn') }), webLabel),
          web?.running ? h('span', { style: s.mono }, t('webRunning')) : null,
          h('div', { style: { marginLeft: 'auto', display: 'flex', gap: 8 } },
            h('button', { style: { ...s.smallBtn, ...(webBusy ? s.btnDisabled : {}), ...(!webOk ? { borderColor: webNeeded ? T.warn : T.accent, color: webNeeded ? T.warn : T.accent, fontWeight: 600, boxShadow: webNeeded ? `0 0 0 3px ${T.layer2}` : 'none' } : {}) }, disabled: webBusy || !web?.available, onClick: openWebLogin }, webBusy && !web?.running ? t('webOpening') : `🌐 ${t('webOpen')}`),
            h('button', { style: { ...s.smallBtn, ...(webBusy ? s.btnDisabled : {}) }, disabled: webBusy || !web?.running, onClick: checkWebLogin }, t('webCheck')))),
        h('div', { style: s.cardHint }, t('webWhy')),
        h('div', { style: s.cardHint }, t('webOpenHint')));

      /* ---- hot search tab ---- */
      const hotTab = h('div', null,
        webCard,
        h('div', { style: s.card },
          h('div', { style: s.inputRow },
            h('input', { style: s.input, placeholder: t('hotPlaceholder'), value: hotKeyword, onChange: (event) => setHotKeyword(event.target.value), onKeyDown: (event) => { if (event.key === 'Enter') searchHot(); } }),
            [7, 30, 0].map((d) => h('button', { key: d, style: { ...s.smallBtn, ...(hotDays === d ? { borderColor: T.accent, color: T.accent, background: T.layer2 } : {}) }, onClick: () => setHotDays(d) }, t(d === 7 ? 'hotDays7' : d === 30 ? 'hotDays30' : 'hotDays0'))),
            h('button', { style: { ...s.btn, ...s.btnPrimary, ...(hotBusy ? s.btnDisabled : {}) }, disabled: hotBusy || !webOk, onClick: searchHot }, hotBusy ? t('hotSearching') : `🔍 ${t('hotSearch')}`)),
          h('div', { style: s.cardHint }, t('hotNote')),
          hotMeta && hotResults !== null && hotResults.length > 0 ? h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, marginTop: 10, flexWrap: 'wrap' } },
            h('span', { style: s.mono }, fill(t('hotResultCount'), { n: hotMeta.count })),
            h('span', { style: { ...s.mono, overflowWrap: 'anywhere' } }, fill(t('hotSaved'), { path: hotMeta.saved ?? '' })),
            h('button', { style: { ...s.smallBtn, marginLeft: 'auto', borderColor: T.accent, color: T.accent, ...(running === 'hot' ? s.btnDisabled : {}) }, disabled: Boolean(running), onClick: () => runMode(MODES.find((m) => m.key === 'hot'), { input: hotMeta.keyword, dataPath: hotMeta.saved }) }, running === 'hot' ? t('kitRunning') : `🤖 ${t('hotBrief')}`)) : null,
          hotResults !== null && hotResults.length === 0 ? h('div', { style: s.empty }, t('hotEmpty')) : null,
          hotResults !== null && hotResults.length > 0 ? h('table', { style: s.table },
            h('thead', null, h('tr', null,
              h('th', { style: s.th }, t('colTitle')), h('th', { style: s.th }, t('by')), h('th', { style: { ...s.th, ...s.thNum } }, '▲'), h('th', { style: { ...s.th, ...s.thNum } }, t('colComment')), h('th', { style: { ...s.th, ...s.thNum } }, t('colCollect')), h('th', { style: { ...s.th, ...s.thNum } }, t('colShare')), h('th', { style: s.th }))),
            h('tbody', null, hotResults.map((item, index) => h('tr', { key: `${index}-${item.id}` },
              h('td', { style: s.td }, h('div', { style: s.cellTitle, title: item.desc ?? '' }, (item.desc ?? '').replace(/#[^\s#]+/g, '').trim() || t('noTitle')), h('div', { style: s.cellSub }, `#${item.id} · ${fmtDate(item.create_time)}`)),
              h('td', { style: { ...s.td, fontSize: 12.5, whiteSpace: 'nowrap' } }, item.author?.nickname ?? '—'),
              h('td', { style: s.tdNum }, fmtNum(item.stats?.digg)), h('td', { style: s.tdNum }, fmtNum(item.stats?.comment)), h('td', { style: s.tdNum }, fmtNum(item.stats?.collect)), h('td', { style: s.tdNum }, fmtNum(item.stats?.share)),
              h('td', { style: s.td },
                h('div', { style: s.actions },
                  h('a', { style: { ...s.smallBtn, textDecoration: 'none' }, href: `https://www.douyin.com/video/${item.id}`, target: '_blank', rel: 'noopener noreferrer' }, t('open')),
                  h('button', { style: { ...s.smallBtn, ...(running === 'breakdown' ? s.btnDisabled : {}) }, disabled: Boolean(running), onClick: () => runMode(MODES.find((m) => m.key === 'breakdown'), { input: `https://www.douyin.com/video/${item.id}` }) }, t('hotBreakdown')))))))) : null));

      /* ---- kit tab ---- */
      const kit = h('div', null,
        webCard,
        h('div', { style: s.card },
          h('h2', { style: s.cardTitle }, t('kitTitle')),
          h('div', { style: s.cardHint }, t('kitHint')),
          h('div', { style: s.inputRow },
            h('input', { style: s.input, placeholder: t('kitInput'), value: kitInput, onChange: (event) => setKitInput(event.target.value) }))),
        h('div', { style: s.kitGrid },
          MODES.map((mode) => {
            const isRunning = running === mode.key;
            const blocked = mode.needsInput && kitInput.trim() === '';
            return h('div', { key: mode.key, style: s.kitCard },
              h('div', { style: s.kitCardTitle }, t(mode.title), mode.layers.map((layer) => h('span', { key: layer, style: s.layerTag }, t(LAYER_LABEL[layer]))), mode.needsInput ? h('span', { style: { ...s.layerTag, color: blocked ? T.warn : T.muted, borderColor: blocked ? T.warn : T.borderStrong } }, t('modeNeedInput')) : null),
              h('div', { style: s.kitCardDesc }, t(mode.desc)),
              h('div', { style: { display: 'flex', justifyContent: 'flex-end' } },
                h('button', { style: { ...s.smallBtn, ...(isRunning ? s.btnDisabled : {}), ...(blocked ? {} : { borderColor: T.accent, color: T.accent }) }, disabled: Boolean(running), onClick: () => runMode(mode) }, isRunning ? t('kitRunning') : t('kitRun'))));
          })),
        h('div', { style: s.note }, h('strong', null, `${t('noteTitle')}：`), t('noteBody')));

      let body;
      if (!showData) body = loginCard;
      else if (tab === 'works') body = renderList(videos, 'works');
      else if (tab === 'favorites') body = renderList(favorites, 'favorites');
      else if (tab === 'hot') body = hotTab;
      else body = kit;

      /* ---- transcript drawer ---- */
      const drawer = doc === null ? null : h(React.Fragment, null,
        h('div', { style: s.drawerOverlay, onClick: () => setDoc(null) }),
        h('div', { style: s.drawer, role: 'dialog', 'aria-modal': true, 'aria-label': t('docTitle') },
          h('div', { style: s.drawerHead },
            h('div', { style: { flex: 1, minWidth: 0 } },
              h('div', { style: s.mono }, t('docTitle'), ' · #', doc.item.id),
              h('div', { style: { fontSize: 14, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, doc.item.title || doc.item.desc || t('noTitle'))),
            doc.text ? h('button', { style: s.smallBtn, onClick: () => { navigator.clipboard?.writeText(doc.text).then(() => showToast(t('copied'))).catch(() => {}); } }, t('copy')) : null,
            h('button', { style: s.smallBtn, onClick: () => setDoc(null) }, t('docClose'))),
          h('div', { style: s.drawerBody },
            doc.loading ? t('docLoading')
              : doc.error ? (/item_id not available/i.test(doc.error) ? t('docUnavailable') : fill(t('loadError'), { message: doc.error }))
                : (doc.text.trim() === '' ? t('docEmpty') : doc.text))));

      return h('div', { style: s.sheet },
        toast !== null ? h('div', { style: s.toast }, toast) : null,
        header,
        problems.length > 0 ? h('div', null, problems) : null,
        showData ? h('div', null, stats, tabs, body) : (loginCard ?? null),
        status?.workDir ? h('div', { style: { ...s.mono, marginTop: 28, wordBreak: 'break-all' } }, `${t('workDirLabel')} ${status.workDir}`) : null,
        drawer);
    }

    return {
      inject: ['slots', 'locale', 'layout', 'uiWorkspace'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, DICTIONARIES), 'dsh-yuanmu-douyin-workbench: dictionaries');
        const t = ctx.locale.bind(NS);
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
          inject: () => ({ t, layout: ctx.layout, uiWorkspace: ctx.uiWorkspace }),
        }, Page));
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 91,
          label: () => t('panel'),
          locale: NS,
        }, PanelIcon));
      },
    };
  },
});

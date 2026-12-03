import { formatDate, t } from '../i18n-admin.js';
import { emptyState, errorState, esc, icon, showToast } from '../components/ui.js';
import { botChatStore } from './bot-chat-store.js';
import {
  BOT_LINK_CODE_TTL_MS,
  botInboxStatusKey,
  botSendState,
  formatBotCountdown,
  generateBotLinkCode,
  isBotLinkCode,
  linkCodeCountdown,
  sortBotTurns,
} from './bot-chat-utils.js';

const STORAGE_KEY_PREFIX = 'rolla.botLinkCode.';
const MAX_MESSAGE_LENGTH = 1000;

export function mountBotChat(root, {
  user,
  store = botChatStore,
  storage = window.sessionStorage,
  cryptoApi = globalThis.crypto,
  now = () => Date.now(),
} = {}) {
  const uid = String(user?.uid || '');
  if (!uid) {
    root.innerHTML = errorState({
      title: t('admin.botChatPage.loadErrorTitle'),
      text: t('admin.botChatPage.loadErrorText'),
    });
    return { destroy() {} };
  }

  let conversation = null;
  let conversationLoading = true;
  let conversationError = null;
  let inbox = [];
  let inboxLoading = true;
  let inboxError = null;
  let linkCode = null;
  let linkExpired = false;
  let linkError = null;
  let linkChecking = true;
  let linkBusy = false;
  let submitBusy = false;
  let localPendingId = null;
  let optimisticMessage = null;
  let destroyed = false;
  let countdownTimer = null;
  let unsubscribeConversation = null;
  let unsubscribeInbox = null;
  let unsubscribeLinkCode = null;
  let optimisticSequence = 0;
  const pendingDecisions = new Set();
  const storageKey = `${STORAGE_KEY_PREFIX}${uid}`;

  root.innerHTML = `
    <section class="admin-bot-chat">
      <header class="admin-page-intro admin-bot-chat__intro">
        <div class="admin-page-intro__text">
          <p class="admin-page-intro__eyebrow">${icon('i-mail')} ${esc(t('admin.navBotChat'))}</p>
          <p class="admin-page-intro__sub">${esc(t('admin.botChatPage.intro'))}</p>
        </div>
      </header>
      <section class="admin-section admin-bot-chat__link" data-bot-link aria-labelledby="botChatLinkTitle"></section>
      <section class="admin-section admin-bot-chat__conversation-section" aria-labelledby="botChatConversationTitle">
        <div class="admin-section__head">
          <div>
            <h2 class="admin-section__title" id="botChatConversationTitle">${esc(t('admin.botChatPage.conversationTitle'))}</h2>
            <p class="admin-section__sub">${esc(t('admin.botChatPage.replyTime'))}</p>
          </div>
        </div>
        <div class="admin-bot-chat__conversation" data-bot-conversation dir="ltr" aria-live="polite"></div>
      </section>
      <section class="admin-section admin-bot-chat__inbox-section" aria-labelledby="botChatStatusTitle">
        <div class="admin-section__head">
          <h2 class="admin-section__title" id="botChatStatusTitle">${esc(t('admin.botChatPage.statusTitle'))}</h2>
        </div>
        <div class="admin-bot-chat__inbox" data-bot-inbox></div>
      </section>
      <form class="admin-section admin-bot-chat__composer" data-bot-form>
        <label class="admin-field" for="botChatMessage">
          <span class="admin-field__label">${esc(t('admin.botChatPage.composerLabel'))}</span>
          <textarea class="admin-input admin-bot-chat__textarea" id="botChatMessage" name="message" maxlength="${MAX_MESSAGE_LENGTH}" rows="3" data-bot-message placeholder="${esc(t('admin.botChatPage.composerPlaceholder'))}"></textarea>
        </label>
        <div class="admin-bot-chat__composer-foot">
          <span class="admin-bot-chat__reply-note" id="botChatReplyNote" data-bot-composer-note>${esc(t('admin.botChatPage.replyTime'))}</span>
          <button class="admin-btn admin-btn--primary" type="submit" data-bot-send>${esc(t('admin.botChatPage.send'))}</button>
        </div>
      </form>
    </section>`;

  const linkRegion = root.querySelector('[data-bot-link]');
  const conversationRegion = root.querySelector('[data-bot-conversation]');
  const inboxRegion = root.querySelector('[data-bot-inbox]');
  const form = root.querySelector('[data-bot-form]');
  const messageInput = root.querySelector('[data-bot-message]');
  const sendButton = root.querySelector('[data-bot-send]');

  function isLinked() {
    const turns = Array.isArray(conversation?.turns) ? conversation.turns : [];
    return Boolean(
      linkCode?.used
      || turns.some((turn) => turn?.via === 'telegram'),
    );
  }

  function renderLink() {
    const linked = isLinked();
    const countdown = linkCode && !linkCode.used
      ? linkCodeCountdown(linkCode.expiresAt, now())
      : { expired: false, secondsRemaining: 0 };
    if (countdown.expired && linkCode && !linkCode.used) {
      linkExpired = true;
      linkCode = null;
      removeRememberedCode();
      stopLinkCodeListener();
    }

    const activeCode = linkCode && !linkCode.used && !linkExpired;
    const title = esc(t('admin.botChatPage.linkTitle'));
    const status = linked
      ? `<span class="admin-badge admin-badge--accepted">${esc(t('admin.botChatPage.linked'))}</span>`
      : `<span class="admin-badge admin-badge--unknown">${esc(t('admin.botChatPage.notLinked'))}</span>`;
    const codeBody = activeCode
      ? `<div class="admin-bot-chat__code-panel">
          <p><span>${esc(t('admin.botChatPage.codeInstruction'))}</span> <bdi dir="ltr">/link ${esc(linkCode.code)}</bdi></p>
          <div class="admin-bot-chat__code-row">
            <code dir="ltr">${esc(linkCode.code)}</code>
            <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-bot-action="copy">${esc(t('admin.botChatPage.copy'))}</button>
          </div>
          <p class="admin-bot-chat__countdown" data-bot-countdown>${esc(t('admin.botChatPage.codeExpiresIn', {
            time: formatBotCountdown(countdown.secondsRemaining, currentLocale()),
          }))}</p>
        </div>`
      : linkExpired
        ? `<p class="admin-bot-chat__link-message" role="status">${esc(t('admin.botChatPage.codeExpired'))}</p>`
        : '';
    const error = linkError
      ? errorState({
        title: t('admin.botChatPage.linkLoadErrorTitle'),
        text: t('admin.botChatPage.linkLoadErrorText'),
        actions: `<button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-bot-action="retry-link">${esc(t('admin.botChatPage.retry'))}</button>`,
      })
      : '';
    linkRegion.innerHTML = `
      <div class="admin-bot-chat__link-head">
        <div>
          <h2 class="admin-section__title" id="botChatLinkTitle">${title}</h2>
          <p class="admin-section__sub">${esc(t('admin.botChatPage.linkDescription'))}</p>
        </div>
        <div class="admin-bot-chat__link-actions">
          ${status}
          <button class="admin-btn admin-btn--primary" type="button" data-bot-action="link"${linkBusy || linkChecking || activeCode ? ' disabled' : ''}>
            ${esc(t(linkExpired ? 'admin.botChatPage.createNewCode' : 'admin.botChatPage.linkButton'))}
          </button>
        </div>
      </div>
      ${codeBody}
      ${error}`;
  }

  function currentLocale() {
    return document.documentElement.lang === 'ar' ? 'ar' : 'en';
  }

  function renderConversation() {
    if (conversationLoading) {
      conversationRegion.innerHTML = `<div class="admin-skeleton" aria-label="${esc(t('common.loading'))}"></div>`;
      return;
    }
    if (conversationError) {
      conversationRegion.innerHTML = errorState({
        title: t('admin.botChatPage.loadConversationErrorTitle'),
        text: t('admin.botChatPage.loadConversationErrorText'),
        actions: `<button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-bot-action="retry-conversation">${esc(t('admin.botChatPage.retry'))}</button>`,
      });
      return;
    }

    const turns = safeTurns(conversation?.turns || []);
    if (
      optimisticMessage
      && !turns.some((turn) => (
        turn.r === 'user'
        && turn.via === 'dashboard'
        && turn.t === optimisticMessage.text
        && Date.parse(turn.at) >= optimisticMessage.sentAt - 5000
      ))
    ) {
      turns.push({
        r: 'user',
        t: optimisticMessage.text,
        via: 'dashboard',
        at: new Date(optimisticMessage.sentAt).toISOString(),
        sending: true,
        id: optimisticMessage.id,
      });
    } else if (optimisticMessage) {
      optimisticMessage = null;
    }

    if (!turns.length) {
      conversationRegion.innerHTML = emptyState({
        iconName: 'i-mail',
        title: t('admin.botChatPage.emptyConversationTitle'),
        text: t('admin.botChatPage.emptyConversationText'),
      });
      return;
    }

    conversationRegion.innerHTML = turns.map((turn) => {
      const isUser = turn.r === 'user';
      const viaLabel = t(turn.via === 'telegram'
        ? 'admin.botChatPage.viaTelegram'
        : 'admin.botChatPage.viaDashboard');
      const sending = turn.sending
        ? `<small class="admin-bot-chat__sending">${esc(t('admin.botChatPage.sendingBubble'))}</small>`
        : '';
      return `
        <article class="admin-bot-chat__row admin-bot-chat__row--${isUser ? 'user' : 'model'}" data-turn-id="${esc(turn.id)}">
          <div class="admin-bot-chat__bubble admin-bot-chat__bubble--${isUser ? 'user' : 'model'}">
            <p dir="auto">${esc(turn.t)}</p>
            <footer>
              <span>${esc(viaLabel)}</span>
              ${sending}
            </footer>
          </div>
        </article>`;
    }).join('');
    conversationRegion.scrollTop = conversationRegion.scrollHeight;
  }

  function renderInbox() {
    if (inboxLoading) {
      inboxRegion.innerHTML = `<div class="admin-skeleton" aria-label="${esc(t('common.loading'))}"></div>`;
      updateComposer();
      return;
    }
    if (inboxError) {
      inboxRegion.innerHTML = errorState({
        title: t('admin.botChatPage.loadInboxErrorTitle'),
        text: t('admin.botChatPage.loadInboxErrorText'),
        actions: `<button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-bot-action="retry-inbox">${esc(t('admin.botChatPage.retry'))}</button>`,
      });
      updateComposer();
      return;
    }
    if (!inbox.length) {
      inboxRegion.innerHTML = emptyState({
        iconName: 'i-history',
        title: t('admin.botChatPage.emptyInboxTitle'),
        text: t('admin.botChatPage.emptyInboxText'),
      });
      updateComposer();
      return;
    }

    inboxRegion.innerHTML = `<div class="admin-bot-chat__requests">${inbox.map((entry) => {
      const statusKey = botInboxStatusKey(entry.status);
      const confirmable = entry.status === 'needs-confirm';
      const decisionBusy = pendingDecisions.has(entry.id);
      const decisionSent = entry.decision === 'ok' || entry.decision === 'no';
      return `
        <article class="admin-bot-chat__request">
          <div class="admin-bot-chat__request-head">
            <p class="admin-bot-chat__request-text" dir="auto">${esc(entry.text || '')}</p>
            <span class="admin-badge admin-badge--${esc(statusTone(entry.status))}">${esc(t(statusKey))}</span>
          </div>
          <time>${esc(formatDate(entry.createdAt))}</time>
          ${confirmable ? decisionSent
            ? `<p class="admin-bot-chat__decision-sent" role="status">${esc(t('admin.botChatPage.decisionSent'))}</p>`
            : `
            <div class="admin-bot-chat__confirmation">
              <h3>${esc(t('admin.botChatPage.confirmationTitle'))}</h3>
              <p dir="auto">${esc(entry.reply || '')}</p>
              <strong dir="auto">${esc(entry.confirmLabel || '')}</strong>
              <div class="admin-bot-chat__confirmation-actions">
                <button class="admin-btn admin-btn--primary admin-btn--sm" type="button" data-bot-action="decision" data-decision="ok" data-inbox-id="${esc(entry.id)}"${decisionBusy ? ' disabled' : ''}>${esc(t('admin.botChatPage.confirm'))}</button>
                <button class="admin-btn admin-btn--ghost admin-btn--sm" type="button" data-bot-action="decision" data-decision="no" data-inbox-id="${esc(entry.id)}"${decisionBusy ? ' disabled' : ''}>${esc(t('admin.botChatPage.cancel'))}</button>
              </div>
            </div>` : ''}
        </article>`;
    }).join('')}</div>`;
    updateComposer();
  }

  function updateComposer() {
    const sendState = botSendState(
      inbox,
      submitBusy || inboxLoading || Boolean(inboxError) || Boolean(localPendingId),
    );
    const blocked = sendState !== 'ready';
    messageInput.disabled = blocked;
    sendButton.disabled = blocked || !messageInput.value.trim();
    messageInput.setAttribute('aria-describedby', blocked ? 'botChatBlockedNote' : 'botChatReplyNote');
    const note = root.querySelector('[data-bot-composer-note]');
    if (note) {
      const noteKey = inboxError
        ? 'admin.botChatPage.inboxUnavailable'
        : blocked
          ? 'admin.botChatPage.waitForCurrent'
          : 'admin.botChatPage.replyTime';
      note.textContent = t(noteKey);
      note.id = blocked ? 'botChatBlockedNote' : 'botChatReplyNote';
    }
  }

  function syncLocalPending() {
    if (!localPendingId || localPendingId === '__creating__') return;
    const entry = inbox.find((item) => item.id === localPendingId);
    if (entry && !['pending', 'working', 'needs-confirm'].includes(entry.status)) {
      localPendingId = null;
    }
  }

  function safeTurns(rawTurns) {
    if (!Array.isArray(rawTurns)) return [];
    return sortBotTurns(rawTurns.map((turn, index) => {
      const role = turn?.r === 'user' ? 'user' : 'model';
      const via = turn?.via === 'telegram' ? 'telegram' : 'dashboard';
      const at = typeof turn?.at === 'string' ? turn.at : '';
      return {
        r: role,
        t: String(turn?.t ?? '').slice(0, 500),
        via,
        at,
        id: `turn-${index}`,
      };
    }));
  }

  function statusTone(status) {
    if (status === 'done') return 'accepted';
    if (status === 'needs-confirm') return 'review';
    if (status === 'error') return 'cancelled';
    if (status === 'pending' || status === 'working') return 'pending';
    return 'unknown';
  }

  function render() {
    renderLink();
    renderConversation();
    renderInbox();
  }

  function stopLinkCodeListener() {
    unsubscribeLinkCode?.();
    unsubscribeLinkCode = null;
    if (countdownTimer !== null) {
      window.clearInterval(countdownTimer);
      countdownTimer = null;
    }
  }

  function removeRememberedCode() {
    try {
      storage.removeItem(storageKey);
    } catch {
      showToast(t('admin.botChatPage.sessionStorageError'), 'error');
    }
  }

  function rememberCode(code) {
    try {
      storage.setItem(storageKey, code);
      return true;
    } catch {
      showToast(t('admin.botChatPage.sessionStorageError'), 'error');
      return false;
    }
  }

  function startLinkCodeListener(code) {
    stopLinkCodeListener();
    unsubscribeLinkCode = store.watchLinkCode(
      code,
      (data) => {
        if (destroyed) return;
        if (!data || data.adminUid !== uid) {
          linkCode = null;
          linkExpired = false;
          removeRememberedCode();
          renderLink();
          return;
        }
        linkCode = { ...data, code };
        linkError = null;
        if (data.used === true) {
          linkExpired = false;
          removeRememberedCode();
          stopLinkCodeListener();
        } else if (linkCodeCountdown(data.expiresAt, now()).expired) {
          linkCode = null;
          linkExpired = true;
          removeRememberedCode();
          stopLinkCodeListener();
        } else if (countdownTimer === null) {
          countdownTimer = window.setInterval(updateCountdown, 1000);
        }
        renderLink();
      },
      (error) => {
        if (destroyed) return;
        linkError = error;
        renderLink();
      },
    );
  }

  function updateCountdown() {
    if (!linkCode || linkCode.used) return;
    const countdown = linkCodeCountdown(linkCode.expiresAt, now());
    if (countdown.expired) {
      linkCode = null;
      linkExpired = true;
      removeRememberedCode();
      stopLinkCodeListener();
      renderLink();
      return;
    }
    const element = root.querySelector('[data-bot-countdown]');
    if (element) {
      element.textContent = t('admin.botChatPage.codeExpiresIn', {
        time: formatBotCountdown(countdown.secondsRemaining, currentLocale()),
      });
    }
  }

  async function restoreRememberedCode() {
    try {
      const remembered = storage.getItem(storageKey) || '';
      if (!remembered) return;
      if (!isBotLinkCode(remembered)) {
        removeRememberedCode();
        return;
      }
      const saved = await store.getLinkCode(remembered);
      if (destroyed) return;
      if (!saved || saved.adminUid !== uid) {
        removeRememberedCode();
        return;
      }
      linkCode = { ...saved, code: remembered };
      if (saved.used === true) {
        removeRememberedCode();
      } else if (linkCodeCountdown(saved.expiresAt, now()).expired) {
        linkCode = null;
        linkExpired = true;
        removeRememberedCode();
        renderLink();
        return;
      }
      startLinkCodeListener(remembered);
      renderLink();
    } catch (error) {
      linkError = error;
      renderLink();
    } finally {
      linkChecking = false;
      renderLink();
    }
  }

  async function createLinkCode() {
    if (linkChecking || linkBusy || (linkCode && !linkExpired && !linkCode.used)) {
      renderLink();
      return;
    }
    linkBusy = true;
    linkError = null;
    renderLink();
    try {
      let remembered = '';
      try {
        remembered = storage.getItem(storageKey) || '';
      } catch {
        throw new Error('session-storage-unavailable');
      }
      if (isBotLinkCode(remembered)) {
        const saved = await store.getLinkCode(remembered);
        if (saved?.adminUid === uid) {
          if (saved.used === true) {
            linkCode = { ...saved, code: remembered };
            linkExpired = false;
            removeRememberedCode();
            startLinkCodeListener(remembered);
            return;
          }
          if (!linkCodeCountdown(saved.expiresAt, now()).expired) {
            linkCode = { ...saved, code: remembered };
            linkExpired = false;
            startLinkCodeListener(remembered);
            return;
          }
        }
        removeRememberedCode();
      }

      const code = generateBotLinkCode(cryptoApi);
      const expiresAt = new Date(now() + BOT_LINK_CODE_TTL_MS);
      if (!rememberCode(code)) throw new Error('session-storage-unavailable');
      try {
        await store.createLinkCode({ code, adminUid: uid, expiresAt });
      } catch (error) {
        removeRememberedCode();
        throw error;
      }
      linkCode = { code, adminUid: uid, used: false, expiresAt };
      linkExpired = false;
      startLinkCodeListener(code);
    } catch (error) {
      linkError = error;
      showToast(t('admin.botChatPage.linkCreateError'), 'error');
    } finally {
      linkBusy = false;
      renderLink();
    }
  }

  async function copyCommand() {
    if (!linkCode?.code) return;
    try {
      await navigator.clipboard.writeText(`/link ${linkCode.code}`);
      showToast(t('admin.botChatPage.copied'));
    } catch {
      showToast(t('admin.botChatPage.copyError'), 'error');
    }
  }

  async function sendMessage() {
    if (botSendState(
      inbox,
      submitBusy || inboxLoading || Boolean(inboxError) || Boolean(localPendingId),
    ) !== 'ready') return;
    const text = messageInput.value.trim();
    if (!text) {
      showToast(t('admin.botChatPage.messageRequired'), 'error');
      return;
    }
    if (text.length > MAX_MESSAGE_LENGTH) {
      showToast(t('admin.botChatPage.messageTooLong'), 'error');
      return;
    }
    submitBusy = true;
    localPendingId = '__creating__';
    optimisticMessage = {
      id: `optimistic-${++optimisticSequence}`,
      text,
      sentAt: now(),
    };
    renderConversation();
    updateComposer();
    try {
      const created = await store.createInboxMessage({ adminUid: uid, text });
      localPendingId = created?.id || '__creating__';
      syncLocalPending();
      messageInput.value = '';
      optimisticMessage = optimisticMessage?.text === text ? optimisticMessage : null;
      renderConversation();
    } catch (error) {
      optimisticMessage = null;
      localPendingId = null;
      showToast(t('admin.botChatPage.sendError'), 'error');
    } finally {
      submitBusy = false;
      updateComposer();
    }
  }

  async function setDecision(id, decision) {
    if (!id || !['ok', 'no'].includes(decision) || pendingDecisions.has(id)) return;
    const entry = inbox.find((item) => item.id === id);
    if (!entry || entry.status !== 'needs-confirm') return;
    pendingDecisions.add(id);
    renderInbox();
    try {
      await store.setDecision(id, decision);
    } catch {
      showToast(t('admin.botChatPage.decisionError'), 'error');
    } finally {
      pendingDecisions.delete(id);
      renderInbox();
    }
  }

  function retryConversation() {
    unsubscribeConversation?.();
    conversationLoading = true;
    conversationError = null;
    renderConversation();
    subscribeConversation();
  }

  function retryInbox() {
    unsubscribeInbox?.();
    inboxLoading = true;
    inboxError = null;
    renderInbox();
    subscribeInbox();
  }

  function retryLinkCode() {
    linkChecking = true;
    linkError = null;
    renderLink();
    restoreRememberedCode();
  }

  function subscribeConversation() {
    unsubscribeConversation = store.watchConversation(
      uid,
      (data) => {
        if (destroyed) return;
        conversation = data;
        conversationLoading = false;
        conversationError = null;
        renderLink();
        renderConversation();
      },
      (error) => {
        if (destroyed) return;
        conversationLoading = false;
        conversationError = error;
        renderConversation();
      },
    );
  }

  function subscribeInbox() {
    unsubscribeInbox = store.watchInbox(
      uid,
      (data) => {
        if (destroyed) return;
        inbox = Array.isArray(data) ? data : [];
        inboxLoading = false;
        inboxError = null;
        syncLocalPending();
        renderInbox();
      },
      (error) => {
        if (destroyed) return;
        inboxLoading = false;
        inboxError = error;
        renderInbox();
      },
    );
  }

  function onRootClick(event) {
    const button = event.target instanceof Element
      ? event.target.closest('[data-bot-action]')
      : null;
    if (!button || !root.contains(button)) return;
    const action = button.dataset.botAction;
    if (action === 'link') createLinkCode();
    if (action === 'copy') copyCommand();
    if (action === 'copy-command') copyCommand();
    if (action === 'decision') setDecision(button.dataset.inboxId, button.dataset.decision);
    if (action === 'retry-conversation') retryConversation();
    if (action === 'retry-inbox') retryInbox();
    if (action === 'retry-link') retryLinkCode();
  }

  function onFormSubmit(event) {
    event.preventDefault();
    sendMessage();
  }

  function onMessageKeydown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (!sendButton.disabled) form.requestSubmit();
    }
  }

  function onMessageInput() {
    updateComposer();
  }

  function onLocaleChange() {
    render();
  }

  root.addEventListener('click', onRootClick);
  form.addEventListener('submit', onFormSubmit);
  messageInput.addEventListener('keydown', onMessageKeydown);
  messageInput.addEventListener('input', onMessageInput);
  document.addEventListener('localechange', onLocaleChange);

  subscribeConversation();
  subscribeInbox();
  render();
  restoreRememberedCode();

  return {
    destroy() {
      destroyed = true;
      unsubscribeConversation?.();
      unsubscribeInbox?.();
      stopLinkCodeListener();
      root.removeEventListener('click', onRootClick);
      form.removeEventListener('submit', onFormSubmit);
      messageInput.removeEventListener('keydown', onMessageKeydown);
      messageInput.removeEventListener('input', onMessageInput);
      document.removeEventListener('localechange', onLocaleChange);
    },
  };
}

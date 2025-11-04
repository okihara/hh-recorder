// ローカルストレージのキー
const STORAGE_KEY = 'poker-hand-history';

// アプリケーション状態
let handHistory = [];
let selectedCards = [];
let currentSelectionMode = null; // 'hand', 'flop', 'turn', 'river'
let currentTargetInput = null;
let usedCards = []; // 既に使用されているカード

// トランプカードの定義
const SUITS = {
    'h': { name: 'Hearts', symbol: '♥', color: 'red' },
    'd': { name: 'Diamonds', symbol: '♦', color: 'blue' },
    'c': { name: 'Clubs', symbol: '♣', color: 'green' },
    's': { name: 'Spades', symbol: '♠', color: 'black' }
};

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K'];

// 全52枚のカードを生成
const ALL_CARDS = [];
for (const rank of RANKS) {
    for (const suit in SUITS) {
        ALL_CARDS.push({ rank, suit });
    }
}

// DOM要素
const handForm = document.getElementById('hand-form');
const historyList = document.getElementById('history-list');
const handCount = document.getElementById('hand-count');
const handInput = document.getElementById('hand');
const flopCardsInput = document.getElementById('flop-cards');
const turnCardInput = document.getElementById('turn-card');
const riverCardInput = document.getElementById('river-card');
const stackInput = document.getElementById('stack');
const modal = document.getElementById('card-selector-modal');
const modalTitle = document.getElementById('modal-title');
const cardGrid = document.getElementById('card-grid');
const selectionDisplay = document.getElementById('selection-display');
const confirmBtn = document.getElementById('confirm-selection');
const cancelBtn = document.getElementById('cancel-selection');
const closeModalBtn = document.getElementById('close-modal');
const clearSelectionBtn = document.getElementById('clear-selection');

// テンキーダイアログの要素
const numpadModal = document.getElementById('numpad-modal');
const numpadValue = document.getElementById('numpad-value');
const numpadConfirm = document.getElementById('numpad-confirm');
const numpadClear = document.getElementById('numpad-clear');
const closeNumpadBtn = document.getElementById('close-numpad');

// 初期化
document.addEventListener('DOMContentLoaded', () => {
    loadHistory();
    renderHistory();
    initializeCardSelector();

    // フォーム送信イベント
    handForm.addEventListener('submit', handleFormSubmit);

    // カード選択イベント - 入力欄クリック
    handInput.addEventListener('click', () => openCardSelector('hand', handInput, 2));
    flopCardsInput.addEventListener('click', () => openCardSelector('flop', flopCardsInput, 3));
    turnCardInput.addEventListener('click', () => openCardSelector('turn', turnCardInput, 1));
    riverCardInput.addEventListener('click', () => openCardSelector('river', riverCardInput, 1));

    // スタック入力クリック - テンキーダイアログを開く
    stackInput.addEventListener('click', openNumpad);

    // モーダル操作
    confirmBtn.addEventListener('click', confirmCardSelection);
    cancelBtn.addEventListener('click', closeCardSelector);
    closeModalBtn.addEventListener('click', closeCardSelector);
    clearSelectionBtn.addEventListener('click', clearCardSelection);

    // テンキーダイアログ操作
    numpadConfirm.addEventListener('click', confirmNumpad);
    numpadClear.addEventListener('click', clearNumpad);
    closeNumpadBtn.addEventListener('click', closeNumpad);

    // テンキーボタンのイベント
    document.querySelectorAll('.numpad-btn').forEach(btn => {
        btn.addEventListener('click', handleNumpadClick);
    });

    // モーダル背景クリックで閉じる
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            closeCardSelector();
        }
    });

    numpadModal.addEventListener('click', (e) => {
        if (e.target === numpadModal) {
            closeNumpad();
        }
    });
});

// フォーム送信処理
function handleFormSubmit(e) {
    e.preventDefault();

    // フォームデータ取得
    const formData = new FormData(handForm);
    const handData = {
        id: Date.now(), // ユニークID
        timestamp: new Date().toISOString(),
        stack: formData.get('stack') || '',
        hand: formData.get('hand').trim(),
        preflop: formData.get('preflop').trim(),
        flopCards: formData.get('flopCards') || '',
        flop: formData.get('flop').trim(),
        turnCard: formData.get('turnCard') || '',
        turn: formData.get('turn').trim(),
        riverCard: formData.get('riverCard') || '',
        river: formData.get('river').trim()
    };

    // ハンドが入力されているか確認（必須）
    if (!handData.hand) {
        alert('ハンドの入力は必須です');
        return;
    }

    // 履歴に追加
    handHistory.unshift(handData); // 最新を先頭に追加

    // 保存
    saveHistory();

    // 表示更新
    renderHistory();

    // フォームクリア
    handForm.reset();

    // ハンド入力欄にフォーカス
    document.getElementById('hand').focus();
}

// 履歴を削除
function deleteHand(id) {
    if (!confirm('このハンドを削除しますか？')) {
        return;
    }

    handHistory = handHistory.filter(hand => hand.id !== id);
    saveHistory();
    renderHistory();
}

// ローカルストレージから読み込み
function loadHistory() {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
            handHistory = JSON.parse(stored);
        }
    } catch (error) {
        console.error('履歴の読み込みに失敗しました:', error);
        handHistory = [];
    }
}

// ローカルストレージに保存
function saveHistory() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(handHistory));
    } catch (error) {
        console.error('履歴の保存に失敗しました:', error);
        alert('データの保存に失敗しました');
    }
}

// 履歴を画面に表示
function renderHistory() {
    // カウント更新
    handCount.textContent = `${handHistory.length}件`;

    // 履歴がない場合
    if (handHistory.length === 0) {
        historyList.innerHTML = '<p class="no-data">まだハンドが記録されていません</p>';
        return;
    }

    // 履歴カードを生成
    historyList.innerHTML = handHistory.map((hand, index) => {
        return createHandCard(hand, index + 1);
    }).join('');

    // 削除ボタンのイベントリスナーを設定
    document.querySelectorAll('.btn-delete').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = parseInt(e.target.dataset.id);
            deleteHand(id);
        });
    });
}

// ハンドカードのHTMLを生成
function createHandCard(hand, number) {
    const timestamp = formatTimestamp(hand.timestamp);

    return `
        <div class="hand-card">
            <div class="hand-card-header">
                <div class="hand-info">
                    <span class="hand-number">#${number}</span>
                    <span class="hand-value">${formatCards(hand.hand)}</span>
                    <span class="hand-timestamp">${timestamp}</span>
                </div>
                <button class="btn-delete" data-id="${hand.id}">削除</button>
            </div>
            <div class="hand-details">
                ${createDetailItem('スタック', hand.stack)}
                ${createDetailItem('プリフロップ', hand.preflop)}
                ${createDetailItem('フロップカード', hand.flopCards, true)}
                ${createDetailItem('フロップ', hand.flop)}
                ${createDetailItem('ターンカード', hand.turnCard, true)}
                ${createDetailItem('ターン', hand.turn)}
                ${createDetailItem('リバーカード', hand.riverCard, true)}
                ${createDetailItem('リバー', hand.river)}
            </div>
        </div>
    `;
}

// 詳細項目のHTMLを生成
function createDetailItem(label, value, isCard = false) {
    const isEmpty = !value || value.trim() === '';
    let displayValue;

    if (isEmpty) {
        displayValue = '-';
    } else if (isCard) {
        displayValue = formatCards(value);
    } else {
        displayValue = escapeHtml(value);
    }

    const emptyClass = isEmpty ? ' empty' : '';

    return `
        <div class="detail-item">
            <span class="detail-label">${label}:</span>
            <span class="detail-value${emptyClass}">${displayValue}</span>
        </div>
    `;
}

// タイムスタンプをフォーマット
function formatTimestamp(isoString) {
    const date = new Date(isoString);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');

    return `${year}/${month}/${day} ${hours}:${minutes}`;
}

// HTMLエスケープ（XSS対策）
function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
}

// カード文字列をトランプ表示に変換
function formatCards(cardString) {
    if (!cardString || cardString.trim() === '') {
        return '';
    }

    // 2文字ずつに分割（例: "AhKs" -> ["Ah", "Ks"]）
    const cards = cardString.match(/.{2}/g) || [];

    return cards.map(card => {
        const rank = card[0];
        const suit = card[1];
        const suitInfo = SUITS[suit];

        if (!suitInfo) return card;

        return `<span class="card-display ${suitInfo.color}">${rank}${suitInfo.symbol}</span>`;
    }).join(' ');
}

// ===== カード選択機能 =====

// カード選択UIを初期化
function initializeCardSelector() {
    // スート別に行を生成
    const suitsOrder = ['s', 'h', 'd', 'c']; // スペード、ハート、ダイヤ、クラブの順

    cardGrid.innerHTML = suitsOrder.map(suit => {
        const suitInfo = SUITS[suit];
        const cardsInSuit = RANKS.map(rank => {
            const cardId = `${rank}${suit}`;
            return `
                <div class="playing-card ${suitInfo.color}" data-card="${cardId}">
                    <div class="card-rank">${rank}</div>
                    <div class="card-suit">${suitInfo.symbol}</div>
                </div>
            `;
        }).join('');

        return `
            <div class="card-row">
                <div class="suit-label ${suitInfo.color}">
                    <span class="suit-symbol">${suitInfo.symbol}</span>
                </div>
                <div class="cards-in-row">
                    ${cardsInSuit}
                </div>
            </div>
        `;
    }).join('');

    // カードクリックイベント
    cardGrid.addEventListener('click', (e) => {
        const cardElement = e.target.closest('.playing-card');
        if (!cardElement || cardElement.classList.contains('disabled')) {
            return;
        }

        const cardId = cardElement.dataset.card;
        toggleCardSelection(cardId, cardElement);
    });
}

// カード選択をトグル
function toggleCardSelection(cardId, cardElement) {
    const index = selectedCards.indexOf(cardId);
    const maxCards = getMaxCardsForMode();

    if (index > -1) {
        // 選択解除
        selectedCards.splice(index, 1);
        cardElement.classList.remove('selected');
    } else {
        // 新規選択
        if (selectedCards.length >= maxCards) {
            // すでに上限枚数選択済みの場合は何もしない
            return;
        }
        selectedCards.push(cardId);
        cardElement.classList.add('selected');
    }

    updateSelectionDisplay();
    updateConfirmButton();
    updateCardStates();
}

// 選択モードに応じた最大枚数を取得
function getMaxCardsForMode() {
    switch (currentSelectionMode) {
        case 'hand': return 2;
        case 'flop': return 3;
        case 'turn': return 1;
        case 'river': return 1;
        default: return 2;
    }
}

// 選択表示を更新
function updateSelectionDisplay() {
    if (selectedCards.length === 0) {
        selectionDisplay.textContent = 'なし';
    } else {
        selectionDisplay.textContent = selectedCards.join(' ');
    }
}

// 確定ボタンの状態を更新
function updateConfirmButton() {
    const maxCards = getMaxCardsForMode();
    confirmBtn.disabled = selectedCards.length !== maxCards;
}

// カードの有効/無効状態を更新
function updateCardStates() {
    const maxCards = getMaxCardsForMode();

    if (selectedCards.length >= maxCards) {
        // 上限枚数選択済みの場合、未選択のカードを無効化
        document.querySelectorAll('.playing-card').forEach(card => {
            const cardId = card.dataset.card;
            if (!card.classList.contains('selected')) {
                card.classList.add('disabled');
            }
        });
    } else {
        // 上限未満の場合、使用済みカード以外を有効化
        document.querySelectorAll('.playing-card').forEach(card => {
            const cardId = card.dataset.card;
            if (usedCards.includes(cardId) && !selectedCards.includes(cardId)) {
                card.classList.add('disabled');
            } else {
                card.classList.remove('disabled');
            }
        });
    }
}

// モーダルを開く
function openCardSelector(mode, targetInput, maxCards) {
    currentSelectionMode = mode;
    currentTargetInput = targetInput;

    // 既に使用されているカードのリストを更新
    updateUsedCards();

    // モーダルタイトルを更新
    const titles = {
        'hand': 'ハンドを選択（2枚）',
        'flop': 'フロップを選択（3枚）',
        'turn': 'ターンを選択（1枚）',
        'river': 'リバーを選択（1枚）'
    };
    modalTitle.textContent = titles[mode] || 'カードを選択';

    // 既存の選択を復元（編集時）
    const existingValue = targetInput.value;
    if (existingValue) {
        selectedCards = existingValue.match(/.{2}/g) || [];
    }

    // モーダルを表示
    modal.classList.add('show');
    document.body.style.overflow = 'hidden';

    // カード状態を更新
    updateCardStates();
    updateSelectionDisplay();
    updateConfirmButton();

    // 選択済みカードを視覚的に表示
    document.querySelectorAll('.playing-card').forEach(card => {
        if (selectedCards.includes(card.dataset.card)) {
            card.classList.add('selected');
        }
    });
}

// 使用済みカードのリストを更新
function updateUsedCards() {
    usedCards = [];

    // ハンド
    if (handInput.value && currentSelectionMode !== 'hand') {
        const handCards = handInput.value.match(/.{2}/g) || [];
        usedCards.push(...handCards);
    }

    // フロップ
    if (flopCardsInput.value && currentSelectionMode !== 'flop') {
        const flopCards = flopCardsInput.value.match(/.{2}/g) || [];
        usedCards.push(...flopCards);
    }

    // ターン
    if (turnCardInput.value && currentSelectionMode !== 'turn') {
        usedCards.push(turnCardInput.value);
    }

    // リバー
    if (riverCardInput.value && currentSelectionMode !== 'river') {
        usedCards.push(riverCardInput.value);
    }
}

// モーダルを閉じる
function closeCardSelector() {
    modal.classList.remove('show');
    document.body.style.overflow = ''; // スクロール有効化

    // 選択をリセット
    clearCardSelection();
}

// 選択をクリア
function clearCardSelection() {
    selectedCards = [];
    document.querySelectorAll('.playing-card').forEach(card => {
        card.classList.remove('selected', 'disabled');
    });
    updateSelectionDisplay();
    updateConfirmButton();
}

// カード選択を確定
function confirmCardSelection() {
    const maxCards = getMaxCardsForMode();
    if (selectedCards.length !== maxCards) {
        return;
    }

    // 対象の入力欄に設定
    if (currentTargetInput) {
        currentTargetInput.value = selectedCards.join('');
    }

    // モーダルを閉じる
    modal.classList.remove('show');
    document.body.style.overflow = '';

    // 選択をリセット
    clearCardSelection();

    // 状態をクリア
    currentSelectionMode = null;
    currentTargetInput = null;
}

// ===== テンキーダイアログ機能 =====

// テンキーダイアログを開く
function openNumpad() {
    // 既存の値を復元
    const existingValue = stackInput.value;
    numpadValue.value = existingValue || '0';

    // モーダルを表示
    numpadModal.classList.add('show');
    document.body.style.overflow = 'hidden';
}

// テンキーダイアログを閉じる
function closeNumpad() {
    numpadModal.classList.remove('show');
    document.body.style.overflow = '';
}

// テンキーボタンのクリック処理
function handleNumpadClick(e) {
    const btn = e.currentTarget;
    const value = btn.dataset.value;
    const action = btn.dataset.action;

    let currentValue = numpadValue.value;

    if (action === 'backspace') {
        // バックスペース
        if (currentValue.length <= 1) {
            numpadValue.value = '0';
        } else {
            numpadValue.value = currentValue.slice(0, -1);
        }
    } else if (value) {
        // 数字または小数点
        if (currentValue === '0' && value !== '.') {
            // "0"の状態で数字を押した場合は置き換え
            numpadValue.value = value;
        } else if (value === '.' && currentValue.includes('.')) {
            // 既に小数点がある場合は何もしない
            return;
        } else {
            // 通常の追加
            numpadValue.value = currentValue + value;
        }
    }
}

// テンキーをクリア
function clearNumpad() {
    numpadValue.value = '0';
}

// テンキー入力を確定
function confirmNumpad() {
    const value = numpadValue.value;

    // "0"の場合は空文字にする
    if (value === '0') {
        stackInput.value = '';
    } else {
        stackInput.value = value;
    }

    closeNumpad();
}

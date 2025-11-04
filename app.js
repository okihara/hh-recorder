// ローカルストレージのキー
const STORAGE_KEY = 'poker-hand-history';

// アプリケーション状態
let handHistory = [];
let selectedCards = [];

// トランプカードの定義
const SUITS = {
    'h': { name: 'Hearts', symbol: '♥', color: 'red' },
    'd': { name: 'Diamonds', symbol: '♦', color: 'red' },
    'c': { name: 'Clubs', symbol: '♣', color: 'black' },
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
const selectCardsBtn = document.getElementById('select-cards-btn');
const modal = document.getElementById('card-selector-modal');
const cardGrid = document.getElementById('card-grid');
const selectionDisplay = document.getElementById('selection-display');
const confirmBtn = document.getElementById('confirm-selection');
const cancelBtn = document.getElementById('cancel-selection');
const closeModalBtn = document.getElementById('close-modal');
const clearSelectionBtn = document.getElementById('clear-selection');

// 初期化
document.addEventListener('DOMContentLoaded', () => {
    loadHistory();
    renderHistory();
    initializeCardSelector();

    // フォーム送信イベント
    handForm.addEventListener('submit', handleFormSubmit);

    // カード選択ボタン
    selectCardsBtn.addEventListener('click', openCardSelector);
    handInput.addEventListener('click', openCardSelector);

    // モーダル操作
    confirmBtn.addEventListener('click', confirmCardSelection);
    cancelBtn.addEventListener('click', closeCardSelector);
    closeModalBtn.addEventListener('click', closeCardSelector);
    clearSelectionBtn.addEventListener('click', clearCardSelection);

    // モーダル背景クリックで閉じる
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            closeCardSelector();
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
        flop: formData.get('flop').trim(),
        turn: formData.get('turn').trim(),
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
                    <span class="hand-value">${escapeHtml(hand.hand)}</span>
                    <span class="hand-timestamp">${timestamp}</span>
                </div>
                <button class="btn-delete" data-id="${hand.id}">削除</button>
            </div>
            <div class="hand-details">
                ${createDetailItem('スタック', hand.stack)}
                ${createDetailItem('プリフロップ', hand.preflop)}
                ${createDetailItem('フロップ', hand.flop)}
                ${createDetailItem('ターン', hand.turn)}
                ${createDetailItem('リバー', hand.river)}
            </div>
        </div>
    `;
}

// 詳細項目のHTMLを生成
function createDetailItem(label, value) {
    const isEmpty = !value || value.trim() === '';
    const displayValue = isEmpty ? '-' : escapeHtml(value);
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

    if (index > -1) {
        // 選択解除
        selectedCards.splice(index, 1);
        cardElement.classList.remove('selected');
    } else {
        // 新規選択
        if (selectedCards.length >= 2) {
            // すでに2枚選択済みの場合は何もしない
            return;
        }
        selectedCards.push(cardId);
        cardElement.classList.add('selected');
    }

    updateSelectionDisplay();
    updateConfirmButton();
    updateCardStates();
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
    confirmBtn.disabled = selectedCards.length !== 2;
}

// カードの有効/無効状態を更新
function updateCardStates() {
    if (selectedCards.length >= 2) {
        // 2枚選択済みの場合、未選択のカードを無効化
        document.querySelectorAll('.playing-card').forEach(card => {
            if (!card.classList.contains('selected')) {
                card.classList.add('disabled');
            }
        });
    } else {
        // 2枚未満の場合、すべて有効化
        document.querySelectorAll('.playing-card').forEach(card => {
            card.classList.remove('disabled');
        });
    }
}

// モーダルを開く
function openCardSelector() {
    modal.classList.add('show');
    document.body.style.overflow = 'hidden'; // スクロール無効化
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
    if (selectedCards.length !== 2) {
        return;
    }

    // ハンド入力欄に設定
    handInput.value = selectedCards.join('');

    // モーダルを閉じる
    modal.classList.remove('show');
    document.body.style.overflow = '';

    // 選択をリセット
    clearCardSelection();
}

const toggle = document.getElementById('toggle');
const opacityRange = document.getElementById('opacityRange');
const opacityValue = document.getElementById('opacityValue');
const gapRange = document.getElementById('gapRange');
const gapValue = document.getElementById('gapValue');
const input = document.getElementById('stockCode');
const addBtn = document.getElementById('addBtn');
const listContainer = document.getElementById('stockList');
const sizeSelect = document.getElementById('fontSizeSelect');

// 1. 初始化
chrome.storage.local.get(['myStocks', 'fontSize', 'userOpacity', 'stockGap'], (result) => {
  // 恢复样式配置 (这是全局通用的)
  sizeSelect.value = result.fontSize || "16";
  
  const savedOpacity = result.userOpacity !== undefined ? result.userOpacity : 20;
  opacityRange.value = savedOpacity;
  opacityValue.innerText = savedOpacity;

  const savedGap = result.stockGap !== undefined ? result.stockGap : 30;
  gapRange.value = savedGap;
  gapValue.innerText = savedGap;
  
  const stocks = result.myStocks || ['sh000001'];
  renderList(stocks);

  // 🟢 关键：开关状态不再读 storage，而是去问当前网页
  // 问当前激活的标签页：你到底开没开？
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]) {
      chrome.tabs.sendMessage(tabs[0].id, { action: "askStatus" }, (response) => {
        // 如果网页没加载完，或者没有 content.js，可能会报错，忽略即可
        if (chrome.runtime.lastError) {
          toggle.checked = false; // 连不上就默认当关
        } else {
          toggle.checked = response && response.status; // 按网页说的做
        }
      });
    }
  });
});

// 2. 拨动开关
toggle.addEventListener('change', () => {
  const isShow = toggle.checked;
  // 🟢 注意：这里不再保存 showStock 到 storage.local 了！
  // 而是直接发命令给当前网页
  notifyContent({ action: "updateDisplay", status: isShow });
});

// --- 下面这些样式调整依然保存到全局 ---
opacityRange.addEventListener('input', () => {
  const val = opacityRange.value;
  opacityValue.innerText = val;
  chrome.storage.local.set({ userOpacity: val });
  notifyContent({ action: "updateOpacity", value: val });
});

gapRange.addEventListener('input', () => {
  const val = gapRange.value;
  gapValue.innerText = val;
  chrome.storage.local.set({ stockGap: val });
  notifyContent({ action: "updateGap", value: val });
});

sizeSelect.addEventListener('change', () => {
  const newSize = sizeSelect.value;
  chrome.storage.local.set({ fontSize: newSize });
  notifyContent({ action: "updateSize", size: newSize });
});

function notifyContent(message) {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]) {
      chrome.tabs.sendMessage(tabs[0].id, message, () => {});
    }
  });
}

// 添加股票逻辑 (保持不变)
addBtn.addEventListener('click', () => {
  let code = input.value.trim();
  if (!code) return;
  if (/^\d+$/.test(code)) {
    if (code.length === 5) code = 'rt_hk' + code;
    else if (code.length === 6) {
      if (code.startsWith('6') || code.startsWith('5')) code = 'sh' + code;
      else code = 'sz' + code;
    }
  }
  chrome.storage.local.get(['myStocks'], (result) => {
    let stocks = result.myStocks || ['sh000001'];
    if (!stocks.includes(code)) {
      stocks.push(code);
      chrome.storage.local.set({ myStocks: stocks }, () => renderList(stocks));
      input.value = '';
    } else { alert("已经加过啦！"); }
  });
});

// 渲染列表逻辑 (保持不变)
function renderList(stocks) {
  listContainer.innerHTML = '';
  stocks.forEach((code, index) => {
    const div = document.createElement('div');
    div.className = 'list-item';
    div.draggable = true;
    const cleanCode = code.replace('sh', '').replace('sz', '').replace('rt_hk', '');
    const handle = document.createElement('span');
    handle.className = 'drag-handle';
    handle.innerText = '⠿'; 
    const textSpan = document.createElement('span');
    textSpan.innerText = cleanCode;
    textSpan.style.flex = "1";
    const delBtn = document.createElement('span');
    delBtn.className = 'delete-btn';
    delBtn.innerText = '✕';
    delBtn.onclick = (e) => {
      e.stopPropagation();
      const newStocks = stocks.filter(s => s !== code);
      chrome.storage.local.set({ myStocks: newStocks }, () => renderList(newStocks));
    };
    div.appendChild(handle);
    div.appendChild(textSpan);
    div.appendChild(delBtn);

    div.addEventListener('dragstart', (e) => { div.classList.add('dragging'); e.dataTransfer.setData('text/plain', index); });
    div.addEventListener('dragend', () => { div.classList.remove('dragging'); });
    div.addEventListener('dragover', (e) => { e.preventDefault(); });
    div.addEventListener('drop', (e) => {
      e.preventDefault();
      const fromIndex = parseInt(e.dataTransfer.getData('text/plain'));
      const toIndex = index;
      if (fromIndex === toIndex) return;
      const newStocks = [...stocks];
      const [movedItem] = newStocks.splice(fromIndex, 1);
      newStocks.splice(toIndex, 0, movedItem);
      chrome.storage.local.set({ myStocks: newStocks }, () => { renderList(newStocks); });
    });
    listContainer.appendChild(div);
  });
}
console.log("👴 听差 content.js (单网页独立版) 已就位！");

// 默认配置
let currentConfig = {
  show: false, // 默认为关，等待初始化读取 sessionStorage
  size: "16",
  opacity: 20,
  gap: 30
};

// 1. 初始化
// 先读全局的“样式配置”
chrome.storage.local.get(['fontSize', 'userOpacity', 'stockGap'], (result) => {
  currentConfig.size = result.fontSize || "16";
  currentConfig.opacity = result.userOpacity !== undefined ? result.userOpacity : 20;
  currentConfig.gap = result.stockGap !== undefined ? result.stockGap : 30;
  
  // 🟢 关键修改：不再读 showStock，而是读网页自己的 sessionStorage
  // sessionStorage 是浏览器给每个标签页单独的记事本
  const sessionStatus = sessionStorage.getItem('nana_stock_show');
  currentConfig.show = (sessionStatus === 'true'); // 如果记着是 true，那就开
  
  if (currentConfig.show) {
    renderBarWrapper();
  }
});

// 2. 听电话
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  // 🟢 只有 Popup 打开时，会发这个消息来问：“我该显示开还是关？”
  if (request.action === "askStatus") {
    sendResponse({ status: currentConfig.show });
    return;
  }

  // 🟢 收到开关命令 (只针对当前网页)
  if (request.action === "updateDisplay") {
    currentConfig.show = request.status;
    // 把状态记在自己的小本本里，刷新页面也能记住
    sessionStorage.setItem('nana_stock_show', request.status);
    
    // 重新读一遍样式，确保同步
    chrome.storage.local.get(['fontSize', 'userOpacity', 'stockGap'], (res) => {
      currentConfig.size = res.fontSize || "16";
      currentConfig.opacity = res.userOpacity !== undefined ? res.userOpacity : 20;
      currentConfig.gap = res.stockGap !== undefined ? res.stockGap : 30;
      renderBarWrapper();
    });
  }
  
  // 下面这些是样式调整，依然通用
  if (request.action === "updateSize") {
    currentConfig.size = request.size;
    updateStyles();
  }
  if (request.action === "updateOpacity") {
    currentConfig.opacity = request.value;
    updateStyles();
  }
  if (request.action === "updateGap") {
    currentConfig.gap = request.value;
    renderStockContent(lastReceivedData);
  }
});

let lastReceivedData = [];

// 3. 造条条 (保持不变)
function renderBarWrapper() {
  let myBar = document.getElementById('nana-stock-bar');
  
  if (!currentConfig.show) {
    if (myBar) myBar.style.display = 'none';
    stopAsking();
    return;
  }

  if (!myBar) {
    myBar = document.createElement('div');
    myBar.id = 'nana-stock-bar';
    
    myBar.style.position = "fixed";
    myBar.style.bottom = "0";
    myBar.style.left = "0";
    myBar.style.width = "100%";
    myBar.style.boxSizing = "border-box";
    myBar.style.padding = "0 20px";
    myBar.style.zIndex = "2147483647";
    myBar.style.fontFamily = "sans-serif, Arial";
    myBar.style.whiteSpace = "nowrap";
    myBar.style.transition = "all 0.3s ease";
    myBar.style.pointerEvents = "auto";
    myBar.style.cursor = "default";
    
    myBar.onmouseenter = () => {
      myBar.style.opacity = "1";
      myBar.style.background = "rgba(255, 255, 255, 0.95)";
      myBar.style.color = "#000";
      myBar.style.boxShadow = "0 -2px 10px rgba(0,0,0,0.1)";
    };
    
    myBar.onmouseleave = () => {
      updateStyles();
    };
    
    document.body.appendChild(myBar);
  }

  myBar.style.display = 'block';
  updateStyles();
  startAsking();
}

// 4. 更新样式
function updateStyles() {
  let myBar = document.getElementById('nana-stock-bar');
  if (!myBar) return;

  myBar.style.fontSize = currentConfig.size + "px";
  myBar.style.height = (parseInt(currentConfig.size) + 14) + "px";
  myBar.style.lineHeight = myBar.style.height;

  const val = parseInt(currentConfig.opacity);
  myBar.style.opacity = val / 100;

  if (val < 50) {
    myBar.style.background = "transparent";
    myBar.style.color = "#000";
    myBar.style.boxShadow = "none";
  } else {
    myBar.style.background = "rgba(0,0,0,0.85)";
    myBar.style.color = "#eee";
    myBar.style.boxShadow = "none";
  }
}

// 5. 渲染文字
function renderStockContent(dataArray) {
  let myBar = document.getElementById('nana-stock-bar');
  if (!myBar) return;
  
  if (!Array.isArray(dataArray)) {
     dataArray = [dataArray || "..."];
  }
  
  lastReceivedData = dataArray;
  myBar.innerHTML = ''; 

  dataArray.forEach(text => {
    let span = document.createElement('span');
    span.innerText = text;
    span.style.marginRight = currentConfig.gap + "px";
    myBar.appendChild(span);
  });
}

// 6. 问价逻辑
let timer = null;
function startAsking() {
  if (timer) return;
  ask();
  timer = setInterval(ask, 3000);
}

function stopAsking() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

function ask() {
  chrome.runtime.sendMessage({ action: "fetchStock" }, (response) => {
    if (chrome.runtime.lastError) return;
    if (response && response.data) {
      renderStockContent(response.data);
    }
  });
}
// 【background.js - 发送数组版】

chrome.declarativeNetRequest.updateDynamicRules({
  removeRuleIds: [1],
  addRules: [{
    id: 1,
    priority: 1,
    action: {
      type: "modifyHeaders",
      requestHeaders: [{ header: "Referer", operation: "set", value: "https://stock.finance.sina.com.cn" }]
    },
    condition: { urlFilter: "https://hq.sinajs.cn/*", resourceTypes: ["xmlhttprequest"] }
  }]
});

// 🟢 改名了：存数组，而不是字符串
let currentStockData = []; 
let myStocks = ['sh000001'];

chrome.storage.onChanged.addListener((changes) => {
  if (changes.myStocks) {
    myStocks = changes.myStocks.newValue;
    fetchRealPrice();
  }
});

chrome.storage.local.get(['myStocks'], (result) => {
  if (result.myStocks) { myStocks = result.myStocks; }
});

async function fetchRealPrice() {
  if (!myStocks || myStocks.length === 0) {
    currentStockData = ["📭 请添加股票"];
    return;
  }

  try {
    const query = myStocks.join(',');
    const response = await fetch(`https://hq.sinajs.cn/list=${query}`);
    const buffer = await response.arrayBuffer();
    const decoder = new TextDecoder("gbk");
    const text = decoder.decode(buffer);
    
    const lines = text.split(';').filter(line => line.trim() !== "");
    let tempParts = [];
    
    lines.forEach(line => {
      const parts = line.split(',');
      if (parts.length > 3) {
        const rightSide = line.split('"')[1];
        if (rightSide) {
           const dataList = rightSide.split(',');
           const name = dataList[0];
           const isHK = line.includes('rt_hk');
           const current = parseFloat(isHK ? dataList[6] : dataList[3]);
           const prevClose = parseFloat(isHK ? dataList[3] : dataList[2]);

           let percent = 0;
           if (prevClose > 0) {
             percent = ((current - prevClose) / prevClose) * 100;
           }
           
           let symbol = "";
           if (percent > 0) symbol = "▲";
           else if (percent < 0) symbol = "▼";
           
           // 🟢 关键：这里不再拼 | 符号了，只生成这一支股票的文字
           tempParts.push(`${name} ${current.toFixed(2)} ${symbol}${Math.abs(percent).toFixed(2)}%`);
        }
      }
    });

    if (tempParts.length > 0) {
      currentStockData = tempParts; // 存数组
    }
  } catch (err) {
    currentStockData = ["..."];
  }
}

setInterval(fetchRealPrice, 3000);
fetchRealPrice();

chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
  if (req.action === "fetchStock") {
    // 🟢 发送数组
    sendResponse({ data: currentStockData });
  }
  return true;
});
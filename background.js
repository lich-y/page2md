// 扩展安装时创建右键菜单
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "convertToMarkdown",
    title: "转换为Markdown",
    contexts: ["page", "selection"]
  });
});

// 监听右键菜单点击
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "convertToMarkdown") {
    // 向当前标签页发送消息，启动选择模式
    chrome.tabs.sendMessage(tab.id, { action: "startSelection" });
  }
});

// 注意：由于manifest中设置了default_popup，action.onClicked不会触发
// 用户可以通过popup内的"开始选择"按钮或右键菜单来启动选择模式

// 监听来自content script的消息（显示结果）
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'showResult') {
    // 结果已经存储到storage，尝试打开popup显示结果
    // 注意：由于Chrome的限制，无法直接打开popup，但可以通过以下方式：
    // 1. 结果已存储到storage，用户重新打开popup时会自动显示
    // 2. 可以发送通知提醒用户
    console.log('Markdown result received, stored in storage');
    
    // 可选：发送通知提醒用户
    if (request.markdown) {
      chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon48.png',
        title: 'Page2MD',
        message: '转换完成！点击扩展图标查看结果'
      });
    }
    
    sendResponse({ success: true });
  }
  return true;
});


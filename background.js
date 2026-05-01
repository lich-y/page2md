chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "convertToMarkdown",
    title: "转换为 Markdown",
    contexts: ["page", "selection"]
  });
  
  chrome.contextMenus.create({
    id: "convertSelectionToMarkdown",
    title: "转换选中内容为 Markdown",
    contexts: ["selection"]
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "convertToMarkdown") {
    chrome.tabs.sendMessage(tab.id, { action: "startSelection" });
  } else if (info.menuItemId === "convertSelectionToMarkdown") {
    chrome.tabs.sendMessage(tab.id, { action: "convertSelection" });
  }
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'showResult') {
    console.log('Markdown result received, stored in storage');
    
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

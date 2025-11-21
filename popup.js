// 获取DOM元素
const resultContent = document.getElementById('resultContent');
const copyBtn = document.getElementById('copyBtn');
const notification = document.getElementById('notification');
const notificationText = document.getElementById('notificationText');

// 存储原始Markdown文本（用于复制）
let rawMarkdownText = '';

// 显示通知
function showNotification(message, duration = 2000) {
  notificationText.textContent = message;
  notification.classList.remove('hidden');
  
  setTimeout(() => {
    notification.classList.add('hidden');
  }, duration);
}

// 复制到剪贴板
async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    showNotification('已复制到剪贴板！');
  } catch (err) {
    console.error('复制失败:', err);
    // 降级方案：使用execCommand
    try {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.opacity = '0';
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      showNotification('已复制到剪贴板！');
    } catch (fallbackErr) {
      console.error('降级复制也失败:', fallbackErr);
      showNotification('复制失败，请手动复制', 3000);
    }
  }
}

// 显示Markdown结果
function displayMarkdown(markdown) {
  if (!markdown || markdown.trim() === '') {
    resultContent.innerHTML = `
      <div class="empty-state">
        <p>未检测到内容，请重新选择页面元素</p>
      </div>
    `;
    rawMarkdownText = '';
    return;
  }

  // 保存原始Markdown文本（用于复制）
  rawMarkdownText = markdown;

  // 转义HTML以防止XSS
  const escaped = markdown
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

  // 高亮显示（简单的Markdown格式化）
  const formatted = formatMarkdown(escaped);
  
  resultContent.innerHTML = formatted;
  resultContent.scrollTop = 0;
}

// 简单的Markdown格式化（用于显示）
function formatMarkdown(text) {
  // 处理代码块
  text = text.replace(/```(\w+)?\n([\s\S]*?)```/g, (match, lang, code) => {
    return `<pre><code class="language-${lang || ''}">${code}</code></pre>`;
  });
  
  // 处理行内代码
  text = text.replace(/`([^`]+)`/g, '<code>$1</code>');
  
  // 处理标题
  text = text.replace(/^### (.*$)/gm, '<h3>$1</h3>');
  text = text.replace(/^## (.*$)/gm, '<h2>$1</h2>');
  text = text.replace(/^# (.*$)/gm, '<h1>$1</h1>');
  
  // 处理粗体
  text = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  
  // 处理斜体
  text = text.replace(/\*(.*?)\*/g, '<em>$1</em>');
  
  // 处理链接
  text = text.replace(/\[([^\]]+)\]\(([^\)]+)\)/g, '<a href="$2" target="_blank">$1</a>');
  
  // 处理引用
  text = text.replace(/^> (.*$)/gm, '<blockquote>$1</blockquote>');
  
  // 处理列表
  text = text.replace(/^\- (.*$)/gm, '<li>$1</li>');
  text = text.replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>');
  
  // 处理换行
  text = text.replace(/\n/g, '<br>');
  
  return text;
}

// 开始选择按钮
const startSelectionBtn = document.getElementById('startSelectionBtn');
if (startSelectionBtn) {
  startSelectionBtn.addEventListener('click', async () => {
    // 获取当前活动标签页
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) {
      // 向content script发送消息，启动选择模式
      chrome.tabs.sendMessage(tab.id, { action: 'startSelection' }, (response) => {
        if (chrome.runtime.lastError) {
          console.error('Error sending message:', chrome.runtime.lastError);
          showNotification('无法连接到页面，请刷新页面后重试', 3000);
        } else {
          // 关闭popup，让用户进行选择
          window.close();
        }
      });
    }
  });
}

// 复制按钮点击事件
copyBtn.addEventListener('click', async () => {
  // 使用保存的原始Markdown文本，而不是从DOM中提取（这样可以保留格式）
  if (rawMarkdownText && !rawMarkdownText.includes('点击扩展图标') && !rawMarkdownText.includes('未检测到内容')) {
    await copyToClipboard(rawMarkdownText);
  } else {
    showNotification('没有可复制的内容', 2000);
  }
});

// 监听来自content script的消息（可选，主要依赖storage）
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'showResult' && request.markdown) {
    displayMarkdown(request.markdown);
    // 清除storage中的结果，避免重复显示
    chrome.storage.local.remove(['markdownResult']);
    sendResponse({ success: true });
  }
  return true;
});

// 页面加载时检查是否有存储的结果
chrome.storage.local.get(['markdownResult'], (result) => {
  if (result.markdownResult) {
    displayMarkdown(result.markdownResult);
    // 清除存储的结果
    chrome.storage.local.remove(['markdownResult']);
  }
});

// 监听storage变化（当content script更新结果时）
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes.markdownResult && changes.markdownResult.newValue) {
    console.log('Storage changed, displaying markdown');
    displayMarkdown(changes.markdownResult.newValue);
    // 清除存储的结果，避免重复显示
    chrome.storage.local.remove(['markdownResult']);
  }
});


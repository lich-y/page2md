const resultContent = document.getElementById('resultContent');
const copyBtn = document.getElementById('copyBtn');
const clearBtn = document.getElementById('clearBtn');
const startSelectionBtn = document.getElementById('startSelectionBtn');
const historyBtn = document.getElementById('historyBtn');
const historyPanel = document.getElementById('historyPanel');
const closeHistoryBtn = document.getElementById('closeHistoryBtn');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');
const historyList = document.getElementById('historyList');
const overlay = document.getElementById('overlay');
const themeToggle = document.getElementById('themeToggle');
const autoCloseToggle = document.getElementById('autoCloseToggle');
const formatOptions = document.querySelectorAll('.format-option');
const toast = document.getElementById('toast');
const toastMessage = document.getElementById('toastMessage');

let rawMarkdownText = '';
let currentFormat = 'standard';
let autoCloseEnabled = false;
let isDarkTheme = false;

function showToast(message, duration = 2000) {
  toastMessage.textContent = message;
  toast.classList.remove('hidden');
  
  setTimeout(() => {
    toast.classList.add('hidden');
  }, duration);
}

function compressMarkdown(markdown) {
  if (!markdown) return markdown;
  
  let compressed = markdown;
  compressed = compressed.replace(/\n{3,}/g, '\n\n');
  compressed = compressed.replace(/[ \t]+/g, ' ');
  compressed = compressed.replace(/^[ \t]+/gm, '');
  compressed = compressed.replace(/[ \t]+$/gm, '');
  compressed = compressed.trim();
  
  return compressed;
}

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    copyBtn.classList.add('copied');
    
    saveToHistory(text);
    
    setTimeout(() => {
      copyBtn.classList.remove('copied');
    }, 2000);
    
    showToast('已复制到剪贴板！');
    
    if (autoCloseEnabled) {
      setTimeout(() => {
        window.close();
      }, 500);
    }
    
    return true;
  } catch (err) {
    console.error('复制失败:', err);
    try {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.opacity = '0';
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      
      copyBtn.classList.add('copied');
      saveToHistory(text);
      
      setTimeout(() => {
        copyBtn.classList.remove('copied');
      }, 2000);
      
      showToast('已复制到剪贴板！');
      
      if (autoCloseEnabled) {
        setTimeout(() => {
          window.close();
        }, 500);
      }
      
      return true;
    } catch (fallbackErr) {
      console.error('降级复制也失败:', fallbackErr);
      showToast('复制失败，请手动复制', 3000);
      return false;
    }
  }
}

function saveToHistory(markdown) {
  if (!markdown || markdown.trim() === '') return;
  
  const historyItem = {
    id: Date.now(),
    content: markdown,
    timestamp: new Date().toISOString(),
    length: markdown.length
  };
  
  chrome.storage.local.get(['page2mdHistory'], (result) => {
    let history = result.page2mdHistory || [];
    history.unshift(historyItem);
    
    if (history.length > 20) {
      history = history.slice(0, 20);
    }
    
    chrome.storage.local.set({ page2mdHistory: history }, () => {
      if (chrome.runtime.lastError) {
        const errorMessage = chrome.runtime.lastError.message || String(chrome.runtime.lastError);
        console.error('Error saving history:', errorMessage);
      }
    });
  });
}

function formatTimestamp(isoString) {
  const date = new Date(isoString);
  const now = new Date();
  const diff = now - date;
  
  if (diff < 60000) {
    return '刚刚';
  } else if (diff < 3600000) {
    return `${Math.floor(diff / 60000)} 分钟前`;
  } else if (diff < 86400000) {
    return `${Math.floor(diff / 3600000)} 小时前`;
  } else {
    return date.toLocaleDateString('zh-CN', { 
      month: 'short', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }
}

function loadHistory() {
  chrome.storage.local.get(['page2mdHistory'], (result) => {
    const history = result.page2mdHistory || [];
    
    if (history.length === 0) {
      historyList.innerHTML = '<div class="empty-history"><p>暂无历史记录</p></div>';
      return;
    }
    
    historyList.innerHTML = history.map(item => `
      <div class="history-item" data-id="${item.id}" data-content="${encodeURIComponent(item.content)}">
        <div class="history-item-header">
          <span class="history-time">${formatTimestamp(item.timestamp)}</span>
          <span class="history-length">${item.length} 字符</span>
        </div>
        <div class="history-preview">${escapeHtml(item.content.substring(0, 100))}${item.content.length > 100 ? '...' : ''}</div>
      </div>
    `).join('');
    
    document.querySelectorAll('.history-item').forEach(item => {
      item.addEventListener('click', () => {
        const content = decodeURIComponent(item.dataset.content);
        rawMarkdownText = content;
        displayMarkdown(content);
        closeHistoryPanel();
      });
    });
  });
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function openHistoryPanel() {
  loadHistory();
  historyPanel.classList.remove('hidden');
  overlay.classList.remove('hidden');
}

function closeHistoryPanel() {
  historyPanel.classList.add('hidden');
  overlay.classList.add('hidden');
}

function clearHistory() {
  chrome.storage.local.remove(['page2mdHistory'], () => {
    loadHistory();
    showToast('历史记录已清空');
  });
}

function displayMarkdown(markdown) {
  if (!markdown || markdown.trim() === '') {
    resultContent.innerHTML = `
      <div class="empty-state">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
          <line x1="9" y1="9" x2="15" y2="9"></line>
          <line x1="9" y1="15" x2="15" y2="15"></line>
        </svg>
        <p>未检测到内容，请重新选择页面元素</p>
      </div>
    `;
    rawMarkdownText = '';
    return;
  }

  rawMarkdownText = markdown;

  const escaped = markdown
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

  const formatted = formatMarkdown(escaped);
  
  resultContent.innerHTML = formatted;
  resultContent.scrollTop = 0;
}

function formatMarkdown(text) {
  text = text.replace(/```(\w+)?\n([\s\S]*?)```/g, (match, lang, code) => {
    return `<pre><code class="language-${lang || ''}">${code}</code></pre>`;
  });
  
  text = text.replace(/`([^`]+)`/g, '<code>$1</code>');
  
  text = text.replace(/^### (.*$)/gm, '<h3>$1</h3>');
  text = text.replace(/^## (.*$)/gm, '<h2>$1</h2>');
  text = text.replace(/^# (.*$)/gm, '<h1>$1</h1>');
  
  text = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  
  text = text.replace(/\*(.*?)\*/g, '<em>$1</em>');
  
  text = text.replace(/\[([^\]]+)\]\(([^\)]+)\)/g, '<a href="$2" target="_blank">$1</a>');
  
  text = text.replace(/^> (.*$)/gm, '<blockquote>$1</blockquote>');
  
  text = text.replace(/^\- (.*$)/gm, '<li>$1</li>');
  text = text.replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>');
  
  text = text.replace(/\n/g, '<br>');
  
  return text;
}

function clearResult() {
  rawMarkdownText = '';
  resultContent.innerHTML = `
    <div class="empty-state">
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
        <line x1="9" y1="9" x2="15" y2="9"></line>
        <line x1="9" y1="15" x2="15" y2="15"></line>
      </svg>
      <p>点击「开始选择」按钮<br>或使用右键菜单开始转换</p>
    </div>
  `;
}

function toggleTheme() {
  isDarkTheme = !isDarkTheme;
  document.body.classList.toggle('dark-theme', isDarkTheme);
  
  chrome.storage.local.set({ page2mdTheme: isDarkTheme ? 'dark' : 'light' });
}

function loadTheme() {
  chrome.storage.local.get(['page2mdTheme'], (result) => {
    const savedTheme = result.page2mdTheme;
    const systemDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    
    isDarkTheme = savedTheme === 'dark' || (!savedTheme && systemDark);
    
    if (isDarkTheme) {
      document.body.classList.add('dark-theme');
    }
  });
}

function loadSettings() {
  chrome.storage.local.get(['page2mdFormat', 'page2mdAutoClose'], (result) => {
    if (result.page2mdFormat) {
      currentFormat = result.page2mdFormat;
      formatOptions.forEach(opt => {
        opt.classList.toggle('active', opt.dataset.format === currentFormat);
      });
    }
    
    if (result.page2mdAutoClose !== undefined) {
      autoCloseEnabled = result.page2mdAutoClose;
      autoCloseToggle.checked = autoCloseEnabled;
    }
  });
}

function saveSettings() {
  chrome.storage.local.set({
    page2mdFormat: currentFormat,
    page2mdAutoClose: autoCloseEnabled
  });
}

startSelectionBtn.addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab) {
    if (tab.url && (tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://') || tab.url.startsWith('about:'))) {
      showToast('无法在 Chrome 内部页面上使用此功能', 3000);
      return;
    }
    
    chrome.tabs.sendMessage(tab.id, { action: 'startSelection' }, (response) => {
      if (chrome.runtime.lastError) {
        const errorMessage = chrome.runtime.lastError.message || String(chrome.runtime.lastError);
        console.error('Error sending message:', errorMessage);
        
        if (errorMessage.includes('Receiving end does not exist') || 
            errorMessage.includes('Could not establish connection')) {
          showToast('页面未就绪，请刷新页面后重试', 3000);
        } else {
          showToast('无法连接到页面: ' + errorMessage, 3000);
        }
      } else {
        window.close();
      }
    });
  }
});

copyBtn.addEventListener('click', async () => {
  if (rawMarkdownText && !rawMarkdownText.includes('点击扩展图标') && !rawMarkdownText.includes('未检测到内容')) {
    let textToCopy = rawMarkdownText;
    if (currentFormat === 'compressed') {
      textToCopy = compressMarkdown(rawMarkdownText);
    }
    await copyToClipboard(textToCopy);
  } else {
    showToast('没有可复制的内容', 2000);
  }
});

clearBtn.addEventListener('click', () => {
  clearResult();
  showToast('已清空');
});

historyBtn.addEventListener('click', openHistoryPanel);
closeHistoryBtn.addEventListener('click', closeHistoryPanel);
overlay.addEventListener('click', closeHistoryPanel);
clearHistoryBtn.addEventListener('click', () => {
  if (confirm('确定要清空所有历史记录吗？')) {
    clearHistory();
  }
});

themeToggle.addEventListener('click', toggleTheme);

autoCloseToggle.addEventListener('change', () => {
  autoCloseEnabled = autoCloseToggle.checked;
  saveSettings();
});

formatOptions.forEach(opt => {
  opt.addEventListener('click', () => {
    formatOptions.forEach(o => o.classList.remove('active'));
    opt.classList.add('active');
    currentFormat = opt.dataset.format;
    saveSettings();
  });
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'showResult' && request.markdown) {
    displayMarkdown(request.markdown);
    chrome.storage.local.remove(['markdownResult']);
    sendResponse({ success: true });
  }
  return true;
});

chrome.storage.local.get(['markdownResult'], (result) => {
  if (result.markdownResult) {
    displayMarkdown(result.markdownResult);
    chrome.storage.local.remove(['markdownResult']);
  }
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes.markdownResult && changes.markdownResult.newValue) {
    console.log('Storage changed, displaying markdown');
    displayMarkdown(changes.markdownResult.newValue);
    chrome.storage.local.remove(['markdownResult']);
  }
});

loadTheme();
loadSettings();

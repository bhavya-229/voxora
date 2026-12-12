(function() {
  const scriptTag = document.currentScript || document.querySelector('script[src*="widget-loader.js"]');
  if (!scriptTag) {
    console.error("🤖 Voxora Loader: Script tag could not be identified.");
    return;
  }

  const agentId = scriptTag.getAttribute('data-agent-id');
  if (!agentId) {
    console.error("🤖 Voxora Loader: 'data-agent-id' attribute is required.");
    return;
  }

  const hostUrl = scriptTag.getAttribute('data-host-url') || new URL(scriptTag.src).origin;
  const position = scriptTag.getAttribute('data-position') || 'bottom-right';

  // Construct iframe source URL
  const iframeUrl = new URL(hostUrl + '/widget-mobile.html');
  const params = [
    'agentId', 'defaultMode', 'autoOpen', 'primaryColor', 
    'botName', 'botAvatar', 'welcomeMessage', 'position'
  ];
  
  params.forEach(p => {
    // Convert camelCase to kebab-case
    const attrName = 'data-' + p.replace(/[A-Z]/g, m => '-' + m.toLowerCase());
    const val = scriptTag.getAttribute(attrName);
    if (val !== null && val !== undefined) {
      iframeUrl.searchParams.set(p, val);
    }
  });

  // Create iframe element
  const iframe = document.createElement('iframe');
  iframe.src = iframeUrl.toString();
  iframe.id = 'voxora-widget-iframe';
  iframe.allow = 'microphone; camera; autoplay; display-capture';
  
  // Apply base styling
  const style = iframe.style;
  style.border = 'none';
  style.position = 'fixed';
  style.zIndex = '99999999';
  style.bottom = '0';
  style.background = 'transparent';
  style.colorScheme = 'light';
  style.transition = 'width 0.25s cubic-bezier(0.4, 0, 0.2, 1), height 0.25s cubic-bezier(0.4, 0, 0.2, 1), top 0.25s, bottom 0.25s, left 0.25s, right 0.25s';

  if (position === 'bottom-left') {
    style.left = '0';
    style.right = 'auto';
  } else {
    style.right = '0';
    style.left = 'auto';
  }

  // Set initial collapsed size
  style.width = '150px';
  style.height = '120px';

  let currentIsOpen = false;

  function resizeIframe(isOpen) {
    currentIsOpen = isOpen;
    const isMobile = window.innerWidth < 600;
    
    if (isOpen) {
      if (isMobile) {
        style.width = '100vw';
        style.height = '100vh';
        style.bottom = '0';
        style.top = '0';
        style.left = '0';
        style.right = '0';
      } else {
        style.width = '570px';
        style.height = '580px';
        style.top = 'auto';
        style.bottom = '0';
        if (position === 'bottom-left') {
          style.left = '0';
          style.right = 'auto';
        } else {
          style.right = '0';
          style.left = 'auto';
        }
      }
    } else {
      style.width = '150px';
      style.height = '120px';
      style.top = 'auto';
      style.bottom = '0';
      if (position === 'bottom-left') {
        style.left = '0';
        style.right = 'auto';
      } else {
        style.right = '0';
        style.left = 'auto';
      }
    }
  }

  // Listen for message events from iframe
  let currentActiveSession = null;
  let currentSttChars = 0;
  let currentTtsChars = 0;

  window.addEventListener('message', function(event) {
    if (event.data) {
      if (event.data.type === 'voxora-widget-toggle') {
        resizeIframe(!!event.data.isOpen);
      } else if (event.data.type === 'voxora-widget-launchers-toggle') {
        if (!currentIsOpen) {
          style.height = event.data.showLaunchers ? '220px' : '120px';
          style.width = '150px';
        }
      } else if (event.data.type === 'voxora-widget-minimize') {
        if (event.data.isMinimized) {
          style.width = '300px';
          style.height = '70px';
        } else {
          style.width = '570px';
          style.height = '580px';
        }
      } else if (event.data.type === 'AWZ_SESSION_SYNC') {
        currentActiveSession = event.data.sessionId;
        if (event.data.sttChars !== undefined) currentSttChars = event.data.sttChars;
        if (event.data.ttsChars !== undefined) currentTtsChars = event.data.ttsChars;
      } else if (event.data.type === 'AWZ_SESSION_END') {
        currentActiveSession = null;
      }
    }
  });

  // Catch tab closes to reliably end active billing sessions from the parent window
  window.addEventListener('beforeunload', function() {
    if (currentActiveSession) {
      const payload = JSON.stringify({ 
        status: 'completed',
        variables: { 
          sys_stt_chars: currentSttChars, 
          sys_tts_chars: currentTtsChars 
        }
      });
      const blob = new Blob([payload], { type: 'application/json' });
      const cleanBase = hostUrl.replace(/\/$/, '');
      navigator.sendBeacon(`${cleanBase}/api/public/chat/sessions/${currentActiveSession}`, blob);
    }
  });

  // Listen to host page events and forward them to the iframe
  window.addEventListener('livepos-open-chat', function() {
    if (iframe.contentWindow) {
      iframe.contentWindow.postMessage({ type: 'livepos-open-chat' }, '*');
      resizeIframe(true);
    }
  });

  window.addEventListener('livepos-start-voice', function() {
    if (iframe.contentWindow) {
      iframe.contentWindow.postMessage({ type: 'livepos-start-voice' }, '*');
      resizeIframe(true);
    }
  });

  // Track window resizing for responsive adjustment
  window.addEventListener('resize', function() {
    resizeIframe(currentIsOpen);
  });

  // Append iframe to host page body
  if (document.body) {
    document.body.appendChild(iframe);
  } else {
    window.addEventListener('DOMContentLoaded', () => {
      document.body.appendChild(iframe);
    });
  }
})();

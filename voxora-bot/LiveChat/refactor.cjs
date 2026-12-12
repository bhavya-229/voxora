const fs = require('fs');
const path = 'd:/MCA/MultiWebX/LiveChat/src/pages/ChatWorkspace.jsx';
let code = fs.readFileSync(path, 'utf8');

// 1. Add imports
code = code.replace(
  /import InlineFeedback from '\.\.\/components\/InlineFeedback';/,
  "import InlineFeedback from '../components/InlineFeedback';\nimport WorkspaceSidebar from '../components/Sidebar/WorkspaceSidebar';\nimport QueuePanel from '../components/Sidebar/QueuePanel';\nimport ChatInterface from '../components/Chat/ChatInterface';"
);

// 2. Remove chatEndRef
code = code.replace(/\s*const chatEndRef = useRef\(null\);\r?\n/, "\n");
code = code.replace(/\s*useEffect\(\(\) => \{ chatEndRef\.current\?\.scrollIntoView\(\{ behavior: 'smooth' \}\); \}, \[chatMessages\]\);\r?\n/, "\n");

// 3. Keep only the `root` style
const sStyles = `// ─────────────────────────────────
  // STYLES 
  // ─────────────────────────────────
  const s = {
    root: { display: 'flex', height: '100vh', width: '100vw', background: '#f0f4fc', fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif", overflow: 'hidden', color: '#1e293b' }
  };`;
code = code.replace(/\/\/ ─────────────────────────────────\r?\n\s*\/\/ STYLES \(inline for portability\)\r?\n\s*\/\/ ─────────────────────────────────[\s\S]+?boxShadow: role !== 'system' \? '0 1px 4px rgba\(0,0,0,0\.06\)' : 'none'\r?\n\s*\}\r?\n\s*\};/, sStyles);

// 4. Replace the return statement
const newReturn = `
  return (
    <div style={s.root}>
      <WorkspaceSidebar
        staffUser={staffUser}
        sipRegistered={sipRegistered}
        isConnectingSIP={!sipRegistered}
        connectToSIP={connectToSIP}
        assignedPools={assignedPools}
        poolsQueues={poolsQueues}
        selectedPool={selectedPool}
        handleSelectPool={handleSelectPool}
        handleLogout={handleLogout}
      />
      <QueuePanel
        selectedPool={selectedPool}
        incomingSessions={incomingSessions}
        activeSession={activeSession}
        handleSelectSession={handleSelectSession}
        fetchAllPoolQueues={fetchAllPoolQueues}
      />
      <ChatInterface
        activeSession={activeSession}
        isP2PCallActive={isP2PCallActive}
        p2pCallStatus={p2pCallStatus}
        handleEnd={handleEnd}
        handleTakeover={handleTakeover}
        chatMessages={chatMessages}
        showFeedback={showFeedback}
        setShowFeedback={setShowFeedback}
        setFeedbackRating={setFeedbackRating}
        hasSubmittedFeedback={hasSubmittedFeedback}
        setHasSubmittedFeedback={setHasSubmittedFeedback}
        extractionEmail={extractionEmail}
        setExtractionEmail={setExtractionEmail}
        extractionLoading={extractionLoading}
        setExtractionLoading={setExtractionLoading}
        extractionDone={extractionDone}
        setExtractionDone={setExtractionDone}
        handleToggleAgentMicrophone={handleToggleAgentMicrophone}
        audio={audio}
        speakerOn={speakerOn}
        setSpeakerOn={setSpeakerOn}
        replyText={replyText}
        setReplyText={setReplyText}
        handleSend={handleSend}
      />
      
      {/* SIP Telephony Incoming Call Overlay Dialog */}
      {sipIncomingCall && (
        <div style={{
          position: 'fixed', top: '24px', right: '24px', zIndex: 1000,
          background: 'rgba(255, 255, 255, 0.95)', backdropFilter: 'blur(10px)',
          borderRadius: '16px', boxShadow: '0 10px 25px rgba(0,0,0,0.15)',
          padding: '20px', border: '1px solid #e2e8f0', minWidth: '300px',
          animation: 'slideIn 0.3s ease'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: '#22c55e', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white' }}>
              <Phone size={20} />
            </div>
            <div>
              <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 800 }}>Incoming Telephony Call</h4>
              <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#64748b' }}>{sipIncomingCall.caller}</p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={answerSipCall}
              style={{ flex: 1, padding: '10px', borderRadius: '10px', border: 'none', background: '#22c55e', color: 'white', fontWeight: 700, cursor: 'pointer' }}
            >
              Answer
            </button>
            <button
              onClick={hangupSipCall}
              style={{ flex: 1, padding: '10px', borderRadius: '10px', border: 'none', background: '#ef4444', color: 'white', fontWeight: 700, cursor: 'pointer' }}
            >
              Decline
            </button>
          </div>
        </div>
      )}
    </div>
  );
`;

const returnIndex = code.indexOf('return (\\r\\n    <div style={s.root}>\\r\\n      {/* ── SIDEBAR ── */}') !== -1 ? code.indexOf('return (\\r\\n    <div style={s.root}>\\r\\n      {/* ── SIDEBAR ── */}') : code.indexOf('return (\\n    <div style={s.root}>\\n      {/* ── SIDEBAR ── */}');

if (returnIndex !== -1) {
  code = code.substring(0, returnIndex) + newReturn.trim() + '\\n}\\n';
}

fs.writeFileSync(path, code);
console.log("Refactored ChatWorkspace successfully");

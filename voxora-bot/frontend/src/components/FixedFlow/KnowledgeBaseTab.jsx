import { showAlert, showSuccess, showError, showWarning, showConfirm } from '../../utils/alertHelper';
import React, { useEffect, useState, useRef } from 'react';
import { Globe, FileText, Search, CheckCircle2, Trash2, UploadCloud } from 'lucide-react';
import { inputCls } from './constants';
import API from '../../utils/apiClient';
import InfoTooltip from '../AgenticFlow/common/InfoTooltip';

export default function KnowledgeBaseTab({
  agentId
}) {
  const [kbResources, setKbResources] = useState([]);
  const [kbSearchQuery, setKbSearchQuery] = useState("");
  const [newKbUrl, setNewKbUrl] = useState("");
  const [newKbTextTitle, setNewKbTextTitle] = useState("");
  const [newKbText, setNewKbText] = useState("");
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (agentId) {
      fetchResources();
    }
  }, [agentId]);

  const fetchResources = async () => {
    try {
      const res = await API.get(`/knowledge/${agentId}`);
      setKbResources(res.data);
    } catch (err) {
      console.error("Failed to fetch knowledge resources:", err);
    }
  };

  const handleDelete = async (id) => {
    if (!(await showConfirm("Are you sure you want to delete this resource?")).isConfirmed) return;
    try {
      await API.delete(`/knowledge/${id}`);
      fetchResources();
    } catch (err) {
      console.error("Failed to delete resource:", err);
    }
  };
  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('agentId', agentId);

    setLoading(true);
    try {
      await API.post('/knowledge/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      fetchResources();
    } catch (err) {
      showError(err.response?.data?.error || "Failed to upload file");
    } finally {
      setLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const TITLE_MAX_WORDS = 10;
  const CONTENT_MAX_WORDS = 60;

  const countWords = (str) => str.trim() ? str.trim().split(/\s+/).length : 0;
  const titleWordCount = countWords(newKbTextTitle);
  const contentWordCount = countWords(newKbText);

  // Hard clamp: allow typing up to the word limit; silently block starting a new word beyond the max
  const handleTitleChange = (e) => {
    const val = e.target.value;
    if (countWords(val) <= TITLE_MAX_WORDS) {
      setNewKbTextTitle(val);
    } else {
      // Clamp to max words (no trailing space — prevents starting a new word)
      setNewKbTextTitle(val.trim().split(/\s+/).slice(0, TITLE_MAX_WORDS).join(' '));
    }
  };

  const handleContentChange = (e) => {
    const val = e.target.value;
    if (countWords(val) <= CONTENT_MAX_WORDS) {
      setNewKbText(val);
    } else {
      setNewKbText(val.trim().split(/\s+/).slice(0, CONTENT_MAX_WORDS).join(' '));
    }
  };


  const filteredResources = kbResources.filter(r => 
    r.name.toLowerCase().includes(kbSearchQuery.toLowerCase()) || 
    r.type.toLowerCase().includes(kbSearchQuery.toLowerCase())
  );

  return (
    <div className="w-full h-full p-8 overflow-y-auto bg-slate-50 dark:bg-[#0b0f19] relative">
      <style>{`
        @keyframes shimmerProgress {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
        .animate-shimmer-progress {
          animation: shimmerProgress 1.5s infinite linear;
          background: linear-gradient(to right, #714B67 4%, #ff5a5f 25%, #714B67 36%);
          background-size: 800px 100%;
        }
      `}</style>

      {/* Visual top progress bar */}
      {loading && (
        <div className="absolute top-0 left-0 w-full h-[4px] bg-slate-100 dark:bg-slate-800 z-50 overflow-hidden">
          <div className="h-full w-full animate-shimmer-progress"></div>
        </div>
      )}

      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex justify-between items-start text-left">
          <div>
            <h2 className="text-xl font-black text-slate-800 dark:text-white tracking-tight font-display">Knowledge Base Synced Resources</h2>
            <p className="text-xs text-slate-500 dark:text-slate-450 mt-1">Upload files, scrape web addresses, or paste copy text to feed the LLM prompt nodes dynamic context injection.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
          {/* Add Webpage */}
          <div className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-sm">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5"><Globe size={14} className="text-[#714B67]" /> Scrape Website URL <InfoTooltip content="Automatically extract text content from a web page to feed the LLM knowledge base." /></h3>
            <div className="space-y-1.5">
              <label className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Target URL</label>
              <input 
                type="text" 
                placeholder="e.g. https://mycompany.com/faq" 
                value={newKbUrl} 
                onChange={(e) => setNewKbUrl(e.target.value)} 
                className={inputCls} 
              />
            </div>
            <button 
              onClick={async () => {
                if (newKbUrl.trim()) {
                  setLoading(true);
                  try {
                    await API.post('/knowledge/scrape', { agentId, url: newKbUrl.trim() });
                    setNewKbUrl("");
                    fetchResources();
                  } catch (err) {
                    showError(err.response?.data?.error || "Failed to scrape URL");
                  } finally {
                    setLoading(false);
                  }
                }
              }}
              disabled={loading}
              className="w-full py-2 bg-[#714B67] hover:bg-[#56354e] text-white text-xs font-bold rounded-xl shadow-md shadow-[#714B67]/10 transition-all text-center font-sans cursor-pointer disabled:opacity-50"
            >
              {loading ? "Scraping & Indexing..." : "Start Scraping"}
            </button>
            {loading && (
              <p className="text-[9px] text-slate-400 font-medium text-center animate-pulse mt-1">
                Generating embeddings... (first run downloads AI model, may take a moment)
              </p>
            )}
          </div>


          {/* Add Text Snippet */}
          <div className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-sm md:col-span-2">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5"><FileText size={14} className="text-[#ff5a5f]" /> Add Custom Text Snippet <InfoTooltip content="Manually write custom rules, policies, or facts for the AI to reference. Max 10 words for title, 60 words for content." /></h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="flex justify-between items-center w-full">
                  <label className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Snippet Title <span className="normal-case text-slate-400 font-normal">(max 10 words)</span></label>
                  <span className={`text-[9px] font-bold tabular-nums ${
                    titleWordCount >= TITLE_MAX_WORDS ? 'text-red-500' :
                    titleWordCount >= 8 ? 'text-amber-500' :
                    'text-slate-400'
                  }`}>
                    {titleWordCount} / {TITLE_MAX_WORDS}
                  </span>
                </div>
                <input 
                  type="text" 
                  placeholder="e.g. Return Policy Overview" 
                  value={newKbTextTitle} 
                  onChange={handleTitleChange}
                  className={`${inputCls} ${titleWordCount >= TITLE_MAX_WORDS ? 'border-red-400 focus:border-red-400 focus:ring-red-500/10 bg-red-50/30' : ''}`} 
                />
                {titleWordCount >= TITLE_MAX_WORDS && (
                  <p className="text-[9px] text-red-500 font-semibold">Word limit reached — max {TITLE_MAX_WORDS} words</p>
                )}
              </div>
              <div className="space-y-1.5 flex flex-col justify-start">
                <div className="flex justify-between items-center w-full">
                  <label className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider text-left">Content <span className="normal-case text-slate-400 font-normal">(max 60 words)</span></label>
                  <span className={`text-[9px] font-bold tabular-nums ${
                    contentWordCount >= CONTENT_MAX_WORDS ? 'text-red-500' :
                    contentWordCount >= 50 ? 'text-amber-500' :
                    'text-slate-400'
                  }`}>
                    {contentWordCount} / {CONTENT_MAX_WORDS}
                  </span>
                </div>
                <textarea 
                  rows={3}
                  placeholder="Describe your policy, rules, or facts here..." 
                  value={newKbText} 
                  onChange={handleContentChange}
                  className={`w-full px-3 py-2 border rounded-lg bg-slate-50/50 dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-250 focus:outline-none focus:ring-2 focus:border-[#ff5a5f]/40 transition-all resize-none text-left ${contentWordCount >= CONTENT_MAX_WORDS ? 'border-red-400 focus:border-red-400 focus:ring-red-500/10 bg-red-50/30 dark:bg-red-950/10' : 'border-slate-200 dark:border-slate-800 focus:ring-[#ff5a5f]/15'}`} 
                />
                {contentWordCount >= CONTENT_MAX_WORDS && (
                  <p className="text-[9px] text-red-500 font-semibold">Word limit reached — max {CONTENT_MAX_WORDS} words</p>
                )}
              </div>
            </div>
            <button 
              onClick={async () => {
                if (newKbTextTitle.trim() && newKbText.trim() && titleWordCount <= TITLE_MAX_WORDS && contentWordCount <= CONTENT_MAX_WORDS) {
                  setLoading(true);
                  try {
                    await API.post('/knowledge/text', { agentId, title: newKbTextTitle.trim(), content: newKbText.trim() });
                    setNewKbTextTitle("");
                    setNewKbText("");
                    fetchResources();
                  } catch (err) {
                    showError(err.response?.data?.error || "Failed to save snippet");
                  } finally {
                    setLoading(false);
                  }
                }
              }}
              disabled={loading || !newKbTextTitle.trim() || !newKbText.trim() || titleWordCount > TITLE_MAX_WORDS || contentWordCount > CONTENT_MAX_WORDS}
              className="w-full py-2 bg-[#714B67] hover:bg-[#56354e] text-white text-xs font-bold rounded-xl shadow-md shadow-[#714B67]/10 transition-all text-center font-sans cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? "Saving & Indexing..." : "Add Snippet Resource"}
            </button>
            {loading && (
              <p className="text-[9px] text-slate-400 font-medium text-center animate-pulse mt-1">
                Generating embeddings... (first run downloads AI model, may take a moment)
              </p>
            )}
          </div>


          {/* Upload Excel File */}
          <div className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-sm md:col-span-3">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5"><UploadCloud size={14} className="text-[#714B67]" /> Upload Excel Knowledge (.xlsx) <InfoTooltip content="Upload structured Q&A or tabular data directly into the vector database." /></h3>
            <p className="text-[10px] text-slate-500">File must contain columns named <strong>"title"</strong> and <strong>"content"</strong>.</p>
            <input 
              type="file" 
              accept=".xlsx, .xls"
              ref={fileInputRef}
              onChange={handleFileUpload}
              className="hidden"
            />
            <button 
              onClick={() => fileInputRef.current?.click()}
              disabled={loading}
              className="w-full py-3 border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-[#714B67] dark:hover:border-[#714B67] text-slate-500 hover:text-[#714B67] bg-slate-50 hover:bg-rose-50/50 dark:bg-slate-900/50 dark:hover:bg-rose-900/20 text-xs font-bold rounded-xl transition-all text-center cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <UploadCloud size={16} />
              {loading ? "Uploading & Indexing Rows..." : "Click to Browse Excel Files"}
            </button>
            {loading && (
              <p className="text-[9px] text-slate-400 font-medium text-center animate-pulse mt-1">
                Processing spreadsheet and generating vector embeddings... (may take up to a minute)
              </p>
            )}
          </div>
        </div>

        {/* Resources Table */}
        <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden text-left">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider font-sans">Synced Resources ({kbResources.length})</h3>
            <div className="relative w-full md:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 w-3.5 h-3.5" />
              <input 
                type="text" 
                placeholder="Search resources..." 
                value={kbSearchQuery} 
                onChange={(e) => setKbSearchQuery(e.target.value)} 
                className="w-full pl-9 pr-3 py-1.5 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#714B67]/15 focus:border-[#714B67]/40 transition-all font-sans"
              />
            </div>
          </div>
          
          {filteredResources.length === 0 ? (
            <div className="p-8 text-center text-slate-400 dark:text-slate-500 text-xs italic">No matching resources synced. Use panels above to add.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/20 dark:bg-slate-900/20 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                    <th className="px-5 py-3.5">Name / Source</th>
                    <th className="px-5 py-3.5">Resource Type</th>
                    <th className="px-5 py-3.5">Data Size</th>
                    <th className="px-5 py-3.5">Synced Date</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50 text-xs text-slate-700 dark:text-slate-300 font-semibold">
                  {filteredResources.map((res) => (
                    <tr key={res.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-5 py-4 font-bold text-slate-800 dark:text-white max-w-xs truncate">{res.name}</td>
                      <td className="px-5 py-4">
                        <span className={`px-2.5 py-0.5 rounded-lg border text-[10px] font-bold ${
                          res.type === 'PDF File' ? 'bg-blue-50 dark:bg-blue-950/25 border-blue-100 dark:border-blue-900/40 text-blue-600 dark:text-blue-400' :
                          res.type === 'Website Scraper' ? 'bg-violet-50 dark:bg-violet-950/25 border-violet-100 dark:border-violet-900/40 text-violet-600 dark:text-violet-450' :
                          'bg-emerald-50 dark:bg-emerald-950/25 border-emerald-100 dark:border-emerald-900/40 text-emerald-600 dark:text-emerald-400'
                        }`}>
                          {res.type}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-slate-500 dark:text-slate-450 font-mono text-[11px]">{res.size}</td>
                      <td className="px-5 py-4 text-slate-500 dark:text-slate-450 font-mono text-[11px]">{res.date}</td>
                      <td className="px-5 py-4">
                        <span className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-450 bg-emerald-50 dark:bg-emerald-950/20 px-2 py-0.5 rounded-md border border-emerald-100 dark:border-emerald-900/40 w-fit">
                          <CheckCircle2 size={10} /> {res.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button 
                          onClick={() => handleDelete(res.id)}
                          className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-[#714B67] dark:hover:text-[#aa85a1] rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

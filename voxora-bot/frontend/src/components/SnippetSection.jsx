import { showAlert, showSuccess, showError, showWarning, showConfirm } from '../utils/alertHelper';
import React, { useState, useEffect, useCallback } from 'react';
import API from '../utils/apiClient';
import { Plus, Trash2, Edit2, Play, Download, Copy, ArrowLeft, Search, Save, AlertCircle, FileCode } from 'lucide-react';

export default function SnippetSection({ agentId }) {
  const [snippets, setSnippets] = useState([]);
  const [filteredSnippets, setFilteredSnippets] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('list'); // 'list' or 'edit'
  const [selectedSnippet, setSelectedSnippet] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', code: '', description: '', testCases: '[]' });
  const [testInput, setTestInput] = useState('');
  const [testOutput, setTestOutput] = useState('');
  const [testRunning, setTestRunning] = useState(false);
  const [error, setError] = useState('');
  const [copySuccess, setCopySuccess] = useState(false);

  const defaultCode = `async function execute(params) {
  let item = null;
  
  // Add your code here
  // Return an object containing keys to save back to flow variables
  
  return item;
}`;

  useEffect(() => {
    fetchSnippets();
  }, [agentId]);

  useEffect(() => {
    setFilteredSnippets(
      snippets.filter(s => 
        s.name.toLowerCase().includes(search.toLowerCase()) ||
        (s.description || '').toLowerCase().includes(search.toLowerCase())
      )
    );
  }, [snippets, search]);

  const fetchSnippets = async () => {
    setLoading(true);
    try {
      const res = await API.get(`/agents/${agentId}/snippets`);
      setSnippets(res.data || []);
    } catch (err) {
      console.error(err);
      setError('Failed to load snippets');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    setError('');
    const newSnippet = {
      name: 'new_snippet_' + Date.now().toString().slice(-4),
      code: defaultCode,
      description: '',
      testCases: []
    };
    try {
      const res = await API.post(`/agents/${agentId}/snippets`, newSnippet);
      setSnippets([res.data, ...snippets]);
      setSelectedSnippet(res.data);
      setEditForm({
        name: res.data.name,
        code: res.data.code,
        description: res.data.description || '',
        testCases: JSON.stringify(res.data.testCases || [], null, 2)
      });
      setViewMode('edit');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create snippet');
    }
  };

  const handleEditClick = (snippet) => {
    setSelectedSnippet(snippet);
    setEditForm({
      name: snippet.name,
      code: snippet.code,
      description: snippet.description || '',
      testCases: JSON.stringify(snippet.testCases || [], null, 2)
    });
    setTestOutput('');
    setError('');
    setViewMode('edit');
  };

  const handleSave = async () => {
    if (!selectedSnippet) return;
    setError('');

    if (!editForm.name.trim() || !editForm.code.trim()) {
      setError('Name and code are required');
      return;
    }

    let testCasesParsed = [];
    try {
      testCasesParsed = JSON.parse(editForm.testCases);
      if (!Array.isArray(testCasesParsed)) throw new Error();
    } catch (e) {
      setError('Test cases must be a valid JSON array');
      return;
    }

    const payload = {
      name: editForm.name.trim().toLowerCase().replace(/[^a-z0-9_]/g, ''),
      code: editForm.code,
      description: editForm.description,
      testCases: testCasesParsed
    };

    try {
      const res = await API.put(`/agents/${agentId}/snippets/${selectedSnippet.id}`, payload);
      setSnippets(snippets.map(s => s.id === selectedSnippet.id ? res.data : s));
      setViewMode('list');
      setSelectedSnippet(null);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save snippet');
    }
  };

  const handleDelete = async (id) => {
    if ((await showConfirm('Delete this snippet? It may break workflow steps that use it.')).isConfirmed) {
      try {
        await API.delete(`/agents/${agentId}/snippets/${id}`);
        setSnippets(snippets.filter(s => s.id !== id));
        if (selectedSnippet?.id === id) {
          setSelectedSnippet(null);
          setViewMode('list');
        }
      } catch (err) {
        setError('Failed to delete snippet');
      }
    }
  };

  const runTest = async () => {
    setTestRunning(true);
    setTestOutput('');
    try {
      // Create a sandbox function from the editor code
      const func = new Function('params', editForm.code + '\n return typeof execute === "function" ? execute(params) : null;');
      let testInputParsed = {};
      
      if (testInput.trim()) {
        try {
          testInputParsed = JSON.parse(testInput);
        } catch (e) {
          throw new Error('Test Input parameters must be a valid JSON object');
        }
      }
      
      const result = await Promise.resolve(func(testInputParsed));
      setTestOutput(typeof result === 'object' ? JSON.stringify(result, null, 2) : String(result));
    } catch (err) {
      setTestOutput(`Error: ${err.message}`);
    } finally {
      setTestRunning(false);
    }
  };

  const downloadSnippet = () => {
    const blob = new Blob([editForm.code], { type: 'text/javascript' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${editForm.name || 'snippet'}.js`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 2000);
  };

  if (viewMode === 'edit') {
    return (
      <div className="flex-1 flex flex-col -mt-6 -mx-7 h-full bg-[#f8f8f9] dark:bg-[#0b0f19]">
        {/* Custom Edit Header Bar */}
        <div className="px-7 py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f172a] flex items-center justify-between shrink-0 mb-6 transition-colors duration-200">
          <div className="flex items-center gap-3">
            <button onClick={() => setViewMode('list')} className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors">
              <ArrowLeft size={18} />
            </button>
            <span className="text-lg font-semibold text-slate-800 dark:text-white font-mono tracking-tight">
              {editForm.name || 'Edit Snippet'}
            </span>
          </div>
          <button 
            onClick={handleSave} 
            className="px-4 py-2 bg-[#714B67] hover:bg-rose-600 text-white text-xs font-bold rounded-xl shadow-md transition-all duration-150 active:scale-95 flex items-center gap-1.5 cursor-pointer"
          >
            <Save size={13} /> Save changes
          </button>
        </div>

        {/* Edit Form Area */}
        <div className="flex-1 overflow-y-auto px-7 pb-6 font-sans">
          {error && (
            <div className="mb-4 p-3 bg-red-50 dark:bg-red-955/20 text-red-600 dark:text-[#aa85a1] text-xs border border-red-100 dark:border-red-950 rounded-xl flex items-center gap-2">
              <AlertCircle size={15} /> {error}
            </div>
          )}

          <div className="grid grid-cols-12 gap-6">
            {/* Left Side Panel: Name, Description, and Code Editor */}
            <div className="col-span-12 lg:col-span-8 space-y-4">
              {/* Card 1: Details */}
              <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 space-y-4 text-left transition-colors duration-200">
                <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">Snippet Details</h3>
                <div className="space-y-3">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block mb-1">Snippet Name</label>
                    <input
                      type="text"
                      placeholder="e.g. format_phone_number"
                      value={editForm.name}
                      onChange={e => setEditForm({ ...editForm, name: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') })}
                      className="w-full px-3 py-2 border border-slate-200 dark:border-slate-750 rounded-lg bg-slate-50/50 dark:bg-slate-900/50 text-xs font-semibold text-slate-700 dark:text-slate-250 focus:outline-none focus:ring-2 focus:ring-[#714B67]/15 focus:border-[#714B67]/40 dark:focus:ring-[#714B67]/20 dark:focus:border-[#714B67]/50 transition-all placeholder:font-normal placeholder:text-slate-400"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block mb-1">Description</label>
                    <textarea
                      rows={2}
                      placeholder="Brief description of what this custom JavaScript code accomplishes..."
                      value={editForm.description}
                      onChange={e => setEditForm({ ...editForm, description: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 dark:border-slate-750 rounded-lg bg-slate-50/50 dark:bg-slate-900/50 text-xs font-semibold text-slate-700 dark:text-slate-250 focus:outline-none focus:ring-2 focus:ring-[#714B67]/15 focus:border-[#714B67]/40 dark:focus:ring-[#714B67]/20 dark:focus:border-[#714B67]/50 transition-all placeholder:font-normal placeholder:text-slate-400 resize-none"
                    />
                  </div>
                </div>
              </div>

              {/* Card 2: Code Editor */}
              <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 space-y-4 text-left transition-colors duration-200">
                <div className="flex justify-between items-center">
                  <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">JavaScript Source Code</h3>
                  <span className="text-[9px] font-bold bg-amber-50 dark:bg-amber-950/20 text-amber-600 dark:text-amber-450 px-2 py-0.5 rounded border border-amber-100 dark:border-amber-900/50">sandbox environment</span>
                </div>
                <div>
                  <textarea
                    rows={18}
                    value={editForm.code}
                    onChange={e => setEditForm({ ...editForm, code: e.target.value })}
                    className="w-full font-mono text-xs border border-slate-200 dark:border-slate-750 rounded-lg p-4 bg-slate-900 text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#714B67]/30 resize-y"
                    spellCheck={false}
                  />
                  <p className="text-[10px] text-slate-400 mt-1">Note: Snippets must define and return the result of an <code>execute(params)</code> function.</p>
                </div>
              </div>
            </div>

            {/* Right Side Panel: Sandbox & Testing */}
            <div className="col-span-12 lg:col-span-4 space-y-4">
              {/* Card 3: Test cases and sandbox runner */}
              <div className="bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 space-y-4 text-left transition-colors duration-200">
                <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">Sandbox Runner</h3>
                
                <div className="space-y-3">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block mb-1">Test Input parameters (JSON)</label>
                    <textarea
                      rows={4}
                      placeholder='{"first_name": "Sumit", "raw_phone": "12345"}'
                      value={testInput}
                      onChange={e => setTestInput(e.target.value)}
                      className="w-full font-mono text-xs border border-slate-200 dark:border-slate-750 rounded-lg p-2.5 bg-slate-50/50 dark:bg-slate-900/50 text-slate-700 dark:text-slate-250 focus:outline-none focus:ring-1 focus:ring-[#714B67]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block mb-1">Test Case List (JSON Array)</label>
                    <textarea
                      rows={3}
                      placeholder='[{"input": {"first_name": "John"}}]'
                      value={editForm.testCases}
                      onChange={e => setEditForm({ ...editForm, testCases: e.target.value })}
                      className="w-full font-mono text-xs border border-slate-200 dark:border-slate-750 rounded-lg p-2.5 bg-slate-50/50 dark:bg-slate-900/50 text-slate-700 dark:text-slate-250 focus:outline-none focus:ring-1 focus:ring-[#714B67]"
                    />
                  </div>
                </div>

                <div className="flex gap-2 flex-wrap pt-2">
                  <button 
                    onClick={runTest} 
                    disabled={testRunning}
                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600 text-white rounded-xl text-xs font-semibold shadow-sm transition-all disabled:opacity-50 cursor-pointer"
                  >
                    <Play size={13} /> {testRunning ? 'Running...' : 'Run Test'}
                  </button>
                  <button 
                    onClick={downloadSnippet}
                    className="p-2 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors cursor-pointer"
                    title="Download Snippet File"
                  >
                    <Download size={14} />
                  </button>
                  <button 
                    onClick={() => copyToClipboard(editForm.code)}
                    className="p-2 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors cursor-pointer"
                    title={copySuccess ? "Copied!" : "Copy Code"}
                  >
                    <Copy size={14} />
                  </button>
                </div>

                {testOutput && (
                  <div className="space-y-1 pt-2">
                    <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">Execution Output</label>
                    <pre className="w-full text-[11px] font-mono border border-slate-200 dark:border-slate-750 rounded-lg p-3 bg-slate-900 text-slate-100 overflow-auto max-h-48 leading-relaxed">
                      {testOutput}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col -mt-6 -mx-7 h-full bg-[#f8f8f9] dark:bg-[#0b0f19]">

      {/* Snippet List Table */}
      <div className="px-7 pt-6 pb-6 flex-1 flex flex-col font-sans">
        {error && (
          <div className="mb-4 p-3 bg-red-50 dark:bg-red-955/20 text-red-600 dark:text-[#aa85a1] text-xs border border-red-100 dark:border-red-950 rounded-xl flex items-center gap-2">
            <AlertCircle size={15} /> {error}
          </div>
        )}

        <div className="bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm flex-1 flex flex-col transition-colors duration-200">
          {/* Table Header Controls */}
          <div className="p-4 bg-slate-50/50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">All JavaScript Snippets</span>
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <button
                onClick={handleCreate}
                className="bg-[#714B67] hover:bg-rose-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition-colors shrink-0 flex items-center gap-1 cursor-pointer"
              >
                <Plus size={14} /> Create Snippet
              </button>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search snippets..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-[#714B67]"
                />
              </div>
            </div>
          </div>

          {/* Table Header Fields */}
          <div className="grid grid-cols-12 gap-2 p-3 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-left">
            <div className="col-span-1">#</div>
            <div className="col-span-3">Name</div>
            <div className="col-span-4">Description</div>
            <div className="col-span-3">Last Updated</div>
            <div className="col-span-1 text-right">Action</div>
          </div>

          {/* Table Content */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/50">
            {loading ? (
              <div className="p-8 text-center text-slate-400 dark:text-slate-500 text-sm animate-pulse">Loading snippets...</div>
            ) : filteredSnippets.length === 0 ? (
              <div className="p-16 text-center flex flex-col items-center justify-center">
                <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center mb-4 text-slate-300 dark:text-slate-600">
                  <FileCode size={32} />
                </div>
                <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300">No snippets found</h3>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Click "Create Snippet" to get started.</p>
              </div>
            ) : (
              filteredSnippets.map((s, idx) => (
                <div key={s.id} className="grid grid-cols-12 gap-2 p-3 items-center hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors text-left text-sm text-slate-600 dark:text-slate-300">
                  <div className="col-span-1 font-mono text-xs text-slate-400">{idx + 1}</div>
                  <div className="col-span-3 font-mono font-bold text-[#714B67] bg-[#f3ebf0]/50 dark:bg-red-955/20 px-2.5 py-1 rounded-lg border border-red-100/40 dark:border-[#56354e]/20 w-fit">
                    {s.name}
                  </div>
                  <div className="col-span-4 truncate text-slate-500 dark:text-slate-400">{s.description || '—'}</div>
                  <div className="col-span-3 text-slate-400 dark:text-slate-500 text-xs">{new Date(s.updatedAt).toLocaleString()}</div>
                  <div className="col-span-1 flex justify-end gap-3 shrink-0">
                    <button 
                      onClick={() => handleEditClick(s)} 
                      className="text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 transition-colors cursor-pointer"
                      title="Edit Snippet"
                    >
                      <Edit2 size={13} />
                    </button>
                    <button 
                      onClick={() => handleDelete(s.id)} 
                      className="text-slate-400 dark:text-slate-500 hover:text-[#714B67] dark:hover:text-[#aa85a1] transition-colors cursor-pointer"
                      title="Delete Snippet"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

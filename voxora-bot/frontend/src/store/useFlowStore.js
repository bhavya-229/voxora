import { create } from 'zustand';
import { applyNodeChanges, applyEdgeChanges, addEdge } from '@xyflow/react';
import API from '../utils/apiClient';

// Your exact V1 Canvas Initialization configuration block
const createInitialAgenticCanvas = () => ({
  nodes: [
    {
      id: 'node_start_init',
      type: 'startNode',
      position: { x: 150, y: 250 },
      deletable: false,
      data: { label: 'Start Node' }
    }
  ],
  edges: []
});

// ⚡ HERE IS THE FIX: We wrap your exact store inside persist()
export const useFlowStore = create(
    (set, get) => ({

      currentView: 'home',
      setView: (view) => set({ currentView: view }),
      
      darkMode: localStorage.getItem('theme') === 'dark',
      toggleDarkMode: () => {
        const nextDark = !get().darkMode;
        localStorage.setItem('theme', nextDark ? 'dark' : 'light');
        if (nextDark) {
          document.documentElement.classList.add('dark');
        } else {
          document.documentElement.classList.remove('dark');
        }
        set({ darkMode: nextDark });
      },
      
      groups: [],
      activeGroupId: null,
      selectedNodeId: null,
      isLoading: false,
      error: null,
      past: [],
      future: [],
      isDirty: false,
      agentPools: [],
      toast: { show: false, message: '', type: 'success' },
      showToast: (message, type = 'success') => {
        set({ toast: { show: true, message, type } });
        setTimeout(() => {
          set((state) => {
            if (state.toast.message === message) {
              return { toast: { ...state.toast, show: false } };
            }
            return {};
          });
        }, 4000);
      },

      setActiveGroup: (groupId) => set({ activeGroupId: groupId, selectedNodeId: null }),
      setSelectedNodeId: (nodeId) => {
        get().clearEdgeHighlights();
        set({ selectedNodeId: nodeId });
      },
      setAgentPools: (pools) => set({ agentPools: pools }),

      clearEdgeHighlights: () => {
        set((state) => ({
          groups: state.groups.map((g) => {
            if (g.id === state.activeGroupId) {
              return {
                ...g,
                canvasData: {
                  ...g.canvasData,
                  edges: (g.canvasData.edges || []).map((e) => {
                    const { style, animated, ...rest } = e;
                    return rest;
                  })
                }
              };
            }
            return g;
          })
        }));
      },

      takeSnapshot: () => {
        const { groups } = get();
        // Deep clone groups to prevent reference issues
        const snapshot = JSON.parse(JSON.stringify(groups));
        set((state) => {
          const newPast = [...state.past, snapshot];
          // Keep maximum 50 snapshots
          if (newPast.length > 50) {
            newPast.shift();
          }
          return {
            past: newPast,
            future: []
          };
        });
      },

      undo: () => {
        const { past, groups } = get();
        if (past.length === 0) return;
        const previous = past[past.length - 1];
        const newPast = past.slice(0, past.length - 1);
        set({
          past: newPast,
          groups: previous,
          future: [JSON.parse(JSON.stringify(groups)), ...get().future]
        });
      },

      redo: () => {
        const { future, groups } = get();
        if (future.length === 0) return;
        const next = future[0];
        const newFuture = future.slice(1);
        set({
          past: [...get().past, JSON.parse(JSON.stringify(groups))],
          groups: next,
          future: newFuture
        });
      },

      // ==========================================
      // BACKEND SYNCHRONIZATION LINES
      // ==========================================
      fetchFlow: async (agentId) => {
        set({ isLoading: true });
        try {
          const res = await API.get(`/agents/${agentId}/flow`);
          
          // Safely unpack the data regardless of whether the backend wrapped it in 'data' or 'groups'
          const fetchedGroups = res.data?.data || res.data?.groups || [];

          // ⚡ Clean up any orphaned edges (whose sourceHandle doesn't exist on the source node) on load
          const sanitizedGroups = fetchedGroups.map(g => {
            const nodes = g.canvasData?.nodes || [];
            const edges = g.canvasData?.edges || [];
            
            const cleanedEdges = edges.filter(e => {
              const sourceNode = nodes.find(n => n.id === e.source);
              if (!sourceNode) return false;
              
              if (e.sourceHandle) {
                const edgesList = sourceNode.data?.edgesList || [];
                return edgesList.some(item => item.id === e.sourceHandle);
              }
              return true;
            });

            return {
              ...g,
              canvasData: {
                ...g.canvasData,
                edges: cleanedEdges
              }
            };
          });

          if (sanitizedGroups && sanitizedGroups.length > 0) {
            const currentActiveId = get().activeGroupId;
            const stillExists = sanitizedGroups.some(g => g.id === currentActiveId);
            set({ 
              groups: sanitizedGroups, 
              activeGroupId: stillExists ? currentActiveId : sanitizedGroups[0].id, 
              isLoading: false,
              isDirty: false
            });
          } else {
            // No flows found for this agent - reset to default canvas
            const newGroup = {
              id: `group_${Date.now()}`,
              name: `Default Variant`,
              counter: 0,
              canvasData: createInitialAgenticCanvas()
            };
            set({ 
              groups: [newGroup],
              activeGroupId: newGroup.id,
              isLoading: false,
              isDirty: false
            });
          }
        } catch (err) {
          console.error("Fetch Flow Error:", err);
          set({ isLoading: false });
        }
      },

      saveFlow: async (agentId) => {
        set({ isLoading: true, error: null });
        try {
          const { groups } = get();
          
          // Cleanse the payload before sending
          const payload = groups.map(g => ({
            id: g.id,
            name: g.name || "Default Variant",
            canvasData: {
              nodes: g.canvasData?.nodes || [],
              edges: g.canvasData?.edges || []
            }
          }));

          await API.put(`/agents/${agentId}/flow`, { groups: payload });
          
          // ⚡ Instantly re-download from database to sync the new PostgreSQL UUIDs into memory!
          await get().fetchFlow(agentId);
          
          set({ isLoading: false, isDirty: false });
          return { success: true };
        } catch (err) {
          console.error("Save Canvas Error:", err);
          const errMsg = err.response?.data?.error || err.message || 'Failed to sync flow';
          set({ error: errMsg, isLoading: false });
          return { success: false, error: errMsg };
        }
      },

      deleteNode: (nodeId) => {
        get().takeSnapshot();
        set((state) => {
          const updatedGroups = state.groups.map(group => {
            if (group.id === state.activeGroupId) {
              const cleanedNodes = (group.canvasData.nodes || []).filter(n => n.id !== nodeId).map(node => {
                if (node.data?.edgesList) {
                  const updatedEdgesList = node.data.edgesList.map(edge => {
                    if (edge.target === nodeId) {
                      return { ...edge, target: '' };
                    }
                    return edge;
                  });
                  return { ...node, data: { ...node.data, edgesList: updatedEdgesList } };
                }
                return node;
              });

              return {
                ...group,
                canvasData: {
                  nodes: cleanedNodes,
                  edges: (group.canvasData.edges || []).filter(e => e.source !== nodeId && e.target !== nodeId)
                }
              };
            }
            return group;
          });
          return { groups: updatedGroups, selectedNodeId: null, isDirty: true }; // Clear selection
        });
      },

      deleteEdge: (edgeId) => {
        get().takeSnapshot();
        set((state) => {
          const updatedGroups = state.groups.map(group => {
            if (group.id === state.activeGroupId) {
              const edges = group.canvasData.edges || [];
              const edgeToDelete = edges.find(e => e.id === edgeId);
              
              let nodes = group.canvasData.nodes || [];
              if (edgeToDelete) {
                nodes = nodes.map(node => {
                  if (node.id === edgeToDelete.source && node.data?.edgesList) {
                    const updatedEdgesList = node.data.edgesList.map(edge => {
                      if (edge.id === edgeToDelete.sourceHandle) {
                        return { ...edge, target: '' };
                      }
                      return edge;
                    });
                    return { ...node, data: { ...node.data, edgesList: updatedEdgesList } };
                  }
                  return node;
                });
              }

              return {
                ...group,
                canvasData: {
                  nodes: nodes,
                  edges: edges.filter(e => e.id !== edgeId)
                }
              };
            }
            return group;
          });
          return { groups: updatedGroups, isDirty: true };
        });
      },


      deleteVariant: async (agentId, variantId) => {
        set({ isLoading: true });
        try {
          // Only trigger a database delete if it's a real PostgreSQL UUID (not a temporary unsaved 'group_1')
          const isTempId = variantId.startsWith('group_');
          if (!isTempId) {
            await API.delete(`/agents/${agentId}/flow/${variantId}`);
          }
          
          // Re-download the remaining variants to sync the canvas perfectly
          await get().fetchFlow(agentId);
          set({ isLoading: false });
          return { success: true };
        } catch (err) {
          console.error("Delete Variant Error:", err);
          set({ isLoading: false });
          return { success: false };
        }
      },

      // Your exact V1 manual group generator
      createGroup: (name) => set((state) => {
        const newGroup = {
          id: `group_${Date.now()}`,
          name: name || `New Variant`,
          counter: 0,
          canvasData: createInitialAgenticCanvas()
        };
        return {
          groups: [...state.groups, newGroup],
          activeGroupId: newGroup.id,
          selectedNodeId: null
        };
      }),

      renameVariant: (groupId, newName) => set((state) => ({
        groups: state.groups.map((g) => g.id === groupId ? { ...g, name: newName } : g),
        isDirty: true
      })),

      // ==========================================
      // CORE V1 REACT-FLOW REACTIVE HANDLERS
      // ==========================================
      onNodesChange: (changes) => {
        const hasRemove = changes.some(c => c.type === 'remove');
        if (hasRemove) {
          get().takeSnapshot();
        }
        const hasMutation = changes.some(c => c.type === 'position' || c.type === 'remove' || c.type === 'add' || c.type === 'reset');
        set((state) => ({
          groups: state.groups.map((g) => {
            if (g.id === state.activeGroupId) {
              return {
                ...g,
                canvasData: { ...g.canvasData, nodes: applyNodeChanges(changes, g.canvasData.nodes || []) }
              };
            }
            return g;
          }),
          ...(hasMutation ? { isDirty: true } : {})
        }));
      },

      onEdgesChange: (changes) => {
        const hasRemove = changes.some(c => c.type === 'remove');
        if (hasRemove) {
          get().takeSnapshot();
        }
        const hasMutation = changes.some(c => c.type === 'remove' || c.type === 'add' || c.type === 'reset');
        set((state) => {
          const removeChanges = changes.filter(c => c.type === 'remove');
          const removedIds = removeChanges.map(c => c.id);

          return {
            groups: state.groups.map((g) => {
              if (g.id === state.activeGroupId) {
                let nodes = g.canvasData.nodes || [];
                if (removedIds.length > 0) {
                  const edges = g.canvasData.edges || [];
                  const edgesToDelete = edges.filter(e => removedIds.includes(e.id));
                  
                  nodes = nodes.map(node => {
                    const matchingEdges = edgesToDelete.filter(e => e.source === node.id);
                    if (matchingEdges.length > 0 && node.data?.edgesList) {
                      const updatedEdgesList = node.data.edgesList.map(edge => {
                        const wasDeleted = matchingEdges.some(e => e.sourceHandle === edge.id);
                        if (wasDeleted) {
                          return { ...edge, target: '' };
                        }
                        return edge;
                      });
                      return { ...node, data: { ...node.data, edgesList: updatedEdgesList } };
                    }
                    return node;
                  });
                }

                return {
                  ...g,
                  canvasData: {
                    ...g.canvasData,
                    nodes: nodes,
                    edges: applyEdgeChanges(changes, g.canvasData.edges || [])
                  }
                };
              }
              return g;
            }),
            ...(hasMutation ? { isDirty: true } : {})
          };
        });
      },

      onConnect: (connection) => {
        console.log("=== onConnect Triggered ===");
        console.log("Connection object:", connection);
        
        let isValid = true;
        const state = get();
        const activeGroup = state.groups.find(g => g.id === state.activeGroupId);
        if (activeGroup) {
          const sourceNode = (activeGroup.canvasData.nodes || []).find(n => n.id === connection.source);
          if (sourceNode) {
            if (sourceNode.type === 'commentNode' || sourceNode.type === 'redirectNode') {
              isValid = false;
            }
            if (sourceNode.type === 'apiNode') {
              const aType = sourceNode.data?.actionType || 'Transfer';
              if (aType === 'Hangup' || aType === 'Transfer' || aType === 'Agent') {
                isValid = false;
              }
            }
          }

          const targetNode = (activeGroup.canvasData.nodes || []).find(n => n.id === connection.target);
          const isGlobal = targetNode?.data?.globalNode === true;
          if (!isGlobal) {
            const hasIncoming = (activeGroup.canvasData.edges || []).some(e => e.target === connection.target);
            if (hasIncoming) {
              isValid = false;
            }
          }
        }

        if (!isValid) {
          console.warn("Connection rejected: Target node is not a Global Node and already has an incoming connection.");
          return;
        }

        get().takeSnapshot();
        return set((state) => ({
          isDirty: true,
          groups: state.groups.map((g) => {
            if (g.id === state.activeGroupId) {
              const edgeId = connection.sourceHandle 
                ? `edge_${connection.source}_${connection.sourceHandle}`
                : `edge_${connection.source}_default_${Date.now()}`;
              const cleanEdges = (g.canvasData.edges || []).filter(
                (e) => {
                  const isSameSource = e.source === connection.source;
                  const isSameHandle = (e.sourceHandle || null) === (connection.sourceHandle || null);
                  return !(isSameSource && isSameHandle);
                }
              );
              
              const updatedNodes = (g.canvasData.nodes || []).map(node => {
                if (node.id === connection.source) {
                  let edgesList = node.data?.edgesList || [];
                  console.log(`Before update - Node: ${node.id}, edgesList:`, JSON.stringify(edgesList));
                  
                  const hasHandle = edgesList.some(e => e.id === connection.sourceHandle);
                  console.log(`connection.sourceHandle: ${connection.sourceHandle}, hasHandle: ${hasHandle}`);
                  
                  if (connection.sourceHandle && hasHandle) {
                    edgesList = edgesList.map(edge => {
                      if (edge.id === connection.sourceHandle) {
                        return { ...edge, target: connection.target };
                      }
                      return edge;
                    });
                  } else {
                    if (edgesList.length > 0) {
                      let updated = false;
                      edgesList = edgesList.map(edge => {
                        if (!edge.target && !updated) {
                          updated = true;
                          return { ...edge, target: connection.target, id: connection.sourceHandle || edge.id };
                        }
                        return edge;
                      });
                      
                      if (!updated) {
                        edgesList.push({
                          id: connection.sourceHandle || edgeId,
                          condition: 'Always proceed',
                          target: connection.target
                        });
                      }
                    } else {
                      edgesList = [{
                        id: connection.sourceHandle || edgeId,
                        condition: 'Always proceed',
                        target: connection.target
                      }];
                    }
                  }
                  
                  console.log(`After update - edgesList:`, JSON.stringify(edgesList));
                  return { ...node, data: { ...node.data, edgesList } };
                }
                return node;
              });

              return {
                ...g,
                canvasData: {
                  ...g.canvasData,
                  nodes: updatedNodes,
                  edges: addEdge(
                    {
                      ...connection,
                      id: edgeId,
                      style: { stroke: '#714B67', strokeWidth: 2 }
                    },
                    cleanEdges
                  )
                }
              };
            }
            return g;
          })
        }));
      },

      dropNode: (type, position) => {
        get().takeSnapshot();
        return set((state) => {
          const activeGroup = state.groups.find(g => g.id === state.activeGroupId);
          if (!activeGroup) return {};

          const uniqueId = `node_${type}_${Date.now()}`;
          
          let defaultLabel = 'Prompt Node';
          if (type === 'apiNode') defaultLabel = 'New Action Node';
          if (type === 'logicNode') defaultLabel = 'New Condition Node';
          if (type === 'snippetNode') defaultLabel = 'New Snippet Node';
          if (type === 'milestoneNode') defaultLabel = 'New Milestone Node';
          if (type === 'redirectNode') defaultLabel = 'New Redirect Node';

          const newNode = {
            id: uniqueId,
            type: type, 
            position: position || { x: 300, y: 200 },
            data: {
              id: uniqueId,
              nodeId: uniqueId,
              label: defaultLabel,
              // Standard shared settings
              globalNode: false,
              skipInput: false,
              // Prompt specific
              promptText: '',
              isStatic: false,
              saveUserResponse: false,
              assignedVariable: '',
              showUser: true,
              // LLM specific
              provider: 'gemini',
              model: 'gemini-2.5-flash-lite',
              temperature: 0.15,
              maxTokens: 200,
              topP: 0.9,
              freqPenalty: 1,
              presPenalty: 1,
              stopSequences: '',
              // Call & Node Settings (Condition Node)
              useAI: false,
              asrSettings: false,
              vadSettings: false,
              edgesList: ['llm_prompt', 'promptNode', 'milestoneNode'].includes(type) ? [] : [{ id: 'edge_1', condition: 'Else', target: '' }]
            }
          };

          return {
            groups: state.groups.map((g) =>
              g.id === state.activeGroupId
                ? { ...g, canvasData: { ...g.canvasData, nodes: [...(g.canvasData.nodes || []), newNode] } }
                : g
            ),
            selectedNodeId: uniqueId,
            isDirty: true
          };
        });
      },

      updateNodeData: (nodeId, updatedData) => {
        get().takeSnapshot();
        set((state) => ({
          groups: state.groups.map((g) => {
            if (g.id === state.activeGroupId) {
              let cleanedEdges = g.canvasData.edges || [];
              if (updatedData.edgesList) {
                const newHandleIds = updatedData.edgesList.map(item => item.id);
                cleanedEdges = cleanedEdges.filter(e => {
                  if (e.source !== nodeId) return true;
                  if (!e.sourceHandle) {
                    return updatedData.edgesList.length > 0;
                  }
                  return newHandleIds.includes(e.sourceHandle);
                });
              }

              return {
                ...g,
                canvasData: {
                  nodes: (g.canvasData.nodes || []).map((n) =>
                    n.id === nodeId ? { ...n, data: { ...n.data, ...updatedData } } : n
                  ),
                  edges: cleanedEdges
                }
              };
            }
            return g;
          }),
          isDirty: true
        }));
      },

      highlightIncomingEdges: (nodeId) => {
        set((state) => ({
          groups: state.groups.map((g) => {
            if (g.id === state.activeGroupId) {
              return {
                ...g,
                canvasData: {
                  ...g.canvasData,
                  edges: (g.canvasData.edges || []).map((e) => {
                    if (e.target === nodeId) {
                      return {
                        ...e,
                        animated: true,
                        style: { stroke: '#EF4444', strokeWidth: 4 }
                      };
                    }
                    return e;
                  })
                }
              };
            }
            return g;
          })
        }));
      }
    })
);

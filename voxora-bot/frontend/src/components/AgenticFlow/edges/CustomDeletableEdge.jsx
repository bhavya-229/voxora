import React from 'react';
import { getBezierPath, EdgeLabelRenderer } from '@xyflow/react';
import { useFlowStore } from '../../../store/useFlowStore';

export default function CustomDeletableEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style = {},
  markerEnd,
  selected,
}) {
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetPosition,
    targetX,
    targetY,
  });

  const deleteEdge = useFlowStore((s) => s.deleteEdge);

  return (
    <>
      <path
        id={id}
        style={style}
        className="react-flow__edge-path text-slate-400"
        d={edgePath}
        markerEnd={markerEnd}
      />
      {selected && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: 'all',
            }}
            className="nodrag nopan"
          >
            <button
              onClick={(event) => {
                event.stopPropagation();
                deleteEdge(id);
              }}
              style={{
                width: '18px',
                height: '18px',
                backgroundColor: '#714B67',
                color: 'white',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: 'none',
                cursor: 'pointer',
                boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
                fontSize: '10px',
                fontWeight: 'bold',
                lineHeight: 1,
              }}
              className="hover:scale-110 hover:bg-[#56354e] transition-all flex items-center justify-center"
              title="Delete Connection"
            >
              ✕
            </button>
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

import React from 'react';
import { motion } from 'framer-motion';
import { Database, Monitor, Server } from 'lucide-react';

export type NodeType = 'Frontend' | 'Backend' | 'Database';

export interface AuraNodeData {
  id: string;
  type: NodeType;
  x: number;
  y: number;
  isGrabbed?: boolean;
}

const icons = {
  Frontend: <Monitor className="w-8 h-8 text-cyan-400" />,
  Backend: <Server className="w-8 h-8 text-emerald-400" />,
  Database: <Database className="w-8 h-8 text-purple-400" />
};

export const AuraNode: React.FC<{ node: AuraNodeData; isHovered: boolean }> = ({ node, isHovered }) => {
  return (
    <motion.div
      className={`absolute w-40 h-40 flex flex-col items-center justify-center rounded-none holo-panel transition-all duration-200 ${node.isGrabbed ? 'ring-2 ring-cyan-400 scale-110 shadow-[0_0_40px_rgba(6,182,212,0.6)] bg-cyan-900/60' : ''} ${isHovered && !node.isGrabbed ? 'border-cyan-300 shadow-[0_0_20px_rgba(6,182,212,0.4)]' : ''}`}
      style={{ left: node.x, top: node.y, x: '-50%', y: '-50%' }}
      animate={{ left: node.x, top: node.y }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
    >
      {/* SF Corner HUD Accents */}
      <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-cyan-400 opacity-80"></div>
      <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-cyan-400 opacity-80"></div>
      <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-cyan-400 opacity-80"></div>
      <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-cyan-400 opacity-80"></div>

      <div className="mb-4 p-4 rounded-full border border-cyan-500/40 bg-cyan-950/70 shadow-[inset_0_0_15px_rgba(6,182,212,0.3)]">
        {icons[node.type]}
      </div>
      <span className="holo-text font-bold tracking-[0.25em] text-[10px] uppercase">{node.type}</span>
      
      {/* HUD Data Overlay */}
      <div className="absolute bottom-2 left-2 text-[8px] text-cyan-600 font-mono">SYS_OK</div>
      <div className="absolute bottom-2 right-2 text-[8px] text-cyan-600 font-mono">{(node.x).toFixed(0)}:{(node.y).toFixed(0)}</div>
    </motion.div>
  );
};

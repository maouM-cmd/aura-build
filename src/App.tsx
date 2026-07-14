import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Settings, Mic, MicOff, Key, HardDrive } from 'lucide-react';
import { CameraFeed } from './components/CameraFeed';
import { AuraNode } from './components/AuraNode';
import type { AuraNodeData } from './components/AuraNode';
import { useVoiceRecognition } from './hooks/useVoiceRecognition';
import { generateArchitectureCodeStreamGemini, generateArchitectureCodeStreamOllama } from './services/aiService';

type AIProvider = 'gemini' | 'ollama';

function App() {
  const [nodes, setNodes] = useState<AuraNodeData[]>([
    { id: '1', type: 'Frontend', x: window.innerWidth * 0.3, y: window.innerHeight * 0.5 },
    { id: '2', type: 'Backend', x: window.innerWidth * 0.7, y: window.innerHeight * 0.5 },
  ]);
  const [grabbedNodeId, setGrabbedNodeId] = useState<string | null>(null);
  const [aiCode, setAiCode] = useState<string>('');
  const [isConnected, setIsConnected] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [pointer, setPointer] = useState({ x: -100, y: -100, isPinching: false });
  
  // Settings
  const [showSettings, setShowSettings] = useState(false);
  const [provider, setProvider] = useState<AIProvider>((localStorage.getItem('aura_provider') as AIProvider) || 'gemini');
  const [apiKey, setApiKey] = useState(localStorage.getItem('aura_api_key') || '');
  const [ollamaEndpoint, setOllamaEndpoint] = useState(localStorage.getItem('aura_ollama_endpoint') || 'http://localhost:11434');
  const [ollamaModel, setOllamaModel] = useState(localStorage.getItem('aura_ollama_model') || 'codellama');

  // Voice
  const { isListening, transcript, startListening, stopListening, isSupported } = useVoiceRecognition();

  const stateRef = useRef({ nodes, grabbedNodeId, provider, apiKey, ollamaEndpoint, ollamaModel, transcript, isConnected });
  stateRef.current = { nodes, grabbedNodeId, provider, apiKey, ollamaEndpoint, ollamaModel, transcript, isConnected };

  const handlePinch = useCallback((pinchX: number, pinchY: number, isPinching: boolean) => {
    // Only update if we have valid coordinates
    if (pinchX === 0 && pinchY === 0) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const px = pinchX * vw;
    const py = pinchY * vh;

    setPointer({ x: px, y: py, isPinching });

    const { nodes, grabbedNodeId } = stateRef.current;

    if (isPinching) {
      if (grabbedNodeId) {
        setNodes(nodes.map(n => 
          n.id === grabbedNodeId ? { ...n, x: px, y: py, isGrabbed: true } : n
        ));
      } else {
        const grabDistanceThreshold = 300; 
        let nearest: AuraNodeData | null = null;
        let minDist = Infinity;

        nodes.forEach(n => {
          const dx = n.x - px;
          const dy = n.y - py;
          const dist = Math.sqrt(dx*dx + dy*dy);
          if (dist < minDist && dist < grabDistanceThreshold) {
            minDist = dist;
            nearest = n;
          }
        });

        if (nearest) {
          setGrabbedNodeId((nearest as AuraNodeData).id);
        }
      }
    } else {
      if (grabbedNodeId) {
        setGrabbedNodeId(null);
        setNodes(nodes.map(n => ({ ...n, isGrabbed: false })));
        
        const updatedNodes = stateRef.current.nodes;
        const fn = updatedNodes.find(n => n.type === 'Frontend');
        const bn = updatedNodes.find(n => n.type === 'Backend');
        
        if (fn && bn) {
          const dist = Math.sqrt(Math.pow(fn.x - bn.x, 2) + Math.pow(fn.y - bn.y, 2));
          if (dist < 350) {
            if (!stateRef.current.isConnected) setIsConnected(true);
          } else {
            if (stateRef.current.isConnected) setIsConnected(false);
          }
        }
      }
    }
  }, []);

  const triggerAI = async () => {
    const { provider, apiKey, ollamaEndpoint, ollamaModel, transcript, nodes } = stateRef.current;
    
    if (!transcript) {
      setAiCode("// Aura AI: No voice command detected. Tell me what you want to build.");
      return;
    }

    if (provider === 'gemini' && !apiKey) {
      setAiCode("// Error: Gemini API Key is missing. Please set it in Settings.");
      setShowSettings(true);
      return;
    }

    setIsGenerating(true);
    setAiCode(`// Aura AI: Interfacing with ${provider === 'gemini' ? 'Gemini Neural Net' : 'Local Ollama Model'}...\n`);
    
    try {
      if (provider === 'gemini') {
        const stream = await generateArchitectureCodeStreamGemini(apiKey, transcript, nodes);
        for await (const chunk of stream) {
          const chunkText = chunk.text();
          setAiCode(prev => prev + chunkText);
        }
      } else {
        // Ollama
        const stream = await generateArchitectureCodeStreamOllama(ollamaEndpoint, ollamaModel, transcript, nodes);
        if (!stream) throw new Error("No stream returned from Ollama");
        const reader = stream.getReader();
        const decoder = new TextDecoder();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunkText = decoder.decode(value, { stream: true });
          const lines = chunkText.split('\n');
          for (const line of lines) {
            if (line.trim() === '') continue;
            try {
              const parsed = JSON.parse(line);
              if (parsed.response) {
                setAiCode(prev => prev + parsed.response);
              }
            } catch (e) {
              // ignore parse error on incomplete chunks
            }
          }
        }
      }
    } catch (err: any) {
      setAiCode(`// Aura AI Error: ${err.message}`);
    } finally {
      setIsGenerating(false);
    }
  };

  const fn = nodes.find(n => n.type === 'Frontend');
  const bn = nodes.find(n => n.type === 'Backend');

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 bg-grid font-mono text-cyan-500">
      <CameraFeed onPinch={handlePinch} />
      
      {/* Top Bar / Status */}
      <div className="absolute top-6 left-6 z-30 flex flex-col gap-4">
        <div className="flex gap-4">
          <button 
            onClick={() => setShowSettings(!showSettings)}
            className="p-3 rounded-full glassmorphism text-white hover:bg-white/20 transition shadow-lg"
          >
            <Settings className="w-6 h-6" />
          </button>

          {isSupported && (
            <button 
              onClick={isListening ? stopListening : startListening}
              className={`p-3 rounded-full flex items-center gap-3 transition shadow-lg ${isListening ? 'bg-red-500/90 text-white animate-pulse shadow-[0_0_20px_rgba(239,68,68,0.6)]' : 'glassmorphism text-white hover:bg-white/20'}`}
            >
              {isListening ? <Mic className="w-6 h-6" /> : <MicOff className="w-6 h-6" />}
              <span className="font-semibold pr-3">{isListening ? 'LISTENING...' : 'VOICE OFF'}</span>
            </button>
          )}
        </div>

        {/* Settings Panel */}
        {showSettings && (
          <div className="w-80 p-6 glassmorphism rounded-2xl text-white shadow-2xl border border-white/20 backdrop-blur-xl bg-black/40 max-h-[80vh] overflow-y-auto">
            <h2 className="text-lg font-bold mb-4 flex items-center gap-2"><Key className="w-5 h-5"/> AI Settings</h2>
            
            <div className="mb-6 flex bg-black/30 rounded-lg p-1">
              <button 
                onClick={() => { setProvider('gemini'); localStorage.setItem('aura_provider', 'gemini'); }}
                className={`flex-1 py-1 px-2 rounded-md text-sm transition ${provider === 'gemini' ? 'bg-emerald-500 text-black font-bold' : 'text-white/60 hover:text-white'}`}
              >
                Gemini
              </button>
              <button 
                onClick={() => { setProvider('ollama'); localStorage.setItem('aura_provider', 'ollama'); }}
                className={`flex-1 py-1 px-2 rounded-md text-sm flex items-center justify-center gap-1 transition ${provider === 'ollama' ? 'bg-emerald-500 text-black font-bold' : 'text-white/60 hover:text-white'}`}
              >
                <HardDrive className="w-3 h-3" /> Ollama
              </button>
            </div>

            {provider === 'gemini' ? (
              <div className="mb-4 animate-in fade-in">
                <label className="block text-sm font-medium mb-2 opacity-80">Gemini API Key</label>
                <input 
                  type="password" 
                  value={apiKey}
                  onChange={(e) => { setApiKey(e.target.value); localStorage.setItem('aura_api_key', e.target.value); }}
                  placeholder="AIzaSy..."
                  className="w-full bg-black/50 border border-white/20 rounded-lg p-3 text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                />
              </div>
            ) : (
              <div className="mb-4 space-y-4 animate-in fade-in">
                <div>
                  <label className="block text-sm font-medium mb-2 opacity-80">Ollama Endpoint</label>
                  <input 
                    type="text" 
                    value={ollamaEndpoint}
                    onChange={(e) => { setOllamaEndpoint(e.target.value); localStorage.setItem('aura_ollama_endpoint', e.target.value); }}
                    placeholder="http://localhost:11434"
                    className="w-full bg-black/50 border border-white/20 rounded-lg p-3 text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-emerald-400 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2 opacity-80">Model Name</label>
                  <input 
                    type="text" 
                    value={ollamaModel}
                    onChange={(e) => { setOllamaModel(e.target.value); localStorage.setItem('aura_ollama_model', e.target.value); }}
                    placeholder="codellama, llama3, etc..."
                    className="w-full bg-black/50 border border-white/20 rounded-lg p-3 text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-emerald-400 text-sm"
                  />
                </div>
              </div>
            )}
            <p className="text-xs opacity-60 mt-4">Settings are saved locally.</p>
          </div>
        )}
      </div>

      {/* Voice Transcript Panel */}
      {transcript && (
        <div className="absolute bottom-10 left-1/2 transform -translate-x-1/2 z-30 max-w-2xl w-full px-4">
          <div className="glassmorphism p-6 rounded-3xl border border-white/20 text-white text-center shadow-2xl backdrop-blur-2xl bg-black/60">
            <p className="text-xl font-light tracking-wide leading-relaxed">"{transcript}"</p>
            {isConnected && !isGenerating && (
              <button 
                onClick={triggerAI}
                className="mt-6 px-8 py-3 bg-emerald-500 hover:bg-emerald-400 text-black rounded-full font-bold shadow-[0_0_20px_rgba(16,185,129,0.4)] transition transform hover:scale-105"
              >
                EXECUTE COMMAND
              </button>
            )}
          </div>
        </div>
      )}

      {/* SVG Connections */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
        {fn && bn && isConnected && (
          <line 
            x1={fn.x} y1={fn.y} 
            x2={bn.x} y2={bn.y} 
            stroke="rgba(6, 182, 212, 0.8)" 
            strokeWidth="4" 
            strokeDasharray="10 10"
            className="animate-data-flow"
          />
        )}
      </svg>

      {/* SF Reticle (Hand Pointer) */}
      <div 
        className={`absolute pointer-events-none z-50 w-16 h-16 flex items-center justify-center transition-transform duration-75 ease-out ${pointer.isPinching ? 'scale-75' : 'scale-100'}`}
        style={{ left: pointer.x, top: pointer.y, transform: 'translate(-50%, -50%)', display: pointer.x < 0 ? 'none' : 'flex' }}
      >
        {/* Center Dot */}
        <div className={`w-2 h-2 rounded-full transition-colors ${pointer.isPinching ? 'bg-cyan-300 shadow-[0_0_15px_rgba(6,182,212,1)]' : 'bg-cyan-500/50'}`}></div>
        {/* Corner brackets */}
        <div className={`absolute w-full h-full border-t-2 border-l-2 top-0 left-0 transition-colors ${pointer.isPinching ? 'border-cyan-300' : 'border-cyan-500/30'}`}></div>
        <div className={`absolute w-full h-full border-b-2 border-r-2 bottom-0 right-0 transition-colors ${pointer.isPinching ? 'border-cyan-300' : 'border-cyan-500/30'}`}></div>
        <div className="absolute -bottom-4 right-0 text-[10px] font-mono text-cyan-500/70">
          X:{Math.round(pointer.x)} Y:{Math.round(pointer.y)}
        </div>
      </div>

      {/* Nodes Layer */}
      <div className="absolute inset-0 z-10 pointer-events-none">
        {nodes.map(node => (
          <AuraNode 
            key={node.id} 
            node={node} 
            isHovered={false} 
          />
        ))}
      </div>

      {/* AI Panel Layer */}
      {aiCode && (
        <div className="absolute right-8 top-8 w-96 max-h-[80vh] holo-panel p-6 text-cyan-400 text-sm z-20 overflow-y-auto">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-cyan-500 to-transparent opacity-50"></div>
          <div className="flex items-center justify-between mb-6 border-b border-cyan-500/30 pb-4">
            <div className="flex items-center gap-3">
              <div className={`w-3 h-3 rounded-none ${isGenerating ? 'bg-cyan-400 animate-pulse shadow-[0_0_10px_rgba(6,182,212,1)]' : 'bg-cyan-900 shadow-[0_0_10px_rgba(6,182,212,0.5)]'}`}></div>
              <span className="text-cyan-100 font-bold tracking-widest text-xs">
                AURA KERNEL ({provider.toUpperCase()})
              </span>
            </div>
          </div>
          <pre className="whitespace-pre-wrap leading-relaxed">{aiCode}</pre>
        </div>
      )}
    </div>
  );
}

export default App;

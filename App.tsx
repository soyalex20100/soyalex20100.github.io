
import React, { useState, useRef, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import ChatMessage from './components/ChatMessage';
import { ChatSession, ChatMessage as MessageType, MessageRole, Attachment } from './types';
import { gemini } from './services/geminiService';

const App: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [inputText, setInputText] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<Attachment[]>([]);
  
  const scrollRef = useRef<HTMLDivElement>(null);

  const activeSession = sessions.find(s => s.id === activeSessionId);

  useEffect(() => {
    const checkAuth = async () => {
      const aistudio = (window as any).aistudio;
      if (aistudio && await aistudio.hasSelectedApiKey()) {
        setIsAuthenticated(true);
        if (sessions.length === 0) handleNewChat();
      }
    };
    checkAuth();
  }, []);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [activeSession?.messages, isGenerating]);

  const handleAuth = async () => {
    const aistudio = (window as any).aistudio;
    if (aistudio) {
      await aistudio.openSelectKey();
      setIsAuthenticated(true); // Asumimos éxito según guías para evitar race conditions
      if (sessions.length === 0) handleNewChat();
    }
  };

  const handleNewChat = () => {
    const newId = Date.now().toString();
    setSessions(prev => [{ id: newId, title: 'Nuevo Proyecto Elite', messages: [], updatedAt: Date.now() }, ...prev]);
    setActiveSessionId(newId);
    setSidebarOpen(false);
  };

  const handleSendMessage = async (overrideText?: string) => {
    const text = overrideText || inputText;
    if ((!text.trim() && pendingAttachments.length === 0) || isGenerating || !activeSessionId) return;

    const userMsg: MessageType = {
      id: Date.now().toString(),
      role: MessageRole.USER,
      content: text,
      timestamp: Date.now(),
      attachments: [...pendingAttachments]
    };

    const modelMsgId = (Date.now() + 1).toString();
    const modelMsg: MessageType = {
      id: modelMsgId,
      role: MessageRole.MODEL,
      content: 'Procesando solicitud técnica...',
      timestamp: Date.now(),
      isGenerating: true
    };

    setSessions(prev => prev.map(s => s.id === activeSessionId ? {
      ...s,
      messages: [...s.messages, userMsg, modelMsg],
      title: s.messages.length === 0 ? text.slice(0, 30) : s.title,
      updatedAt: Date.now()
    } : s));

    setInputText('');
    setPendingAttachments([]);
    setIsGenerating(true);

    try {
      const lowerText = text.toLowerCase();
      let finalContent = "";
      let finalAttachments: Attachment[] = [];
      let thinking = "";

      const wantsImage = lowerText.includes('foto') || lowerText.includes('imagen') || lowerText.includes('anime');
      const wantsVideo = lowerText.includes('video');
      const wantsAudio = lowerText.includes('sonido') || lowerText.includes('audio');

      const tasks: Promise<any>[] = [];

      if (wantsImage) {
        tasks.push(gemini.generateImage(text).then(url => {
          finalAttachments.push({ type: 'image', url, mimeType: 'image/png' });
        }));
      }
      if (wantsVideo) {
        tasks.push(gemini.generateVideo(text).then(url => {
          finalAttachments.push({ type: 'video', url, mimeType: 'video/mp4' });
        }));
      }
      if (wantsAudio) {
        tasks.push(gemini.generateAudio(text).then(url => {
          finalAttachments.push({ type: 'audio', url, mimeType: 'audio/wav' });
        }));
      }

      if (tasks.length > 0) {
        await Promise.all(tasks);
        const desc = await gemini.generateText(`Confirma brevemente que has renderizado lo siguiente: ${text}`, [], 'standard');
        finalContent = desc.text;
      } else {
        const res = await gemini.generateText(text, activeSession?.messages || [], 'expert');
        finalContent = res.text;
        thinking = res.thinking || "";
      }

      updateModelMessage(modelMsgId, finalContent, thinking, finalAttachments);
    } catch (error: any) {
      if (error.message === "REQUISITO_LLAVE_PAGO") {
        updateModelMessage(modelMsgId, "⚠️ **ERROR DE ACCESO**: La API Key actual no tiene permisos para el modelo Veo (Video) o Imagen Pro. \n\n**Solución**: Debes seleccionar una API Key vinculada a un proyecto de Google Cloud con **facturación habilitada (Paid Plan)**. Los modelos de video no están disponibles en el plan gratuito.");
        const aistudio = (window as any).aistudio;
        if (aistudio) {
          // Pequeña pausa para que el usuario lea el mensaje antes de abrir el diálogo
          setTimeout(() => aistudio.openSelectKey(), 2000);
        }
      } else {
        updateModelMessage(modelMsgId, `⚠️ **Error Crítico**: ${error.message}`);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const updateModelMessage = (id: string, content: string, thinking?: string, attachments?: Attachment[]) => {
    setSessions(prev => prev.map(s => s.id === activeSessionId ? {
      ...s,
      messages: s.messages.map(m => m.id === id ? { ...m, content, thinking, attachments, isGenerating: false } : m)
    } : s));
  };

  if (!isAuthenticated) {
    return (
      <div className="h-screen bg-black flex flex-col items-center justify-center p-6 text-center page-transition">
        <div className="w-24 h-24 bg-white rounded-3xl flex items-center justify-center mb-10 shadow-[0_0_50px_rgba(255,255,255,0.3)]">
          <i className="fa-solid fa-code text-black text-5xl"></i>
        </div>
        <h1 className="text-5xl font-black mb-6 tracking-tighter text-white">Elite Code Suite</h1>
        <p className="text-gray-400 mb-12 max-w-md text-lg">
          Configura tu API Key para acceder a ingeniería de software avanzada y generación de video realista.
        </p>
        <button onClick={handleAuth} className="bg-white text-black px-10 py-5 rounded-full font-black text-lg hover:scale-105 transition-all">
          VINCULAR API KEY
        </button>
        <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" className="text-gray-600 text-[10px] mt-8 underline uppercase tracking-widest">Documentación de Facturación</a>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-white text-black overflow-hidden relative font-sans">
      <div className={`fixed md:relative z-50 h-full transition-all duration-300 ${sidebarOpen ? 'translate-x-0 w-80' : '-translate-x-full md:translate-x-0 w-80 border-r border-gray-100'}`}>
        <Sidebar sessions={sessions} activeSessionId={activeSessionId} onSelectSession={(id) => { setActiveSessionId(id); setSidebarOpen(false); }} onNewChat={handleNewChat} onDeleteSession={(id) => setSessions(prev => prev.filter(s => s.id !== id))} />
      </div>
      <main className="flex-1 flex flex-col relative w-full h-full bg-white">
        <header className="h-16 flex items-center justify-between px-6 border-b border-gray-50 bg-white/80 backdrop-blur-md sticky top-0 z-40">
          <button onClick={() => setSidebarOpen(true)} className="md:hidden p-2"><i className="fa-solid fa-bars text-xl"></i></button>
          <div className="flex items-center gap-2 px-4 py-2 bg-black text-white rounded-full text-[10px] font-black uppercase tracking-widest">
             <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse"></div>
             Master Engine Ready
          </div>
          <button onClick={handleNewChat} className="bg-gray-100 p-2 rounded-xl hover:bg-gray-200"><i className="fa-solid fa-plus"></i></button>
        </header>

        <div ref={scrollRef} className="flex-1 overflow-y-auto no-scrollbar">
          {activeSession?.messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center p-8 max-w-3xl mx-auto">
              <h2 className="text-5xl font-black mb-14 text-center tracking-tighter">Elite Developer Suite</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
                <button onClick={() => handleSendMessage("Escribe un script en C++ para análisis de red distribuida")} className="pill-button justify-between p-6">
                  <div className="flex items-center gap-4">
                    <i className="fa-solid fa-terminal text-blue-500"></i> 
                    <span className="font-bold">Ingeniería C++</span>
                  </div>
                </button>
                <button onClick={() => handleSendMessage("Video realista de una ciudad cyberpunk en 4K")} className="pill-button justify-between p-6">
                  <div className="flex items-center gap-4">
                    <i className="fa-solid fa-video text-red-500"></i> 
                    <span className="font-bold">Video Realista (Paid)</span>
                  </div>
                </button>
              </div>
            </div>
          ) : (
            <div className="max-w-5xl mx-auto w-full pb-64 pt-10">
              {activeSession?.messages.map(msg => <ChatMessage key={msg.id} message={msg} />)}
              {isGenerating && <div className="p-12 flex items-center gap-3 animate-pulse text-gray-400 font-black text-xs uppercase tracking-widest justify-center"><i className="fa-solid fa-microchip animate-spin"></i> Computando respuesta...</div>}
            </div>
          )}
        </div>

        <div className="w-full max-w-5xl mx-auto px-6 pb-12 bg-white sticky bottom-0">
          <div className="relative flex items-end gap-4 bg-[#f4f4f4] rounded-[3rem] p-4 shadow-2xl border-2 border-transparent focus-within:border-gray-200 transition-all">
            <button className="w-14 h-14 flex items-center justify-center text-gray-400 hover:text-black shrink-0"><i className="fa-solid fa-plus text-2xl"></i></button>
            <textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendMessage(); } }}
              placeholder="Orden de ingeniería o prompt de video..."
              className="flex-1 bg-transparent border-none focus:ring-0 py-4 px-2 resize-none text-[18px] font-bold text-gray-800 max-h-64 no-scrollbar"
              rows={1}
            />
            <button onClick={() => handleSendMessage()} disabled={!inputText.trim() || isGenerating} className="w-14 h-14 flex items-center justify-center rounded-full bg-black text-white shrink-0 shadow-xl active:scale-90 transition-all">
              <i className="fa-solid fa-arrow-up text-xl"></i>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default App;

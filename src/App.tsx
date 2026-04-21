import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Brain, 
  MessageSquare, 
  Send, 
  Trophy, 
  Target, 
  Lightbulb, 
  ChevronRight, 
  RefreshCw,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Gamepad2,
  BookOpen
} from 'lucide-react';
import { getAIExplanation, generateExercise } from './services/geminiService';
import { Exercise, UserState, ChatMessage } from './types';

// Components
const VisualFraction = ({ numerator, denominator, size = "md" }: { numerator: number, denominator: number, size?: "sm" | "md" | "lg" }) => {
  const dimensions = size === "sm" ? "w-16 h-16" : size === "md" ? "w-32 h-32" : "w-48 h-48";
  const radius = 40;
  const center = 50;
  
  if (denominator <= 0) return null;
  
  return (
    <div className={`relative ${dimensions} flex items-center justify-center`}>
      <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-md">
        <circle cx={center} cy={center} r={radius} className="fill-slate-100 stroke-slate-800 stroke-[3]" />
        {Array.from({ length: denominator }).map((_, i) => {
          const startAngle = (i * 360) / denominator;
          const endAngle = ((i + 1) * 360) / denominator;
          const x1 = center + radius * Math.cos((Math.PI * (startAngle - 90)) / 180);
          const y1 = center + radius * Math.sin((Math.PI * (startAngle - 90)) / 180);
          const x2 = center + radius * Math.cos((Math.PI * (endAngle - 90)) / 180);
          const y2 = center + radius * Math.sin((Math.PI * (endAngle - 90)) / 180);
          const largeArcFlag = 360 / denominator > 180 ? 1 : 0;
          
          const pathData = `M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2} Z`;
          
          return (
            <path
              key={i}
              d={pathData}
              className={`transition-colors duration-500 stroke-slate-800 stroke-[1] ${i < numerator ? 'fill-emerald-500' : 'fill-transparent'}`}
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="bg-white/90 backdrop-blur-sm px-2 py-1 rounded-lg text-[10px] font-bold text-slate-800 border border-slate-200 shadow-sm">
          {numerator}/{denominator}
        </div>
      </div>
    </div>
  );
};

export default function App() {
  console.log("App is running!");
  const [status, setStatus] = useState("Iniciando...");
  const [userState, setUserState] = useState<UserState>(() => {
    try {
      const saved = localStorage.getItem('fractio_state');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error("Error loading state", e);
    }
    return { level: 1, xp: 0, completedExercises: [], streak: 0 };
  });

  const [currentExercise, setCurrentExercise] = useState<Exercise | null>(null);
  const [userAnswer, setUserAnswer] = useState('');
  const [feedback, setFeedback] = useState<{ isCorrect: boolean; message: string } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isGeneratingChat, setIsGeneratingChat] = useState(false);
  
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setStatus("Cargando ejercicios...");
    loadNewExercise();
  }, []);

  useEffect(() => {
    localStorage.setItem('fractio_state', JSON.stringify(userState));
  }, [userState]);

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  const loadNewExercise = async () => {
    setIsLoading(true);
    setError(null);
    setFeedback(null);
    setUserAnswer('');
    try {
      if (!import.meta.env.VITE_GEMINI_API_KEY) {
        throw new Error("API_KEY_MISSING");
      }
      const exercise = await generateExercise(userState.level);
      if (exercise) {
        setCurrentExercise({ ...exercise, id: Math.random().toString(36).substr(2, 9) });
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message === "API_KEY_MISSING" 
        ? "Falta configurar la clave de API (GEMINI_API_KEY) en los Secrets." 
        : "No se pudo conectar con el servidor de ejercicios. Revisa tu conexión.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCheckAnswer = () => {
    if (!currentExercise) return;

    const cleanUserAnswer = userAnswer.trim().toLowerCase();
    const cleanCorrectAnswer = currentExercise.answer.toString().toLowerCase();
    
    const isCorrect = cleanUserAnswer === cleanCorrectAnswer;
    
    if (isCorrect) {
      setFeedback({ isCorrect: true, message: "¡Excelente! Has comprendido el concepto perfectamente." });
      setUserState(prev => ({
        ...prev,
        xp: prev.xp + 20,
        streak: prev.streak + 1,
        level: prev.xp + 20 >= prev.level * 100 ? prev.level + 1 : prev.level
      }));
    } else {
      setFeedback({ isCorrect: false, message: "Casi lo tienes. Revisa la explicación o pide ayuda a tu tutor IA." });
      setUserState(prev => ({ ...prev, streak: 0 }));
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || isGeneratingChat) return;

    const userMsg: ChatMessage = { role: 'user', content: chatInput, timestamp: Date.now() };
    setMessages(prev => [...prev, userMsg]);
    setChatInput('');
    setIsGeneratingChat(true);

    try {
      const context = currentExercise ? `El alumno está resolviendo: ${currentExercise.question}` : "Aprendizaje general de fracciones";
      const response = await getAIExplanation(chatInput, context);
      const aiMsg: ChatMessage = { role: 'assistant', content: response || '', timestamp: Date.now() };
      setMessages(prev => [...prev, aiMsg]);
    } catch (err) {
      const errorMsg: ChatMessage = { 
        role: 'assistant', 
        content: "Lo siento, he tenido un problema al procesar tu duda. ¿Podrías repetirla?", 
        timestamp: Date.now() 
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsGeneratingChat(false);
    }
  };

  if (error && !currentExercise && !isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-3xl shadow-xl max-w-md w-full text-center border border-rose-100">
          <div className="w-16 h-16 bg-rose-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <XCircle className="w-8 h-8 text-rose-500" />
          </div>
          <h1 className="text-xl font-bold text-slate-800 mb-2">Error de Inicialización</h1>
          <p className="text-slate-500 mb-8">{error}</p>
          <button 
            onClick={() => window.location.reload()}
            className="w-full bg-slate-900 text-white py-3 rounded-2xl font-bold hover:bg-slate-800 transition-all"
          >
            Recargar Aplicación
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans selection:bg-emerald-100">
      {/* Header / Progress Bar */}
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-slate-200 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-200">
              <Brain className="text-white w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-800">FractioAI</h1>
              <p className="text-[10px] uppercase tracking-widest font-semibold text-slate-400">Tutor Inteligente</p>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <div className="hidden md:flex flex-col items-end">
              <div className="flex items-center gap-2 mb-1">
                <Target className="w-4 h-4 text-emerald-500" />
                <span className="text-sm font-bold text-slate-700">Nivel {userState.level}</span>
              </div>
              <div className="w-32 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <motion.div 
                  className="h-full bg-emerald-500"
                  initial={{ width: 0 }}
                  animate={{ width: `${(userState.xp % 100)}%` }}
                />
              </div>
            </div>
            
            <div className="flex items-center gap-2 bg-amber-50 px-3 py-1.5 rounded-full border border-amber-100">
              <Trophy className="w-4 h-4 text-amber-500" />
              <span className="text-sm font-bold text-amber-700">{userState.xp} XP</span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Exercise Area */}
        <div className="lg:col-span-2 space-y-6">
          <AnimatePresence mode="wait">
            {isLoading ? (
              <motion.div 
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="bg-white rounded-3xl p-12 border border-slate-200 shadow-xl shadow-slate-200/50 flex flex-col items-center justify-center min-h-[400px]"
              >
                <RefreshCw className="w-12 h-12 text-emerald-500 animate-spin mb-4" />
                <p className="text-slate-500 font-medium italic">{status}</p>
              </motion.div>
            ) : error ? (
              <motion.div 
                key="error"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="bg-white rounded-3xl p-12 border border-rose-200 shadow-xl shadow-rose-200/20 flex flex-col items-center justify-center min-h-[400px] text-center"
              >
                <div className="w-16 h-16 bg-rose-100 rounded-full flex items-center justify-center mb-6">
                  <XCircle className="w-8 h-8 text-rose-500" />
                </div>
                <h3 className="text-xl font-bold text-slate-800 mb-2">Algo no ha salido bien</h3>
                <p className="text-slate-500 max-w-md mb-8">{error}</p>
                <button
                  onClick={loadNewExercise}
                  className="bg-slate-900 text-white px-8 py-3 rounded-2xl font-bold hover:bg-slate-800 transition-all flex items-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  Reintentar
                </button>
              </motion.div>
            ) : currentExercise ? (
              <motion.div
                key={currentExercise.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white rounded-3xl border border-slate-200 shadow-xl shadow-slate-200/50 overflow-hidden"
              >
                {/* Context / Matematización Horizontal */}
                {currentExercise.context && (
                  <div className="bg-slate-50 p-6 border-b border-slate-100">
                    <div className="flex items-center gap-2 mb-2">
                      <BookOpen className="w-4 h-4 text-slate-400" />
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Contexto Real</span>
                    </div>
                    <p className="text-slate-600 italic leading-relaxed">
                      "{currentExercise.context}"
                    </p>
                  </div>
                )}

                <div className="p-8">
                  <h2 className="text-2xl font-bold text-slate-800 mb-8 leading-tight">
                    {currentExercise.question}
                  </h2>

                  {/* Visual Aid if applicable */}
                  {currentExercise.type === 'visual' && (
                    <div className="flex justify-center mb-10">
                      <VisualFraction numerator={2} denominator={4} size="lg" />
                    </div>
                  )}

                  {/* Answer Input */}
                  <div className="space-y-6">
                    {currentExercise.options ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {currentExercise.options.map((option, idx) => (
                          <button
                            key={idx}
                            onClick={() => setUserAnswer(option)}
                            className={`p-4 rounded-2xl border-2 text-left transition-all duration-200 font-medium ${
                              userAnswer === option 
                                ? 'border-emerald-500 bg-emerald-50 text-emerald-700 shadow-md' 
                                : 'border-slate-100 hover:border-slate-200 hover:bg-slate-50 text-slate-600'
                            }`}
                          >
                            <span className="inline-block w-8 h-8 rounded-lg bg-white border border-slate-200 text-center leading-8 mr-3 text-sm">
                              {String.fromCharCode(65 + idx)}
                            </span>
                            {option}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="relative">
                        <input
                          type="text"
                          value={userAnswer}
                          onChange={(e) => setUserAnswer(e.target.value)}
                          placeholder="Escribe tu respuesta aquí..."
                          className="w-full p-5 rounded-2xl border-2 border-slate-100 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all text-lg font-medium"
                        />
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row gap-4 pt-4">
                      <button
                        onClick={handleCheckAnswer}
                        disabled={!userAnswer}
                        className="flex-1 bg-slate-900 text-white py-4 rounded-2xl font-bold hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-slate-900/20 flex items-center justify-center gap-2"
                      >
                        Comprobar Respuesta
                        <ChevronRight className="w-5 h-5" />
                      </button>
                      
                      <button
                        onClick={() => setIsChatOpen(true)}
                        className="px-6 py-4 rounded-2xl border-2 border-slate-100 font-bold text-slate-600 hover:bg-slate-50 transition-all flex items-center justify-center gap-2"
                      >
                        <HelpCircle className="w-5 h-5" />
                        Pista
                      </button>
                    </div>
                  </div>

                  {/* Feedback Area */}
                  <AnimatePresence>
                    {feedback && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        className={`mt-8 p-6 rounded-2xl border-2 ${
                          feedback.isCorrect 
                            ? 'bg-emerald-50 border-emerald-100 text-emerald-800' 
                            : 'bg-rose-50 border-rose-100 text-rose-800'
                        }`}
                      >
                        <div className="flex items-start gap-4">
                          {feedback.isCorrect ? (
                            <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0 mt-1" />
                          ) : (
                            <XCircle className="w-6 h-6 text-rose-500 shrink-0 mt-1" />
                          )}
                          <div>
                            <p className="font-bold mb-1">{feedback.isCorrect ? '¡Bien hecho!' : '¡Oops!'}</p>
                            <p className="text-sm opacity-90 leading-relaxed mb-4">{feedback.message}</p>
                            
                            {!feedback.isCorrect && (
                              <div className="bg-white/50 p-4 rounded-xl text-xs space-y-2">
                                <p className="font-bold text-rose-900">Explicación:</p>
                                <p className="text-rose-800 italic">{currentExercise.explanation}</p>
                              </div>
                            )}

                            {feedback.isCorrect && (
                              <button
                                onClick={loadNewExercise}
                                className="mt-4 bg-emerald-600 text-white px-6 py-2 rounded-xl text-sm font-bold hover:bg-emerald-700 transition-colors"
                              >
                                Siguiente Ejercicio
                              </button>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        {/* Right Column: Sidebar / AI Tutor */}
        <div className="space-y-6">
          {/* Stats Card */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-lg shadow-slate-200/50">
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4">Tu Progreso</h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center">
                    <Gamepad2 className="w-5 h-5 text-orange-500" />
                  </div>
                  <span className="text-sm font-semibold text-slate-600">Racha actual</span>
                </div>
                <span className="text-lg font-bold text-slate-800">{userState.streak} 🔥</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
                    <Target className="w-5 h-5 text-blue-500" />
                  </div>
                  <span className="text-sm font-semibold text-slate-600">Precisión</span>
                </div>
                <span className="text-lg font-bold text-slate-800">85%</span>
              </div>
            </div>
          </div>

          {/* AI Tutor Chat */}
          <div className="bg-slate-900 rounded-3xl overflow-hidden shadow-2xl flex flex-col h-[500px]">
            <div className="p-5 bg-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <div className="w-10 h-10 rounded-full bg-emerald-500 flex items-center justify-center">
                    <Brain className="text-white w-5 h-5" />
                  </div>
                  <div className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-400 border-2 border-slate-800 rounded-full"></div>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Tutor FractioAI</h3>
                  <p className="text-[10px] text-emerald-400 font-bold uppercase tracking-tighter">En línea ahora</p>
                </div>
              </div>
              <Lightbulb className="w-5 h-5 text-amber-400 cursor-help" />
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 scrollbar-hide">
              {messages.length === 0 && (
                <div className="text-center py-10 px-4">
                  <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4">
                    <MessageSquare className="text-slate-600 w-8 h-8" />
                  </div>
                  <p className="text-slate-400 text-sm italic">
                    "¡Hola! Soy tu tutor de IA. ¿Tienes alguna duda con las fracciones? Pregúntame lo que quieras."
                  </p>
                </div>
              )}
              {messages.map((msg, i) => (
                <div 
                  key={i} 
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`max-w-[85%] p-4 rounded-2xl text-sm leading-relaxed ${
                    msg.role === 'user' 
                      ? 'bg-emerald-600 text-white rounded-tr-none' 
                      : 'bg-slate-800 text-slate-200 rounded-tl-none'
                  }`}>
                    {msg.content}
                  </div>
                </div>
              ))}
              {isGeneratingChat && (
                <div className="flex justify-start">
                  <div className="bg-slate-800 p-4 rounded-2xl rounded-tl-none flex gap-1">
                    <div className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce"></div>
                    <div className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce [animation-delay:0.2s]"></div>
                    <div className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce [animation-delay:0.4s]"></div>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            <form onSubmit={handleSendMessage} className="p-4 bg-slate-800/50 border-t border-slate-800">
              <div className="relative">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Escribe tu duda..."
                  className="w-full bg-slate-800 text-white text-sm p-4 pr-12 rounded-2xl border border-slate-700 focus:border-emerald-500 outline-none transition-all"
                />
                <button 
                  type="submit"
                  disabled={!chatInput.trim() || isGeneratingChat}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center text-white disabled:opacity-50 hover:bg-emerald-500 transition-colors"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      </main>

      {/* Mobile Chat Toggle */}
      <button 
        onClick={() => setIsChatOpen(!isChatOpen)}
        className="lg:hidden fixed bottom-6 right-6 w-14 h-14 bg-slate-900 text-white rounded-full shadow-2xl flex items-center justify-center z-50"
      >
        <MessageSquare className="w-6 h-6" />
      </button>
    </div>
  );
}

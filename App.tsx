
import React, { useState, useEffect, useRef } from 'react';
import { GameState, Language, JournalEntry, House } from './types';
import { INITIAL_STATE, TRANSLATIONS } from './constants';
import { generateNarrative, generateSceneImage, generateMapSketch } from './geminiService';

const NATIVE_LANGUAGE_NAMES: Record<Language, string> = {
  en: "English",
  ko: "한국어",
  ru: "Русский",
  es: "Español",
  ja: "日本語",
  zh: "中文"
};

const HOUSE_COLORS: Record<string, string> = {
  Gryffindor: 'text-red-400',
  Slytherin: 'text-emerald-400',
  Ravenclaw: 'text-blue-400',
  Hufflepuff: 'text-yellow-400',
  Unsorted: 'text-amber-600/50'
};

const OPTION_COLORS = [
  "border-amber-500/30 hover:border-amber-300/60 hover:bg-amber-900/40 text-amber-50 bg-black/40",
  "border-amber-600/30 hover:border-amber-400/60 hover:bg-amber-900/40 text-amber-50 bg-black/40",
  "border-amber-700/30 hover:border-amber-500/60 hover:bg-amber-900/40 text-amber-50 bg-black/40",
  "border-amber-800/30 hover:border-amber-600/60 hover:bg-amber-900/40 text-amber-50 bg-black/40",
];

const MagicalSparkle: React.FC = () => {
    const [sp, setSp] = useState<any[]>([]);
    useEffect(() => {
        const i = setInterval(() => {
            setSp(prev => [...prev.slice(-20), { id: Math.random(), x: Math.random() * 100, d: Math.random() * 3, s: 0.5 + Math.random() }]);
        }, 800);
        return () => clearInterval(i);
    }, []);
    return (
        <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
            {sp.map(s => (
                <div key={s.id} className="magical-sparkle" style={{ left: `${s.x}%`, top: '100%', transform: `scale(${s.s})`, animation: `sparkle 5s linear forwards`, animationDelay: `${s.d}s` }} />
            ))}
        </div>
    );
};

const App: React.FC = () => {
  const [state, setState] = useState<GameState>(INITIAL_STATE);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [journalInput, setJournalInput] = useState('');
  const textContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem('hogwarts_v16');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setState(parsed);
      } catch (e) {
        console.error("Failed to parse saved state:", e);
      }
    }
  }, []);

  useEffect(() => {
    if (state.step !== 'landing' && state.step !== 'language') {
        localStorage.setItem('hogwarts_v16', JSON.stringify(state));
    }
  }, [state]);

  useEffect(() => {
    if (textContainerRef.current) {
        textContainerRef.current.scrollTo({ top: textContainerRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [state.history, loading]);

  const handleAction = async (action: string) => {
    if (!action.trim() || loading) return;

    setLoading(true);
    setInput('');
    try {
      const narrative = await generateNarrative(state, action);
      
      const locMatch = narrative.match(/\[LOCATION: (.*?)\]/);
      const hwMatch = narrative.match(/\[HOMEWORK: (.*?) \| (.*?)\]/);
      const summaryMatch = narrative.match(/\[SUMMARY: (.*?) \| (.*?)\]/);
      const eraMatch = narrative.match(/\[SET_ERA: (.*?)\]/);
      const charTypeMatch = narrative.match(/\[SET_TYPE: (.*?)\]/);
      const charNameMatch = narrative.match(/\[SET_NAME: (.*?) (.*?)\]/);
      const pointsMatch = narrative.match(/\[POINTS: (.*?) \| (.*?)\]/);
      const houseMatch = narrative.match(/\[SET_HOUSE: (.*?)\]/);
      const startPlayMatch = narrative.match(/\[START_GAME\]/);

      const cleaned = narrative
        .replace(/\[LOCATION: .*?\]/g, '')
        .replace(/\[POINTS: .*?\]/g, '')
        .replace(/\[SET_HOUSE: .*?\]/g, '')
        .replace(/\[SUMMARY: .*?\]/g, '')
        .replace(/\[HOMEWORK: .*?\]/g, '')
        .replace(/\[SET_ERA: .*?\]/g, '')
        .replace(/\[SET_TYPE: .*?\]/g, '')
        .replace(/\[SET_NAME: .*?\]/g, '')
        .replace(/\[START_GAME\]/g, '')
        .replace(/\[PEOPLE: .*?\]/g, '')
        .replace(/\[.*?\]/g, '') 
        .replace(/\*\*/g, '')
        .replace(/__/g, '')
        .replace(/###/g, '')
        .trim();

      const newLoc = locMatch ? locMatch[1].trim() : state.location;
      const newTurn = state.currentDateTime.turn + 1;
      const locChanged = newLoc !== state.location;

      setState(p => {
        const newState = { ...p };
        if (eraMatch) newState.era = eraMatch[1].trim() as any;
        if (charTypeMatch) newState.characterType = charTypeMatch[1].trim() as any;
        if (charNameMatch) {
            newState.character.firstName = charNameMatch[1].trim();
            newState.character.lastName = charNameMatch[2].trim();
        }
        if (houseMatch) newState.house = houseMatch[1].trim() as House;
        if (startPlayMatch) newState.step = 'playing';

        if (pointsMatch) {
            const h = pointsMatch[1].trim() as Exclude<House, 'Unsorted'>;
            const amt = parseInt(pointsMatch[2].trim());
            if (newState.housePoints[h] !== undefined) newState.housePoints[h] += amt;
        }

        newState.location = newLoc;
        newState.history = [...p.history, { role: 'user', parts: [{ text: action }] }, { role: 'model', parts: [{ text: cleaned }] }];
        newState.currentDateTime = { ...p.currentDateTime, turn: newTurn };

        if (hwMatch) {
          newState.homework = [...p.homework, {
            id: Math.random().toString(36).substr(2, 9),
            subject: hwMatch[1].trim(),
            description: hwMatch[2].trim(),
            dueTurn: newTurn + 15,
            completed: false
          }];
        }
        if (summaryMatch) {
          newState.journal = [{
            id: Math.random().toString(36).substr(2, 9),
            type: 'auto',
            title: summaryMatch[1].trim(),
            content: summaryMatch[2].trim(),
            turn: newTurn
          }, ...p.journal];
        }
        return newState;
      });

      // Parallel image generation for better performance
      if (state.currentDateTime.turn % 2 === 0 || state.history.length === 0 || startPlayMatch || locChanged) {
        const imgPrompt = newLoc === '???' ? 'Hogwarts castle mystery atmospheric' : `${newLoc}, Hogwarts, mysterious dark orchestral atmosphere`;
        generateSceneImage(imgPrompt).then(img => {
            if (img) setState(p => ({ ...p, currentImage: img }));
        });
      }
      
      if (locChanged && newLoc !== '???') {
          generateMapSketch(newLoc).then(img => {
              if (img) setState(p => ({ ...p, currentMapImage: img }));
          });
      }

    } catch (e) {
        console.error("Narrative Error:", e);
    } finally { 
        setLoading(false); 
    }
  };

  const addPersonalJournalEntry = () => {
    if (!journalInput.trim()) return;
    const entry: JournalEntry = {
      id: Math.random().toString(36).substr(2, 9),
      type: 'personal',
      title: "Personal Entry",
      content: journalInput,
      turn: state.currentDateTime.turn
    };
    setState(p => ({ ...p, journal: [entry, ...p.journal] }));
    setJournalInput('');
  };

  const t = (TRANSLATIONS[state.language] || TRANSLATIONS.en) as any;

  if (state.step === 'landing') {
    return (
        <div className="h-[100dvh] w-full bg-[#050505] flex flex-col items-center justify-center p-8 relative overflow-hidden">
            <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1518709268805-4e9042af9f23?q=80&w=2000&auto=format&fit=crop')] bg-cover bg-center opacity-10 mix-blend-overlay scale-110"></div>
            <MagicalSparkle />
            <div className="relative z-10 text-center space-y-8 md:space-y-12 max-w-4xl animate-zoom">
                <div className="space-y-4">
                  <h1 className="text-5xl md:text-9xl wizard-font text-yellow-500 drop-shadow-[0_0_35px_rgba(255,190,0,0.6)] animate-lumos px-4 tracking-tighter">Hogwarts</h1>
                  <p className="ui-font text-amber-200/80 text-[10px] md:text-sm tracking-[0.6em] uppercase font-bold animate-breathe">A Legacy in Time</p>
                </div>
                <button 
                    onClick={() => setState(p => ({ ...p, step: 'language' }))}
                    className="mt-8 md:mt-16 px-10 md:px-16 py-4 md:py-6 bg-amber-900/20 border border-amber-500/40 rounded-full text-amber-400 font-bold uppercase text-xs md:text-sm tracking-[0.3em] hover:bg-amber-500/20 hover:border-amber-400 hover:text-amber-200 transition-all active:scale-95 group shadow-[0_0_30px_rgba(245,158,11,0.2)]"
                >
                    <span className="relative z-10 text-glow-gold">{t.gameStart}</span>
                </button>
            </div>
        </div>
    );
  }

  if (state.step === 'language') {
    return (
      <div className="h-[100dvh] w-full bg-black flex flex-col items-center justify-center p-6 md:p-8 relative animate-zoom">
        <MagicalSparkle />
        <div className="text-center mb-8 md:mb-14 space-y-4">
          <h1 className="text-4xl md:text-6xl wizard-font text-yellow-500 drop-shadow-[0_0_20px_rgba(255,180,0,0.5)] animate-lumos">Hogwarts</h1>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-6 w-full max-w-xl z-10">
          {(Object.keys(NATIVE_LANGUAGE_NAMES) as Language[]).map(lang => (
            <button key={lang} onClick={() => { setState(p => ({ ...p, language: lang, step: 'intro' })); }} className="p-5 md:p-7 bg-zinc-900/60 border border-amber-800/40 rounded-xl md:rounded-2xl hover:border-amber-400/80 hover:bg-amber-900/30 hover:shadow-[0_0_20px_rgba(245,158,11,0.2)] transition-all font-serif text-lg md:text-2xl text-amber-100/90 active:scale-90 backdrop-blur-xl group">
              <span className="group-hover:text-amber-300 transition-colors">{NATIVE_LANGUAGE_NAMES[lang]}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const latestModelTurn = state.history.filter(h => h.role === 'model').slice(-1)[0];
  const narrativeContent: string = latestModelTurn?.parts[0].text || "";
  const lines = narrativeContent.split('\n');
  const storyParagraphs = lines.filter(l => !l.match(/^[a-z0-9]\.\s*/i) && l.trim().length > 0);
  const rawChoices = lines.filter(l => l.match(/^[a-z0-9]\.\s*/i));
  const uniqueChoices: string[] = Array.from(new Set(rawChoices.map(c => c.replace(/^[a-z0-9]\.\s*/i, '').trim())));

  return (
    <div className="h-[100dvh] w-full bg-black flex flex-col relative animate-engorgio overflow-hidden font-serif">
      
      {/* Visual Novel Background */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <div className="absolute inset-0 bg-black"></div>
        {state.currentImage && (
          <img key={state.currentImage} src={state.currentImage} className="w-full h-full object-cover opacity-50 transition-all duration-[2000ms] animate-zoom" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/40 to-black/90"></div>
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/stardust.png')] opacity-10"></div>
        <MagicalSparkle />
      </div>

      {/* Header */}
      <header className="fixed top-0 left-0 w-full p-3 md:p-4 flex items-center justify-between z-[100] bg-gradient-to-b from-black/95 via-black/80 to-transparent h-24 md:h-32 pointer-events-none">
        <div className="flex items-center space-x-2 pointer-events-auto">
          <button onClick={() => setState(p => ({ ...p, isSidebarOpen: true }))} className="w-14 h-14 md:w-16 md:h-16 bg-black/40 border border-amber-600/30 rounded-full flex items-center justify-center text-amber-500 active:scale-90 shadow-[0_0_15px_rgba(245,158,11,0.1)] hover:border-amber-400 hover:shadow-[0_0_20px_rgba(245,158,11,0.3)] hover:bg-black/60 transition-all group backdrop-blur-md">
            <i className="fas fa-scroll text-xl md:text-2xl group-hover:scale-110 group-hover:text-amber-300 transition-all"></i>
          </button>
        </div>

        <div className="flex flex-col items-center flex-1 mx-2 pt-2">
            <h3 className="wizard-font text-amber-400 text-sm md:text-xl tracking-[0.2em] animate-breathe drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] text-center line-clamp-1 uppercase">
              {state.character.firstName ? `${state.character.firstName} ${state.character.lastName}` : "LEGACY IN TIME"}
            </h3>
            <div className="flex items-center space-x-2 mt-1">
                <span className="h-[1px] w-4 md:w-8 bg-gradient-to-r from-transparent via-amber-700 to-transparent"></span>
                <p className="text-[10px] md:text-xs ui-font text-amber-600/80 uppercase tracking-[0.2em] font-bold line-clamp-1">{state.location}</p>
                <span className="h-[1px] w-4 md:w-8 bg-gradient-to-r from-transparent via-amber-700 to-transparent"></span>
            </div>
        </div>

        <div className="w-auto flex items-center pointer-events-auto">
            {state.house !== 'Unsorted' && (
                <div className="flex space-x-3 bg-black/60 px-4 py-2 rounded-full border border-amber-900/30 backdrop-blur-md shadow-lg animate-pop">
                    {Object.entries(state.housePoints).map(([house, points]) => (
                        <div key={house} className="flex flex-col items-center group cursor-help" title={house}>
                            <div className={`w-2 h-2 rounded-full mb-1 ${HOUSE_COLORS[house].replace('text', 'bg')} shadow-[0_0_8px_currentColor]`}></div>
                            <span className={`text-[10px] md:text-xs font-bold ui-font ${HOUSE_COLORS[house]}`}>{points}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
      </header>

      {/* Main Container - Full Screen with Stable Layout */}
      <main className="flex-1 flex flex-col relative z-50 overflow-hidden pt-24 pb-28 md:pt-32 md:pb-32">
          <div className="w-full h-full flex flex-col relative">
             <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent"></div>
             
             {/* Text Scroll Area */}
             <div className="flex-1 overflow-y-auto custom-scroll px-4 md:px-12 py-4 space-y-6" ref={textContainerRef}>
                {state.history.length === 0 ? (
                   <div className="space-y-10 text-center py-8 md:py-16 max-w-4xl mx-auto">
                      <h2 className="text-4xl md:text-6xl wizard-font text-amber-300 text-center drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)] animate-lumos tracking-tight">{t.introTitle}</h2>
                      <p className="narrative-text text-amber-50 text-xl md:text-2xl italic leading-loose text-justify px-2 md:px-0 opacity-0 animate-fade-slide-up" style={{ animationDelay: '0.2s' }}>{t.introDesc}</p>
                      
                      <div className="space-y-8 mt-16 border-t border-amber-500/10 pt-12 opacity-0 animate-fade-slide-up" style={{ animationDelay: '0.6s' }}>
                         <h3 className="ui-font text-amber-500 text-xs md:text-sm tracking-[0.4em] uppercase font-bold mb-8 glow-gold">{t.howToPlayTitle}</h3>
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-left font-serif">
                            <div className="space-y-3 bg-black/60 p-8 rounded-2xl border border-amber-900/30 shadow-[inset_0_0_20px_rgba(0,0,0,0.5)] hover:border-amber-600/50 transition-colors">
                               <b className="text-amber-400 block uppercase tracking-widest text-xs md:text-sm mb-3 border-b border-amber-900/20 pb-2">{t.howToPlayPathsTitle}</b>
                               <p className="text-amber-100/70 leading-relaxed text-sm md:text-base">{t.howToPlayPathsDesc}</p>
                            </div>
                            <div className="space-y-3 bg-black/60 p-8 rounded-2xl border border-amber-900/30 shadow-[inset_0_0_20px_rgba(0,0,0,0.5)] hover:border-amber-600/50 transition-colors">
                               <b className="text-amber-400 block uppercase tracking-widest text-xs md:text-sm mb-3 border-b border-amber-900/20 pb-2">{t.howToPlayActionsTitle}</b>
                               <p className="text-amber-100/70 leading-relaxed text-sm md:text-base">{t.howToPlayActionsDesc}</p>
                            </div>
                         </div>
                      </div>

                      {loading ? (
                         <div className="flex flex-col items-center space-y-4 py-8 animate-pulse">
                            <div className="w-12 h-12 rounded-full border-4 border-amber-600 border-t-transparent animate-spin shadow-[0_0_15px_rgba(245,158,11,0.4)]"></div>
                            <span className="ui-font text-amber-600 text-xs md:text-sm tracking-[0.3em] font-bold uppercase">{t.loading}</span>
                         </div>
                      ) : (
                        <button onClick={() => handleAction("I break the wax seal and open the letter.")} className="px-14 py-6 bg-gradient-to-r from-amber-900/40 to-black border border-amber-500/40 text-amber-400 rounded-full font-bold uppercase text-xs md:text-sm tracking-[0.3em] active:scale-95 hover:border-amber-300 hover:text-amber-100 hover:shadow-[0_0_25px_rgba(245,158,11,0.3)] transition-all mt-8 opacity-0 animate-fade-slide-up" style={{ animationDelay: '1s' }}>
                          {t.continue.toUpperCase()}
                        </button>
                      )}
                   </div>
                ) : (
                  <div className="max-w-4xl mx-auto space-y-6 md:space-y-8 pb-32">
                    {/* Render History if needed, currently hiding to focus on latest scene as per visual novel style */}
                    
                    <div className="space-y-8">
                        {storyParagraphs.map((p, idx) => (
                        <p 
                            key={idx} 
                            className="narrative-text text-[#ffeeb0] text-lg md:text-2xl leading-loose text-justify first-letter:text-5xl md:first-letter:text-7xl first-letter:font-bold first-letter:text-amber-500 first-letter:mr-3 first-letter:float-left first-letter:font-serif drop-shadow-md animate-fade-slide-up"
                            style={{ animationDelay: `${idx * 0.3}s` }}
                            dangerouslySetInnerHTML={{ __html: p }} 
                        />
                        ))}
                    </div>

                    {uniqueChoices.length > 0 && !loading && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 mt-12 pt-8 border-t border-amber-900/10">
                        {uniqueChoices.map((choice, idx) => (
                        <button 
                            key={idx} 
                            onClick={() => handleAction(choice)} 
                            className={`text-left border px-6 py-5 rounded-xl transition-all active:scale-[0.98] backdrop-blur-xl shadow-lg text-base md:text-lg font-serif animate-fade-slide-up ${OPTION_COLORS[idx % OPTION_COLORS.length]}`}
                            style={{ animationDelay: `${storyParagraphs.length * 0.3 + 0.2 + (idx * 0.1)}s` }}
                        >
                            <div className="flex items-start space-x-4">
                            <span className="w-8 h-8 shrink-0 rounded-full border border-amber-500/40 flex items-center justify-center text-xs md:text-sm font-bold bg-amber-900/20 text-amber-400 mt-0.5">
                                {String.fromCharCode(65 + idx)}
                            </span>
                            <span className="flex-1 leading-snug drop-shadow-sm text-amber-100/90 group-hover:text-white">{choice}</span>
                            </div>
                        </button>
                        ))}
                    </div>
                    )}

                    {loading && (
                      <div className="flex items-center justify-center space-x-4 text-amber-600/80 ui-font text-xs md:text-sm tracking-[0.2em] py-8 animate-pulse">
                        <i className="fas fa-wand-sparkles animate-spin text-xl text-amber-500"></i>
                        <span className="uppercase text-glow-gold">{t.loading}</span>
                      </div>
                    )}
                  </div>
                )}
             </div>
          </div>
      </main>

      {/* Command Bar */}
      <div className="fixed bottom-0 left-0 w-full p-4 md:p-6 z-[100] bg-gradient-to-t from-black via-black/95 to-transparent pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="max-w-4xl mx-auto flex items-center space-x-3 bg-zinc-950/80 border border-amber-900/40 rounded-full px-5 py-3 md:py-4 backdrop-blur-3xl shadow-[0_-10px_40px_rgba(0,0,0,0.8),0_0_20px_rgba(245,158,11,0.05)] focus-within:border-amber-500/60 focus-within:shadow-[0_0_25px_rgba(245,158,11,0.15)] transition-all pointer-events-auto relative">
          <input 
            value={input} 
            onChange={(e) => setInput(e.target.value)} 
            onKeyDown={(e) => e.key === 'Enter' && handleAction(input)} 
            placeholder={String(t.placeholder || 'Type your own answer...')} 
            className="flex-1 bg-transparent text-amber-50 outline-none font-serif text-base md:text-xl placeholder:text-amber-800/40 placeholder:italic" 
            disabled={loading} 
          />
          {/* Explicit Send Button with dynamic state */}
          {input.trim().length === 0 ? (
              <button 
                onClick={() => handleAction("Continue story...")} 
                disabled={loading} 
                className="h-10 md:h-12 px-6 bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-700/50 rounded-full flex items-center space-x-3 text-zinc-400 active:scale-95 shadow-lg transition-all disabled:opacity-20 group shrink-0"
              >
                <span className="text-[10px] md:text-xs font-bold tracking-widest uppercase hidden md:block group-hover:text-zinc-200 transition-colors">{t.next}</span>
                <i className="fas fa-chevron-right text-xs md:text-sm group-hover:translate-x-1 transition-transform"></i>
              </button>
          ) : (
              <button 
                onClick={() => handleAction(input)} 
                disabled={loading} 
                className="h-10 md:h-12 px-6 bg-amber-900/30 hover:bg-amber-800/50 border border-amber-500/40 rounded-full flex items-center space-x-3 text-amber-400 active:scale-95 shadow-[0_0_15px_rgba(245,158,11,0.15)] hover:shadow-[0_0_25px_rgba(245,158,11,0.3)] transition-all disabled:opacity-20 disabled:grayscale group shrink-0"
              >
                <span className="text-[10px] md:text-xs font-bold tracking-widest uppercase hidden md:block group-hover:text-amber-200 transition-colors">{t.cast}</span>
                <i className="fas fa-wand-magic-sparkles text-xs md:text-sm group-hover:rotate-12 transition-transform"></i>
              </button>
          )}
        </div>
      </div>
      
      {/* Sidebar */}
      {state.isSidebarOpen && (
          <div className="fixed inset-0 z-[200] flex">
              <div className="absolute inset-0 bg-black/90 backdrop-blur-sm transition-opacity duration-500" onClick={() => setState(p => ({ ...p, isSidebarOpen: false }))} />
              <div className="relative w-full max-w-md h-full bg-[#0a0a0a] border-r border-amber-900/30 p-6 md:p-10 flex flex-col animate-engorgio shadow-[0_0_50px_rgba(0,0,0,0.8)] overflow-hidden bg-[url('https://www.transparenttextures.com/patterns/black-linen.png')]">
                <div className="flex justify-between items-center mb-10 border-b border-amber-900/20 pb-4">
                   <h2 className="wizard-font text-amber-500 text-xl md:text-2xl tracking-[0.2em] uppercase text-glow-gold">{t.record}</h2>
                   <button onClick={() => setState(p => ({ ...p, isSidebarOpen: false }))} className="w-10 h-10 rounded-full flex items-center justify-center text-amber-800 hover:text-amber-500 hover:rotate-90 transition-all">
                     <i className="fas fa-times text-2xl"></i>
                   </button>
                </div>

                <div className="flex justify-around border-b border-amber-900/20 pb-4 mb-8 overflow-x-auto gap-4">
                    {['stats', 'journal', 'homework', 'map'].map((m) => (
                        <button key={m} onClick={() => setState(p => ({...p, activeMenu: m as any}))} className={`ui-font text-xs md:text-sm uppercase tracking-widest font-bold transition-all px-2 pb-2 shrink-0 ${state.activeMenu === m ? 'text-amber-400 border-b-2 border-amber-400 shadow-[0_10px_10px_-10px_rgba(245,158,11,0.5)]' : 'text-zinc-700 hover:text-amber-700'}`}>
                          {t[m] || m}
                        </button>
                    ))}
                </div>

                <div className="flex-1 overflow-y-auto custom-scroll space-y-8 pb-10">
                    {state.activeMenu === 'map' && (
                        <div className="w-full aspect-square bg-[#e3d5b8] rounded-lg border-4 border-double border-[#8e6d2f] relative overflow-hidden p-4 flex items-center justify-center group animate-engorgio shadow-[inset_0_0_40px_rgba(50,30,10,0.4)]">
                             {/* Parchment Texture */}
                            <div className="absolute inset-0 bg-[url('https://img.freepik.com/free-photo/old-paper-texture-background_118047-1365.jpg')] bg-cover opacity-80 mix-blend-multiply"></div>
                            
                            {/* Generated Map Content or Fallback */}
                            {state.currentMapImage ? (
                                <img src={state.currentMapImage} className="absolute inset-0 w-full h-full object-cover mix-blend-multiply opacity-90 sepia contrast-125" alt="Map" />
                            ) : (
                                <div className="absolute inset-0 flex items-center justify-center opacity-30">
                                     <i className="fas fa-map text-8xl text-[#5c4015]"></i>
                                </div>
                            )}

                            <div className="absolute inset-2 border border-[#8e6d2f]/30 rounded-sm"></div>
                            
                            <div className="text-center z-10 space-y-3 relative">
                                {!state.currentMapImage && <i className="fas fa-compass text-5xl text-[#8e6d2f] animate-[spin_12s_linear_infinite] drop-shadow-sm opacity-80"></i>}
                                <div className="font-serif text-[#3e2b12] text-2xl tracking-widest uppercase font-bold drop-shadow-sm handwritten-font transform -rotate-2">{state.location}</div>
                                {!state.currentMapImage && <div className="text-[10px] ui-font text-[#5c4015] uppercase font-bold tracking-widest">Ink Revealing...</div>}
                            </div>
                            
                            {/* Ink Footprints Animation */}
                            <div className="absolute bottom-10 right-10 flex space-x-2 opacity-60 mix-blend-multiply">
                                <i className="fas fa-shoe-prints text-[#3e2b12] text-lg transform rotate-45 animate-pulse" style={{ animationDelay: '0s' }}></i>
                                <i className="fas fa-shoe-prints text-[#3e2b12] text-lg transform rotate-45 animate-pulse" style={{ animationDelay: '0.5s' }}></i>
                            </div>
                        </div>
                    )}

                    {state.activeMenu === 'stats' && (
                        <div className="space-y-6 animate-engorgio">
                            {state.step === 'playing' ? (
                                <div className="grid grid-cols-2 gap-4">
                                  <div className="bg-zinc-900/50 p-5 rounded-xl border border-amber-900/20 shadow-inner">
                                      <p className="text-[10px] ui-font text-amber-800 uppercase mb-2 font-bold tracking-widest">House</p>
                                      <p className={`font-serif text-lg md:text-xl ${HOUSE_COLORS[state.house]} drop-shadow-sm`}>{state.house}</p>
                                  </div>
                                  <div className="bg-zinc-900/50 p-5 rounded-xl border border-amber-900/20 shadow-inner">
                                      <p className="text-[10px] ui-font text-amber-800 uppercase mb-2 font-bold tracking-widest">Origins</p>
                                      <p className="text-amber-200/80 font-serif text-lg md:text-xl truncate">{state.character.bloodStatus}</p>
                                  </div>
                                </div>
                            ) : (
                                <div className="bg-zinc-950/30 p-8 rounded-xl border border-amber-900/10 text-center">
                                    <i className="fas fa-user-secret text-4xl text-amber-900/30 mb-4"></i>
                                    <p className="text-amber-900/40 font-serif italic text-base">Your identity is yet to be forged...</p>
                                </div>
                            )}
                            <div className="space-y-5 pt-4">
                              {(Object.entries(state.stats) as [string, number][]).map(([k, v]) => (
                                  <div key={k} className="space-y-2 group">
                                      <div className="flex justify-between text-[10px] md:text-xs ui-font text-zinc-600 uppercase tracking-widest font-bold group-hover:text-amber-600 transition-colors">
                                        <span>{(t.statNames as Record<string, string>)[k] || k}</span>
                                        <span className="text-amber-800/60">{v} <span className="text-zinc-800">/ 1000</span></span>
                                      </div>
                                      <div className="h-1.5 bg-black rounded-full overflow-hidden border border-zinc-800/50">
                                        <div className="h-full bg-gradient-to-r from-amber-900 to-amber-600 shadow-[0_0_10px_rgba(245,158,11,0.3)] transition-all duration-1000" style={{ width: `${(v / 1000) * 100}%` }} />
                                      </div>
                                  </div>
                              ))}
                            </div>
                        </div>
                    )}

                    {state.activeMenu === 'journal' && (
                        <div className="space-y-6 animate-engorgio">
                            <textarea value={journalInput} onChange={e => setJournalInput(e.target.value)} placeholder="Reflections on your magical journey..." className="w-full h-32 md:h-40 bg-[#0a0a0a] border border-amber-900/20 rounded-xl p-5 text-sm text-amber-100 outline-none focus:border-amber-600/50 focus:shadow-[0_0_15px_rgba(245,158,11,0.1)] resize-none font-serif transition-all placeholder:text-zinc-800 placeholder:italic leading-relaxed" />
                            <button onClick={addPersonalJournalEntry} className="w-full py-4 bg-amber-900/10 border border-amber-900/30 text-amber-500 text-[10px] md:text-xs uppercase font-bold rounded-xl tracking-[0.2em] active:scale-95 hover:bg-amber-900/20 hover:border-amber-600/50 transition-all">{t.addEntry}</button>
                            <div className="space-y-6 pt-6 border-t border-amber-900/10">
                                {state.journal.map(entry => (
                                    <div key={entry.id} className="bg-[#0f0f0f] p-6 rounded-xl border border-amber-900/10 space-y-3 hover:border-amber-700/30 transition-colors">
                                        <div className="flex justify-between items-center opacity-50 border-b border-zinc-900 pb-2">
                                            <span className="ui-font text-[9px] text-amber-700 uppercase tracking-widest font-bold">{entry.type === 'auto' ? t.autoEntry : t.journal}</span>
                                            <span className="text-[9px] text-zinc-700 font-bold uppercase tracking-widest">Trn {entry.turn}</span>
                                        </div>
                                        <h4 className="font-serif text-amber-200 text-lg leading-tight">{entry.title}</h4>
                                        <p className="font-serif text-amber-100/50 text-sm italic leading-relaxed" dangerouslySetInnerHTML={{ __html: entry.content }} />
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {state.activeMenu === 'homework' && (
                        <div className="space-y-6 animate-engorgio">
                            {state.homework.length === 0 ? (
                                <div className="py-24 text-center space-y-6">
                                  <i className="fas fa-scroll text-5xl text-zinc-900 animate-pulse"></i>
                                  <p className="text-amber-900/30 italic font-serif text-base tracking-widest">No parchment tasks remain.</p>
                                </div>
                            ) : (
                                state.homework.map(hw => (
                                    <div key={hw.id} className={`p-6 rounded-xl border transition-all ${hw.completed ? 'bg-green-950/10 border-green-900/30' : 'bg-[#0f0f0f] border-amber-900/20 hover:border-amber-700/40'}`}>
                                        <h4 className="font-serif text-amber-200 text-lg mb-2">{hw.subject}</h4>
                                        <span className={`text-[9px] px-3 py-1 rounded-full uppercase font-bold tracking-widest border ${hw.completed ? 'bg-green-900/20 text-green-600 border-green-800/30' : 'bg-amber-900/20 text-amber-600 border-amber-800/30'}`}>
                                            {hw.completed ? t.completed : `${t.dueIn} ${hw.dueTurn - state.currentDateTime.turn}`}
                                        </span>
                                        <p className="text-amber-100/50 text-sm leading-relaxed font-serif mt-4 italic">{hw.description}</p>
                                    </div>
                                ))
                            )}
                        </div>
                    )}
                </div>
              </div>
          </div>
      )}
    </div>
  );
};

export default App;

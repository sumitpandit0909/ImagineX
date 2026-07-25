// src/pages/Landing.tsx
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contextapi/authContext';
import { useAppDispatch } from '../store/hooks';
import { createJob, modifyPrompt } from '../store/jobsSlice';
import heroImg from '../assets/hero_generation.png';
import { API_BASE_URL } from '../utils/api';

interface StreamedImage {
  id: string;
  jobId: string;
  status: string;
  image_url: string;
  prompt: string;
}

interface ActiveJob {
  jobId: string;
  prompt: string;
}

export default function Landing() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { isAuthenticated, user, logout } = useAuth();

  // Prompt configuration states
  const [previewPrompt, setPreviewPrompt] = useState('');
  const [numImages, setNumImages] = useState<number>(1);
  const [aspectRatio, setAspectRatio] = useState<string>('1:1');
  const [isRefining, setIsRefining] = useState<boolean>(false);

  // Streaming state — images accumulate across jobs
  const [streamedImages, setStreamedImages] = useState<StreamedImage[]>([]);
  const [activeJobs, setActiveJobs] = useState<ActiveJob[]>([]);
  const [progressMessage, setProgressMessage] = useState<string>('');

  const eventSourceRef = useRef<Map<string, EventSource>>(new Map());

  // Clean up all SSE connections on unmount
  useEffect(() => {
    return () => {
      eventSourceRef.current.forEach((sse) => sse.close());
      eventSourceRef.current.clear();
    };
  }, []);

  const connectSSE = useCallback((jobId: string, prompt: string) => {
    // Close existing connection for this job if any
    const existing = eventSourceRef.current.get(jobId);
    if (existing) {
      existing.close();
    }

    const sse = new EventSource(`${API_BASE_URL}/api/job/${jobId}/stream`);
    eventSourceRef.current.set(jobId, sse);

    sse.addEventListener('image ready ', (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data);
        setStreamedImages(prev => {
          if (prev.some(img => img.id === data.id)) return prev;
          return [...prev, {
            id: data.id,
            jobId,
            status: data.status,
            image_url: data.image_url,
            prompt
          }];
        });
      } catch (err) {
        console.error('Error parsing SSE data:', err);
      }
    });

    sse.addEventListener('image failed ', (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data);
        setStreamedImages(prev => {
          if (prev.some(img => img.id === data.id)) return prev;
          return [...prev, {
            id: data.id,
            jobId,
            status: 'failed',
            image_url: '',
            prompt
          }];
        });
        setProgressMessage(`Image generation failed: ${data.error_message}`);
      } catch (err) {
        console.error('Error parsing SSE fail data:', err);
      }
    });

    sse.addEventListener('job completed ', () => {
      setActiveJobs(prev => prev.filter(j => j.jobId !== jobId));
      sse.close();
      eventSourceRef.current.delete(jobId);
    });

    sse.onerror = () => {
      // Connection lost — remove from active jobs after timeout
      setTimeout(() => {
        setActiveJobs(prev => prev.filter(j => j.jobId !== jobId));
        eventSourceRef.current.delete(jobId);
      }, 10000);
    };
  }, []);

  const handleRefine = async () => {
    if (!previewPrompt.trim() || isRefining) return;
    setIsRefining(true);
    try {
      const refined = await dispatch(modifyPrompt(previewPrompt)).unwrap();
      setPreviewPrompt(refined);
    } catch (err: unknown) {
      console.error('Failed to refine prompt:', err);
      const message = err instanceof Error ? err.message : 'Unknown error';
      alert('Failed to refine prompt: ' + message);
    } finally {
      setIsRefining(false);
    }
  };

  const handleTryGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewPrompt.trim()) return;

    if (!isAuthenticated) {
      navigate('/signup');
      return;
    }

    const currentPrompt = previewPrompt;
    setProgressMessage('Queueing image synthesis job...');

    try {
      const jobResult = await dispatch(createJob({
        prompt: currentPrompt,
        image_ratio: aspectRatio,
        num_images: numImages
      })).unwrap();

      const jobId = jobResult.job_id;
      setActiveJobs(prev => [...prev, { jobId, prompt: currentPrompt }]);
      setProgressMessage('Synthesizing image pixels...');

      // Connect EventSource to stream updates
      connectSSE(jobId, currentPrompt);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to start generation';
      setProgressMessage(message);
    }
  };

  const removeImage = (id: string) => {
    setStreamedImages(prev => prev.filter(img => img.id !== id));
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-indigo-500 selection:text-white">
      {/* Navbar */}
      <header className="border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 cursor-pointer">
            <span className="h-9 w-9 rounded-xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <span className="font-bold text-white text-lg">X</span>
            </span>
            <span className="font-extrabold text-xl bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400">
              ImagineX
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-400">
            <a href="#features" className="hover:text-white transition-colors">Features</a>
            <a href="#about" className="hover:text-white transition-colors">How it Works</a>
          </nav>

          <div className="flex items-center gap-4">
            {isAuthenticated ? (
              <div className="flex items-center gap-4">
                <span className="text-sm text-slate-400 hidden sm:inline-block">
                  Hello, <span className="text-slate-200 font-semibold">{user?.email}</span>
                </span>
                <button
                  onClick={logout}
                  className="text-sm font-semibold bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white px-5 py-2.5 rounded-xl shadow-lg transition-all duration-200"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-sm font-medium text-slate-300 hover:text-white px-4 py-2 transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/signup"
                  className="text-sm font-semibold bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white px-5 py-2.5 rounded-xl shadow-lg shadow-indigo-500/20 hover:shadow-indigo-500/30 transition-all duration-200 text-center"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main>
        <section className="relative overflow-hidden py-20 lg:py-32">
          {/* Background Gradients */}
          <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-indigo-500/10 rounded-full blur-[120px] pointer-events-none" />
          <div className="absolute top-1/3 left-1/4 w-[300px] h-[300px] bg-purple-500/10 rounded-full blur-[100px] pointer-events-none" />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="grid lg:grid-cols-12 gap-12 lg:gap-8 items-start">
              {/* Left Column: Text & Prompt Box */}
              <div className="lg:col-span-7 flex flex-col gap-6 text-center lg:text-left">
                <div className="inline-flex self-center lg:self-start items-center gap-2 bg-slate-900 border border-slate-800 rounded-full py-1.5 px-4 text-xs font-semibold text-indigo-400">
                  <span className="flex h-2 w-2 rounded-full bg-indigo-500 animate-pulse" />
                  Next-Gen AI Image Generator
                </div>

                <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white leading-tight">
                  Generate Art Beyond{" "}
                  <span className="bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400">
                    Imagination
                  </span>
                </h1>

                <p className="text-lg text-slate-400 max-w-xl mx-auto lg:mx-0">
                  Translate your wild thoughts into hyper-realistic digital masterpieces. Enhanced by Prompt Refinement technology.
                </p>

                {/* Prompt input — always enabled */}
                <form onSubmit={handleTryGenerate} className="mt-4 max-w-xl w-full mx-auto lg:mx-0 space-y-4">
                  <div className="flex flex-col sm:flex-row gap-3 p-2 bg-slate-900/90 border border-slate-800 rounded-2xl shadow-xl backdrop-blur-sm focus-within:border-indigo-500/55 transition-colors">
                    <textarea
                      placeholder="An astronaut riding a glowing horse on Mars..."
                      value={previewPrompt}
                      onChange={(e) => setPreviewPrompt(e.target.value)}
                      className="flex-1 bg-transparent px-4 py-2.5 outline-none text-slate-200 placeholder-slate-500 text-sm resize-none min-h-[48px] scrollbar-none"
                      disabled={isRefining}
                      rows={Math.max(1, Math.min(5, Math.ceil((previewPrompt.length + 1) / 45)))}
                    />
                    {isAuthenticated && (
                      <button
                        type="button"
                        onClick={handleRefine}
                        disabled={isRefining || !previewPrompt.trim()}
                        className="px-4 py-3 bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-400 font-semibold text-sm rounded-xl transition-all border border-indigo-500/20 flex items-center justify-center gap-2 disabled:opacity-50 disabled:pointer-events-none"
                      >
                        {isRefining ? (
                          <>
                            <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            Refining...
                          </>
                        ) : (
                          <>
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                            </svg>
                            Refine AI
                          </>
                        )}
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={isRefining || !previewPrompt.trim()}
                      className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm px-6 py-3 rounded-xl transition-all shadow-md shadow-indigo-600/10 hover:shadow-indigo-600/20 active:scale-95 disabled:opacity-50 disabled:pointer-events-none flex items-center justify-center gap-2"
                    >
                      Generate
                    </button>
                  </div>

                  {/* Authenticated configuration controls */}
                  {isAuthenticated && (
                    <div className="p-4 bg-slate-900/60 border border-slate-800/80 rounded-2xl space-y-4 text-left backdrop-blur-sm animate-fadeIn">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Aspect Ratio */}
                        <div>
                          <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Aspect Ratio</label>
                          <div className="flex flex-wrap gap-2">
                            {['1:1', '16:9', '9:16', '3:4', '4:3'].map(ratio => (
                              <button
                                key={ratio}
                                type="button"
                                onClick={() => setAspectRatio(ratio)}
                                className={`px-3 py-2 text-xs font-semibold rounded-xl border transition-all ${
                                  aspectRatio === ratio
                                    ? 'bg-indigo-600/10 border-indigo-500 text-indigo-400'
                                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                                }`}
                                disabled={isRefining}
                              >
                                {ratio}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Number of Images */}
                        <div>
                          <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Images Count</label>
                          <div className="flex bg-slate-950 border border-slate-800 rounded-xl p-0.5 max-w-[120px]">
                            {[1, 2].map(num => (
                              <button
                                key={num}
                                type="button"
                                onClick={() => setNumImages(num)}
                                className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
                                  numImages === num
                                    ? 'bg-slate-900 border border-slate-800 text-indigo-400'
                                    : 'text-slate-500 hover:text-slate-300'
                                }`}
                                disabled={isRefining}
                              >
                                {num}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </form>

                {/* Active jobs indicator */}
                {activeJobs.length > 0 && (
                  <div className="max-w-xl mx-auto lg:mx-0 w-full">
                    <div className="p-3 bg-slate-900/60 border border-slate-800/80 rounded-xl backdrop-blur-sm">
                      <div className="flex items-center gap-2 text-xs text-indigo-400 font-semibold">
                        <svg className="animate-spin h-3 w-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        {activeJobs.length} job{activeJobs.length > 1 ? 's' : ''} generating...
                      </div>
                      <p className="text-xs text-slate-500 mt-1">{progressMessage}</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Right Column: Streaming Image Gallery */}
              <div className="lg:col-span-5 relative w-full max-w-md lg:max-w-none mx-auto">
                {streamedImages.length === 0 && activeJobs.length === 0 ? (
                  /* Hero placeholder when no images and no active jobs */
                  <div className="relative p-2.5 bg-slate-900/60 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl backdrop-blur-sm transition-all duration-300">
                    <div className="absolute inset-0 bg-gradient-to-tr from-indigo-500/20 via-purple-500/20 to-pink-500/20 pointer-events-none rounded-3xl" />
                    <img
                      src={heroImg}
                      alt="ImagineX Showcase"
                      className="w-full rounded-2xl object-cover aspect-square border border-slate-850 shadow-inner"
                    />
                    <div className="absolute bottom-6 left-6 right-6 p-4 rounded-xl bg-slate-950/80 border border-slate-800/60 backdrop-blur-md">
                      <p className="text-xs text-indigo-400 font-semibold uppercase tracking-wider mb-1">Generated Example</p>
                      <p className="text-sm font-medium text-slate-200">"An abstract representation of an AI synthesizing beautiful artwork..."</p>
                    </div>
                  </div>
                ) : (
                  /* Image gallery — shows all streamed images */
                  <div className="space-y-4">
                    {/* Active job loading indicator */}
                    {activeJobs.length > 0 && (
                      <div className="relative p-6 bg-slate-900/60 border border-slate-800/80 rounded-3xl shadow-2xl backdrop-blur-md flex flex-col items-center justify-center min-h-[200px] transition-all duration-300">
                        <div className="absolute inset-0 bg-gradient-to-tr from-indigo-500/10 via-purple-500/10 to-pink-500/10 animate-pulse pointer-events-none rounded-3xl" />
                        <div className="relative w-16 h-16 flex items-center justify-center">
                          <div className="absolute inset-0 rounded-full border-2 border-indigo-500/20 animate-ping" />
                          <div className="absolute w-12 h-12 rounded-full border-t-2 border-r-2 border-indigo-500 animate-spin" />
                          <svg className="w-6 h-6 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.813 15.904L9 21l8.904-4.474m-8.904-.622L4 15.653m4.087-1.041l-1.39-4.872L11 9m0 0l2.303-4.872L15 9m-4 0v-4" />
                          </svg>
                        </div>
                        <p className="mt-4 text-sm text-slate-400 font-medium animate-pulse">{progressMessage}</p>
                      </div>
                    )}

                    {/* Streamed images grid */}
                    {streamedImages.length > 0 && (
                      <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${streamedImages.length > 1 ? 2 : 1}, minmax(0, 1fr))` }}>
                        {streamedImages.map((img) => (
                          <div key={img.id} className="relative rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 group/img aspect-square">
                            {img.image_url ? (
                              <>
                                <img
                                  src={img.image_url}
                                  alt="Generated masterpiece"
                                  className="w-full h-full object-cover hover:scale-102 transition-transform duration-300"
                                />
                                <div className="absolute inset-0 bg-slate-950/70 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center gap-3">
                                  <a
                                    href={img.image_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-850 text-white transition-all hover:scale-105 active:scale-95"
                                    title="View original"
                                  >
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                    </svg>
                                  </a>
                                  <button
                                    onClick={() => removeImage(img.id)}
                                    className="p-2.5 rounded-xl bg-red-900/80 hover:bg-red-800 text-white transition-all hover:scale-105 active:scale-95"
                                    title="Remove"
                                  >
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                    </svg>
                                  </button>
                                </div>
                                {/* Prompt label */}
                                <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-slate-950/90 to-transparent">
                                  <p className="text-[10px] text-slate-400 truncate">{img.prompt}</p>
                                </div>
                              </>
                            ) : (
                              <div className="w-full h-full flex flex-col items-center justify-center text-xs text-slate-500 font-semibold p-4">
                                <svg className="w-6 h-6 text-red-500 mb-2 animate-bounce" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                </svg>
                                Failed
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="py-20 border-t border-slate-900 relative">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-16">
              <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Packed with Powerful Capabilities
              </h2>
              <p className="mt-4 text-slate-400">
                A simple workflow built for creators, designers, and enthusiasts.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {/* Feature 1 */}
              <div className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-8 hover:border-slate-700/80 transition-all group">
                <div className="h-12 w-12 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 21l8.904-4.474m-8.904-.622L4 15.653m4.087-1.041l-1.39-4.872L11 9m0 0l2.303-4.872L15 9m-4 0v-4" />
                  </svg>
                </div>
                <h3 className="text-xl font-bold text-white mb-2">Prompt Refinement</h3>
                <p className="text-slate-400 text-sm leading-relaxed">
                  Turn weak prompts into hyper-detailed descriptions automatically using integrated LLM prompt engineer models.
                </p>
              </div>

              {/* Feature 2 */}
              <div className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-8 hover:border-slate-700/80 transition-all group">
                <div className="h-12 w-12 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
                  </svg>
                </div>
                <h3 className="text-xl font-bold text-white mb-2">Instant Generation</h3>
                <p className="text-slate-400 text-sm leading-relaxed">
                  Generate multiple variations in seconds. Watch results stream in live via Server-Sent Events (SSE).
                </p>
              </div>

              {/* Feature 3 */}
              <div className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-8 hover:border-slate-700/80 transition-all group">
                <div className="h-12 w-12 rounded-xl bg-pink-500/10 text-pink-400 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15a4.5 4.5 0 004.5 4.5H18a3.75 3.75 0 001.332-7.257 3 3 0 00-3.758-3.848 5.25 5.25 0 00-10.233 2.33A4.502 4.502 0 002.25 15z" />
                  </svg>
                </div>
                <h3 className="text-xl font-bold text-white mb-2">Cloud Storage</h3>
                <p className="text-slate-400 text-sm leading-relaxed">
                  All generated images are optimized and stored securely via ImageKit, ready to share or download instantly.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-sm text-slate-500">
            &copy; {new Date().getFullYear()} ImagineX. All rights reserved.
          </p>
          <div className="flex gap-6 text-sm text-slate-500">
            <a href="#" className="hover:text-slate-300">Privacy Policy</a>
            <a href="#" className="hover:text-slate-300">Terms of Service</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import {
  Mic, MicOff, Upload, Sparkles, Send, ArrowLeft, Crown,
  Radio, Loader2, FileAudio, BookOpen, MessageSquare,
} from "lucide-react";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { LANGUAGES } from "@/lib/languages";

interface SessionRow {
  id: string; title: string; description: string | null;
  source_language: string; status: string; host_id: string;
  summary: string | null; key_points: string[] | null;
}
interface TranscriptRow {
  id: string; speaker: string | null; source_text: string;
  translated_text: string | null; target_language: string | null;
  start_seconds: number | null; end_seconds: number | null; created_at: string;
}
interface QARow {
  id: string; user_id: string; message: string; created_at: string;
}
interface AIResult {
  source_language?: string;
  segments?: Array<{ speaker?: string | null; start?: number; end?: number; source_text: string; translated_text: string }>;
  summary?: string;
  key_points?: string[];
  glossary?: Array<{ term: string; definition: string }>;
}

const Session = () => {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, loading } = useAuth();

  const [session, setSession] = useState<SessionRow | null>(null);
  const [transcripts, setTranscripts] = useState<TranscriptRow[]>([]);
  const [qa, setQa] = useState<QARow[]>([]);
  const [target, setTarget] = useState("en");
  const [recording, setRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [glossary, setGlossary] = useState<Array<{ term: string; definition: string }>>([]);
  const [qaInput, setQaInput] = useState("");

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const captionEndRef = useRef<HTMLDivElement>(null);

  const isHost = !!user && !!session && session.host_id === user.id;

  useEffect(() => { document.title = "Live Session · Polylogue"; }, []);

  useEffect(() => {
    if (!loading && !user) navigate("/auth");
  }, [loading, user, navigate]);

  useEffect(() => {
    if (!user) return;
    loadAll();
    const ch = supabase
      .channel(`session-${id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "transcripts", filter: `session_id=eq.${id}` },
        (payload) => setTranscripts((p) => [...p, payload.new as TranscriptRow]))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "qa_messages", filter: `session_id=eq.${id}` },
        (payload) => setQa((p) => [...p, payload.new as QARow]))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "sessions", filter: `id=eq.${id}` },
        (payload) => setSession(payload.new as SessionRow))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user]);

  useEffect(() => {
    captionEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcripts]);

  async function loadAll() {
    const [s, t, q] = await Promise.all([
      supabase.from("sessions").select("*").eq("id", id).single(),
      supabase.from("transcripts").select("*").eq("session_id", id).order("created_at"),
      supabase.from("qa_messages").select("*").eq("session_id", id).order("created_at"),
    ]);
    if (s.error) { toast.error("Session not found"); navigate("/dashboard"); return; }
    setSession(s.data as unknown as SessionRow);
    setTranscripts((t.data ?? []) as unknown as TranscriptRow[]);
    setQa((q.data ?? []) as unknown as QARow[]);
  }

  async function processBlob(blob: Blob) {
    if (!session) return;
    setProcessing(true);
    try {
      const base64 = await blobToBase64(blob);
      const { data, error } = await supabase.functions.invoke("process-audio", {
        body: { audioBase64: base64, mimeType: blob.type, targetLanguage: target },
      });
      if (error) throw error;
      const result = data as AIResult;

      const rows = (result.segments ?? []).map((seg) => ({
        session_id: id,
        speaker: seg.speaker ?? null,
        source_text: seg.source_text,
        translated_text: seg.translated_text ?? null,
        target_language: target,
        start_seconds: seg.start ?? null,
        end_seconds: seg.end ?? null,
      }));

      if (rows.length > 0) {
        const { error: insErr } = await supabase.from("transcripts").insert(rows);
        if (insErr) throw insErr;
      }

      if (result.summary || result.key_points?.length) {
        await supabase.from("sessions").update({
          summary: result.summary ?? session.summary,
          key_points: result.key_points ?? session.key_points,
          updated_at: new Date().toISOString(),
        }).eq("id", id);
      }
      if (result.glossary?.length) setGlossary(result.glossary);
      toast.success(`Processed ${rows.length} segment(s)`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      toast.error(msg);
    } finally {
      setProcessing(false);
    }
  }

  function pickRecorderMime(): string {
    const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
    if (typeof MediaRecorder === "undefined") return "";
    for (const c of candidates) {
      if (typeof MediaRecorder.isTypeSupported === "function" && MediaRecorder.isTypeSupported(c)) return c;
    }
    return "";
  }

  async function startRecording() {
    if (!isHost) return toast.error("Only the host can record");
    if (!navigator.mediaDevices?.getUserMedia) {
      return toast.error("Microphone not supported in this browser");
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = pickRecorderMime();
      const rec = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => e.data.size > 0 && chunksRef.current.push(e.data);
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        stream.getTracks().forEach((t) => t.stop());
        processBlob(blob);
      };
      rec.start();
      mediaRecorderRef.current = rec;
      setRecording(true);
      toast.success("Recording…");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Microphone access denied";
      toast.error(msg);
    }
  }

  function stopRecording() {
    mediaRecorderRef.current?.stop();
    setRecording(false);
  }

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 18 * 1024 * 1024) {
      e.target.value = "";
      return toast.error("File too large (max 18MB)");
    }
    await processBlob(f);
    e.target.value = "";
  }

  async function sendQA(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !qaInput.trim()) return;
    const msg = qaInput.trim();
    setQaInput("");
    const { error } = await supabase.from("qa_messages").insert({
      session_id: id, user_id: user.id, message: msg,
    });
    if (error) toast.error(error.message);
  }

  if (loading || !user || !session) return null;

  return (
    <div className="min-h-screen">
      <Header />
      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-8">
          <div>
            <Link to="/dashboard" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground mb-3">
              <ArrowLeft className="h-3 w-3" /> All sessions
            </Link>
            <div className="flex items-center gap-3 flex-wrap">
              <Badge className={session.status === "live" ? "bg-aurora text-primary-foreground" : ""}>
                {session.status === "live" && <Radio className="mr-1 h-3 w-3 animate-pulse" />}
                {session.status}
              </Badge>
              {isHost && <Badge variant="outline" className="border-accent/50 text-accent"><Crown className="mr-1 h-3 w-3" /> Host</Badge>}
            </div>
            <h1 className="font-display text-3xl font-bold mt-3">{session.title}</h1>
            {session.description && <p className="text-muted-foreground mt-1 max-w-2xl">{session.description}</p>}
          </div>

          <div className="flex items-end gap-3">
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground uppercase tracking-wider">Translate to</label>
              <Select value={target} onValueChange={setTarget}>
                <SelectTrigger className="w-44 glass"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {LANGUAGES.map((l) => (
                    <SelectItem key={l.code} value={l.code}>{l.flag} {l.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {isHost && (
          <div className="glass rounded-2xl p-4 mb-6 flex flex-wrap items-center gap-3">
            <span className="text-xs uppercase tracking-widest text-muted-foreground mr-2">Host controls</span>
            {recording ? (
              <Button onClick={stopRecording} variant="destructive" className="font-semibold">
                <MicOff className="mr-1 h-4 w-4" /> Stop & process
              </Button>
            ) : (
              <Button onClick={startRecording} disabled={processing} className="bg-aurora text-primary-foreground hover:opacity-90 font-semibold">
                <Mic className="mr-1 h-4 w-4" /> Record live
              </Button>
            )}
            <label className="inline-flex">
              <input type="file" accept="audio/*,video/*" onChange={onUpload} className="hidden" disabled={processing} />
              <span className={`inline-flex items-center gap-1 px-4 py-2 text-sm font-semibold rounded-md border border-border/60 cursor-pointer hover:bg-secondary/60 ${processing ? "opacity-50 pointer-events-none" : ""}`}>
                <Upload className="h-4 w-4" /> Upload audio
              </span>
            </label>
            {processing && (
              <span className="inline-flex items-center gap-2 text-sm text-primary">
                <Loader2 className="h-4 w-4 animate-spin" /> Transcribing & translating…
              </span>
            )}
            {recording && (
              <span className="inline-flex items-center gap-2 text-sm text-destructive">
                <span className="h-2 w-2 rounded-full bg-destructive animate-pulse" /> Recording
              </span>
            )}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          <section className="lg:col-span-2 glass rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-semibold inline-flex items-center gap-2">
                <FileAudio className="h-4 w-4 text-primary" /> Live captions
              </h2>
              <span className="text-xs text-muted-foreground">{transcripts.length} segments</span>
            </div>

            <ScrollArea className="h-[60vh] pr-3">
              {transcripts.length === 0 ? (
                <div className="text-center py-20 text-muted-foreground">
                  <Mic className="h-8 w-8 mx-auto mb-2 opacity-40" />
                  <p className="text-sm">No captions yet. {isHost ? "Hit record or upload audio to begin." : "Waiting for the host to start…"}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {transcripts.map((t) => (
                    <div key={t.id} className="rounded-lg bg-secondary/40 border border-border/40 p-4 animate-in fade-in slide-in-from-bottom-2">
                      <div className="flex items-center gap-2 mb-2">
                        {t.speaker && <span className="text-[10px] uppercase tracking-widest text-accent font-semibold">{t.speaker}</span>}
                        {t.start_seconds != null && (
                          <span className="text-[10px] font-mono text-muted-foreground">{formatTime(t.start_seconds)}</span>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground italic leading-relaxed">{t.source_text}</p>
                      {t.translated_text && (
                        <p className="text-base text-foreground mt-2 leading-relaxed">{t.translated_text}</p>
                      )}
                    </div>
                  ))}
                  <div ref={captionEndRef} />
                </div>
              )}
            </ScrollArea>
          </section>

          <aside className="glass rounded-2xl p-6">
            <Tabs defaultValue="summary">
              <TabsList className="grid grid-cols-3 w-full mb-4">
                <TabsTrigger value="summary"><Sparkles className="h-3.5 w-3.5 mr-1" /> Summary</TabsTrigger>
                <TabsTrigger value="qa"><MessageSquare className="h-3.5 w-3.5 mr-1" /> Q&A</TabsTrigger>
                <TabsTrigger value="terms"><BookOpen className="h-3.5 w-3.5 mr-1" /> Terms</TabsTrigger>
              </TabsList>

              <TabsContent value="summary">
                <ScrollArea className="h-[55vh] pr-2">
                  {session.summary ? (
                    <>
                      <h3 className="text-xs uppercase tracking-widest text-muted-foreground mb-2">Executive summary</h3>
                      <p className="text-sm leading-relaxed mb-6">{session.summary}</p>
                      {session.key_points && session.key_points.length > 0 && (
                        <>
                          <h3 className="text-xs uppercase tracking-widest text-muted-foreground mb-2">Key points</h3>
                          <ul className="space-y-2">
                            {session.key_points.map((k, i) => (
                              <li key={i} className="flex gap-2 text-sm">
                                <span className="text-primary mt-1">•</span>
                                <span className="leading-relaxed">{k}</span>
                              </li>
                            ))}
                          </ul>
                        </>
                      )}
                    </>
                  ) : (
                    <div className="text-center py-16 text-muted-foreground">
                      <Sparkles className="h-8 w-8 mx-auto mb-2 opacity-40" />
                      <p className="text-sm">A summary will appear after the first audio is processed.</p>
                    </div>
                  )}
                </ScrollArea>
              </TabsContent>

              <TabsContent value="qa">
                <div className="flex flex-col h-[55vh]">
                  <ScrollArea className="flex-1 pr-2">
                    {qa.length === 0 ? (
                      <div className="text-center py-16 text-muted-foreground">
                        <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-40" />
                        <p className="text-sm">No questions yet. Ask the first one!</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {qa.map((q) => (
                          <div key={q.id} className="rounded-lg bg-secondary/40 border border-border/40 p-3 text-sm">
                            <div className="text-[10px] text-muted-foreground mb-1">{new Date(q.created_at).toLocaleTimeString()}</div>
                            {q.message}
                          </div>
                        ))}
                      </div>
                    )}
                  </ScrollArea>
                  <form onSubmit={sendQA} className="flex gap-2 mt-3">
                    <Input value={qaInput} onChange={(e) => setQaInput(e.target.value)} placeholder="Ask a question…" />
                    <Button type="submit" size="icon" className="bg-aurora text-primary-foreground hover:opacity-90 shrink-0">
                      <Send className="h-4 w-4" />
                    </Button>
                  </form>
                </div>
              </TabsContent>

              <TabsContent value="terms">
                <ScrollArea className="h-[55vh] pr-2">
                  {glossary.length === 0 ? (
                    <div className="text-center py-16 text-muted-foreground">
                      <BookOpen className="h-8 w-8 mx-auto mb-2 opacity-40" />
                      <p className="text-sm">Key terms will be extracted as audio is processed.</p>
                    </div>
                  ) : (
                    <dl className="space-y-3">
                      {glossary.map((g, i) => (
                        <div key={i} className="rounded-lg bg-secondary/40 border border-border/40 p-3">
                          <dt className="text-sm font-semibold text-primary">{g.term}</dt>
                          <dd className="text-sm text-muted-foreground mt-1">{g.definition}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </ScrollArea>
              </TabsContent>
            </Tabs>
          </aside>
        </div>
      </main>
    </div>
  );
};

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const r = reader.result as string;
      resolve(r.split(",")[1] ?? "");
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function formatTime(s: number) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

export default Session;

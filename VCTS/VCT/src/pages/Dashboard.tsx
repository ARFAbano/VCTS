import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Plus, Radio, Crown, Calendar, ChevronRight } from "lucide-react";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { LANGUAGES } from "@/lib/languages";

interface SessionRow {
  id: string;
  title: string;
  description: string | null;
  source_language: string;
  status: string;
  host_id: string;
  created_at: string;
}

const Dashboard = () => {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [lang, setLang] = useState("auto");
  const [creating, setCreating] = useState(false);

  useEffect(() => { document.title = "Dashboard · Polylogue"; }, []);

  useEffect(() => {
    if (!loading && !user) navigate("/auth");
  }, [loading, user, navigate]);

  useEffect(() => {
    if (!user) return;
    loadSessions();
    const channel = supabase
      .channel("sessions-list")
      .on("postgres_changes", { event: "*", schema: "public", table: "sessions" }, loadSessions)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function loadSessions() {
    const { data, error } = await supabase
      .from("sessions")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) return toast.error(error.message);
    setSessions((data ?? []) as SessionRow[]);
  }

  async function createSession(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setCreating(true);
    // Promote user to host on first session creation (ignore duplicate-key error)
    await supabase.from("user_roles").insert({ user_id: user.id, role: "host" });
    const { data, error } = await supabase
      .from("sessions")
      .insert({ host_id: user.id, title, description: desc || null, source_language: lang })
      .select()
      .single();
    setCreating(false);
    if (error) return toast.error(error.message);
    toast.success("Session created");
    setOpen(false);
    setTitle(""); setDesc(""); setLang("auto");
    navigate(`/session/${data.id}`);
  }

  if (loading || !user) return null;

  return (
    <div className="min-h-screen">
      <Header />
      <main className="mx-auto max-w-7xl px-6 py-12">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <h1 className="font-display text-4xl font-bold">Sessions</h1>
            <p className="text-muted-foreground mt-1">Host a live session or jump into one.</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="bg-aurora text-primary-foreground hover:opacity-90 font-semibold glow">
                <Plus className="mr-1 h-4 w-4" /> New session
              </Button>
            </DialogTrigger>
            <DialogContent className="glass">
              <DialogHeader>
                <DialogTitle className="font-display">Start a new session</DialogTitle>
              </DialogHeader>
              <form onSubmit={createSession} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="t">Title</Label>
                  <Input id="t" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Tokyo AI Summit · Day 1 Keynote" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="d">Description (optional)</Label>
                  <Textarea id="d" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="What will be discussed?" />
                </div>
                <div className="space-y-1.5">
                  <Label>Source language</Label>
                  <Select value={lang} onValueChange={setLang}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">Auto-detect</SelectItem>
                      {LANGUAGES.map((l) => (
                        <SelectItem key={l.code} value={l.code}>{l.flag} {l.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={creating} className="bg-aurora text-primary-foreground hover:opacity-90 font-semibold">
                    {creating ? "Creating…" : "Create session"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {sessions.length === 0 ? (
          <div className="glass rounded-2xl p-16 text-center">
            <Radio className="h-10 w-10 mx-auto text-primary mb-4" />
            <h3 className="font-display text-xl font-semibold">No sessions yet</h3>
            <p className="text-muted-foreground mt-1">Create your first session to start transcribing live.</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {sessions.map((s) => (
              <Link key={s.id} to={`/session/${s.id}`} className="group">
                <div className="glass rounded-2xl p-6 hover:border-primary/60 transition-all h-full">
                  <div className="flex items-start justify-between mb-3">
                    <Badge variant={s.status === "live" ? "default" : "secondary"} className={s.status === "live" ? "bg-aurora text-primary-foreground" : ""}>
                      {s.status === "live" && <Radio className="mr-1 h-3 w-3 animate-pulse" />}
                      {s.status}
                    </Badge>
                    {s.host_id === user.id && <Crown className="h-4 w-4 text-accent" />}
                  </div>
                  <h3 className="font-display text-lg font-semibold leading-snug mb-2 group-hover:text-primary transition-colors">{s.title}</h3>
                  {s.description && <p className="text-sm text-muted-foreground line-clamp-2 mb-4">{s.description}</p>}
                  <div className="flex items-center justify-between text-xs text-muted-foreground mt-4">
                    <span className="inline-flex items-center gap-1"><Calendar className="h-3 w-3" /> {new Date(s.created_at).toLocaleDateString()}</span>
                    <ChevronRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default Dashboard;

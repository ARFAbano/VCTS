import { Link } from "react-router-dom";
import { ArrowRight, Mic, Languages, Sparkles, Users, Zap, Globe2 } from "lucide-react";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";

const Index = () => {
  return (
    <div className="min-h-screen">
      <Header />

      <section className="relative overflow-hidden">
        <div className="mx-auto max-w-7xl px-6 pt-20 pb-32 text-center">
          <div className="inline-flex items-center gap-2 rounded-full glass px-4 py-1.5 text-xs">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            <span className="text-muted-foreground">Powered by Gemini multimodal AI</span>
          </div>

          <h1 className="mt-8 font-display text-5xl sm:text-6xl md:text-7xl font-bold leading-[1.05]">
            Every voice.{" "}
            <span className="text-gradient">Every language.</span>
            <br />
            One conversation.
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            Polylogue listens to your conference, transcribes speakers in real time,
            translates into 12+ languages, and delivers an executive summary the moment it ends.
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <Link to="/auth">
              <Button size="lg" className="bg-aurora text-primary-foreground hover:opacity-90 font-semibold glow group">
                Start a session
                <ArrowRight className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Button>
            </Link>
            <Link to="/auth">
              <Button size="lg" variant="outline" className="border-border/60">
                Join as viewer
              </Button>
            </Link>
          </div>

          <div className="relative mx-auto mt-20 max-w-4xl">
            <div className="absolute inset-0 -z-10 bg-aurora opacity-30 blur-3xl" />
            <div className="glass rounded-3xl p-6 sm:p-8 shadow-2xl text-left">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <span className="relative inline-flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-2.5 w-2.5 animate-ping rounded-full bg-destructive opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-destructive" />
                  </span>
                  <span className="text-xs uppercase tracking-widest text-muted-foreground">Live • Tokyo Tech Summit</span>
                </div>
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Globe2 className="h-3.5 w-3.5" /> EN → ES
                </div>
              </div>
              <div className="space-y-3 font-mono text-sm">
                <CaptionRow speaker="Speaker 1" src="人工知能は会議の未来を変えています。" tr="Artificial intelligence is changing the future of conferences." />
                <CaptionRow speaker="Speaker 2" src="リアルタイム翻訳によって、誰もが参加できます。" tr="Real-time translation lets everyone participate." />
                <div className="text-primary text-xs animate-pulse">● transcribing…</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-24">
        <h2 className="font-display text-4xl font-bold text-center mb-3">Built for global audiences</h2>
        <p className="text-center text-muted-foreground mb-16">Everything moderators, hosts, and viewers need.</p>
        <div className="grid gap-6 md:grid-cols-3">
          <Feature icon={Mic} title="Speech-to-text" body="Multimodal AI transcribes audio with speaker diarization in seconds." />
          <Feature icon={Languages} title="12+ languages" body="Pick a language; captions are translated live with context awareness." />
          <Feature icon={Sparkles} title="AI summaries" body="Executive summary, key points, and a glossary generated automatically." />
          <Feature icon={Users} title="Roles" body="Hosts run sessions, moderators curate Q&A, viewers follow along." />
          <Feature icon={Zap} title="Realtime sync" body="Captions stream live to every viewer through realtime channels." />
          <Feature icon={Globe2} title="Q&A chat" body="Audience asks, moderator approves, host sees it all in one panel." />
        </div>
      </section>

      <footer className="border-t border-border/40 py-8 text-center text-xs text-muted-foreground">
        Polylogue · Built on Lovable
      </footer>
    </div>
  );
};

function CaptionRow({ speaker, src, tr }: { speaker: string; src: string; tr: string }) {
  return (
    <div className="rounded-lg bg-secondary/40 p-3 border border-border/40">
      <div className="text-[10px] uppercase tracking-widest text-accent mb-1">{speaker}</div>
      <div className="text-muted-foreground">{src}</div>
      <div className="text-foreground mt-1">{tr}</div>
    </div>
  );
}

function Feature({ icon: Icon, title, body }: { icon: typeof Mic; title: string; body: string }) {
  return (
    <div className="glass rounded-2xl p-6 hover:border-primary/40 transition-colors">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-aurora mb-4 glow">
        <Icon className="h-5 w-5 text-background" strokeWidth={2.5} />
      </div>
      <h3 className="font-display text-lg font-semibold mb-1.5">{title}</h3>
      <p className="text-sm text-muted-foreground leading-relaxed">{body}</p>
    </div>
  );
}

export default Index;

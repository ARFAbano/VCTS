import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Languages, Mail, Lock, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";

const AuthPage = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = "Sign in · Polylogue";
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate("/dashboard");
    });
  }, [navigate]);

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Welcome back!");
    navigate("/dashboard");
  };

  const signUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/dashboard`,
        data: { display_name: name || email.split("@")[0] },
      },
    });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Account created — signing you in…");
    const { error: e2 } = await supabase.auth.signInWithPassword({ email, password });
    if (!e2) navigate("/dashboard");
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-aurora glow mb-4">
            <Languages className="h-6 w-6 text-background" strokeWidth={2.5} />
          </div>
          <h1 className="font-display text-3xl font-bold">Welcome to <span className="text-gradient">Polylogue</span></h1>
          <p className="text-sm text-muted-foreground mt-2">Sign in to host or join multilingual sessions.</p>
        </div>

        <div className="glass rounded-2xl p-6">
          <Tabs defaultValue="signin">
            <TabsList className="grid grid-cols-2 w-full mb-6">
              <TabsTrigger value="signin">Sign in</TabsTrigger>
              <TabsTrigger value="signup">Create account</TabsTrigger>
            </TabsList>

            <TabsContent value="signin">
              <form onSubmit={signIn} className="space-y-4">
                <Field id="email" label="Email" icon={Mail} type="email" value={email} onChange={setEmail} placeholder="you@conference.com" />
                <Field id="password" label="Password" icon={Lock} type="password" value={password} onChange={setPassword} placeholder="••••••••" />
                <Button type="submit" disabled={loading} className="w-full bg-aurora text-primary-foreground hover:opacity-90 font-semibold">
                  {loading ? "Signing in…" : <>Sign in <ArrowRight className="ml-1 h-4 w-4" /></>}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="signup">
              <form onSubmit={signUp} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="name">Display name</Label>
                  <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ava Chen" />
                </div>
                <Field id="email2" label="Email" icon={Mail} type="email" value={email} onChange={setEmail} placeholder="you@conference.com" />
                <Field id="password2" label="Password" icon={Lock} type="password" value={password} onChange={setPassword} placeholder="At least 6 characters" />
                <Button type="submit" disabled={loading} className="w-full bg-aurora text-primary-foreground hover:opacity-90 font-semibold">
                  {loading ? "Creating…" : "Create account"}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
};

function Field({ id, label, icon: Icon, type, value, onChange, placeholder }: {
  id: string; label: string; icon: typeof Mail; type: string; value: string;
  onChange: (v: string) => void; placeholder?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Icon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input id={id} type={type} required value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="pl-9" />
      </div>
    </div>
  );
}

export default AuthPage;

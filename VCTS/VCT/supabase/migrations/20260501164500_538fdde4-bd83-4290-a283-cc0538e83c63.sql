CREATE TYPE public.app_role AS ENUM ('viewer', 'moderator', 'host');

CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Profiles readable by all authenticated"
  ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL,
  UNIQUE (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

CREATE POLICY "Users read own roles"
  ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users insert own roles"
  ON public.user_roles FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

CREATE TABLE public.sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  host_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  source_language TEXT NOT NULL DEFAULT 'auto',
  status TEXT NOT NULL DEFAULT 'live',
  summary TEXT,
  key_points JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Sessions viewable by authenticated"
  ON public.sessions FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated can create sessions"
  ON public.sessions FOR INSERT TO authenticated WITH CHECK (auth.uid() = host_id);
CREATE POLICY "Host or moderator can update sessions"
  ON public.sessions FOR UPDATE TO authenticated
  USING (auth.uid() = host_id OR public.has_role(auth.uid(), 'moderator'));
CREATE POLICY "Host or moderator can delete sessions"
  ON public.sessions FOR DELETE TO authenticated
  USING (auth.uid() = host_id OR public.has_role(auth.uid(), 'moderator'));

CREATE TABLE public.transcripts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID REFERENCES public.sessions(id) ON DELETE CASCADE NOT NULL,
  speaker TEXT,
  source_text TEXT NOT NULL,
  translated_text TEXT,
  target_language TEXT,
  start_seconds NUMERIC,
  end_seconds NUMERIC,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.transcripts ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_transcripts_session ON public.transcripts(session_id, created_at);
CREATE POLICY "Transcripts viewable by authenticated"
  ON public.transcripts FOR SELECT TO authenticated USING (true);
CREATE POLICY "Host or moderator can insert transcripts"
  ON public.transcripts FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.sessions s WHERE s.id = session_id AND s.host_id = auth.uid())
    OR public.has_role(auth.uid(), 'moderator')
  );

CREATE TABLE public.qa_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID REFERENCES public.sessions(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.qa_messages ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_qa_session ON public.qa_messages(session_id, created_at);
CREATE POLICY "QA viewable by authenticated"
  ON public.qa_messages FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated can post QA"
  ON public.qa_messages FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Author or moderator can delete QA"
  ON public.qa_messages FOR DELETE TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'moderator'));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE PLPGSQL SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)));
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'viewer');
  RETURN NEW;
END; $$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

ALTER PUBLICATION supabase_realtime ADD TABLE public.transcripts;
ALTER PUBLICATION supabase_realtime ADD TABLE public.qa_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.sessions;
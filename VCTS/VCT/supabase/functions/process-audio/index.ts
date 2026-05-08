// Transcribe + translate + summarize an audio clip using Lovable AI Gateway (Gemini multimodal).
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const LANG_NAMES: Record<string, string> = {
  en: "English", es: "Spanish", fr: "French", de: "German", hi: "Hindi",
  zh: "Chinese", ja: "Japanese", ar: "Arabic", pt: "Portuguese", ru: "Russian",
  it: "Italian", ko: "Korean",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { audioBase64, mimeType, targetLanguage = "en", mode = "full" } = await req.json();
    if (!audioBase64) throw new Error("audioBase64 required");

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const targetName = LANG_NAMES[targetLanguage] ?? targetLanguage;

    const systemPrompt = `You are a professional conference interpreter. Listen to the audio carefully.
Return STRICT JSON only — no markdown, no commentary. Schema:
{
  "source_language": "<ISO 639-1 detected language code>",
  "segments": [
    { "speaker": "Speaker 1" | null, "start": <number seconds>, "end": <number seconds>,
      "source_text": "<original transcript>", "translated_text": "<translation in ${targetName}>" }
  ],
  "summary": "<3-5 sentence executive summary in ${targetName}>",
  "key_points": ["<bullet 1>", "<bullet 2>", "..."],
  "glossary": [ { "term": "<key term>", "definition": "<short definition in ${targetName}>" } ]
}
Use real speaker turns when audible. Translate accurately. Be concise.`;

    const body = {
      model: "google/gemini-2.5-flash",
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: [
            { type: "text", text: `Transcribe and translate to ${targetName}. Mode: ${mode}.` },
            { type: "image_url", image_url: { url: `data:${mimeType || "audio/webm"};base64,${audioBase64}` } },
          ],
        },
      ],
      response_format: { type: "json_object" },
    };

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (res.status === 429) {
      return new Response(JSON.stringify({ error: "Rate limited. Try again shortly." }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    if (res.status === 402) {
      return new Response(JSON.stringify({ error: "AI credits exhausted. Add credits in workspace settings." }),
        { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`AI gateway error ${res.status}: ${txt}`);
    }

    const data = await res.json();
    const content = data.choices?.[0]?.message?.content ?? "{}";
    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch {
      const cleaned = content.replace(/```json\s*|```/g, "").trim();
      parsed = JSON.parse(cleaned);
    }

    return new Response(JSON.stringify(parsed), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("process-audio error:", err);
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});

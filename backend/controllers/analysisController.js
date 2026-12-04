import dotenv from "dotenv";
import { GoogleGenerativeAI } from "@google/generative-ai";

dotenv.config();

const MAX_CODE_LENGTH = 50000;
const GEMINI_ATTEMPT_TIMEOUT_MS = 15000;

const ARRAY_FIELDS = [
  "summary",
  "issues",
  "suggestions",
  "fixes",
  "best_practices",
  "complexity_analysis",
  "security_concerns",
  "optimization_opportunities",
  "code_style",
];

const normalizeReviewPayload = (raw) => {
  const result = {
    title: typeof raw?.title === "string" && raw.title.trim() ? raw.title.trim() : "Code Review",
  };
  for (const field of ARRAY_FIELDS) {
    result[field] = Array.isArray(raw?.[field]) ? raw[field] : [];
  }
  return result;
};

export const analyzeCode = async (req, res) => {
  try {
    const { code, language, format, tone } = req.body;

    if (!code || !String(code).trim() || !language) {
      return res.status(400).json({
        ok: false,
        message: "Code and language are required"
      });
    }

    if (String(code).length > MAX_CODE_LENGTH) {
      return res.status(400).json({
        ok: false,
        message: `Code snippet exceeds maximum length of ${MAX_CODE_LENGTH} characters`
      });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error("GEMINI_API_KEY not found in environment");
      return res.status(500).json({
        ok: false,
        message: "Server configuration error: Missing GEMINI_API_KEY"
      });
    }

    const genAI = new GoogleGenerativeAI(apiKey);

    const systemPrompt = `You are a senior software engineer and professional code reviewer. 
        Your job is to analyze code and provide detailed, structured feedback in JSON format.
        Always respond with ONLY valid JSON, no markdown, no explanations.

        Analyze this ${language} code and return a structured JSON review matching the required JSON schema.
        Review format: ${format || 'brief'}
        Tone: ${tone || 'concise'}

        CODE TO REVIEW:
        \`\`\`${language}
        ${code}
        \`\`\`
        `;

    const schema = {
      type: "OBJECT",
      properties: {
        title: { type: "STRING" },
        summary: { type: "ARRAY", items: { type: "STRING" } },
        issues: { type: "ARRAY", items: { type: "STRING" } },
        suggestions: { type: "ARRAY", items: { type: "STRING" } },
        fixes: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              description: { type: "STRING" },
              code: { type: "STRING" }
            },
            required: ["description", "code"]
          }
        },
        best_practices: { type: "ARRAY", items: { type: "STRING" } },
        complexity_analysis: { type: "ARRAY", items: { type: "STRING" } },
        security_concerns: { type: "ARRAY", items: { type: "STRING" } },
        optimization_opportunities: { type: "ARRAY", items: { type: "STRING" } },
        code_style: { type: "ARRAY", items: { type: "STRING" } }
      },
      required: [
        "title",
        ...ARRAY_FIELDS
      ]
    };

    const candidates = [...new Set([
      process.env.GEMINI_MODEL,
      "gemini-3.1-flash-lite",
      "gemini-3.5-flash-lite",
      "gemini-flash-latest",
      "gemini-3.7-flash",
    ].filter(Boolean))];

    let result;
    let lastError;
    for (const modelName of candidates) {
      let timerId;
      try {
        const model = genAI.getGenerativeModel({
          model: modelName,
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: schema,
            temperature: 0.2
          }
        });

        const timeoutPromise = new Promise((_, reject) => {
          timerId = setTimeout(() => reject(new Error("AI_TIMEOUT")), GEMINI_ATTEMPT_TIMEOUT_MS);
        });

        result = await Promise.race([
          model.generateContent(systemPrompt),
          timeoutPromise
        ]);
        clearTimeout(timerId);
        break;
      } catch (err) {
        clearTimeout(timerId);
        lastError = err;
        const errStatus = err?.status || err?.response?.status;
        const errMsg = err?.message || "";
        const isTransientOrUnsupported =
          err?.message === "AI_TIMEOUT" ||
          errStatus === 404 || errMsg.includes("404") ||
          errStatus === 503 || errMsg.includes("503") ||
          errStatus === 429 || errMsg.includes("429");

        if (isTransientOrUnsupported) {
          console.warn(`Model ${modelName} failed (${errStatus || errMsg.slice(0, 60)}), trying next fallback...`);
          await new Promise((r) => setTimeout(r, 300));
          continue;
        }
        throw err;
      }
    }

    if (!result) {
      throw lastError || new Error("No compatible Gemini model available");
    }

    const responseText = result.response.text();
    let parsedData;

    try {
      const cleaned = responseText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
      parsedData = normalizeReviewPayload(JSON.parse(cleaned));
    } catch (parseErr) {
      console.warn("JSON parsing failed:", parseErr.message);
      parsedData = normalizeReviewPayload({
        title: "Code Review",
        summary: [responseText.slice(0, 300)],
      });
    }

    return res.status(200).json({
      ok: true,
      data: parsedData
    });

  } catch (error) {
    console.error("Gemini analysis error:", error?.message || error);

    if (error?.message === "AI_TIMEOUT") {
      return res.status(504).json({
        ok: false,
        message: "Code analysis timed out. Please try again with a smaller snippet."
      });
    }

    const status = error?.status || error?.response?.status;
    if (status === 429 || error?.message?.includes("429") || error?.message?.toLowerCase().includes("quota")) {
      return res.status(429).json({
        ok: false,
        message: "AI rate limit reached. Please wait a moment and try again."
      });
    }

    if (status === 503 || error?.message?.includes("503")) {
      return res.status(503).json({
        ok: false,
        message: "AI service is temporarily experiencing high demand. Please try again in a few seconds."
      });
    }

    if (status === 401 || status === 403) {
      return res.status(500).json({
        ok: false,
        message: "AI service authentication failed. Please verify GEMINI_API_KEY."
      });
    }

    return res.status(500).json({
      ok: false,
      message: "Error analyzing code with Gemini"
    });
  }
};

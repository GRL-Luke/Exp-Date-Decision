// server.js
import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import OpenAI from 'openai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());
app.use(express.static(__dirname, { index: 'index.html' }));
app.get('/favicon.ico', (_req, res) => res.status(204).end());

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const SYS_PROMPT = `
You classify if a PRODUCT TYPENAME typically has an expiration date.
Return JSON only with two keys:
- "has_expiration": "yes" or "no"
- "confidence": number between 0 and 1
`;

const jsonSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    has_expiration: { type: "string", enum: ["yes","no"] },
    confidence: { type: "number", minimum: 0, maximum: 1 }
  },
  required: ["has_expiration","confidence"]
};

app.post('/api/expire', async (req, res) => {
  try {
    const { title } = req.body || {};
    if (!title || typeof title !== 'string') {
      return res.status(400).json({ error: 'Provide "title" string.' });
    }

    const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';

    const response = await client.responses.create({
      model,
      input: [
        { role: 'system', content: SYS_PROMPT },
        { role: 'user', content: `PRODUCT: ${title}` }
      ],
      text: {
        format: {
          name: "expiration_schema",
          type: "json_schema",
          strict: true,
          schema: jsonSchema
        }
      },
      temperature: 0
    });

    const text = response.output_text || '{}';
    let data = {};
    try { data = JSON.parse(text); } catch {}

    res.json({ title, ...data });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Classification failed.' });
  }
});

const PORT = Number(process.env.PORT || 3000);
app.listen(PORT, () => console.log(`Serving UI + API on http://localhost:${PORT}`));

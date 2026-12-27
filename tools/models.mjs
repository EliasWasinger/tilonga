// Lists the Gemini models this key can use: node tools/models.mjs
const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY } }); for (const m of (await r.json()).models || []) if (m.supportedGenerationMethods?.includes('generateContent')) console.log('MODEL', m.name);

---
name: Gemini SDK migration
description: Which Gemini Python SDK to use and the correct API pattern
---

`google-generativeai` is fully deprecated — no more updates or bug fixes. Use `google-genai` instead.

**Install:** `uv pip install --python .venv/bin/python3 google-genai`

**Import pattern:**
```python
from google import genai
from google.genai import types

client = genai.Client(api_key=GEMINI_API_KEY)
response = client.models.generate_content_stream(
    model='gemini-2.5-flash',
    contents=[types.Content(role='user', parts=[types.Part(text=message)])],
    config=types.GenerateContentConfig(system_instruction="..."),
)
for chunk in response:
    if chunk.text:
        yield chunk.text
```

**Why:** The old SDK (`genai.configure()` / `GenerativeModel`) emits FutureWarning on import and will eventually break.
